# Grid Hooks (`src/components/grid/hooks`)

## Overview
Provides React hooks for AG Grid lifecycle callbacks, non-data row filtering, and runtime performance metric tracking.

## Interface
- `[useGridCallbacks.ts:useGridCallbacks]`: Generic hook `useGridCallbacks<T>(options: UseGridCallbacksOptions<T>)` returning `{ gridApiRef, handleGridReady, handleFirstDataRendered, handleCellValueChanged, handleSelectionChanged }` for coordinating AG Grid ready, first-render, cell-edit, and selection events.
- `[useGridPerformance.ts:useGridPerformance]`: Hook `useGridPerformance(gridApi: GridApi | null)` returning `{ metrics, markGridReady, markFirstDataRendered }` to track `gridReadyTime`, `firstDataRenderedTime`, `totalRowCount`, and `visibleRowCount`.

## Invariants
- `[useGridCallbacks.ts:handleGridReady]`, `[useGridCallbacks.ts:handleFirstDataRendered]`: Column sizing (`sizeColumnsToFit()` and `autoSizeAllColumns()`) is deferred to `requestAnimationFrame` and skipped if `event.api.isDestroyed?.()` is true.
- `[useGridCallbacks.ts:handleCellValueChanged]`, `[useGridCallbacks.ts:handleSelectionChanged]`: Rows matching `isNonDataRow` are ignored on cell edits (returning early before `onDataChange` and `onCellValueChanged`) and filtered out before invoking `onSelectionChange`.
- `[useGridPerformance.ts:useGridPerformance]`: The `"modelUpdated"` listener is only attached when `gridApi` is non-null and is always removed in the `useEffect` cleanup.

## Side Effects
- `[useGridCallbacks.ts:useGridCallbacks]`: Assigns `gridApiRef.current = event.api`, schedules `requestAnimationFrame` column-sizing calls against the AG Grid API, and invokes caller-provided callbacks (`onGridReady`, `onFirstDataRendered`, `onDataChange`, `onCellValueChanged`, `onSelectionChange`).
- `[useGridPerformance.ts:useGridPerformance]`: Registers/unregisters a `"modelUpdated"` event listener on `gridApi` and mutates `metricsRef.current` with `performance.now()` durations and row counts.

## Verification
- Run: `pnpm test`
