"use client";

import type {
	CellValueChangedEvent,
	ColDef,
	FilterChangedEvent,
	FirstDataRenderedEvent,
	GridApi,
	GridOptions,
	GridReadyEvent,
	IsFullWidthRowParams,
	PostSortRowsParams,
	RowClassRules,
	RowDataUpdatedEvent,
	RowDragCancelEvent,
	RowDragEndEvent,
	RowDragLeaveEvent,
	RowDragMoveEvent,
	RowHeightParams,
	RowSelectionOptions,
	SuppressKeyboardEventParams,
	ValueGetterParams,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { memo, useCallback, useEffect, useId, useMemo, useRef } from "react";
import { toast } from "sonner";
import { isOrderStage } from "@/domain/order/orderStage";
import { normalizeVin } from "@/domain/order/orderWorkflow";
import { useRelatedVinPartsQuery } from "@/hooks/queries/useRelatedVinPartsQuery";
import { usePendingSearchSelection } from "@/hooks/usePendingSearchSelection";
import { useTheme } from "@/hooks/useTheme";
import { tryJumpToRow } from "@/lib/ag-grid-helpers";
import { getGridTheme } from "@/lib/ag-grid-setup";
import { logger } from "@/lib/logger";
import { useLiveGridStore } from "@/store/useLiveGridStore";
import { useAppStore } from "@/store/useStore";
import { defaultColDef, defaultGridOptions } from "./config/defaultOptions";
import { useGridCallbacks } from "./hooks/useGridCallbacks";
import { useGridPerformance } from "./hooks/useGridPerformance";
import * as cellRenderers from "./renderers";

export interface DataGridProps<T extends { id?: string; vin?: string }> {
	rowData: T[];
	columnDefs: ColDef[];
	onDataChange?: (data: T) => void;
	onSelectionChange?: (selectedRows: T[]) => void;
	onGridReady?: (api: GridApi) => void;
	onCellValueChanged?: (event: CellValueChangedEvent<T>) => void;
	readOnly?: boolean;
	enablePagination?: boolean;
	disablePagination?: boolean;
	pageSize?: number;
	loading?: boolean;
	height?: string | number;
	showFloatingFilters?: boolean;
	gridStateKey?: string;
	stage?: string;
	rowClassRules?: RowClassRules<T>;
	onRowDataUpdated?: (event: RowDataUpdatedEvent<T>) => void;
	isFullWidthRow?: (params: IsFullWidthRowParams<T>) => boolean;
	fullWidthCellRenderer?: GridOptions<T>["fullWidthCellRenderer"];
	fullWidthCellRendererParams?: GridOptions<T>["fullWidthCellRendererParams"];
	postSortRows?: (params: PostSortRowsParams<T>) => void;
	isNonDataRow?: (row: unknown) => boolean;
	onRowDragMove?: (event: RowDragMoveEvent<T>) => void;
	onRowDragEnd?: (event: RowDragEndEvent<T>) => void;
	onRowDragLeave?: (event: RowDragLeaveEvent<T>) => void;
	onRowDragCancel?: (event: RowDragCancelEvent<T>) => void;
	onFilterChanged?: (event: FilterChangedEvent<T>) => void;
	getRowHeight?: (params: RowHeightParams<T>) => number | undefined;
}

function DataGridInner<T extends { id?: string; vin?: string }>({
	rowData,
	columnDefs,
	onDataChange,
	onSelectionChange,
	onGridReady,
	onCellValueChanged,
	readOnly = false,
	enablePagination = false,
	disablePagination = false,
	pageSize = 50,
	loading = false,
	height = "100%",
	showFloatingFilters = false,
	gridStateKey,
	stage,
	rowClassRules,
	onRowDataUpdated,
	isFullWidthRow,
	fullWidthCellRenderer,
	fullWidthCellRendererParams,
	postSortRows,
	isNonDataRow,
	onRowDragMove,
	onRowDragEnd,
	onRowDragLeave,
	onRowDragCancel,
	onFilterChanged,
	getRowHeight,
}: DataGridProps<T>) {
	const gridId = useId();
	const rowIdMapRef = useRef(new WeakMap<object, string>());
	const rowIdCounterRef = useRef(0);

	// Memoized callbacks
	const {
		handleGridReady,
		handleFirstDataRendered,
		handleCellValueChanged,
		handleSelectionChanged,
		gridApiRef,
	} = useGridCallbacks<T>({
		onDataChange,
		onSelectionChange,
		onGridReady,
		onCellValueChanged,
		isNonDataRow,
	});

	// Performance monitoring
	useGridPerformance(gridApiRef.current);

	const { theme } = useTheme();

	// Grid State Persistence logic
	const saveGridState = useAppStore((state) => state.saveGridState);
	const getGridState = useAppStore((state) => state.getGridState);
	const getDefaultLayout = useAppStore((state) => state.getDefaultLayout);
	const setLiveGridState = useLiveGridStore((state) => state.setLiveGridState);
	const clearLiveGridState = useLiveGridStore(
		(state) => state.clearLiveGridState,
	);
	const saveTimerRef = useRef<NodeJS.Timeout | null>(null);

	// Restoration: Get initial state once on mount
	const initialState = useMemo(() => {
		if (!gridStateKey) return undefined;
		const state = getGridState(gridStateKey) || getDefaultLayout(gridStateKey);
		return state || undefined;
	}, [gridStateKey, getDefaultLayout, getGridState]);

	const setLayoutDirty = useAppStore((state) => state.setLayoutDirty);
	const setPositionLayoutDirty = useAppStore(
		(state) => state.setPositionLayoutDirty,
	);
	const gridInitializedRef = useRef(false);

	const handleSaveState = useCallback(() => {
		if (gridStateKey && gridApiRef.current) {
			const api = gridApiRef.current;
			if (api.isDestroyed()) return;

			// Clear previous timer
			if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

			// Debounce save to avoid excessive localStorage writes
			const state = api.getState();
			setLiveGridState(gridStateKey, state);

			saveTimerRef.current = setTimeout(() => {
				saveGridState(gridStateKey, state);
				// Drop the in-memory snapshot once committed to persistence
				clearLiveGridState(gridStateKey);
				saveTimerRef.current = null;
			}, 500);
		}
	}, [
		gridStateKey,
		saveGridState,
		setLiveGridState,
		clearLiveGridState,
		gridApiRef,
	]);

	const handleLayoutChange = useCallback(() => {
		// Only mark as dirty if the grid has been initialized (avoid false positive on initial load)
		if (gridStateKey && gridInitializedRef.current) {
			setLayoutDirty(gridStateKey, true);
		}
		handleSaveState();
	}, [gridStateKey, setLayoutDirty, handleSaveState]);

	const handleColumnMoved = useCallback(() => {
		if (gridStateKey && gridInitializedRef.current) {
			setPositionLayoutDirty(gridStateKey, true);
		}
		handleLayoutChange();
	}, [gridStateKey, setPositionLayoutDirty, handleLayoutChange]);

	// Scroll to highlighted row (stage-scoped — ignore requests for other stages)
	const highlightedRowId = useAppStore((state) => state.highlightedRowId);
	const setHighlightedRowId = useAppStore((state) => state.setHighlightedRowId);
	const pendingHighlightRef = useRef<string | null>(null);

	const attemptJump = useCallback(() => {
		const targetId = pendingHighlightRef.current;
		if (!targetId) return;

		const result = tryJumpToRow(gridApiRef.current, targetId);

		if (result.success) {
			pendingHighlightRef.current = null;
			setHighlightedRowId(null);
		}
	}, [gridApiRef, setHighlightedRowId]);

	// Register intent when highlight requests arrive, and trigger jump
	useEffect(() => {
		if (!highlightedRowId || !stage || highlightedRowId.stage !== stage) return;

		pendingHighlightRef.current = highlightedRowId.id;
		attemptJump();
	}, [highlightedRowId, attemptJump, rowData, stage]);

	// Guard against unresolvable requests (fallback timeout)
	useEffect(() => {
		if (!highlightedRowId || !stage || highlightedRowId.stage !== stage) return;

		const requestedId = highlightedRowId.id;

		const timeout = setTimeout(() => {
			if (pendingHighlightRef.current === requestedId) {
				pendingHighlightRef.current = null;
				setHighlightedRowId(null);
				logger.warn(`Jump to row ${requestedId} timed out`);
			}
		}, 8000);

		return () => clearTimeout(timeout);
	}, [highlightedRowId, setHighlightedRowId, stage]);

	// Wire search badge navigation for this stage
	const attemptPendingSelect = usePendingSearchSelection(
		stage ?? "",
		gridApiRef,
		rowData,
	);

	// [CRITICAL] PERSISTENCE RESTORATION
	// Restore saved state when grid is ready
	const onGridReadyInternal = useCallback(
		(params: GridReadyEvent) => {
			// Call external onGridReady if provided
			handleGridReady(params);

			// First opportunity to retry the jump and pending search selection
			attemptJump();
			attemptPendingSelect();

			// Mark grid as initialized after a short delay to ensure restoration is complete
			setTimeout(() => {
				if (gridStateKey && !params.api.isDestroyed()) {
					setLiveGridState(gridStateKey, params.api.getState());
				}
				gridInitializedRef.current = true;
			}, 100);
		},
		[
			gridStateKey,
			handleGridReady,
			attemptJump,
			attemptPendingSelect,
			setLiveGridState,
		],
	);

	const onFirstDataRenderedInternal = useCallback(
		(params: FirstDataRenderedEvent) => {
			handleFirstDataRendered(params);

			// Second opportunity to retry the jump and pending search selection
			attemptJump();
			attemptPendingSelect();

			if (gridStateKey && !params.api.isDestroyed()) {
				setLiveGridState(gridStateKey, params.api.getState());
			}
		},
		[
			gridStateKey,
			handleFirstDataRendered,
			attemptJump,
			attemptPendingSelect,
			setLiveGridState,
		],
	);

	// Cleanup timer on unmount
	useEffect(() => {
		return () => {
			if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
		};
	}, []);

	// Memoized column definitions with readOnly override
	const memoizedColDefs = useMemo<ColDef[]>(() => {
		return columnDefs.map((col) => {
			// If main grid is locked, disable editing
			const baseEditable = col.editable;
			const isEditable: ColDef["editable"] = readOnly
				? false
				: isNonDataRow
					? (params) => {
							if (params.data !== undefined && isNonDataRow(params.data)) {
								return false;
							}
							return typeof baseEditable === "function"
								? Boolean(baseEditable(params))
								: baseEditable !== false;
						}
					: baseEditable;

			return {
				...col,
				editable: isEditable,
				floatingFilter: showFloatingFilters && col.filter !== false,
			};
		});
	}, [columnDefs, readOnly, showFloatingFilters, isNonDataRow]);

	// Memoized default column definition
	const memoizedDefaultColDef = useMemo(
		() => ({
			...defaultColDef,
			editable: !readOnly,
			floatingFilter: showFloatingFilters,
		}),
		[readOnly, showFloatingFilters],
	);

	// Ctrl+C: copy focused cell value, or copy selected rows as TSV
	const handleKeyDown = useCallback(
		(e: React.KeyboardEvent<HTMLDivElement>) => {
			if (!(e.ctrlKey || e.metaKey) || e.key !== "c") return;

			const api = gridApiRef.current;
			if (!api || api.isDestroyed()) return;

			// Don't intercept copy when focus is inside an editor or filter input
			const target = e.target as HTMLElement;
			const tag = target.tagName;
			if (tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable)
				return;

			// Don't intercept copy when the user has a native text selection
			const nativeSel = window.getSelection();
			if (nativeSel && nativeSel.toString().length > 0) return;

			const copyToClipboard = (text: string, successMsg: string) => {
				void navigator.clipboard
					.writeText(text)
					.then(() => {
						toast.success(successMsg);
					})
					.catch(() => {
						toast.error("Failed to copy.");
					});
			};

			// Copy row(s) when checkboxes are selected — takes priority over cell copy
			const rawSelected = api.getSelectedRows() as unknown[];
			const selectedRows = (
				isNonDataRow ? rawSelected.filter((r) => !isNonDataRow(r)) : rawSelected
			) as Record<string, unknown>[];
			if (selectedRows.length > 0) {
				const fields = api
					.getAllDisplayedColumns()
					.map((col) => col.getColDef().field)
					.filter((f): f is string => typeof f === "string");

				const tsv = selectedRows
					.map((row) => fields.map((f) => String(row[f] ?? "")).join("\t"))
					.join("\n");

				copyToClipboard(tsv, `Copied ${selectedRows.length} row(s)!`);
				return;
			}

			// Copy focused cell value
			const focusedCell = api.getFocusedCell();
			if (!focusedCell) return;

			const rowNode = api.getDisplayedRowAtIndex(focusedCell.rowIndex);
			if (!rowNode?.data || isNonDataRow?.(rowNode.data)) return;

			const colDef = focusedCell.column.getColDef();
			const field = colDef.field;
			if (!field) return; // action column — skip

			const value = (rowNode.data as Record<string, unknown>)[field];
			if (value == null) return;

			copyToClipboard(String(value), "Copied!");
		},
		[gridApiRef, isNonDataRow],
	);

	// Row ID getter for efficient updates
	const getRowId = useMemo(
		() => (params: { data: T }) => {
			const data = params.data as unknown as object;
			if (params.data.id) return params.data.id;
			if (params.data.vin) return params.data.vin;

			const cached = rowIdMapRef.current.get(data);
			if (cached) return cached;

			rowIdCounterRef.current += 1;
			const fallbackId = `row-${gridId}-${rowIdCounterRef.current}`;
			rowIdMapRef.current.set(data, fallbackId);
			return fallbackId;
		},
		[gridId],
	);

	// Pagination settings
	const paginationSettings = useMemo(() => {
		if (disablePagination || (!enablePagination && rowData.length <= 100)) {
			return { pagination: false };
		}
		// Ensure pageSize is included in selector to avoid AG Grid warning
		const selectorSizes = [25, 50, 100, 200];
		if (!selectorSizes.includes(pageSize)) {
			selectorSizes.unshift(pageSize);
			selectorSizes.sort((a, b) => a - b);
		}
		return {
			pagination: true,
			paginationPageSize: pageSize,
			paginationPageSizeSelector: selectorSizes,
		};
	}, [disablePagination, enablePagination, rowData.length, pageSize]);

	const rowSelectionConfig = useMemo<RowSelectionOptions<T>>(() => {
		const base = defaultGridOptions.rowSelection as RowSelectionOptions<T>;
		if (!isNonDataRow) return base;
		return {
			...base,
			checkboxes: (params) =>
				params.data !== undefined && !isNonDataRow(params.data),
			isRowSelectable: (node) =>
				node.data !== undefined && !isNonDataRow(node.data),
		};
	}, [isNonDataRow]);

	const handleFilterChangedInternal = useCallback(
		(event: FilterChangedEvent<T>) => {
			handleSaveState();
			onFilterChanged?.(event);
		},
		[handleSaveState, onFilterChanged],
	);

	const style = useMemo(() => ({ height, width: "100%" }), [height]);

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: outer wrapper captures Ctrl+C events bubbling from AG Grid; AG Grid owns all real a11y/focus management
		<div role="presentation" style={style} onKeyDown={handleKeyDown}>
			<AgGridReact<T>
				theme={getGridTheme(theme)}
				rowData={rowData}
				columnDefs={memoizedColDefs}
				defaultColDef={memoizedDefaultColDef}
				initialState={initialState}
				getRowId={getRowId}
				rowClassRules={rowClassRules}
				isFullWidthRow={isFullWidthRow}
				fullWidthCellRenderer={fullWidthCellRenderer}
				fullWidthCellRendererParams={fullWidthCellRendererParams}
				postSortRows={postSortRows}
				getRowHeight={getRowHeight}
				// Event handlers
				onGridReady={onGridReadyInternal}
				onFirstDataRendered={onFirstDataRenderedInternal}
				onCellValueChanged={handleCellValueChanged}
				onSelectionChanged={handleSelectionChanged}
				onRowDataUpdated={onRowDataUpdated}
				onRowDragMove={onRowDragMove}
				onRowDragEnd={onRowDragEnd}
				onRowDragLeave={onRowDragLeave}
				onRowDragCancel={onRowDragCancel}
				rowDragMultiRow={Boolean(onRowDragEnd)}
				// State Change tracking for persistence
				onColumnMoved={handleColumnMoved}
				onColumnResized={handleLayoutChange}
				onColumnVisible={handleLayoutChange}
				onColumnPinned={handleLayoutChange}
				onSortChanged={handleSaveState}
				onFilterChanged={handleFilterChangedInternal}
				onColumnGroupOpened={handleSaveState}
				// Default options spread
				{...defaultGridOptions}
				rowSelection={rowSelectionConfig}
				// Pagination
				{...paginationSettings}
				// Custom components
				components={cellRenderers}
				// Loading state
				loading={loading}
				// [CRITICAL] REACTIVE CUSTOM COMPONENTS
				// This MUST be true to allow React Cell Renderers (Action icons, etc.) to respond
				// immediately to React Query cache updates.
				reactiveCustomComponents={true}
			/>
		</div>
	);
}

