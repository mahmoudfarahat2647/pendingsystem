# Report Settings Services

## Overview
Provides the server-side singleton repository and browser-side HTTP client for reading/updating backup report configuration (`report_settings`) and triggering manual GitHub backup runs.

## Interface
- `[reportSettingsRepository.ts:getOrCreateReportSettings]` — Ensures the `report_settings` singleton row exists and returns it.
- `[reportSettingsRepository.ts:patchReportSettings]` — Updates `report_settings` fields for a given `id` and returns the updated row.
- `[reportSettingsService.ts:reportSettingsService]` — Browser client object `{ getReportSettings, updateReportSettings, triggerManualBackup }` targeting `/api/report-settings` and `/api/trigger-backup`.

## Invariants
- `[reportSettingsRepository.ts:getOrCreateReportSettings]` — Ensures a singleton row exists (`onConflict: "singleton", ignoreDuplicates: true`) with defaults `{ emails: [], frequency: "Weekly", is_enabled: false }` before reading.
- `[reportSettingsRepository.ts:getOrCreateReportSettings]`, `[reportSettingsRepository.ts:patchReportSettings]` — Supabase errors throw via `handleSupabaseError`, and missing rows throw `ServiceError("NOT_FOUND", "Report settings not found")`.
- `[reportSettingsService.ts:reportSettingsService]` — Non-OK HTTP responses throw `Error` with the server-provided `error` or `ApiResponse` message.

## Side Effects
- `[reportSettingsRepository.ts:getOrCreateReportSettings]`, `[reportSettingsRepository.ts:patchReportSettings]` — Uses `createServiceClient()` to upsert, select, and update rows in `report_settings`.
- `[reportSettingsService.ts:reportSettingsService]` — Issues browser `fetch` calls (`GET`/`PATCH` `/api/report-settings`, `POST /api/trigger-backup`).

## Verification
- Run: `pnpm test`
