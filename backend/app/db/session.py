from typing import Any, Dict, Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker, Session

from backend.app.core.config import settings

_db_url = settings.sqlalchemy_database_url
_connect_args: Dict[str, Any] = (
    {"connect_timeout": settings.db_connect_timeout}
    if _db_url.startswith("postgresql")
    else {}
)

engine = create_engine(
    _db_url,
    echo=settings.db_echo,
    pool_pre_ping=True,
    pool_size=settings.db_pool_size,
    max_overflow=settings.db_max_overflow,
    pool_recycle=settings.db_pool_recycle,
    pool_timeout=settings.db_pool_timeout,
    connect_args=_connect_args,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that provides a transactional database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        if db.info.pop("rls_owner_set", False):
            try:
                if db.bind and db.bind.dialect.name == "postgresql":
                    db.execute(text("RESET app.current_owner_id"))
                    db.commit()
            except Exception:
                db.rollback()
        db.close()
