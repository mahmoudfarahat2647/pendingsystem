# Reports Query Hooks

## Overview
React Query and derived-analytics hooks for operational reporting and backup report configuration under `src/hooks/queries/reports`. Provides memoized lost-sales aggregation over the `"main"` order stage and CRUD/trigger mutations for persisted `ReportSettings`.

## Interface
- `useLostSalesReport(filters: LostSalesFilters)` `[useLostSalesReport.ts:useLostSalesReport]`: Derives `{ report, availableCompanies, isLoading, isError }` from `useOrdersQuery("main")` using `computeLostSalesReport`.
- `useReportSettingsQuery()` `[useReportSettingsQuery.ts:useReportSettingsQuery]`: Fetches `ReportSettings` via `reportSettingsService.getReportSettings` under query key `["report-settings"]`.
- `useUpdateReportSettingsMutation()` `[useReportSettingsQuery.ts:useUpdateReportSettingsMutation]`: Mutation accepting `Partial<ReportSettings>` to update `reportSettingsService.updateReportSettings(currentSettings.id, settings)`.
- `useAddEmailRecipientMutation()` `[useReportSettingsQuery.ts:useAddEmailRecipientMutation]`: Appends an email string to `currentSettings.emails` and persists via `useUpdateReportSettingsMutation`.
- `useRemoveEmailRecipientMutation()` `[useReportSettingsQuery.ts:useRemoveEmailRecipientMutation]`: Removes a matching email string from `currentSettings.emails` and persists via `useUpdateReportSettingsMutation`.
- `useTriggerManualBackupMutation()` `[useReportSettingsQuery.ts:useTriggerManualBackupMutation]`: Triggers `reportSettingsService.triggerManualBackup`.

## Invariants
- `useLostSalesReport` `[useLostSalesReport.ts:useLostSalesReport]` returns `EMPTY_REPORT` `[useLostSalesReport.ts:EMPTY_REPORT]` while `isLoading` is `true`, and memoizes `computeLostSalesReport` specifically on `[data, filters.company, filters.period, isLoading]` (any new `LostSalesFilters` fields must be added to this dependency list).
- `availableCompanies` `[useLostSalesReport.ts:useLostSalesReport]` contains sorted, unique, non-empty `row.company` strings from `"main"` stage rows.
- `useUpdateReportSettingsMutation`, `useAddEmailRecipientMutation`, and `useRemoveEmailRecipientMutation` `[useReportSettingsQuery.ts:useUpdateReportSettingsMutation]` require `["report-settings"]` to already be populated in React Query cache; otherwise `mutationFn` throws `Error("Report settings not loaded")`.
- Report settings hooks use query key `REPORT_SETTINGS_QUERY_KEY` (`["report-settings"]`) `[useReportSettingsQuery.ts:REPORT_SETTINGS_QUERY_KEY]`.

## Side Effects
- `useLostSalesReport` `[useLostSalesReport.ts:useLostSalesReport]` subscribes to `useOrdersQuery("main")`, triggering network reads via `orderService`.
- `useReportSettingsQuery` `[useReportSettingsQuery.ts:useReportSettingsQuery]` reads remote report settings via `reportSettingsService.getReportSettings`.
- `useUpdateReportSettingsMutation` `[useReportSettingsQuery.ts:useUpdateReportSettingsMutation]` cancels in-flight `["report-settings"]` queries, optimistically mutates the React Query cache, writes via `reportSettingsService.updateReportSettings`, rolls back cache on error, writes server response on success, and invalidates `["report-settings"]` on settle.
- `useTriggerManualBackupMutation` `[useReportSettingsQuery.ts:useTriggerManualBackupMutation]` calls `reportSettingsService.triggerManualBackup` (server backup dispatch) and invalidates `["report-settings"]` on success.

## Verification
- Run: `pnpm test`
