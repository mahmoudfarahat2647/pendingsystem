# Global Search Hooks

## Overview
Encapsulates the client state, multi-stage render-time filter chain, and row/toolbar mutation handlers powering the Global Search workspace.

## Interface
- `[useSearchResultsState.ts:useSearchResultsState]`: Aggregates all six stage queries, manages AG Grid selection and modal state, computes `isSameSource` / `disabledReason` / `isMoveToMainEligible` / source badge `counts`, builds `columns` via `getGlobalSearchWorkspaceColumns`, and composes `useSearchResultsFilterChain`, `useRowModals`, and `useSearchResultsActions`.
- `[useSearchResultsFilterChain.ts:useSearchResultsFilterChain]`: Accepts `searchResults: PendingRow[]` and returns `{ sourceOptions, activeSourceFilter, handleSourceFilterChange, availableCompanies, selectedCompanies, handleCompanyFilterChange, handleCompanyFilterClear, modelOptions, selectedModels, setSelectedModels, filteredResults }`.
- `[useSearchResultsActions.ts:useSearchResultsActions]`: Accepts `UseSearchResultsActionsArgs` and returns `{ handleReserve, handleBookingConfirm, handleArchiveConfirm, handleSendToCallList, handleReorderConfirm, handleMoveToMainConfirm, handleDeleteConfirm, handleBulkStatusUpdate, handleExtract, onBadgeNavigate, onCellValueChanged }`.
- `[useSearchResultsActions.ts:UseSearchResultsActionsArgs]`: TypeScript interface describing the state, mutation, and navigation dependencies passed to `useSearchResultsActions`.

## Invariants
- `[useSearchResultsState.ts:useSearchResultsState]`: Matches `normalizeVin(searchTerm)` strictly when `searchMode === "vin"`; otherwise requires every whitespace-delimited lowercase token to match `buildGlobalSearchString`.
- `[useSearchResultsState.ts:useSearchResultsState]`: Stage mutations require `isSameSource` (`selectedStages.length <= 1`); `isMoveToMainEligible` requires `getMoveToMainSourceStage(selectedStages) !== null`.
- `[useSearchResultsFilterChain.ts:useSearchResultsFilterChain]`: Enforces a `source -> company -> model` filter chain using render-time intersections (`effectiveSourceFilter`, `effectiveSelectedCompanies`, `effectiveSelectedModels`) before `useEffect` cleanup so changing `searchTerm` never flashes an empty grid; selecting all `ALLOWED_COMPANIES` (`isEveryCompanySelected`) disables company filtering so rows with blank or unrecognized companies remain visible.
- `[useSearchResultsActions.ts:useSearchResultsActions]`: Rejects `orders` rows returned by `getMissingPartRows` before Booking or Call List moves; `handleMoveToMainConfirm` re-checks `getMoveToMainSourceStage`, `moveToMainPermission`, and live `searchResults` stage membership at confirmation time.
- `[useSearchResultsActions.ts:useSearchResultsActions]`: Inline `status` cell edits (`onCellValueChanged`) compute `getVinAutoMoveIds` against live `mainData` / `ordersData` and `freezeData` (never filtered results) and gate automatic Call List moves through `requestCallRelease({ automatic: true })` with `guardFrozenVins: true`.

## Side Effects
- `[useSearchResultsState.ts:useSearchResultsState]`: Subscribes to `useOrdersQuery` across `main`, `orders`, `booking`, `call`, `archive`, and `freeze`, reads/updates `useAppStore`, and invokes AG Grid API methods (`refreshHeader`, `selectAllFiltered`, `deselectAllFiltered`, `setSelected`).
- `[useSearchResultsActions.ts:useSearchResultsActions]`: Calls `saveOrderMutation.mutateAsync`, `bulkStageMutations[stage].mutateAsync`, `deleteOrdersMutation.mutateAsync`, `clearFollowUpsForVins`, `printReservationLabels`, `exportToLogisticsXLSX`, `router.push`, `logger.error`, and `toast` notifications.

## Verification
- Run: `pnpm test`
