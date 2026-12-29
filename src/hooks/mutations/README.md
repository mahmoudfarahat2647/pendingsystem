# Mutation Hooks

## Overview
Standalone React Query mutation hooks for application-wide configuration under `src/hooks/mutations`. Currently provides optimistic updates for singleton `AppSettings`.

## Interface
- `useUpdateAppSettingsMutation()` `[useUpdateAppSettingsMutation.ts:useUpdateAppSettingsMutation]`: Returns a React Query mutation accepting one `OptionListEdit` (add or remove a single option) and persisting via `appSettingsService.updateAppSettings`.

## Invariants
- Single-option edits: the mutation sends the option to add or remove, never the resulting list, because the cached list can be out of date. The optimistic cache update uses the same `applyOptionListEdit` (`@/domain/app-settings/optionList`) as the server, so protected repair systems can never be removed.
- Cache consistency: optimistic updates target `APP_SETTINGS_QUERY_KEY` (`["app_settings"]`) and restore the prior snapshot if the mutation fails.

## Side Effects
- Cancels in-flight `APP_SETTINGS_QUERY_KEY` queries and optimistically writes the merged `AppSettings` into React Query cache in `onMutate` `[useUpdateAppSettingsMutation.ts:useUpdateAppSettingsMutation]`.
- Persists `AppSettings` changes remotely via `appSettingsService.updateAppSettings`.
- Rolls back React Query cache on error, writes the returned server record on success, and invalidates `APP_SETTINGS_QUERY_KEY` on settle.

## Verification
- Run: `pnpm test`
