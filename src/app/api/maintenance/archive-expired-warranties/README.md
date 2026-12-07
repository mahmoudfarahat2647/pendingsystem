# Archive Expired Warranties Maintenance API Route

## Overview
Provides a cron-authenticated endpoint that triggers archiving of expired warranty orders.

## Interface
- `GET(req: NextRequest)`: Verifies `Authorization: Bearer <token>` against `env.CRON_SECRET`, runs `warrantyMaintenanceService.archiveExpiredWarranties()`, and returns `{ ok: true, ...result }` (`200`), `401`, or `{ ok: false, error }` (`500`) (`[route.ts:GET]`).

## Invariants
- Access requires an `Authorization: Bearer <token>` header matching a non-empty `env.CRON_SECRET` (`[route.ts:GET]`).

## Side Effects
- Archives expired warranties in persistence via `warrantyMaintenanceService.archiveExpiredWarranties()` (`[route.ts:GET]`).
- Logs unhandled maintenance failures via `logger.error` (`[route.ts:GET]`).

## Verification
- Run: `pnpm test`
