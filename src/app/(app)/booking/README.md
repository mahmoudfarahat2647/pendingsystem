# Booking Route (`src/app/(app)/booking`)

## Overview
Authenticated App Router route for managing scheduled customer bookings, rebooking dates, printing reservation labels, updating part statuses, and routing rows back to Orders, Main Sheet, Freeze, or Archive.

## Interface
- `[layout.tsx:metadata]` — Next.js `Metadata` defining title `"Booking | Pending.Sys"`, description, and canonical `/booking`.
- `[layout.tsx:BookingLayout]` — Pass-through route layout component rendering `{children}`.
- `[page.tsx:BookingPage]` — Client page rendering `InfoLabel`, `BookingToolbar`, `DynamicDataGrid` (`gridStateKey="booking"`, `stage="booking"`), `ReorderReasonDialog`, `BookingCalendarModal`, `RowModals`, `ConfirmDialog`, and `MoveToMainConfirmDialog`.
- `[useBookingModals.ts:useBookingModals]` — State hook managing dialog open states and `reorderReason` for reorder (`isReorderModalOpen`), rebooking (`isRebookingModalOpen`), delete (`showDeleteConfirm`), and move-to-main (`showMoveToMainConfirm`).
- `[useBookingPageActions.ts:useBookingPageActions]` — Action hook returning `handleUpdateOrder`, `handleSendToArchive`, `handleSendToFreeze`, `handleConfirmReorder`, `handleConfirmRebooking`, `handleConfirmMoveToMain`, `handleUpdatePartStatus`, and `handleConfirmDelete`.

## Invariants
- `[page.tsx:BookingPage]` — Uses `draftWorkingRows || bookingRowData` as `effectiveBookingData`, keeps `selectedRows` synced via `useSelectedRowsSync("booking", effectiveBookingData, selectedRows, setSelectedRows)`, computes `hasMixedVins` via `hasMixedVinSelection(selectedRows)`, and sets `readOnly={!gridEditPermission || draftSaving}`.
- `[page.tsx:BookingPage]` — Applies the `"rebooked-from-archive-row"` CSS rule when `params.data?.rebookedFromArchive === true`; ignores blank/unparseable `rDate` edits and `status` cell edits in `onCellValueChanged`.
- `[useBookingPageActions.ts:useBookingPageActions]` — `handleSendToFreeze` and `handleConfirmReorder` require a non-whitespace `reason`; `handleConfirmRebooking`, `handleConfirmMoveToMain`, and `handleUpdatePartStatus` no-op when `selectedRows.length === 0`.

## Side Effects
- `[page.tsx:BookingPage]` — Subscribes to `useOrdersQuery("booking")` and `useDraftSession("booking")`; triggers `checkNotifications()` on `bookingRowData` updates; consumes `pendingVinSelection` from `useAppStore` via `trySelectRowsByVin` and clears it with `setPendingVinSelection(null)` when matched.
- `[page.tsx:BookingPage]` — Exports CSV via `exportGridCsv(gridApi)` (selected rows if any, else filtered rows), prints reservation labels via `printReservationLabels(reservedRows)`, and toggles scroll direction on `onContextMenu`.
- `[useBookingPageActions.ts:useBookingPageActions]` — Dispatches `patchRow`, `deleteRows`, and transition commands (`buildSendToArchiveCommands`, `buildSendToFreezeCommands`, `buildReorderCommands`, `buildRebookingCommands`, `buildMoveToMainCommands`) via `applyCommand`, clears `selectedRows`, and emits `sonner` toasts.

## Verification
- Run: `pnpm test`
