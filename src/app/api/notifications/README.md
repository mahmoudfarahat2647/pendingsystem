# Notifications API Route

## Overview
Provides a protected endpoint returning due reminder notification candidates for the authenticated user session.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET(req: NextRequest)`: Authenticated handler returning `{ candidates }` from `createNotificationCandidatesRepository().getDueNotificationCandidates()` (`200`), `401`, or `500` (`[route.ts:GET]`).

## Invariants
- Requests must carry a valid Better Auth session with `session.user.id` or receive `401 Unauthorized` (`[route.ts:GET]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Reads due notification candidates via `createNotificationCandidatesRepository().getDueNotificationCandidates()` (`[route.ts:GET]`).
- Logs query errors via `logger.error` (`[route.ts:GET]`).

## Verification
- Run: `pnpm test`
