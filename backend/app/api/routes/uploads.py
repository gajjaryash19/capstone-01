import json
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from backend.app.api.deps import get_tenant_db
from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.core.config import settings
from backend.app.core.rate_limit import enforce_preview_rate_limit, enforce_upload_rate_limit
from backend.app.db.models import UploadJob, ValidationReport
from backend.app.schemas.errors import StandardErrorResponse
from backend.app.schemas.upload import (
    CsvAnalyzeRequest,
    CsvPreviewRequest,
    CsvPreviewResponse,
    DateFormatChoice,
    DecimalSeparatorChoice,
    UploadJobResponse,
    ValidationReportResponse,
)
from backend.app.services.csv_upload_service import (
    cancel_upload_job,
    create_upload_job,
    extract_csv_headers,
    preview_csv,
    process_csv_upload_job,
    reset_job_for_retry,
    save_column_mapping_preset,
)

router = APIRouter(prefix="/uploads", tags=["Dataset Uploads"])


def _to_job_response(
    job: UploadJob,
    validation_report: Optional[ValidationReportResponse] = None,
) -> UploadJobResponse:
    notes = None
    if job.summary_notes:
        try:
            notes = json.loads(job.summary_notes)
        except json.JSONDecodeError:
            notes = None

    drift_summary = None
    if getattr(job, "drift_json", None):
        try:
            drift_summary = json.loads(job.drift_json)
        except json.JSONDecodeError:
            drift_summary = None

    can_retry = bool(
        job.status in {"failed", "cancelled"}
        and getattr(job, "csv_text", None)
        and getattr(job, "mapping_json", None)
    )
    can_cancel = job.status in {"queued", "processing"}

    return UploadJobResponse(
        jobId=job.job_id,
        datasetId=job.dataset_id,
        filename=job.filename,
        status=job.status,
        stage=job.stage,
        currency=job.currency,
        horizonDays=job.horizon_days,
        rawRows=job.raw_rows,
        cleanRows=job.clean_rows,
        customersProcessed=job.customers_processed,
        modelRunId=job.model_run_id,
        cutoffDate=job.cutoff_date.isoformat() if job.cutoff_date else None,
        evaluationMode=job.evaluation_mode,
        summaryNotes=notes,
        driftSummary=drift_summary,
        validationReport=validation_report,
        errorMessage=job.error_message,
        canRetry=can_retry,
        canCancel=can_cancel,
        createdAt=job.created_at.isoformat(),
        completedAt=job.completed_at.isoformat() if job.completed_at else None,
    )


def _load_validation_reports(db: Session, jobs: List[UploadJob]) -> dict[str, ValidationReportResponse]:
    job_ids = [job.job_id for job in jobs]
    if not job_ids:
        return {}
    reports = db.scalars(
        select(ValidationReport).where(ValidationReport.job_id.in_(job_ids))
    ).all()
    parsed: dict[str, ValidationReportResponse] = {}
    for rep in reports:
        if not rep.job_id:
            continue
        try:
            parsed[rep.job_id] = ValidationReportResponse(**json.loads(rep.checks_json))
        except Exception:
            continue
    return parsed


def _run_job_in_session(
    session_factory: sessionmaker,
    job_id: str,
    csv_text: str,
    mapping,
    currency: str,
    horizon_days: int,
    date_format: DateFormatChoice,
    decimal_separator: DecimalSeparatorChoice,
    dataset_name: Optional[str],
) -> None:
    db = session_factory()
    try:
        process_csv_upload_job(
            db,
            job_id=job_id,
            csv_text=csv_text,
            mapping=mapping,
            currency=currency,
            horizon_days=horizon_days,
            date_format=date_format,
            decimal_separator=decimal_separator,
            dataset_name=dataset_name,
        )
    finally:
        db.close()


