# Store Slices

## Overview
Zustand state slices composing `useAppStore`: draft-session command overlay (`draftSessionSlice` and command types), AG Grid layout persistence (`gridSlice`), automated notification synchronization (`notificationSlice`), UI preferences/permissions/sticky notes (`uiSlice`), and an empty legacy stub (`reportSettingsSlice`).

## Interface
- `[draftSessionCommands.ts:CreateRowsCommand]`, `[draftSessionCommands.ts:DeleteRowsCommand]`, `[draftSessionCommands.ts:MoveRowsCommand]`, `[draftSessionCommands.ts:AtomicCommand]`, `[draftSessionCommands.ts:DraftCommand]` — Discriminated union of local draft commands (`patchRow`, `createRows`, `deleteRows`, `moveRows`, `composite`).
- `[draftSessionCommands.ts:DraftSaveMutations]`, `[draftSessionCommands.ts:DraftSession]`, `[draftSessionCommands.ts:DraftRecoverySnapshot]`, `[draftSessionCommands.ts:ReleaseAuthorization]` — Persistence mutation interface, session state shape, recovery payload shape, and re-exported release authorization type.
- `[draftSessionSlice.ts:createDraftSessionSlice]` — Zustand slice creator implementing `_captureBaseline`, `_deriveWorkingRows`, `_persistRecovery`, `_clearRecovery`, `applyCommand`, `undoDraft`, `redoDraft`, `saveDraft`, `skipFailedCommand`, `discardDraft`, `restoreFromRecovery`, `getWorkingRows`, `clearSaveResult`, and `clearCommandError` (also re-exports command/state types).
- `[gridSlice.ts:createGridSlice]` — Zustand slice creator managing `gridStates`, `dirtyLayouts`, `positionDirtyLayouts`, `defaultLayouts`, and layout CRUD/dirty actions.
- `[notificationSlice.ts:createNotificationSlice]` — Zustand slice creator managing `notifications`, `dismissedManagedNotificationKeys`, `addNotification`, `markNotificationAsRead`, `removeNotification`, `restoreNotification`, `clearNotifications`, and `checkNotifications`.
- `[uiSlice.ts:PROTECTED_REPAIR_SYSTEMS]`, `[uiSlice.ts:defaultPartStatuses]`, `[uiSlice.ts:createUISlice]` — Protected repair-system list (`["ضمان"]`), default part-status definitions, and Zustand slice creator for search, language, row-jump/selection state, sticky notes, part/booking statuses, lock/permission flags, Beast Mode triggers, and active edit VIN tracking.
- `[reportSettingsSlice.ts:export {}]` — Intentionally empty stub left after migrating report settings to React Query.

## Invariants
- `[draftSessionSlice.ts:createDraftSessionSlice]` `applyCommand` lazily captures React Query baselines before mutating if `!state.draftSession.isActive`, enforces `BeastModeSchema`, `partNumber`/`description`, and `hasAttachment` on `orders` → `main` `moveRows`, requires a non-empty trimmed `freezeReason` on `*` → `freeze` `patchRow` transitions, and requires matching `releaseAuthorization` fingerprint and VIN coverage on `*` → `call` transitions.
- `[draftSessionSlice.ts:createDraftSessionSlice]` Undo history (`past`) is capped at 30 entries (`COMMAND_LIMIT`); `undoDraft` and `redoDraft` no-op while `saving` is `true` and clear `saveCheckpoint` and `saveBlockedIndex`.
- `[draftSessionSlice.ts:createDraftSessionSlice]` `saveDraft` preflight-checks release authorization against final derived working rows before executing `pendingCommands` sequentially, remaps `temp-` IDs to real persisted IDs via `idMap`, checkpoints after each command, and halts at `saveBlockedIndex` on failure for retry, `skipFailedCommand`, or `discardDraft`.
- `[draftSessionSlice.ts:createDraftSessionSlice]` `restoreFromRecovery` captures a fresh baseline, resets `past`/`future` to `[]`, and drops any stale `*` → `call` command whose `releaseAuthorization` no longer covers the current baseline rows.
- `[notificationSlice.ts:createNotificationSlice]` `checkNotifications` rebuilds managed notifications (`reminder`, `warranty`, `booking_followup`, `cntr_rdg_warning`, `release_followup`) from currently due items while preserving non-managed notifications and capping total `notifications` at 100; `dismissedManagedNotificationKeys` is pruned only when both due-candidate and release-follow-up caches are loaded.
- `[uiSlice.ts:createUISlice]` `removePartStatusDef` refuses to delete `"no_stats"`, `updatePartStatusDef` strips `color` changes for built-in IDs (`no_stats`, `hold`, `reserve`, `branch`, `arrive`), and `openVinSearch` ignores empty normalized VINs.

## Side Effects
- `[draftSessionSlice.ts:createDraftSessionSlice]` Reads/writes `localStorage["pending-sys-workspace-id"]` and `localStorage["pending-sys-draft-v1"]`, updates module-level `_derivedRowsCache` and `_nextDerivedRowsRevision`, invalidates React Query stage caches via `getOrdersQueryAdapter().invalidateStage`, logs via `logger`, and invokes async `DraftSaveMutations` (`saveOrder`, `bulkUpdateStage`, `bulkDelete`, `validateCallMove`).
- `[notificationSlice.ts:createNotificationSlice]` Reads React Query caches via `getOrdersQueryAdapter()`, generates IDs/ISO timestamps (`generateId`, `new Date().toISOString()`), and updates store state.
- `[gridSlice.ts:createGridSlice]`, `[uiSlice.ts:createUISlice]` Mutate Zustand store state (persisted selectively by parent `useAppStore`); `[uiSlice.ts:createUISlice]` generates sticky-note IDs and timestamps.

## Verification
- Run: `pnpm test`
