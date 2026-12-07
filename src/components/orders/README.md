# orders

## Overview
Orders-stage UI components providing the Orders grid action toolbar, duplicate-order warning modal, error boundary wrapper, and the order creation/editing modal subsystem.

## Interface
- `[OrdersToolbar.tsx:OrdersToolbar]` — Action toolbar for the Orders stage grid, integrating column layout tracking (`useColumnLayoutTracker("orders")`), email copy formatting (`useCopyForEmailRows`), VIN selection helpers, status updates, stage transfers (`Archive`, `Freeze`, `Booking`, `Call List`, `Commit to Main Sheet`), and CRUD triggers.
- `[DuplicateOrderWarningModal.tsx:DuplicateOrderWarningModal]` — Localized warning dialog displaying conflicting `vin`, `partNumber`, and resolved stage name via `getStageDisplayName(location)`.
- `[OrderFormErrorBoundary.tsx:OrderFormErrorBoundary]` — React error boundary class component catching render errors in the order form with custom `fallback` support, in-place retry, and page reload actions.
- Subdirectories:
  - [form](./form/README.md) — `OrderFormModal`, form section components, types, and `useOrderForm` hooks.

## Invariants
- `[OrdersToolbar.tsx:OrdersToolbar]` disables the edit action whenever `selectedCount > 0 && hasMixedVinSelection(selectedRows)` (`isEditDisabled`), preventing multi-VIN batch edits.
- `[OrdersToolbar.tsx:OrdersToolbar]` disables all row-targeted actions (`onShareToLogistics`, `onBulkAttach`, `onUpdateStatus`, `onPrint`, `onReserve`, `onArchive`, `onFreeze`, `onBooking`, `onCallList`, `onCommit`, `onDelete`) when `selectedCount === 0`.
- `[DuplicateOrderWarningModal.tsx:DuplicateOrderWarningModal]` invokes `onClose` only when `Dialog` transitions to closed (`!isOpen`) or when the acknowledgment button is clicked.

## Side Effects
- `[OrdersToolbar.tsx:OrdersToolbar]` binds to grid column layout persistence via `useColumnLayoutTracker("orders")` (`saveLayout`, `saveAsDefault`, `resetLayout`) and reads `gridApi` through `useCopyForEmailRows`.
- `[OrderFormErrorBoundary.tsx:OrderFormErrorBoundary.componentDidCatch]` logs caught errors, `errorInfo`, and `errorInfo.componentStack` (when `typeof window !== "undefined"`) via `logger.error`; its `"Reload Page"` action calls `window.location.reload()`.

## Verification
- Run: `pnpm test`
