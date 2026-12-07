# React Hooks

## Overview
Application-level React hooks under `src/hooks` orchestrating draft sessions, Supabase realtime cache synchronization, automatic VIN stage progression, warranty/follow-up maintenance, AG Grid state/selection helpers, row action modals, authentication session status, theme/i18n state, and React Query data access.

## Interface
- `useDraftSession(stage?)` `[useDraftSession.tsx:useDraftSession]`: Binds Zustand `draftSession` state/commands (`applyCommand`, `undoDraft`, `redoDraft`, `saveDraft`, `discardDraft`, `skipFailedCommand`, `workingRows`) to React Query persistence mutations and local recovery snapshots.
- `useOrdersRealtimeSync(showOrdersNotifications?)` `[useOrdersRealtimeSync.ts:useOrdersRealtimeSync]`: Subscribes to Supabase `orders` table `INSERT`/`UPDATE`/`DELETE` events and invalidates React Query caches (or defers invalidation during active drafts).
- `useAutoMoveVins()` `[useAutoMoveVins.ts:useAutoMoveVins]`: Debounced watcher on `"main"` and `"freeze"` orders that moves fully arrived, non-frozen VIN groups to `"call"` through the release gate.
- `useReleaseGate()`, `ReleaseGateContext`, `ReleaseGateApi`, `ReleaseGateRequest`, `ReleaseGateResult` `[useReleaseGate.ts:useReleaseGate]`: Context hook providing chassis-level Call List release confirmation (`requestCallRelease`, `clearFollowUpsForVins`) with a passthrough default.
- `useWarrantyExpiryMaintenance()` `[useWarrantyExpiryMaintenance.ts:useWarrantyExpiryMaintenance]` & `getExpiredWarrantyVinGroups(rows)` `[useWarrantyExpiryMaintenance.ts:getExpiredWarrantyVinGroups]`: Hourly, draft-aware background sweep that auto-archives expired warranty VIN groups.
- `useReleaseFollowUpMaintenance()` `[useReleaseFollowUpMaintenance.ts:useReleaseFollowUpMaintenance]`: Hourly background sweep clearing release follow-ups for VINs that no longer satisfy the release rule.
- `useRowModals(onUpdate, onArchive?, onFreeze?)` `[useRowModals.ts:useRowModals]`, `resolveRowStage(row)` `[useRowModals.ts:resolveRowStage]`, `RowModalType` `[useRowModals.ts:RowModalType]`: Local modal state and save handlers for `"note"`, `"reminder"`, `"attachment"`, `"archive"`, and `"freeze"` actions.
- `useColumnLayoutTracker(gridKey)` `[useColumnLayoutTracker.ts:useColumnLayoutTracker]`: Tracks dirty grid layouts and saves/resets grid state across `useAppStore` and `useLiveGridStore`.
- `usePendingSearchSelection(stage, gridApiRef, rowData)` `[usePendingSearchSelection.ts:usePendingSearchSelection]`: Applies cross-stage search navigation selections to AG Grid rows with retry and 8-second timeout.
- `useSelectedRowsSync(stage, rowData, _selectedRows, setSelectedRows)` `[useSelectedRowsSync.ts:useSelectedRowsSync]`: Synchronizes selected row objects with updated `rowData` while pausing pruning during active bulk mutations.
- `useCopyForEmailRows(selectedRows, gridApi?)` `[useCopyForEmailRows.ts:useCopyForEmailRows]`, `getCopyForEmailRows(selectedRows, gridApi?)` `[useCopyForEmailRows.ts:getCopyForEmailRows]`, `toEmailTableRow(row)` `[useCopyForEmailRows.ts:toEmailTableRow]`, `EMPTY_SELECTED_ROWS` `[useCopyForEmailRows.ts:EMPTY_SELECTED_ROWS]`: Projects selected AG Grid rows (in filtered/sorted order when `gridApi` is active) into `EmailTableRow[]`.
- `useSelectAllByVin(selectedRows, gridApi)` `[useSelectAllByVin.ts:useSelectAllByVin]`: Selects all grid rows sharing the single VIN of the current selection.
- `useCollapsedCallGroups(groups)` `[useCollapsedCallGroups.ts:useCollapsedCallGroups]` & `COLLAPSED_CALL_GROUPS_STORAGE_KEY` `[useCollapsedCallGroups.ts:COLLAPSED_CALL_GROUPS_STORAGE_KEY]`: Hydration-safe Call List group collapse state persisted in `localStorage`.
- `useRecentSearches()` `[useRecentSearches.ts:useRecentSearches]`: Manages up to 8 persisted search history terms (`length >= 2`).
- `useSessionStatus()` `[useSessionStatus.ts:useSessionStatus]`: Tracks Better Auth session expiry (`"active"`, `"expiringSoon"`, `"expired"`, `"absent"`).
- `useStorageStats()` `[useStorageStats.ts:useStorageStats]`: Fetches `/api/storage-stats` under React Query key `["storage-stats"]`.
- `useT()` `[useT.ts:useT]`, `Language`, `TranslationKey`, `TranslationParams` `[useT.ts:Language]`: Bound i18n translator (`t`, `lang`, `dir`, `scopeProps`).
- `useTheme()` `[useTheme.ts:useTheme]` & `getCurrentTheme()` `[useTheme.ts:getCurrentTheme]`: `useSyncExternalStore` theme state synchronized with `localStorage` and `<html>` classes.
- `useTodayKey()` `[useTodayKey.ts:useTodayKey]` & `useTodayBookingCount()` `[useTodayBookingCount.ts:useTodayBookingCount]`: Hydration-safe local date tracking (`YYYY-MM-DD`) and passive count of vehicles booked for today from `NOTIFICATION_CANDIDATES_QUERY_KEY`.
- Child contracts:
  - [./mutations/README.md](./mutations/README.md) (`useUpdateAppSettingsMutation`)
  - [./queries/README.md](./queries/README.md) (React Query order/settings/call-group/template/todo/report hooks)

