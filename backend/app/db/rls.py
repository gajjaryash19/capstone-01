"""PostgreSQL / Supabase Row-Level Security (RLS) policy helpers and session binding."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.orm import Session

DEMO_READABLE_TENANT_TABLES: tuple[str, ...] = (
    "workspaces",
    "datasets",
    "customers",
    "customer_metrics",
    "model_runs",
    "predictions",
    "evaluation_metrics",
)

PRIVATE_TENANT_TABLES: tuple[str, ...] = (
    "upload_jobs",
    "validation_reports",
    "audit_logs",
    "column_mapping_presets",
    "workspace_members",
)

ALL_RLS_TABLES: tuple[str, ...] = DEMO_READABLE_TENANT_TABLES + PRIVATE_TENANT_TABLES

_CREATE_OWNER_FN_SQL = """
CREATE OR REPLACE FUNCTION vyora_current_owner_id()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    app_owner TEXT;
    jwt_claims_raw TEXT;
    jwt_claims JSONB;
    jwt_role TEXT;
    jwt_sub TEXT;
BEGIN
    app_owner := NULLIF(current_setting('app.current_owner_id', true), '');
    IF app_owner IS NOT NULL THEN
        RETURN app_owner;
    END IF;

    jwt_claims_raw := NULLIF(current_setting('request.jwt.claims', true), '');
    IF jwt_claims_raw IS NOT NULL THEN
        BEGIN
            jwt_claims := jwt_claims_raw::jsonb;
            jwt_role := COALESCE(jwt_claims ->> 'role', '');
            IF jwt_role = 'anon' THEN
                RETURN NULL;
            END IF;
            jwt_sub := NULLIF(jwt_claims ->> 'sub', '');
            IF jwt_sub IS NOT NULL THEN
                RETURN jwt_sub;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            RETURN NULL;
        END;
    END IF;

    RETURN NULLIF(current_setting('request.jwt.claim.sub', true), '');
END;
$$;
"""


def _apply_table_policies(conn: Connection, table_name: str, *, allow_system_read: bool) -> None:
    conn.execute(text(f'ALTER TABLE "{table_name}" ENABLE ROW LEVEL SECURITY'))

    for suffix in ("select", "insert", "update", "delete"):
        conn.execute(
            text(f'DROP POLICY IF EXISTS "vyora_{table_name}_{suffix}" ON "{table_name}"')
        )

    select_expr = (
        "(owner_id = vyora_current_owner_id() OR owner_id = 'system')"
        if allow_system_read
        else "(owner_id = vyora_current_owner_id())"
    )
    owner_expr = "(owner_id = vyora_current_owner_id())"

    conn.execute(
        text(
            f'CREATE POLICY "vyora_{table_name}_select" ON "{table_name}" '
            f"FOR SELECT USING {select_expr}"
        )
    )
    conn.execute(
        text(
            f'CREATE POLICY "vyora_{table_name}_insert" ON "{table_name}" '
            f"FOR INSERT WITH CHECK {owner_expr}"
        )
    )
    conn.execute(
        text(
            f'CREATE POLICY "vyora_{table_name}_update" ON "{table_name}" '
            f"FOR UPDATE USING {owner_expr} WITH CHECK {owner_expr}"
        )
    )
    conn.execute(
        text(
            f'CREATE POLICY "vyora_{table_name}_delete" ON "{table_name}" '
            f"FOR DELETE USING {owner_expr}"
        )
    )


def apply_rls_policies(
    conn: Connection,
    *,
    exclude_tables: frozenset[str] = frozenset(),
) -> None:
    """Enable PostgreSQL Row-Level Security and tenant isolation policies on all workspace tables."""
    conn.execute(text(_CREATE_OWNER_FN_SQL))
    for table_name in DEMO_READABLE_TENANT_TABLES:
        if table_name not in exclude_tables:
            _apply_table_policies(conn, table_name, allow_system_read=True)
    for table_name in PRIVATE_TENANT_TABLES:
        if table_name not in exclude_tables:
            _apply_table_policies(conn, table_name, allow_system_read=False)


def remove_rls_policies(
    conn: Connection,
    *,
    exclude_tables: frozenset[str] = frozenset(),
) -> None:
    """Drop Vyora RLS policies and disable RLS (used by Alembic downgrade)."""
    for table_name in ALL_RLS_TABLES:
        if table_name in exclude_tables:
            continue
        for suffix in ("select", "insert", "update", "delete"):
            conn.execute(
                text(f'DROP POLICY IF EXISTS "vyora_{table_name}_{suffix}" ON "{table_name}"')
            )
        conn.execute(text(f'ALTER TABLE "{table_name}" DISABLE ROW LEVEL SECURITY'))
    conn.execute(text("DROP FUNCTION IF EXISTS vyora_current_owner_id()"))


def set_rls_owner(db: Session, owner_id: str) -> None:
    """Bind the PostgreSQL session setting used by RLS policies for the active tenant."""
    if db.bind and db.bind.dialect.name == "postgresql":
        db.execute(
            text("SELECT set_config('app.current_owner_id', :owner_id, false)"),
            {"owner_id": owner_id},
        )
        db.info["rls_owner_set"] = True
