# Grid Config (`src/components/grid/config`)

## Overview
Provides shared AG Grid configuration defaults for row virtualization, client-side row model behavior, multi-row selection, and default column definitions across the grid subsystem.

## Interface
- `[defaultOptions.ts:defaultGridOptions]`: `GridOptions` object configuring `rowBuffer: 10`, `rowModelType: "clientSide"`, `animateRows: false`, column/row virtualization (`suppressColumnVirtualisation: false`, `suppressRowVirtualisation: false`), `suppressPropertyNamesCheck: true`, `asyncTransactionWaitMillis: 50`, `suppressCellFocus: false`, `enableCellTextSelection: true`, `debounceVerticalScrollbar: true`, `rowSelection` (`mode: "multiRow"`, `checkboxes: true`, `headerCheckbox: true`, `enableClickSelection: true`, `selectAll: "filtered"`), `suppressDragLeaveHidesColumns: true`, and `suppressMakeColumnVisibleAfterUnGroup: true`.
- `[defaultOptions.ts:defaultColDef]`: Default column definition object enabling `sortable: true`, `filter: true`, `resizable: true`, `minWidth: 80`, and `filterParams` (`debounceMs: 200`, `buttons: ["reset", "apply"]`).

## Invariants
- `[defaultOptions.ts:defaultGridOptions]`: Grids consuming `defaultGridOptions` operate with `rowModelType: "clientSide"` and multi-row selection scoped to filtered rows (`selectAll: "filtered"`).
- `[defaultOptions.ts:defaultColDef]`: Columns inheriting `defaultColDef` maintain `minWidth: 80` and 200ms filter debouncing (`debounceMs: 200`).

## Side Effects
- None.

## Verification
- Run: `pnpm test`
