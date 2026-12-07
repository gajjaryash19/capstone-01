"""
Supabase PostgreSQL & Auth Connectivity Diagnostic Utility.
Verifies database connection, Alembic migrations, pipeline tables, and Supabase Auth status.
"""
import argparse
import sys
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from alembic.config import Config
from alembic import command

from backend.app.core.config import settings
from backend.app.core.logging import configure_logging, get_logger
from backend.app.services.importer import PipelineImporter
from backend.app.db.session import SessionLocal

configure_logging()
logger = get_logger(__name__)
REPO_ROOT = Path(__file__).resolve().parents[3]


def check_supabase_connection(auto_migrate: bool = False, auto_seed: bool = False):
    print("\n" + "=" * 65)
    print("      VALORA SUPABASE & DATABASE CONNECTIVITY DIAGNOSTIC")
    print("=" * 65 + "\n")

    db_url = settings.sqlalchemy_database_url
    parsed_db_url = make_url(db_url)
    is_supabase = parsed_db_url.host is not None and (
        "supabase.co" in parsed_db_url.host
        or "pooler.supabase.com" in parsed_db_url.host
    )
    is_postgres = db_url.startswith("postgresql")
    is_sqlite = db_url.startswith("sqlite")

    print("[*] Configured Database URL : (credentials hidden)")
    print(f"[*] Engine Type             : {'Supabase PostgreSQL' if is_supabase else ('PostgreSQL' if is_postgres else 'SQLite (Local Fallback)')}")
    print(f"[*] Supabase URL            : {settings.supabase_url or '(Not set in .env)'}")
    print(f"[*] Supabase Key            : {'Configured' if settings.supabase_key else '(Not set in .env)'}")

    # 1. Connection Ping
    print("\n[1/4] Testing database connection...")
    try:
        engine = create_engine(db_url, pool_pre_ping=True)
        with engine.connect() as conn:
            result = conn.execute(text("SELECT version()")) if not is_sqlite else conn.execute(text("SELECT sqlite_version()"))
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
    required_tables = ["customers", "customer_metrics", "model_runs", "predictions", "evaluation_metrics"]
    missing_tables = [t for t in required_tables if t not in existing_tables]

    if missing_tables:
        print(f"  [-] Missing application tables: {', '.join(missing_tables)}")
        if auto_migrate:
            print("  [*] Applying Alembic migrations (upgrade head)...")
            try:
                alembic_cfg = Config(str(REPO_ROOT / "alembic.ini"))
                alembic_cfg.set_main_option(
                    "script_location",
                    str(REPO_ROOT / "backend" / "migrations"),
                )
                command.upgrade(alembic_cfg, "head")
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
        print(f"  [+] All 5 core tables exist: {', '.join(required_tables)}")

    missing_tables = [table for table in required_tables if table not in existing_tables]
    if missing_tables:
        print(f"  [-] Required tables still missing: {', '.join(missing_tables)}")
        engine.dispose()
        return False

    # 3. Check Row Counts & Pipeline Ingestion
    print("\n[3/4] Checking Member 2 pipeline data ingestion...")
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
            print("  [*] Ingesting Member 2 pipeline exports into database...")
            exports_dir = REPO_ROOT / "data-pipeline" / "exports"
            metrics_file = exports_dir / "customers_metrics.json"
            predictions_file = exports_dir / "predictions_90d.json"
            evaluation_file = exports_dir / "model_evaluation.json"
            if not metrics_file.exists() or not predictions_file.exists():
                print(f"  [-] Required pipeline exports are missing from {exports_dir}.")
                engine.dispose()
                return False
            db = SessionLocal()
            try:
                importer = PipelineImporter(db)
                report = importer.import_from_files(
                    metrics_file,
                    predictions_file,
                    evaluation_file if evaluation_file.exists() else None,
                )
                print(f"  [+] Data successfully seeded! Processed {report.customers_processed} customers, {report.predictions_imported} predictions.")
            except Exception as s_exc:
                logger.error("Pipeline seed failed (%s).", type(s_exc).__name__)
                print(f"  [-] Seeding failed ({type(s_exc).__name__}).")
                engine.dispose()
                return False
            finally:
                db.close()
        else:
            print("  [!] To ingest Member 2 data, run 'python -m backend.app.cli.import_pipeline' or add --seed flag.")
    else:
        print("  [+] Pipeline data is populated and ready for queries!")

    # 4. Check Supabase Auth Schema
    print("\n[4/4] Checking Supabase Auth Integration...")
    if is_postgres or is_supabase:
        try:
            with engine.connect() as conn:
                auth_users_count = conn.execute(text("SELECT COUNT(*) FROM auth.users")).scalar()
                print(f"  [+] Supabase Auth schema detected! {auth_users_count} registered user account(s) found in 'auth.users'.")
        except Exception:
            print("  [*] Note: 'auth.users' table is managed by Supabase Auth (permission restricted to superuser/service_role).")
    else:
        print("  [*] Using local SQLite engine. Supabase Auth works via client JWT sessions on the frontend.")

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

    new_lines = []

    def replace_or_append(key: str, val: str):
        found = False
        for i, line in enumerate(new_lines):
            if line.strip().startswith(f"{key}="):
                new_lines[i] = f"{key}={val}"
                found = True
                break
        if not found:
            new_lines.append(f"{key}={val}")

    new_lines = list(lines)
    replace_or_append("DATABASE_URL", database_url)
    if supabase_url:
        replace_or_append("VITE_SUPABASE_URL", supabase_url)
    if supabase_anon_key:
        replace_or_append("VITE_SUPABASE_ANON_KEY", supabase_anon_key)

    replace_or_append("VITE_API_BASE_URL", "http://localhost:8000")
    replace_or_append("VITE_USE_LIVE_API", "true")
    replace_or_append("CORS_ORIGINS", "http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173")

    env_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
    print(f"[+] Successfully wrote configurations to {env_path.resolve()}")


def main():
    parser = argparse.ArgumentParser(description="Valora Supabase & PostgreSQL Diagnostics & Setup CLI")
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
