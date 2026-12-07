# Grid (`src/components/grid`)

## Overview
Provides the AG Grid React wrapper subsystem used across stage and search views, combining SSR-safe dynamic loading, layout persistence, stage-specific related-VIN action wiring, clipboard copy support, and custom cell renderers.

## Interface
- `[index.ts:DynamicDataGrid]`: Re-exports `DynamicDataGrid` from `./DynamicDataGrid`.
- `[DynamicDataGrid.tsx:DynamicDataGrid]`: Client-only dynamic wrapper (`next/dynamic` with `ssr: false`) rendering `GridSkeleton` during chunk load and wrapping the memoized grid in `ClientErrorBoundary`.
- `[DataGrid.tsx:DataGrid]`, `[DataGrid.tsx:DataGridProps]`: Generic AG Grid wrapper (`T extends { id?: string; vin?: string }`) that delegates to `StageGrid` when `isOrderStage(props.stage)` is true or `MemoizedGrid` (`memo(DataGridInner)`) otherwise.
- Subdirectories:
  - [config](./config/README.md): Default `GridOptions` and `defaultColDef` configuration (`defaultGridOptions`, `defaultColDef`).
  - [hooks](./hooks/README.md): Grid lifecycle callback and performance tracking hooks (`useGridCallbacks`, `useGridPerformance`).
  - [renderers](./renderers/README.md): Custom AG Grid cell renderers (`ActionCellRenderer`, `BookingDateRenderer`, `CntrRdgAlertIcon`, `CntrRdgCellRenderer`, `CompanyLogoRenderer`, `MobileCellRenderer`, `PartStatusRenderer`, `StatusRenderer`, `VinCellRenderer`, `WarrantyRenderer`).

## Invariants
- `[DataGrid.tsx:DataGridInner]`: Passes `reactiveCustomComponents={true}` to `AgGridReact` so React cell renderers reflect React Query cache updates immediately; resolves row IDs deterministically via `data.id`, `data.vin`, or a `WeakMap` fallback (`row-${gridId}-${counter}`).
- `[DataGrid.tsx:DataGridInner]`: Disables editing and checkbox/row selection for any row matching `isNonDataRow`; disables pagination when `disablePagination` is true or `!enablePagination && rowData.length <= 100`, and ensures `pageSize` is present in `paginationPageSizeSelector`.
- `[DataGrid.tsx:DataGridInner]`: Suppresses dirty-layout flags (`setLayoutDirty`, `setPositionLayoutDirty`) until `gridInitializedRef.current` becomes `true` (100ms after `onGridReadyInternal`) so initial state restoration does not mark the layout dirty.
- `[DataGrid.tsx:StageGrid]`: Converts column `width` to `initialWidth` (`column.initialWidth ?? width`) so column definitions refreshing with `relatedVinSummary` preserve user column widths; augments the `"row-actions"` column (`colId === "row-actions"`) `valueGetter` with `_${normalizedVin}` (or `""` for `isNonDataRow`) and handles `Enter`/`Space`/`Tab` focus traversal across enabled action buttons.
- `[DynamicDataGrid.tsx:DynamicDataGrid]`: Enforces `ssr: false` so `DataGrid` and AG Grid never execute on the server.

## Side Effects
- `[DynamicDataGrid.tsx]`: On client mount (`typeof window !== "undefined"`), schedules idle prefetching (`requestIdleCallback` with 2000ms timeout or `setTimeout` 1000ms) for `./DataGrid`, `ag-grid-community`, and `ag-grid-react`, logging dev preload errors via `logger.debug`.
- `[DataGrid.tsx:DataGridInner]`: Reads/writes persisted grid layout state via `useAppStore` and `useLiveGridStore` using a 500ms debounce timer; consumes `highlightedRowId` and `usePendingSearchSelection` to jump to rows with an 8000ms timeout warning via `logger.warn`; intercepts `Ctrl+C`/`Cmd+C` outside inputs and native text selections to write cell values or TSV rows to `navigator.clipboard` and show `sonner` toast notifications.
- `[DataGrid.tsx:StageGrid]`: Subscribes to `useRelatedVinPartsQuery()` and `useAppStore((state) => state.openVinSearch)`.

## Verification
- Run: `pnpm test`
