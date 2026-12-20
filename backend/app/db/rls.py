"""PostgreSQL / Supabase Row-Level Security (RLS) policy helpers and session binding."""
from __future__ import annotations

from sqlalchemy import event, text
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


_CREATE_VERIFIED_EMAIL_FN_SQL = """
CREATE OR REPLACE FUNCTION vyora_current_verified_email()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    app_email TEXT;
    jwt_claims_raw TEXT;
    jwt_claims JSONB;
    jwt_role TEXT;
BEGIN
    app_email := NULLIF(lower(btrim(current_setting('app.current_user_email', true))), '');
    IF app_email IS NOT NULL THEN
        RETURN app_email;
    END IF;

    jwt_claims_raw := NULLIF(current_setting('request.jwt.claims', true), '');
    IF jwt_claims_raw IS NOT NULL THEN
        BEGIN
            jwt_claims := jwt_claims_raw::jsonb;
            jwt_role := COALESCE(jwt_claims ->> 'role', '');
            IF jwt_role = 'anon' THEN
                RETURN NULL;
            END IF;
            IF COALESCE((jwt_claims ->> 'is_anonymous')::boolean, false) IS TRUE THEN
                RETURN NULL;
            END IF;
            IF (jwt_claims ->> 'email_verified')::boolean IS TRUE THEN
                RETURN NULLIF(lower(btrim(jwt_claims ->> 'email')), '');
            END IF;
        EXCEPTION WHEN OTHERS THEN
            RETURN NULL;
        END;
    END IF;

    RETURN NULL;
END;
$$;
"""

_CREATE_SHARING_FNS_DO_SQL = """
DO $$
DECLARE
    target_schema TEXT := current_schema();
BEGIN
    EXECUTE format(
        $fn$
        CREATE OR REPLACE FUNCTION vyora_can_read_owner(target_owner_id TEXT)
        RETURNS BOOLEAN
        LANGUAGE sql
        STABLE
        SECURITY DEFINER
        SET search_path = %I, pg_catalog
        AS $body$
            SELECT
                target_owner_id = vyora_current_owner_id()
                OR target_owner_id = 'system'
                OR (
                    vyora_current_verified_email() IS NOT NULL
                    AND EXISTS (
                        SELECT 1
                        FROM workspace_members wm
                        WHERE wm.owner_id = target_owner_id
                          AND lower(wm.member_email) = vyora_current_verified_email()
                          AND wm.status IN ('invited', 'active')
                    )
                );
        $body$;
        $fn$,
        target_schema
    );

    EXECUTE format(
        $fn$
        CREATE OR REPLACE FUNCTION vyora_can_edit_owner(target_owner_id TEXT)
        RETURNS BOOLEAN
        LANGUAGE sql
        STABLE
        SECURITY DEFINER
        SET search_path = %I, pg_catalog
        AS $body$
            SELECT
                target_owner_id = vyora_current_owner_id()
                OR (
                    vyora_current_verified_email() IS NOT NULL
                    AND EXISTS (
                        SELECT 1
                        FROM workspace_members wm
                        WHERE wm.owner_id = target_owner_id
                          AND lower(wm.member_email) = vyora_current_verified_email()
                          AND wm.role = 'editor'
                          AND wm.status IN ('invited', 'active')
                    )
                );
        $body$;
        $fn$,
        target_schema
    );
END
$$;
"""

_DROP_SHARING_FNS_SQL = (
    "DROP FUNCTION IF EXISTS vyora_can_edit_owner(TEXT)",
    "DROP FUNCTION IF EXISTS vyora_can_read_owner(TEXT)",
    "DROP FUNCTION IF EXISTS vyora_current_verified_email()",
)


