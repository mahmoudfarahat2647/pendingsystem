# Global Search UI

## Overview
Provides the presentational header, filter/action toolbar, AG Grid wrapper, source definitions, and search corpus helpers for the Global Search workspace.

## Interface
- `[SearchResultsGrid.tsx:SearchResultsGrid]`: Client AG Grid wrapper rendering `AgGridReact<PendingRow>` with multi-row selection (`checkboxes: false`, `headerCheckbox: false`), `rowHeight={32}`, `headerHeight={36}`, and lifecycle callbacks (`onGridApiReady`, `onDisplayedRowsChanged`, `onGridPreDestroyed`).
- `[SearchResultsHeader.tsx:SearchResultsHeader]`: Displays `searchTerm`, `resultsCount`, per-source `counts` navigation badges, and a `Clear Search` button.
- `[SearchToolbar.tsx:SearchToolbar]` & `[SearchToolbar.tsx:SearchToolbarProps]`: Renders Global Search toolbar actions (Reserve, Extract, Filter toggle, bulk Update Status dropdown, `SEARCH_SOURCES` filter dots, `ALLOWED_COMPANIES` filters, `RowValueFilter` for car models, `StageTransferBadge` actions, conditional `MoveToMainButton`, `CopyForEmailButton`, and Delete).
- `[searchSources.ts:SEARCH_SOURCES]` & `[searchSources.ts:SearchSource]`: Readonly source definition tuple (`"Main Sheet"`, `"Orders"`, `"Booking"`, `"Call"`, `"Archive"`, `"Freeze"`) with dot and ring color classes, plus the `SearchSource` union type.
- `[searchUtils.ts:buildGlobalSearchString]`: Joins 22 searchable `PendingRow` fields (`SEARCH_FIELDS`) into a lowercase search string.
- `[searchUtils.ts:getMissingPartRows]`: Returns rows missing a non-whitespace `partNumber` or `description`.
- Subdirectory contracts: [hooks](./hooks/README.md) — Global Search state, render-time filter chain, and action hooks.

## Invariants
- `[SearchResultsGrid.tsx:SearchResultsGrid]`: `defaultColDef` is memoized solely on `[showFilters]` so parent re-renders do not re-apply column defaults and trigger an `onModelUpdated` render loop (`#297`); `onModelUpdated` guards against `params.api.isDestroyed()`.
- `[SearchResultsHeader.tsx:SearchResultsHeader]`: Source count badges are disabled only when `selectedCount > 0 && count === 0`.
- `[SearchToolbar.tsx:SearchToolbar]`: Stage transfer, status update, and delete buttons are disabled when `selectedCount === 0 || !isSameSource`; `MoveToMainButton` renders only when `canMoveToMain` is true and disables when `selectedCount === 0 || !isMoveToMainEligible`.
- `[searchUtils.ts:buildGlobalSearchString]`: `SEARCH_FIELDS` must stay synchronized with searchable `PendingRow` fields.

## Side Effects
- `[SearchResultsGrid.tsx:SearchResultsGrid]`: Reads the active theme via `useTheme()` and configures AG Grid theming with `getGridTheme(theme)`.
- `[SearchToolbar.tsx:SearchToolbar]`: Reads formatted email rows via `useCopyForEmailRows(selectedRows, gridApi)` and translations via `useT()`.

## Verification
- Run: `pnpm test`
