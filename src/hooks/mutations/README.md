# Mutation Hooks

## Overview
Standalone React Query mutation hooks for application-wide configuration under `src/hooks/mutations`. Currently provides optimistic updates for singleton `AppSettings`.

## Interface
- `useUpdateAppSettingsMutation()` `[useUpdateAppSettingsMutation.ts:useUpdateAppSettingsMutation]`: Returns a React Query mutation accepting `Partial<AppSettings>` and persisting via `appSettingsService.updateAppSettings`.

## Invariants
- Protected repair systems invariant: when `patch.repairSystems` is provided to `useUpdateAppSettingsMutation` `[useUpdateAppSettingsMutation.ts:useUpdateAppSettingsMutation]`, any missing entries from `PROTECTED_REPAIR_SYSTEMS` (`@/store/slices/uiSlice`) are automatically appended before calling `appSettingsService.updateAppSettings`, ensuring protected repair systems can never be removed.
- Cache consistency: optimistic updates target `APP_SETTINGS_QUERY_KEY` (`["app_settings"]`) and restore the prior snapshot if the mutation fails.

## Side Effects
- Cancels in-flight `APP_SETTINGS_QUERY_KEY` queries and optimistically writes the merged `AppSettings` into React Query cache in `onMutate` `[useUpdateAppSettingsMutation.ts:useUpdateAppSettingsMutation]`.
- Persists `AppSettings` changes remotely via `appSettingsService.updateAppSettings`.
- Rolls back React Query cache on error, writes the returned server record on success, and invalidates `APP_SETTINGS_QUERY_KEY` on settle.

## Verification
- Run: `pnpm test`
