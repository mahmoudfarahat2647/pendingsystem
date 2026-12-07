# Trigger Backup API Route

## Overview
Provides a protected endpoint that dispatches the GitHub Actions backup workflow on demand.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `POST()`: Authenticated handler verifying `auth.api.getSession({ headers: await headers() })`, invoking `triggerGithubBackup()`, and returning standardized responses via `successResponse` / `errorResponse` (`[route.ts:POST]`).

## Invariants
- Requests must have a valid Better Auth session or receive `errorResponse("UNAUTHORIZED", "Unauthorized", 401)` (`[route.ts:POST]`).
- Error messages with `status >= 500` are masked as `"Internal server error"` in responses (`[route.ts:POST]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Triggers an external GitHub Actions workflow via `triggerGithubBackup()` (`[route.ts:POST]`).
- Logs failure details via `logger.error` (`[route.ts:POST]`).

## Verification
- Run: `pnpm test`
