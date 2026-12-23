#!/bin/sh
# Run only in the disposable Compose database after worker_smoke.py and stack-smoke.mjs.
set -eu
umask 077
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS
export PGUSER="${POSTGRES_USER:-postgres}"
source_db="${POSTGRES_DB:-vyora}"
case "${PGHOST:-}" in
    ""|127.0.0.1) ;;
    *) echo "Restore smoke requires local PostgreSQL" >&2; exit 1 ;;
esac
case "$source_db" in
    vyora|vyora_smoke) ;;
    *) echo "Unexpected smoke database" >&2; exit 1 ;;
esac

sql() {
    psql -X -v ON_ERROR_STOP=1 -qAt -d "$1"
}

# Refuse an empty or unrelated database. Never modify the source.
test "$(sql "$source_db" <<'SQL'
SELECT count(*) FROM datasets WHERE owner_id = 'worker-smoke';
SQL
)" = 1

snapshot() {
    sql "$1" <<'SQL'
SELECT version_num FROM alembic_version ORDER BY version_num;
SELECT format('SELECT %L, count(*) FROM public.%I', tablename, tablename)
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
\gexec
SELECT owner_id, dataset_id, sum(historical_revenue)
FROM customer_metrics GROUP BY 1, 2 ORDER BY 1, 2;
SELECT owner_id, dataset_id, artifact_hash, artifact_size_bytes
FROM model_runs ORDER BY 1, 2, 3, 4;
SELECT tablename, policyname, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'public' ORDER BY 1, 2;
SQL
}

before=$(snapshot "$source_db")
archive=$(mktemp)
target="vyora_restore_$$"
created=no
cleanup() {
    rm -f "$archive"
    if [ "$created" = yes ]; then
        dropdb "$target"
    fi
}
trap cleanup EXIT
trap 'exit 1' INT TERM
started=$(date +%s)
pg_dump --format=custom --no-owner --dbname="$source_db" > "$archive"
pg_restore --list < "$archive" > /dev/null
createdb --template=template0 "$target"
created=yes
pg_restore --exit-on-error --single-transaction --no-owner --dbname="$target" < "$archive"
after=$(snapshot "$target")
if [ "$before" != "$after" ]; then
    echo "Restored database differs from source" >&2
    exit 1
fi

# Add fixtures and a restricted role only on the restored copy. Roll back even on success.
sql "$target" <<'SQL'
BEGIN;
DO $$
BEGIN
    IF (SELECT count(*) FROM pg_class t
        WHERE t.relnamespace = 'public'::regnamespace AND t.relkind = 'r'
          AND t.relname <> 'alembic_version'
          AND t.relrowsecurity AND NOT t.relforcerowsecurity
          AND (SELECT count(DISTINCT cmd) FROM pg_policies p
               WHERE p.schemaname = 'public' AND p.tablename = t.relname
                 AND p.cmd IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')) = 4) <> 12 THEN
        RAISE EXCEPTION 'Unexpected tenant row security settings or missing policies';
    END IF;
    IF NOT EXISTS (SELECT FROM customer_metrics WHERE owner_id = 'worker-smoke')
       OR NOT EXISTS (SELECT FROM model_runs WHERE owner_id = 'worker-smoke'
                      AND artifact_hash IS NOT NULL AND artifact_size_bytes > 0) THEN
        RAISE EXCEPTION 'Restored worker results are incomplete';
    END IF;
END $$;
INSERT INTO workspaces (id, owner_id, name) VALUES ('probe', 'probe', 'Restore probe');
INSERT INTO datasets (owner_id, dataset_id, workspace_id, name)
VALUES ('probe', 'test', 'probe', 'Test');
INSERT INTO workspace_members (id, owner_id, workspace_id, member_email, role)
VALUES ('read', 'probe', 'probe', 'viewer@example.invalid', 'viewer'),
       ('edit', 'probe', 'probe', 'editor@example.invalid', 'editor');

CREATE ROLE vyora_restore_probe NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO vyora_restore_probe;
GRANT SELECT, UPDATE, DELETE ON datasets TO vyora_restore_probe;
SET LOCAL ROLE vyora_restore_probe;
DO $$
BEGIN
    IF EXISTS (SELECT FROM datasets WHERE owner_id <> 'system') THEN
        RAISE EXCEPTION 'Unbound session can see private data';
    END IF;
    PERFORM set_config('app.current_owner_id', 'worker-smoke', true);
    IF NOT EXISTS (SELECT FROM datasets WHERE owner_id = 'worker-smoke')
       OR EXISTS (SELECT FROM datasets WHERE owner_id = 'probe') THEN
        RAISE EXCEPTION 'Owner isolation failed';
    END IF;
    PERFORM set_config('app.current_owner_id', 'collaborator', true);
    PERFORM set_config('app.current_user_email', 'viewer@example.invalid', true);
    IF NOT EXISTS (SELECT FROM datasets WHERE owner_id = 'probe')
       OR EXISTS (SELECT FROM datasets WHERE owner_id = 'worker-smoke') THEN
        RAISE EXCEPTION 'Viewer scope failed';
    END IF;
    UPDATE datasets SET currency = 'USD' WHERE owner_id = 'probe';
    IF FOUND THEN RAISE EXCEPTION 'Viewer could edit'; END IF;
    PERFORM set_config('app.current_user_email', 'editor@example.invalid', true);
    UPDATE datasets SET currency = 'USD' WHERE owner_id = 'probe';
    IF NOT FOUND THEN RAISE EXCEPTION 'Editor could not edit'; END IF;
    DELETE FROM datasets WHERE owner_id = 'probe';
    IF FOUND THEN RAISE EXCEPTION 'Editor could delete'; END IF;
END $$;
ROLLBACK;
SQL
echo "Restore verified in $(($(date +%s) - started))s: revision, counts, signed totals, model metadata, policies and restricted access"
