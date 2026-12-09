# Archive Route (`src/app/(app)/archive`)

## Overview
Authenticated App Router route for reviewing archived part lines, editing allowed grid fields, printing/exporting CSVs, rebooking visits, sending reorders back to Orders, restoring rows to Main Sheet, and permanently deleting archived records via draft-session commands.

## Interface
- `[layout.tsx:metadata]` — Next.js `Metadata` defining title `"Archive | Pending.Sys"`, description, and canonical `/archive`.
- `[layout.tsx:ArchiveLayout]` — Pass-through route layout component rendering `{children}`.
- `[page.tsx:ArchivePage]` — Client page rendering `InfoLabel`, `ArchiveToolbar`, `DynamicDataGrid` (`gridStateKey="archive"`, `stage="archive"`), `RowModals`, `ReorderReasonDialog`, `BookingCalendarModal`, `ConfirmDialog`, and `MoveToMainConfirmDialog`.
- `[useArchiveModals.ts:useArchiveModals]` — State hook managing open/close and input state for reorder (`isReorderModalOpen`, `reorderReason`), booking (`isBookingModalOpen`), delete (`showDeleteConfirm`), and move-to-main (`showMoveToMainConfirm`) dialogs.
- `[useArchivePageActions.ts:useArchivePageActions]` — Action hook returning `handleUpdateOrder`, `handleSendToArchive`, `handleConfirmBooking`, `handleConfirmReorder`, `handleConfirmMoveToMain`, `handleUpdatePartStatus`, and `handleConfirmDelete`.

## Invariants
- `[page.tsx:ArchivePage]` — Derives `effectiveData` from `draftWorkingRows || archiveRowData`, synchronizes `selectedRows` via `useSelectedRowsSync("archive", effectiveData, selectedRows, setSelectedRows)`, and enforces `readOnly={!gridEditPermission || draftSaving}`.
- `[page.tsx:ArchivePage]` — `onCellValueChanged` skips `rDate` updates when blank or invalid (`Number.isNaN(Date.parse(v))`) and skips updates when `colDef.field === "status"` or `newValue === oldValue`.
- `[useArchivePageActions.ts:useArchivePageActions]` — `handleConfirmReorder` rejects blank/whitespace reasons before queuing `buildReorderCommands`; `handleConfirmMoveToMain` and `handleUpdatePartStatus` no-op when `selectedRows.length === 0`.
- `[useArchivePageActions.ts:useArchivePageActions]` — All mutations are dispatched exclusively through `applyCommand` in the active draft session.

## Side Effects
- `[page.tsx:ArchivePage]` — Subscribes to `useOrdersQuery("archive")` and `useDraftSession("archive")`; invokes `checkNotifications()` whenever `archiveRowData` updates; exports CSV via `exportGridCsv(gridApi)` (selected rows if any, else filtered rows); toggles horizontal/vertical overflow on `onContextMenu`.
- `[useArchivePageActions.ts:useArchivePageActions]` — Queues `patchRow`, `deleteRows`, and stage-transition commands (`buildSendToArchiveCommands`, `buildBookingCommands`, `buildReorderCommands`, `buildMoveToMainCommands`) via `applyCommand`, clears `selectedRows`, and emits `sonner` `toast.success` / `toast.error` notifications.

## Verification
- Run: `pnpm test`
