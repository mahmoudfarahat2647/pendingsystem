# Main Sheet Route (`src/app/(app)/main-sheet`)

## Overview
Authenticated App Router route for managing committed inventory lines on the Main Sheet, guarded by an auto-locking 5-minute edit lock, status quick-filtering, release-gated Call List routing, VIN arrival auto-move, and downstream Booking/Freeze/Archive/Reorder workflows.

## Interface
- `[layout.tsx:metadata]` — Next.js `Metadata` defining title `"Main Sheet | Pending.Sys"`, description, and canonical `/main-sheet`.
- `[layout.tsx:MainSheetLayout]` — Pass-through route layout component rendering `{children}`.
- `[page.tsx:MainSheetPage]` — Client page rendering `InfoLabel`, auto-lock countdown banner, `MainSheetToolbar`, `DynamicDataGrid` (`gridStateKey="main-sheet"`, `stage="main"`), dynamically loaded `BookingCalendarModal` and `RowModals`, `ReorderReasonDialog`, and `ConfirmDialog`.
- `[useMainSheetModals.ts:useMainSheetModals]` — State hook managing open/close and `reorderReason` state for reorder (`isReorderModalOpen`), booking (`isBookingModalOpen`), and delete (`showDeleteConfirm`) dialogs.
- `[useMainSheetPageActions.ts:useMainSheetPageActions]` — Action hook returning `handleUpdateOrder`, `handleSendToArchive`, `handleSendToFreeze`, `handleConfirmBooking`, `handleConfirmReorder`, `handleUpdatePartStatus`, `handleSendToCallList`, and `handleConfirmDelete`.

## Invariants
- `[page.tsx:MainSheetPage]` — Starts locked (`isSheetLocked = true`); unlocking starts a 300-second countdown that automatically re-locks the sheet when `timeLeft <= 1`; grid editing is disabled whenever `!gridEditPermission || isSheetLocked || draftSaving`.
- `[page.tsx:MainSheetPage]` — Filters `effectiveRowData` (`draftWorkingRows || rowData`) by `activeFilter` (`row.status === activeFilter`) and syncs `selectedRows` against `filteredRowData` via `useSelectedRowsSync`.
- `[useMainSheetPageActions.ts:useMainSheetPageActions]` — `handleSendToFreeze` and `handleConfirmReorder` require a non-whitespace `reason`; `handleSendToCallList` requires `selectedRows.length > 0` and awaits `requestCallRelease({ rows: selectedRows, automatic: false })`.
- `[useMainSheetPageActions.ts:useMainSheetPageActions]` — `handleUpdatePartStatus` evaluates each unique VIN with `getVinAutoMoveIds` (checking `effectiveRows` and `freezeRows`) and, when triggered, awaits `requestCallRelease({ rows: vinRows, automatic: true })` before queuing `moveRows` (`destinationStage: "call"`, `guardFrozenVins: true`).

## Side Effects
- `[page.tsx:MainSheetPage]` — Subscribes to `useOrdersQuery("main")`, `useOrdersQuery("freeze")`, and `useDraftSession("main")`; triggers `checkNotifications()` on `rowData` changes; runs a 1-second `setInterval` while unlocked (logging failures with `logger.error` and showing an auto-lock `toast.info`); exports CSV via `exportGridCsv(gridApi)` (selected rows if any, else filtered rows), prints order documents via `filterPrintableRows` and `printOrderDocument`, prints reservation labels via `printReservationLabels`, and toggles scroll direction on `onContextMenu`.
- `[useMainSheetPageActions.ts:useMainSheetPageActions]` — Awaits `requestCallRelease`, queues `patchRow`, `moveRows`, `deleteRows`, and transition builder commands via `applyCommand`, clears `selectedRows`, and emits `sonner` toasts.

## Verification
- Run: `pnpm test`
