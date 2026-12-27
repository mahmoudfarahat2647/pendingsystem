# Freeze Route (`src/app/(app)/freeze`)

## Overview
Authenticated App Router route for reviewing frozen order lines, editing permitted fields, deleting selected rows, and unfreezing selected rows back to their origin or a chosen target stage with release-gate verification when moving to Call List.

## Interface
- `[layout.tsx:metadata]` — Next.js `Metadata` defining title `"Freeze | Pending.Sys"`, description `"Review frozen orders and lines."`, and canonical `/freeze`.
- `[layout.tsx:FreezeLayout]` — Pass-through route layout component rendering `{children}`.
- `[page.tsx:FreezePage]` — Client page rendering `InfoLabel`, `FreezeToolbar`, `DynamicDataGrid` (`gridStateKey="freeze"`, `stage="freeze"`), `RowModals`, `UnfreezeMoveDialog`, and the delete `ConfirmDialog`.
- `[useFreezePageActions.ts:useFreezePageActions]` — Action hook returning `handleUpdateOrder`, `handleConfirmUnfreeze`, and `handleConfirmDelete`.

## Invariants
- `[page.tsx:FreezePage]` — Derives `effectiveData` from `draftWorkingRows || freezeRowData`, syncs `selectedRows` via `useSelectedRowsSync("freeze", effectiveData, selectedRows, setSelectedRows)`, and sets `readOnly={!gridEditPermission || draftSaving}`.
- `[page.tsx:FreezePage]` — `moveDefaultStage` picks the first selected row's `previousStage` that satisfies `isOrderStage(row.previousStage) && row.previousStage !== "freeze"`, defaulting to `"main"`; `moveOrigin` classifies selected origins as `"none"`, `"mixed"`, `"single"`, or `"partial"`.
- `[useFreezePageActions.ts:useFreezePageActions]` — `handleConfirmUnfreeze` requires `selectedRows.length > 0`; when `destinationStage === "call"`, it gates rows through `requestCallRelease({ rows: selectedRows, automatic: false })`, aborts if `approvedRows.length === 0`, and attaches `buildReleaseAuthorization` to `buildUnfreezeCommands` for rows with qualifying chassis (`getQualifyingChassis`).

## Side Effects
- `[page.tsx:FreezePage]` — Subscribes to `useOrdersQuery("freeze")` and `useDraftSession("freeze")`; invokes `checkNotifications()` on `freezeRowData` updates; exports CSV via `exportGridCsv(gridApi)` (selected rows if any, else filtered rows); toggles scroll direction on `onContextMenu`.
- `[useFreezePageActions.ts:useFreezePageActions]` — Awaits `requestCallRelease` when unfreezing to `"call"`, queues `patchRow`, unfreeze, and `deleteRows` commands via `applyCommand`, clears `selectedRows`, and displays `sonner` toasts.

## Verification
- Run: `pnpm test`
