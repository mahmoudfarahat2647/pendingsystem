# Report Settings API Route

## Overview
Provides protected endpoints to retrieve or update the singleton backup and report configuration.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET(req: NextRequest)`: Authenticated handler returning singleton report settings via `getOrCreateReportSettings()` (`[route.ts:GET]`).
- `PATCH(req: NextRequest)`: Authenticated handler requiring top-level `id` and validating remaining fields with `ReportSettingsPatchSchema`, persisting via `patchReportSettings(id, parsed.data)` (`[route.ts:PATCH]`).

## Invariants
- Both `GET` and `PATCH` require an authenticated session with `session.user.id` (`[route.ts:GET]`, `[route.ts:PATCH]`).
- `PATCH` requires valid JSON containing a truthy `id` and remaining fields matching `ReportSettingsPatchSchema` (`[route.ts:PATCH]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Reads or creates the singleton `report_settings` record via `getOrCreateReportSettings()` (`[route.ts:GET]`).
- Updates `report_settings` via `patchReportSettings()` (`[route.ts:PATCH]`).
- Logs errors via `logger.error` (`[route.ts:GET]`, `[route.ts:PATCH]`).

## Verification
- Run: `pnpm test`