// Memoize the entire component to prevent unnecessary re-renders
const MemoizedGrid = memo(DataGridInner) as typeof DataGridInner;

function extractNormalizedVin(data: unknown): string {
	if (typeof data === "object" && data !== null && "vin" in data) {
		return typeof data.vin === "string" ? normalizeVin(data.vin) : "";
	}
	return "";
}

function StageGrid<T extends { id?: string; vin?: string }>(
	props: DataGridProps<T>,
) {
	const { data: relatedVinSummary } = useRelatedVinPartsQuery();
	const openVinSearch = useAppStore((state) => state.openVinSearch);

	const columns = useMemo(
		() =>
			props.columnDefs.map((column) => {
				// Width is converted to initialWidth so refreshing columnDefs when
				// related-parts data resolves preserves any user column resizing.
				const { width, ...definition } = column;
				const stableColumn: ColDef = {
					...definition,
					initialWidth: column.initialWidth ?? width,
				};
				if (column.colId !== "row-actions") return stableColumn;

				const baseValueGetter = column.valueGetter;
				return {
					...stableColumn,
					valueGetter:
						typeof baseValueGetter === "function"
							? (params: ValueGetterParams) => {
									if (props.isNonDataRow?.(params.data)) return "";
									const baseValue = baseValueGetter(params);
									const vin = extractNormalizedVin(params.data);
									return `${String(baseValue ?? "")}_${vin}`;
								}
							: baseValueGetter,
					suppressKeyboardEvent: (params: SuppressKeyboardEventParams) => {
						const event = params.event;
						const target = event.target;
						if (!(target instanceof HTMLElement)) {
							return column.suppressKeyboardEvent?.(params) ?? false;
						}
						const cell = target.closest<HTMLElement>("[col-id]");
						if (!cell) {
							return column.suppressKeyboardEvent?.(params) ?? false;
						}
						if (target instanceof HTMLButtonElement) {
							if (event.key === "Enter" || event.key === " ") {
								return true;
							}
							if (event.key === "Tab") {
								const enabledButtons = Array.from(
									cell.querySelectorAll<HTMLButtonElement>(
										"button:not(:disabled)",
									),
								);
								const index = enabledButtons.indexOf(target);
								const nextIndex = event.shiftKey ? index - 1 : index + 1;
								if (nextIndex >= 0 && nextIndex < enabledButtons.length) {
									return true;
								}
								return false;
							}
						}
						if (event.key === "Tab" && !event.shiftKey) {
							const firstEnabled = cell.querySelector<HTMLButtonElement>(
								"button:not(:disabled)",
							);
							if (firstEnabled) {
								event.preventDefault();
								firstEnabled.focus();
								return true;
							}
						}
						return column.suppressKeyboardEvent?.(params) ?? false;
					},
					cellRendererParams: {
						...column.cellRendererParams,
						stage: props.stage,
						relatedVinSummary,
						onRelatedVinClick: openVinSearch,
					},
				};
			}),
		[
			props.columnDefs,
			props.stage,
			props.isNonDataRow,
			relatedVinSummary,
			openVinSearch,
		],
	);

	return <MemoizedGrid {...props} columnDefs={columns} />;
}

export function DataGrid<T extends { id?: string; vin?: string }>(
	props: DataGridProps<T>,
) {
	return isOrderStage(props.stage) ? (
		<StageGrid {...props} />
	) : (
		<MemoizedGrid {...props} />
	);
}
