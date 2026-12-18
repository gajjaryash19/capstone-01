"""
Supabase PostgreSQL & Auth Connectivity Diagnostic Utility.
Verifies database connection, Alembic migrations, pipeline tables, and Supabase Auth status.
"""
import argparse
import sys
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url

from backend.app.cli._bootstrap import REPO_ROOT, run_migrations, seed_pipeline_exports
from backend.app.core.config import settings
from backend.app.core.logging import configure_logging, get_logger
from backend.app.db.session import SessionLocal

configure_logging()
logger = get_logger(__name__)


def check_supabase_connection(auto_migrate: bool = False, auto_seed: bool = False):
    print("\n" + "=" * 65)
    print("      VYORA SUPABASE & DATABASE CONNECTIVITY DIAGNOSTIC")
    print("=" * 65 + "\n")

    db_url = settings.sqlalchemy_database_url
    parsed_db_url = make_url(db_url)
    is_supabase = parsed_db_url.host is not None and (
        "supabase.co" in parsed_db_url.host
        or "pooler.supabase.com" in parsed_db_url.host
    )
    print("[*] Configured Database URL : (credentials hidden)")
    print(f"[*] Engine Type             : {'Supabase PostgreSQL' if is_supabase else 'PostgreSQL'}")
    print(f"[*] Supabase URL            : {settings.supabase_url or '(Not set in .env)'}")
    print(f"[*] Supabase Key            : {'Configured' if settings.supabase_key else '(Not set in .env)'}")

    # 1. Connection Ping
    print("\n[1/4] Testing database connection...")
    try:
        engine = create_engine(db_url, pool_pre_ping=True)
        with engine.connect() as conn:
            result = conn.execute(text("SELECT version()"))
            server_version = result.scalar()
        print(f"  [+] Connection SUCCESSFUL!")
        print(f"  [+] Server Version: {server_version}")
    except Exception as exc:
        logger.warning("Database connection check failed (%s).", type(exc).__name__)
        print(f"  [-] Connection FAILED ({type(exc).__name__}).")
        print("\n[!] TROUBLESHOOTING TIP:")
        print("    If using Supabase, ensure your .env has:")
        print("    DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres")
        print("    (Replace [PASSWORD] with your actual Supabase DB password and [PROJECT-REF] with your 20-char project ID)\n")
        if "engine" in locals():
            engine.dispose()
        return False

    # 2. Inspect Tables & Schema
    print("\n[2/4] Inspecting database tables & migrations...")
    inspector = inspect(engine)
    existing_tables = inspector.get_table_names()
    required_tables = [
        "customers",
        "customer_metrics",
        "model_runs",
        "predictions",
        "evaluation_metrics",
        "workspaces",
        "datasets",
        "upload_jobs",
        "validation_reports",
        "audit_logs",
        "column_mapping_presets",
        "workspace_members",
    ]
    missing_tables = [t for t in required_tables if t not in existing_tables]

    if missing_tables:
        print(f"  [-] Missing application tables: {', '.join(missing_tables)}")
        if auto_migrate:
            print("  [*] Applying Alembic migrations (upgrade head)...")
            try:
                run_migrations()
                print("  [+] Migrations applied successfully!")
                inspector = inspect(engine)
                existing_tables = inspector.get_table_names()
            except Exception as m_exc:
                logger.error("Database migration failed (%s).", type(m_exc).__name__)
                print(f"  [-] Migration failed ({type(m_exc).__name__}).")
                engine.dispose()
                return False
        else:
            print("  [!] Tables not found. Run 'python -m alembic upgrade head' or run this CLI with --migrate")
    else:
        print(f"  [+] All {len(required_tables)} schema tables exist.")

    with engine.connect() as conn:
        rls_rows = conn.execute(
            text(
                "SELECT tablename, rowsecurity FROM pg_tables "
                "WHERE schemaname = current_schema() AND tablename = ANY(:tables)"
            ),
            {"tables": required_tables},
        ).all()
    rls_disabled = sorted(row.tablename for row in rls_rows if not row.rowsecurity)
    if rls_disabled:
        print(f"  [!] Row-Level Security (RLS) disabled on: {', '.join(rls_disabled)}")
    else:
        print(f"  [+] Row-Level Security (RLS) enabled on all {len(rls_rows)} tenant tables.")

    missing_tables = [table for table in required_tables if table not in existing_tables]
    if missing_tables:
        print(f"  [-] Required tables still missing: {', '.join(missing_tables)}")
        engine.dispose()
        return False

    # 3. Check Row Counts & Pipeline Ingestion
    print("\n[3/4] Checking offline pipeline data ingestion...")
    counts = {}
    with engine.connect() as conn:
        for tbl in required_tables:
            if tbl in existing_tables:
                cnt = conn.execute(text(f"SELECT COUNT(*) FROM {tbl}")).scalar()
                counts[tbl] = cnt
            else:
                counts[tbl] = 0

    for tbl, count in counts.items():
        print(f"  * {tbl.ljust(20)} : {count} rows")

    if counts.get("customers", 0) == 0:
        print("  [!] Database has empty customer records.")
        if auto_seed:
            print("  [*] Ingesting pipeline exports into database...")
            db = SessionLocal()
            try:
                report, scored = seed_pipeline_exports(db)
                print(
                    f"  [+] Data successfully seeded! Processed {report.customers_processed} customers, "
                    f"{report.predictions_imported} predictions, {scored} RFM segments scored."
                )
            except Exception as s_exc:
                logger.error("Pipeline seed failed (%s).", type(s_exc).__name__)
                print(f"  [-] Seeding failed ({type(s_exc).__name__}).")
                engine.dispose()
                return False
            finally:
                db.close()
        else:
            print("  [!] To ingest offline pipeline data, run 'python -m backend.app.cli.import_pipeline' or add --seed flag.")
    else:
        print("  [+] Pipeline data is populated and ready for queries!")

    # 4. Check Supabase Auth Schema
    print("\n[4/4] Checking Supabase Auth Integration...")
    try:
        with engine.connect() as conn:
            auth_users_count = conn.execute(text("SELECT COUNT(*) FROM auth.users")).scalar()
            print(f"  [+] Supabase Auth schema detected! {auth_users_count} registered user account(s) found in 'auth.users'.")
    except Exception:
        print("  [*] Note: 'auth.users' table is managed by Supabase Auth (permission restricted to superuser/service_role).")

    print("\n" + "=" * 65)
    print("      DIAGNOSTIC SUMMARY: ALL CHECKS COMPLETED")
    print("=" * 65 + "\n")
    engine.dispose()
    return True


