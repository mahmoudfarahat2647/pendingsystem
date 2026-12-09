# Orders Route (`src/app/(app)/orders`)

## Overview
Authenticated App Router route for creating, editing, validating, printing, exporting, and staging incoming part orders before committing them to Main Sheet or routing them directly to Call List, Booking, Freeze, or Archive.

## Interface
- `[layout.tsx:metadata]` — Next.js `Metadata` defining title `"Orders | Pending.Sys"`, description, and canonical `/orders`.
- `[layout.tsx:OrdersLayout]` — Pass-through route layout component rendering `{children}`.
- `[page.tsx:OrdersPage]` — Client page rendering `InfoLabel`, `OrdersToolbar`, `DynamicDataGrid` (`gridStateKey="orders"`, `stage="orders"`), `OrderFormErrorBoundary` + dynamically loaded `OrderFormModal`, `RowModals`, `EditAttachmentModal`, `BookingCalendarModal`, and `ConfirmDialog` instances for delete and commit.
- `[useOrdersPageHandlers.ts:useOrdersPageHandlers]` — Hook managing `orders` and `freeze` queries, `useDraftSession("orders")`, UI modal/filter states, and order create/edit/commit/booking/call-list/bulk-edit/export/print handlers.

## Invariants
- `[page.tsx:OrdersPage]` — `handleOpenForm(true)` rejects multi-VIN selection via `hasMixedVinSelection(selectedRows)`; commit confirmation requires typing `"yes"` (`requireTypeToConfirm="yes"`).
- `[page.tsx:OrdersPage]` — Inline `status` edits in `onCellValueChanged` patch the row and check `getVinAutoMoveIds` against `ordersRowData` and `freezeData`, gating auto-move to `"call"` through `requestCallRelease({ rows: vinRows, automatic: true })` with `guardFrozenVins: true`.
- `[useOrdersPageHandlers.ts:useOrdersPageHandlers]` — `handleSaveOrder` computes warranty dates (`startWarranty`, `endWarranty`, `remainTime`) only when `formData.repairSystem === "ضمان"`, normalizes mileage (`normalizeMileageAsNumber` / `normalizeMileage`), assigns `temp-${crypto.randomUUID()}` IDs on creation, and batches multi-part edits into a single `"composite"` command.
- `[useOrdersPageHandlers.ts:useOrdersPageHandlers]` — `handleConfirmBooking` and `handleSendToCallList` block rows missing `partNumber` or `description`; `handleConfirmCommit` relies on `applyCommand` Beast Mode validation and clears `selectedRows` only when `applyCommand` returns `true`.

## Side Effects
- `[useOrdersPageHandlers.ts:useOrdersPageHandlers]` — Subscribes to `useOrdersQuery("orders")`, `useOrdersQuery("freeze")`, and `useDraftSession("orders")`; triggers `checkNotifications()` on `effectiveOrdersData` updates; syncs `selectedRows` via `useSelectedRowsSync`.
- `[useOrdersPageHandlers.ts:useOrdersPageHandlers]` — Executes `applyCommand`, `requestCallRelease`, `exportToLogisticsXLSX`, `printOrderDocument`, `printReservationLabels`, `logger.error`, and `sonner` toasts; `[page.tsx:OrdersPage]` also exports CSV via `exportGridCsv(gridApi)` (selected rows if any, else filtered rows) and toggles scroll direction on `onContextMenu`.

## Verification
- Run: `pnpm test`
