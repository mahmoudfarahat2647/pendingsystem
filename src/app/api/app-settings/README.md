# App Settings API Route

## Overview
Provides the protected HTTP endpoint for updating application-wide settings (models, repair systems, and requesters).

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `PATCH(req: NextRequest)`: Authenticated handler that validates JSON input against `AppSettingsEditSchema` and persists updates via `updateAppSettings`, returning `200`, `400`, `401`, or `500` (`[route.ts:PATCH]`).

## Invariants
- Requests must carry a valid Better Auth session with `session.user.id` or receive `401 Unauthorized` (`[route.ts:PATCH]`).
- Request payloads must satisfy `AppSettingsEditSchema` before invoking `updateAppSettings` (`[route.ts:PATCH]`).
- A request adds or removes one option. Whole-list payloads are rejected with `400`, and so is an addition to a full list (`OptionListFullError`) (`[route.ts:PATCH]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Persists mutated application settings through `updateAppSettings` (`[route.ts:PATCH]`).
- Logs unexpected errors with `logger.error` (`[route.ts:PATCH]`).

## Verification
- Run: `pnpm test`
