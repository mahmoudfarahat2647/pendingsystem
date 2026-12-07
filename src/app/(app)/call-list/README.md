# Call List Route (`src/app/(app)/call-list`)

## Overview
Authenticated App Router route for coordinating customer call queues, organizing rows into customizable customer call groups (including drag-and-drop and collapse/expand state), filtering by repair system, and routing confirmed items to Booking, Freeze, Archive, Main Sheet, or Reorder.

## Interface
- `[layout.tsx:metadata]` — Next.js `Metadata` defining title `"Call List | Pending.Sys"`, description, and canonical `/call-list`.
- `[layout.tsx:CallListLayout]` — Pass-through route layout component rendering `{children}`.
- `[page.tsx:CallListPage]` — Client page rendering `InfoLabel`, `CallListToolbar`, `CallGroupHeaderProvider`, `DynamicDataGrid<CallListGridRow>` (`gridStateKey="call-list"`, `stage="call"`), `CallGroupEditDialog`, `ConfirmDialog` (group and row delete), `ReorderReasonDialog`, `BookingCalendarModal`, `RowModals`, and `MoveToMainConfirmDialog`.
- `[useCallListModals.ts:useCallListModals]` — State hook managing open/close and `reorderReason` state for reorder (`isReorderModalOpen`), booking (`isBookingModalOpen`), delete (`showDeleteConfirm`), and move-to-main (`showMoveToMainConfirm`) modals.
- `[useCallListPageActions.ts:useCallListPageActions]` — Action hook returning `handleUpdateOrder`, `handleSendToArchive`, `handleSendToFreeze`, `handleConfirmBooking`, `handleConfirmReorder`, `handleConfirmMoveToMain`, `handleUpdatePartStatus`, `handleMoveRowsToGroup`, `handleDelete`, and `handleConfirmDelete`.

## Invariants
- `[page.tsx:CallListPage]` — Filters `effectiveData` (`draftWorkingRows || callRowData`) by `selectedRepairSystems`, prunes stale selections when `repairSystemOptions` changes, and projects grouped rows (`projectCallListRows` -> `toCallListGridRows`) with non-data full-width group headers (`isCallGroupHeaderRow`, height `40`, `CallGroupHeaderRenderer`).
- `[page.tsx:CallListPage]` — Selection, cell-edit, and drag handlers ignore group header rows (`isCallGroupHeaderRow`); `handleRequestDeleteGroup` blocks group deletion when `draftDirty` is true and counts group references across both `effectiveData` and `freezeRowData` before requesting confirmation.
- `[page.tsx:CallListPage]` — Enforces `canEditCells = gridEditPermission && !draftSaving` and `canMoveRowsToGroup = !draftSaving`; collapsing a group deselects rows in that group from both AG Grid and `selectedRows`.
- `[useCallListPageActions.ts:useCallListPageActions]` — `handleMoveRowsToGroup` skips rows whose `(row.callGroupId ?? null) === targetGroupId` and batches multi-row moves into a `"composite"` command; `handleSendToFreeze` and `handleConfirmReorder` require a non-whitespace reason; `handleDelete` requires `selectedRows.length > 0`.

## Side Effects
- `[page.tsx:CallListPage]` — Subscribes to `useOrdersQuery("call")`, `useOrdersQuery("freeze")`, `useCallGroupsQuery()`, and `useDraftSession("call")`; invokes `checkNotifications()` on `callRowData` updates; auto-expands collapsed groups on `highlightedRowId` or `pendingSearchSelection` (`stage === "call"`) and executes deferred VIN selection via `trySelectRowsByVin`.
- `[page.tsx:CallListPage]` — Executes call-group CRUD mutations (`createCallGroupMutation.mutateAsync`, `updateCallGroupMutation.mutateAsync`, `deleteCallGroupMutation.mutateAsync`), exports group-free CSV via `exportCallListCsvWithoutGroups(gridApi)`, prints reservation labels via `printReservationLabels`, and toggles scroll direction on `onContextMenu`.
- `[useCallListPageActions.ts:useCallListPageActions]` — Applies draft commands via `applyCommand`, clears `selectedRows`, and displays `sonner` toasts.

## Verification
- Run: `pnpm test`
