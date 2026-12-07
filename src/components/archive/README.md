# archive

## Overview
UI toolbar components for the Archive stage grid (`src/app/(app)/archive`), providing row-level actions (extract, filter, status update, reorder, reschedule booking, optional move-to-main, delete), column layout persistence, VIN-based selection helpers, and email copy formatting.

## Interface
- `[ArchiveToolbar.tsx:ArchiveToolbarProps]` — Props interface defining row data, part statuses, `gridApi`, and action callbacks for the Archive toolbar.
- `[ArchiveToolbar.tsx:ArchiveToolbar]` — Client toolbar component wired to `useColumnLayoutTracker("archive")` and `useCopyForEmailRows`.

## Invariants
- `[ArchiveToolbar.tsx:ArchiveToolbar]` — Row-scoped actions (`Update Status`, `Reorder`, `Reschedule Booking`, `MoveToMainButton`, and `Delete`) are disabled whenever `selectedRows.length === 0`.
- `[ArchiveToolbar.tsx:ArchiveToolbar]` — `MoveToMainButton` is rendered only when both `canMoveToMain` is true and `onMoveToMain` is provided.
- `[ArchiveToolbar.tsx:ArchiveToolbar]` — Column layout tracking uses the `"archive"` grid state key (`useColumnLayoutTracker("archive")`), and `selectedRows` defaults to `EMPTY_SELECTED_ROWS`.

## Side Effects
- `[ArchiveToolbar.tsx:ArchiveToolbar]` — Invokes caller-supplied stage/grid callbacks (`onExtract`, `onFilterToggle`, `onUpdateStatus`, `onReorder`, `onBooking`, `onMoveToMain`, `onDelete`, `onSelectAllByVin`) and layout persistence handlers (`saveLayout`, `saveAsDefault`, `resetLayout`).

## Verification
- Run: `pnpm test`