def _apply_table_policies(
    conn: Connection,
    table_name: str,
    *,
    allow_system_read: bool,
    enable_workspace_sharing: bool = False,
) -> None:
    conn.execute(text(f'ALTER TABLE "{table_name}" ENABLE ROW LEVEL SECURITY'))

    for suffix in ("select", "insert", "update", "delete"):
        conn.execute(
            text(f'DROP POLICY IF EXISTS "vyora_{table_name}_{suffix}" ON "{table_name}"')
        )

    owner_expr = "(owner_id = vyora_current_owner_id())"
    if allow_system_read and enable_workspace_sharing:
        select_expr = "(vyora_can_read_owner(owner_id))"
    elif allow_system_read:
        select_expr = "(owner_id = vyora_current_owner_id() OR owner_id = 'system')"
    elif enable_workspace_sharing and table_name == "workspace_members":
        select_expr = (
            "(owner_id = vyora_current_owner_id() OR "
            "(vyora_current_verified_email() IS NOT NULL "
            "AND lower(member_email) = vyora_current_verified_email()))"
        )
    else:
        select_expr = owner_expr

    if enable_workspace_sharing and table_name in {"datasets", "model_runs"}:
        update_expr = "(vyora_can_edit_owner(owner_id))"
    else:
        update_expr = owner_expr

    if enable_workspace_sharing and table_name == "audit_logs":
        insert_expr = "(owner_id = vyora_current_owner_id() OR vyora_can_edit_owner(owner_id))"
    else:
        insert_expr = owner_expr

    conn.execute(
        text(
            f'CREATE POLICY "vyora_{table_name}_select" ON "{table_name}" '
            f"FOR SELECT USING {select_expr}"
        )
    )
    conn.execute(
        text(
            f'CREATE POLICY "vyora_{table_name}_insert" ON "{table_name}" '
            f"FOR INSERT WITH CHECK {insert_expr}"
        )
    )
    conn.execute(
        text(
            f'CREATE POLICY "vyora_{table_name}_update" ON "{table_name}" '
            f"FOR UPDATE USING {update_expr} WITH CHECK {update_expr}"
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
    enable_workspace_sharing: bool = True,
) -> None:
    """Enable PostgreSQL Row-Level Security and tenant isolation policies on all workspace tables."""
    use_sharing = enable_workspace_sharing and ("workspace_members" not in exclude_tables)
    conn.execute(text(_CREATE_OWNER_FN_SQL))
    if use_sharing:
        conn.execute(text(_CREATE_VERIFIED_EMAIL_FN_SQL))
        conn.execute(text(_CREATE_SHARING_FNS_DO_SQL))
    for table_name in DEMO_READABLE_TENANT_TABLES:
        if table_name not in exclude_tables:
            _apply_table_policies(
                conn,
                table_name,
                allow_system_read=True,
                enable_workspace_sharing=use_sharing,
            )
    for table_name in PRIVATE_TENANT_TABLES:
        if table_name not in exclude_tables:
            _apply_table_policies(
                conn,
                table_name,
                allow_system_read=False,
                enable_workspace_sharing=use_sharing,
            )
    if not use_sharing:
        for stmt in _DROP_SHARING_FNS_SQL:
            conn.execute(text(stmt))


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
    for stmt in _DROP_SHARING_FNS_SQL:
        conn.execute(text(stmt))
    conn.execute(text("DROP FUNCTION IF EXISTS vyora_current_owner_id()"))


def set_rls_owner(
    db: Session,
    owner_id: str,
    *,
    verified_email: str | None = None,
) -> None:
    """Bind PostgreSQL session settings used by RLS policies for the active tenant."""
    if db.bind and db.bind.dialect.name == "postgresql":
        db.info["rls_identity"] = {
            "owner_id": owner_id,
            "verified_email": (verified_email or "").strip().lower(),
        }
        if not event.contains(db, "after_begin", _bind_transaction):
            event.listen(db, "after_begin", _bind_transaction)
        if db.in_transaction():
            _bind_transaction(db, db.get_transaction(), db.connection())
        else:
            db.connection()


def _bind_transaction(session, transaction, connection: Connection) -> None:
    """Rebind after commits without leaving tenant state in the pool."""
    connection.execute(
        text(
            "SELECT set_config('app.current_owner_id', :owner_id, true), "
            "set_config('app.current_user_email', :verified_email, true)"
        ),
        session.info["rls_identity"],
    )
