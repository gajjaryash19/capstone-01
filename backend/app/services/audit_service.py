"""Audit trail service for recording and listing workspace dataset events."""
from __future__ import annotations

import json
import uuid
from typing import Any, Dict, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.db.models import AuditLog
from backend.app.schemas.datasets import AuditLogItem, AuditLogListResponse


def record_audit_event(
    db: Session,
    *,
    owner_id: str,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    resource_name: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> AuditLog:
    """Append a tenant-scoped audit trail entry inside the caller's database session."""
    entry = AuditLog(
        id=uuid.uuid4().hex,
        owner_id=owner_id,
        action=action[:64],
        resource_type=resource_type[:32],
        resource_id=resource_id[:64] if resource_id else None,
        resource_name=resource_name[:255] if resource_name else None,
        details_json=json.dumps(details) if details is not None else None,
    )
    db.add(entry)
    return entry


def list_audit_events(
    db: Session,
    *,
    owner_id: str,
    limit: int = 25,
) -> AuditLogListResponse:
    """Return the user's most recent dataset and workspace activity entries."""
    rows = list(
        db.scalars(
            select(AuditLog)
            .where(AuditLog.owner_id == owner_id)
            .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
            .limit(limit)
        ).all()
    )
    events: list[AuditLogItem] = []
    for row in rows:
        parsed_details: Optional[Dict[str, Any]] = None
        if row.details_json:
            try:
                loaded = json.loads(row.details_json)
                if isinstance(loaded, dict):
                    parsed_details = loaded
            except json.JSONDecodeError:
                parsed_details = None
        events.append(
            AuditLogItem(
                id=row.id,
                action=row.action,
                resourceType=row.resource_type,
                resourceId=row.resource_id,
                resourceName=row.resource_name,
                details=parsed_details,
                createdAt=row.created_at.isoformat(),
            )
        )
    return AuditLogListResponse(events=events)
