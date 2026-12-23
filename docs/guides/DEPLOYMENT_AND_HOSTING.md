# Hosting, Staging/Production Environments & Backup Strategy

## 1. Selected Hosting Topology (`F-89`)
This is the proposed capstone deployment. No resources have been provisioned. Use separate environments and secrets for staging and production.

- Serve the built SPA on Cloudflare Pages over HTTPS. Configure SPA routing, the public API origin and Supabase redirect allowlist for each environment.
- Run the FastAPI and worker containers together on a Linux VM using Docker Compose. Terminate HTTPS at a reverse proxy, trust forwarded headers only from that proxy and keep the worker off the public network. Disable local CORS exceptions. Do not publish a database port.
- Share the persistent artifact volume between API and worker. Set USE_EXTERNAL_WORKER=true. A single host simplifies artifact access for the demonstration but remains a single point of failure. Back up the volume independently and plan shared storage before scaling to multiple hosts.
- Use managed Supabase PostgreSQL and Auth with migration 0009, the verified-email hook and separate deployment, API and scheduler roles. Target the managed service explicitly instead of the development database. Confirm data residency, budget and operator approval before provisioning.

### Compose configuration

The staging and production examples contain placeholders. Replace every database placeholder in the environment secret store before startup. Compose uses DOCKER_DATABASE_URL for migrations, DOCKER_API_DATABASE_URL for API requests and DOCKER_WORKER_DATABASE_URL for scheduled processing. A missing API or worker override can select the migration account. Standalone Python processes use DATABASE_URL for their own role. Keep DOCKER_CORS_ORIGINS identical to CORS_ORIGINS, including the protocol and any non-default port. Use origins without paths or trailing slashes.

CI renders both examples without making external connections. It checks origin forwarding and distinct role placeholders. Verify the actual deployed logins separately. Avoid logging the rendered configuration because it includes secrets.

### Database role separation

The local Compose default uses the bootstrap database account for convenience. Hosted deployments must override DOCKER_API_DATABASE_URL with a dedicated non-owner, non-superuser login without BYPASSRLS or membership in privileged roles. The current migrations enable RLS without forcing it on table owners. Grant the API only required schema usage, table DML and sequence access. Validate with two disposable tenants and with no tenant set. Reserve DOCKER_DATABASE_URL for migrations and seeding. Use DOCKER_WORKER_DATABASE_URL for the isolated cross-tenant scheduler, which must see due jobs across owners. Keep the worker connection out of public services. For standalone processes supply the corresponding connection as DATABASE_URL.

The Compose API and worker forward SENTRY_DSN and SENTRY_TRACES_SAMPLE_RATE. Leave the DSN blank for local runs. In staging, inspect a synthetic event for request bodies, local variables and identifiers before enabling production reporting.

## 2. Environment Separation (`F-88`, `F-90`, `F-91`)
- Use `.env.staging.example` and `.env.production.example` as reference templates.
- Store `DATABASE_URL`, `SENTRY_DSN`, and `SUPABASE_JWT_SECRET` (if HS256 fallback is enabled) solely in hosting environment secret stores — never commit `.env` files.
- Production mode (`ENVIRONMENT=production`) automatically:
  - Rejects wildcard (`*`), HTTP, and `localhost` origins in `CORS_ORIGINS` (unless `ALLOW_LOCAL_CORS=true` for local Docker smoke runs).
  - Disables `/docs`, `/redoc`, and `/openapi.json` (`ENABLE_API_DOCS=false`).
- Enforce TLS/HTTPS on all Supabase Postgres connections (`sslmode=require`, automatically appended for `supabase.co` and `pooler.supabase.com`).

## 3. Error Monitoring & Post-Deploy Verification (`F-87`, `F-92`, `F-93`)
- Configure `SENTRY_DSN` in staging/production (`backend/app/core/observability.py` initializes Sentry when installed and configured, with `send_default_pii=False`).
- Every HTTP request carries `X-Request-ID` in response headers, structured logs, and error JSON responses.
- Run the post-deploy smoke test immediately after each deploy:
  ```bash
  python scripts/deploy_smoke.py --base-url https://api-staging.vyora.example --web-origin https://staging.vyora.example
  python scripts/deploy_smoke.py --base-url https://api.vyora.example --web-origin https://app.vyora.example --expect-docs-disabled
  ```

Use the command for the target environment and substitute its actual URLs. The browser check expects the trusted origin to receive HTTP 200 and permission for GET, Authorization and X-Request-ID. The untrusted origin must receive 400 without an allowed origin. Production also requires 404 for /docs, /redoc and /openapi.json. A passing probe does not verify real sign-in, worker progress or alert delivery.

## 4. Daily Backups & Restore Verification (`F-94`)
Enable scheduled daily backups for the hosted database and separately snapshot the model volume. Use a backup role with authorized access to all tenant rows. A restricted API login cannot serve as a full backup account. Protect archives with encryption and restricted access. Follow the restore acceptance checks below each month using an isolated destination.

### Disposable CI drill

After the two worker uploads and browser deletion test, the Compose job runs this command inside the disposable test stack.

```bash
docker compose exec -T db sh -s < scripts/restore_smoke.sh
```

The drill expects the one remaining worker-smoke dataset. It creates a temporary custom archive, checks its listing, restores into a new database in a single transaction and compares migration revision, table counts, signed revenue, model metadata and policy definitions. A restricted role checks owner isolation and viewer and editor permissions on the copy. The script rolls back its test changes and removes the copy and archive on exit. Run this only in an isolated test cluster with synthetic data. The test role requires a cluster administrator to create it.

This checks the database path. The earlier worker probe verifies the live artifact bytes. The drill does not restore an artifact volume, test a hosted archive, verify backup schedules or establish recovery time objectives.

## Verification record for each environment

Record the environment, commit, reviewer, UTC time, evidence location and rollback owner. Keep credentials and customer rows out of evidence.

- [ ] Provision isolated Auth, database, artifact storage and worker credentials. Confirm the API role lacks superuser and BYPASSRLS privileges. Verify the top-level verified email claim from the Auth hook with disposable users.
- [ ] Confirm TLS, exact CORS allowlist, blocked untrusted origin, disabled public API docs, database migration head and a healthy worker. Run the smoke command above against the deployed API and save the exit status.
- [ ] Use synthetic orders to exercise enqueue, cancellation, retry, evaluation, shared viewer denial of edits, revocation and owner cleanup. Check request IDs, artifact cleanup and Sentry delivery with a non-sensitive test event. Inspect for unexpected PII.
- [ ] Compare the deployed commit with the approved build. Stop rollout on a failed check and restore the previous compatible image. Verify migration compatibility before rolling back code.

## Restore acceptance

1. Record backup timestamp, encryption and checksum, source migration revision, expected table counts, artifact manifest, maximum acceptable data loss and recovery time.
2. Isolate a fresh target with no outbound worker, Auth, email or monitoring connections. Verify the destination host and database twice. Inspect the archive with pg_restore --list. Restore using --exit-on-error --single-transaction and a dedicated destination URL.
3. Compare alembic_version, counts and signed revenue totals to the source snapshot. Check policies, enabled RLS and the expected non-forced owner setting in pg_class and pg_policies. With a non-superuser test role verify two-owner isolation, viewer read-only access and editor restrictions. Restore the matching artifact snapshot separately and check hashes.
4. Record elapsed time, backup age, discrepancies, reviewer and pass/fail against the agreed limits. Investigate mismatches before any recovery decision. Dispose of the isolated copy under the retention policy.
