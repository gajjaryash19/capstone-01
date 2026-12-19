"""Shared FastAPI route dependencies including RLS tenant session binding."""
from fastapi import Depends
from sqlalchemy.orm import Session

from backend.app.core.auth import AuthenticatedUser, get_current_user
from backend.app.db.rls import set_rls_owner
from backend.app.db.session import get_db


def get_tenant_db(
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Session:
    """Provide a database session bound to the authenticated user for PostgreSQL RLS."""
    set_rls_owner(db, current_user.user_id, verified_email=current_user.verified_email)
    return db