@router.post(
    "/preview",
    response_model=CsvPreviewResponse,
    responses={429: {"model": StandardErrorResponse}},
)
def preview_uploaded_csv(
    payload: CsvPreviewRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Inspect uploaded CSV headers, sample rows, mappings, and pre-training validation checks."""
    enforce_preview_rate_limit(current_user.user_id)
    try:
        return preview_csv(
            payload.filename,
            payload.csvText,
            db=db,
            owner_id=current_user.user_id,
            mapping=payload.mapping,
            date_format=payload.dateFormat,
            decimal_separator=payload.decimalSeparator,
            horizon_days=payload.horizonDays,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": {
                    "code": "INVALID_CSV",
                    "message": str(exc),
                    "field": "csvText",
                }
            },
        ) from exc


@router.post(
    "/analyze",
    response_model=UploadJobResponse,
    status_code=status.HTTP_202_ACCEPTED,
    responses={429: {"model": StandardErrorResponse}},
)
def analyze_uploaded_csv(
    payload: CsvAnalyzeRequest,
    background_tasks: BackgroundTasks,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Queue asynchronous validation, cleaning, dynamic CLV modeling, and RFM scoring."""
    enforce_upload_rate_limit(db, current_user.user_id)
    try:
        headers = extract_csv_headers(payload.csvText)
        save_column_mapping_preset(
            db,
            owner_id=current_user.user_id,
            columns=headers,
            mapping=payload.mapping,
            currency=payload.currency,
            date_format=payload.dateFormat,
            decimal_separator=payload.decimalSeparator,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": {
                    "code": "INVALID_CSV",
                    "message": str(exc),
                    "field": "csvText",
                }
            },
        ) from exc

    job = create_upload_job(
        db,
        owner_id=current_user.user_id,
        filename=payload.filename,
        currency=payload.currency,
        horizon_days=payload.horizonDays,
        csv_text=payload.csvText,
        mapping=payload.mapping,
        date_format=payload.dateFormat,
        decimal_separator=payload.decimalSeparator,
        dataset_name=payload.datasetName,
    )
    if not settings.use_external_worker:
        session_factory = sessionmaker(autocommit=False, autoflush=False, bind=db.get_bind())
        background_tasks.add_task(
            _run_job_in_session,
            session_factory,
            job.job_id,
            payload.csvText,
            payload.mapping,
            payload.currency,
            payload.horizonDays,
            payload.dateFormat,
            payload.decimalSeparator,
            payload.datasetName,
        )
    return _to_job_response(job)


@router.get("", response_model=List[UploadJobResponse])
def list_upload_jobs(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """List recent CSV upload and training jobs."""
    jobs = list(
        db.scalars(
            select(UploadJob)
            .where(UploadJob.owner_id == current_user.user_id)
            .order_by(UploadJob.created_at.desc())
            .limit(10)
        ).all()
    )
    reports = _load_validation_reports(db, jobs)
    return [_to_job_response(job, reports.get(job.job_id)) for job in jobs]


@router.get("/{job_id}", response_model=UploadJobResponse)
def get_upload_job(
    job_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Retrieve the current status and metrics of a CSV upload job."""
    job = db.get(UploadJob, job_id)
    if not job or job.owner_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "UPLOAD_JOB_NOT_FOUND",
                    "message": f"Upload job '{job_id}' was not found.",
                    "field": "job_id",
                }
            },
        )
    reports = _load_validation_reports(db, [job])
    return _to_job_response(job, reports.get(job.job_id))


@router.post(
    "/{job_id}/cancel",
    response_model=UploadJobResponse,
    responses={404: {"model": StandardErrorResponse}, 409: {"model": StandardErrorResponse}},
)
def cancel_upload(
    job_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Cancel a queued or active CSV upload job."""
    try:
        job = cancel_upload_job(db, owner_id=current_user.user_id, job_id=job_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "UPLOAD_JOB_NOT_FOUND",
                    "message": f"Upload job '{job_id}' was not found.",
                    "field": "job_id",
                }
            },
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "UPLOAD_JOB_NOT_CANCELLABLE",
                    "message": str(exc),
                    "field": "job_id",
                }
            },
        )
    return _to_job_response(job)


@router.post(
    "/{job_id}/retry",
    response_model=UploadJobResponse,
    status_code=status.HTTP_202_ACCEPTED,
    responses={404: {"model": StandardErrorResponse}, 409: {"model": StandardErrorResponse}},
)
def retry_upload(
    job_id: str,
    background_tasks: BackgroundTasks,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_tenant_db),
):
    """Retry a failed or cancelled CSV upload job using its stored CSV payload."""
    enforce_upload_rate_limit(db, current_user.user_id)
    try:
        job, mapping = reset_job_for_retry(db, owner_id=current_user.user_id, job_id=job_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": {
                    "code": "UPLOAD_JOB_NOT_FOUND",
                    "message": f"Upload job '{job_id}' was not found.",
                    "field": "job_id",
                }
            },
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": {
                    "code": "UPLOAD_JOB_NOT_RETRYABLE",
                    "message": str(exc),
                    "field": "job_id",
                }
            },
        )

    if not settings.use_external_worker and job.csv_text:
        session_factory = sessionmaker(autocommit=False, autoflush=False, bind=db.get_bind())
        date_fmt: DateFormatChoice = (
            job.date_format if job.date_format in {"auto", "day_first", "month_first"} else "auto"  # type: ignore[assignment]
        )
        dec_sep: DecimalSeparatorChoice = (
            job.decimal_separator if job.decimal_separator in {".", ","} else "."  # type: ignore[assignment]
        )
        background_tasks.add_task(
            _run_job_in_session,
            session_factory,
            job.job_id,
            job.csv_text,
            mapping,
            job.currency,
            job.horizon_days,
            date_fmt,
            dec_sep,
            job.dataset_name,
        )
    return _to_job_response(job)
