# Health Check API Route

## Overview
Exposes public health and liveness probes for production monitoring and container orchestration.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET()`: Returns service status, ISO timestamp, process uptime, and `checks.api` / `checks.database` (`200` when all checks equal `"ok"`, `503` when `"degraded"` or `"unhealthy"`) (`[route.ts:GET]`).
- `HEAD()`: Lightweight liveness probe returning `200` with a `null` body (`[route.ts:HEAD]`).

## Invariants
- `GET` returns HTTP `503` whenever any check in `health.checks` is not `"ok"` or an unexpected error occurs (`[route.ts:GET]`).
- Database connectivity is tested via `SELECT 1` only when `DATABASE_URL` or `PGHOST` is configured; otherwise `checks.database` reports `"missing_db_config"` (`[route.ts:GET]`).
- `HEAD` returns `200` with an empty body without querying the database (`[route.ts:HEAD]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Executes `SELECT 1` via `pool.query` when database environment variables are present (`[route.ts:GET]`).
- Logs database connectivity or handler failures via `logger.error` (`[route.ts:GET]`).

## Verification
- Run: `pnpm test`
