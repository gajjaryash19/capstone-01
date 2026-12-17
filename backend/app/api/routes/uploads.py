import json
from typing import List

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.db.models import UploadJob
from backend.app.db.session import get_db
from backend.app.schemas.upload import (
    CsvAnalyzeRequest,
    CsvPreviewRequest,
    CsvPreviewResponse,
    UploadJobResponse,
)
from backend.app.services.csv_upload_service import (
    create_upload_job,
    preview_csv,
    process_csv_upload_job,
)

router = APIRouter(prefix="/uploads", tags=["Dataset Uploads"])


def _to_job_response(job: UploadJob) -> UploadJobResponse:
    notes = None
    if job.summary_notes:
        try:
            notes = json.loads(job.summary_notes)
        except json.JSONDecodeError:
            notes = None

    return UploadJobResponse(
        jobId=job.job_id,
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
        errorMessage=job.error_message,
        createdAt=job.created_at.isoformat(),
        completedAt=job.completed_at.isoformat() if job.completed_at else None,
    )


def _run_job_in_session(
    session_factory: sessionmaker,
    job_id: str,
    csv_text: str,
    mapping,
    currency: str,
    horizon_days: int,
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
        )
    finally:
        db.close()


@router.post("/preview", response_model=CsvPreviewResponse)
def preview_uploaded_csv(
    payload: CsvPreviewRequest,
    _current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Inspect uploaded CSV headers, sample rows, and suggest column mappings."""
    try:
        return preview_csv(payload.filename, payload.csvText)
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
)
def analyze_uploaded_csv(
    payload: CsvAnalyzeRequest,
    background_tasks: BackgroundTasks,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Queue asynchronous cleaning, dynamic CLV modeling, and RFM scoring for an uploaded CSV."""
    job = create_upload_job(
        db,
        owner_id=current_user.user_id,
        filename=payload.filename,
        currency=payload.currency,
        horizon_days=payload.horizonDays,
    )
    session_factory = sessionmaker(autocommit=False, autoflush=False, bind=db.get_bind())
    background_tasks.add_task(
        _run_job_in_session,
        session_factory,
        job.job_id,
        payload.csvText,
        payload.mapping,
        payload.currency,
        payload.horizonDays,
    )
    return _to_job_response(job)


@router.get("", response_model=List[UploadJobResponse])
def list_upload_jobs(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List recent CSV upload and training jobs."""
    jobs = db.scalars(
        select(UploadJob)
        .where(UploadJob.owner_id == current_user.user_id)
        .order_by(UploadJob.created_at.desc())
        .limit(10)
    ).all()
    return [_to_job_response(job) for job in jobs]


@router.get("/{job_id}", response_model=UploadJobResponse)
def get_upload_job(
    job_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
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
    return _to_job_response(job)