def update_env_file(database_url: str, supabase_url: str = None, supabase_anon_key: str = None):
    """Safely creates or updates .env file with user-provided Supabase credentials."""
    env_path = REPO_ROOT / ".env"
    lines = []
    if env_path.exists():
        lines = env_path.read_text(encoding="utf-8").splitlines()

    new_lines = list(lines)

    def replace_or_append(key: str, val: str):
        found = False
        for i, line in enumerate(new_lines):
            if line.strip().startswith(f"{key}="):
                new_lines[i] = f"{key}={val}"
                found = True
                break
        if not found:
            new_lines.append(f"{key}={val}")

    replace_or_append("DATABASE_URL", database_url)
    if supabase_url:
        replace_or_append("VITE_SUPABASE_URL", supabase_url)
    if supabase_anon_key:
        replace_or_append("VITE_SUPABASE_PUBLISHABLE_KEY", supabase_anon_key)

    replace_or_append("VITE_API_BASE_URL", "http://localhost:8000")
    replace_or_append("CORS_ORIGINS", "http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173")

    env_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
    print(f"[+] Successfully wrote configurations to {env_path.resolve()}")


def main():
    parser = argparse.ArgumentParser(description="Vyora Supabase & PostgreSQL Diagnostics & Setup CLI")
    parser.add_argument("--migrate", action="store_true", help="Automatically run Alembic migrations if tables are missing")
    parser.add_argument("--seed", action="store_true", help="Automatically ingest pipeline fixture data if database is empty")
    parser.add_argument("--set-db-url", type=str, help="Set DATABASE_URL in .env file directly")
    parser.add_argument("--set-supabase-url", type=str, help="Set VITE_SUPABASE_URL in .env file directly")
    parser.add_argument("--set-supabase-anon-key", type=str, help="Set VITE_SUPABASE_ANON_KEY in .env file directly")

    args = parser.parse_args()

    if args.set_db_url:
        update_env_file(args.set_db_url, args.set_supabase_url, args.set_supabase_anon_key)

    if not check_supabase_connection(auto_migrate=args.migrate, auto_seed=args.seed):
        sys.exit(1)


if __name__ == "__main__":
    main()
