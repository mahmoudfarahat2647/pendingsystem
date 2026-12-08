# main-sheet

## Overview
Toolbar component for the Main Sheet operational stage (`src/app/(app)/main-sheet`), exposing extraction, filtering, column layout persistence, status updates and quick status filters, reserve/print actions, stage transfers, VIN helpers, sheet lock toggling, and deletion.

## Interface
- `[MainSheetToolbar.tsx:MainSheetToolbar]` — Client toolbar component wired to `useColumnLayoutTracker("main-sheet")` and `useCopyForEmailRows` (accepts `MainSheetToolbarProps`, a module-local non-exported interface).

## Invariants
- `[MainSheetToolbar.tsx:MainSheetToolbar]` — Disables all mutating row actions (`Update Status`, `Reserve`, `Archive`, `Freeze`, `Send to Call List`, `Reorder`, `Delete`) when `isLocked || selectedCount === 0`.
- `[MainSheetToolbar.tsx:MainSheetToolbar]` — Disables `Print Order` (`onPrint`) only when `selectedCount === 0` (remains enabled while `isLocked` because printing is read-only).
- `[MainSheetToolbar.tsx:MainSheetToolbar]` — Enables the `Booking` button only when `!isLocked && isSingleVin` (`selectedRows.length > 0` and `uniqueVins.size === 1` over non-empty `r.vin`).
- `[MainSheetToolbar.tsx:MainSheetToolbar]` — Tracks column layout under `"main-sheet"` (`useColumnLayoutTracker("main-sheet")`) and defaults `selectedRows` to `EMPTY_SELECTED_ROWS`.

## Side Effects
- `[MainSheetToolbar.tsx:MainSheetToolbar]` — Invokes caller-supplied callbacks (`onBooking`, `onArchive`, `onFreeze`, `onSendToCallList`, `onReorder`, `onDelete`, `onExtract`, `onFilterToggle`, `onLockToggle`, `onPrint`, `onReserve`, `onUpdateStatus`, `onFilterChange`, `onSelectAllByVin`) and layout persistence handlers (`saveLayout`, `saveAsDefault`, `resetLayout`).

## Verification
- Run: `pnpm test`