## Invariants
- `useDraftSession` `[useDraftSession.tsx:useDraftSession]` guards `saveDraft()` against concurrent/no-op saves when `dirty === false || saving`, validates Call List transitions against live `orderService.fetchMappedOrders(sourceStage)` and `releaseAuthorizationCoversRows`, clears release follow-ups only up to `saveCheckpoint?.nextIndex` (or full length on success), and discards `localStorage["pending-sys-draft-v1"]` snapshots that fail `DraftRecoverySnapshotSchema` or exceed `DRAFT_RECOVERY_MAX_AGE_MS`.
- `useOrdersRealtimeSync` `[useOrdersRealtimeSync.ts:useOrdersRealtimeSync]` never invalidates order caches while `draftSession.isActive` is `true`, deferring stage invalidations until `isDraftActive` transitions back to `false`.
- `useAutoMoveVins` `[useAutoMoveVins.ts:useAutoMoveVins]` debounces by `AUTO_MOVE_DEBOUNCE_MS`, requires every row in a VIN group to have status `"arrived"` and pass `!isVinBlockedByFreeze(...)` plus `requestCallRelease({ rows, automatic: true })`, and guards re-entry with `isProcessingRef`.
- `useWarrantyExpiryMaintenance` `[useWarrantyExpiryMaintenance.ts:useWarrantyExpiryMaintenance]` and `useReleaseFollowUpMaintenance` `[useReleaseFollowUpMaintenance.ts:useReleaseFollowUpMaintenance]` enforce a `60 * 60 * 1000` ms rate limit; `useWarrantyExpiryMaintenance` also aborts when `draftSession.dirty` is `true` and serializes per-VIN archiving under `inFlightVinsRef`.
- `useCollapsedCallGroups` `[useCollapsedCallGroups.ts:useCollapsedCallGroups]`, `useTodayKey` `[useTodayKey.ts:useTodayKey]`, and `useTodayBookingCount` `[useTodayBookingCount.ts:useTodayBookingCount]` defer reading browser-local storage/dates until post-mount effects to prevent SSR hydration mismatches; `useTodayBookingCount` does not register its own `refetchInterval` so notification polling is not duplicated.
- `useTheme` `[useTheme.ts:useTheme]` maintains an in-memory `unsavedTheme` fallback when storage writes fail and skips mutating `<html>` classes on `isAlwaysDarkPath` routes.
- `useSelectedRowsSync` `[useSelectedRowsSync.ts:useSelectedRowsSync]` preserves selection items missing from `rowData` while `["bulk-update-stage", stage]` or `["bulk-delete-orders", stage]` mutations are in flight.
- `useCopyForEmailRows` `[useCopyForEmailRows.ts:useCopyForEmailRows]` excludes synthetic header rows carrying `"__callGroupHeader"` and respects `gridApi.isDestroyed()`.

## Side Effects
- `localStorage` persistence: `pending-sys-draft-v1` in `useDraftSession` `[useDraftSession.tsx:useDraftSession]`, `COLLAPSED_CALL_GROUPS_STORAGE_KEY` in `useCollapsedCallGroups` `[useCollapsedCallGroups.ts:COLLAPSED_CALL_GROUPS_STORAGE_KEY]`, `pending-sys-recent-searches` in `useRecentSearches` `[useRecentSearches.ts:useRecentSearches]`, and `THEME_KEY` + `<html>` class mutations in `useTheme` `[useTheme.ts:useTheme]`.
- Network & realtime subscriptions: Supabase channel `"orders-realtime-sync"` in `useOrdersRealtimeSync` `[useOrdersRealtimeSync.ts:useOrdersRealtimeSync]`, `fetch("/api/storage-stats")` in `useStorageStats` `[useStorageStats.ts:useStorageStats]`, `authClient.useSession()` polling in `useSessionStatus` `[useSessionStatus.ts:useSessionStatus]`, and `orderService`/`releaseFollowUpService` calls in `useDraftSession`, `useAutoMoveVins`, `useWarrantyExpiryMaintenance`, and `useReleaseFollowUpMaintenance`.
- Window/DOM & navigation effects: `window.location.reload()` in `useColumnLayoutTracker` (`resetLayout`) `[useColumnLayoutTracker.ts:useColumnLayoutTracker]`, `window.dispatchEvent(new Event("check-notifications"))` in `useRowModals` (`saveReminder`) `[useRowModals.ts:useRowModals]`, and timers/event listeners (`storage`, `visibilitychange`, `focus`, AG Grid events) across hooks.
- Toast notifications via `sonner` in `useAutoMoveVins`, `useColumnLayoutTracker`, `useDraftSession`, `useOrdersRealtimeSync`, and `useRowModals`.

## Verification
- Run: `pnpm test`
