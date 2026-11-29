"use client";

import type {
	CellValueChangedEvent,
	ColDef,
	ColumnVisibleEvent,
	FirstDataRenderedEvent,
	GridApi,
	GridReadyEvent,
	IHeaderParams,
	RowClassRules,
	RowDataUpdatedEvent,
	SuppressKeyboardEventParams,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import {
	createContext,
	memo,
	useCallback,
	useContext,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";
import { isOrderStage } from "@/domain/order/orderStage";
import { normalizeVin } from "@/domain/order/orderWorkflow";
import { useRelatedVinPartsQuery } from "@/hooks/queries/useRelatedVinPartsQuery";
import { usePendingSearchSelection } from "@/hooks/usePendingSearchSelection";
import { useTheme } from "@/hooks/useTheme";
import { tryJumpToRow, trySelectRowsByVin } from "@/lib/ag-grid-helpers";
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
	pageSize?: number;
	loading?: boolean;
	height?: string | number;
	showFloatingFilters?: boolean;
	gridStateKey?: string;
	stage?: string;
	rowClassRules?: RowClassRules<T>;
	onRowDataUpdated?: (event: RowDataUpdatedEvent<T>) => void;
	onVinColumnHidden?: () => void;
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
	pageSize = 50,
	loading = false,
	height = "100%",
	showFloatingFilters = false,
	gridStateKey,
	stage,
	rowClassRules,
	onRowDataUpdated,
	onVinColumnHidden,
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
	const memoizedColDefs = useMemo(() => {
		return columnDefs.map((col) => {
			// If main grid is locked, disable editing
			const isEditable = readOnly ? false : col.editable;

			return {
				...col,
				editable: isEditable,
				floatingFilter: showFloatingFilters && col.filter !== false,
			};
		});
	}, [columnDefs, readOnly, showFloatingFilters]);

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
			const selectedRows = api.getSelectedRows() as Record<string, unknown>[];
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
			if (!rowNode?.data) return;

			const colDef = focusedCell.column.getColDef();
			const field = colDef.field;
			if (!field) return; // action column — skip

			const value = (rowNode.data as Record<string, unknown>)[field];
			if (value == null) return;

			copyToClipboard(String(value), "Copied!");
		},
		[gridApiRef],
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
		if (!enablePagination && rowData.length <= 100) {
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
	}, [enablePagination, rowData.length, pageSize]);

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
				// Event handlers
				onGridReady={onGridReadyInternal}
				onFirstDataRendered={onFirstDataRenderedInternal}
				onCellValueChanged={handleCellValueChanged}
				onSelectionChanged={handleSelectionChanged}
				onRowDataUpdated={onRowDataUpdated}
				// State Change tracking for persistence
				onColumnMoved={handleColumnMoved}
				onColumnResized={handleLayoutChange}
				onColumnVisible={(event: ColumnVisibleEvent) => {
					handleLayoutChange();
					if (
						event.columns?.some(
							(column) => column.getColId() === "vin" && !column.isVisible(),
						)
					)
						onVinColumnHidden?.();
				}}
				onColumnPinned={handleLayoutChange}
				onSortChanged={handleSaveState}
				onFilterChanged={handleSaveState}
				onColumnGroupOpened={handleSaveState}
				// Default options spread
				{...defaultGridOptions}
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

const VinFilterContext = createContext<{
	activeVin: string | null;
	clearVin: () => void;
}>({ activeVin: null, clearVin: () => {} });

function StageGrid<T extends { id?: string; vin?: string }>(
	props: DataGridProps<T>,
) {
	const { data: counts } = useRelatedVinPartsQuery();
	const [activeVin, setActiveVin] = useState<string | null>(null);
	const api = useRef<GridApi | null>(null);
	const pendingVin = useAppStore((state) => state.pendingVinSelection);
	const highlightedRow = useAppStore((state) => state.highlightedRowId);
	const setPendingVinSelection = useAppStore(
		(state) => state.setPendingVinSelection,
	);
	const toggleVin = useCallback(
		(vin: string) => {
			const next = activeVin === vin ? null : vin;
			if (next && api.current && !api.current.isDestroyed()) {
				api.current.forEachNode((node) => {
					if (node.isSelected() && normalizeVin(node.data?.vin ?? "") !== next)
						node.setSelected(false);
				});
				props.onSelectionChange?.(api.current.getSelectedRows() as T[]);
			}
			setActiveVin(next);
		},
		[activeVin, props.onSelectionChange],
	);
	useEffect(() => {
		if (props.stage !== "booking" || !activeVin || !pendingVin) return;
		const vin = typeof pendingVin === "string" ? pendingVin : pendingVin.vin;
		if (normalizeVin(vin) !== activeVin) setActiveVin(null);
	}, [props.stage, activeVin, pendingVin]);
	useEffect(() => {
		if (!activeVin || !highlightedRow || highlightedRow.stage !== props.stage)
			return;
		const target = props.rowData.find((row) => row.id === highlightedRow.id);
		if (target && normalizeVin(target.vin ?? "") !== activeVin) {
			setActiveVin(null);
		}
	}, [activeVin, highlightedRow, props.rowData, props.stage]);
	const rows = useMemo(
		() =>
			activeVin
				? props.rowData.filter(
						(row) => normalizeVin(row.vin ?? "") === activeVin,
					)
				: props.rowData,
		[props.rowData, activeVin],
	);
	const columns = useMemo(
		() =>
			props.columnDefs.map((column) => {
				// Definitions are refreshed as VIN counts and filter state change.
				// Width is initial state so these refreshes preserve user resizing.
				const { width, ...definition } = column;
				const stableColumn = {
					...definition,
					initialWidth: column.initialWidth ?? width,
				};
				return column.field !== "vin"
					? stableColumn
					: {
							...stableColumn,
							headerComponent: VinHeader,
							suppressKeyboardEvent: (params: SuppressKeyboardEventParams) => {
								const event = params.event;
								const target = event.target;
								if (
									target instanceof HTMLElement &&
									target.matches("[data-vin-filter-button]")
								) {
									return event.key === "Enter" || event.key === " ";
								}
								if (
									event.key === "Tab" &&
									!event.shiftKey &&
									target instanceof HTMLElement
								) {
									const button = target.querySelector<HTMLButtonElement>(
										"[data-vin-filter-button]",
									);
									if (button) {
										event.preventDefault();
										button.focus();
										return true;
									}
								}
								return column.suppressKeyboardEvent?.(params) ?? false;
							},
							cellRendererParams: {
								...column.cellRendererParams,
								stage: props.stage,
								counts,
								activeVin,
								onToggleVin: toggleVin,
							},
							headerComponentParams: {
								...column.headerComponentParams,
							},
						};
			}),
		[props.columnDefs, props.stage, counts, activeVin, toggleVin],
	);
	return (
		<VinFilterContext.Provider
			value={{ activeVin, clearVin: () => setActiveVin(null) }}
		>
			<MemoizedGrid
				{...props}
				rowData={rows}
				columnDefs={columns}
				onVinColumnHidden={() => setActiveVin(null)}
				onSelectionChange={(selected) =>
					props.onSelectionChange?.(
						activeVin
							? selected.filter(
									(row) => normalizeVin(row.vin ?? "") === activeVin,
								)
							: selected,
					)
				}
				onRowDataUpdated={(event) => {
					props.onRowDataUpdated?.(event);
					if (props.stage !== "booking" || !pendingVin) return;
					const vin =
						typeof pendingVin === "string" ? pendingVin : pendingVin.vin;
					if (activeVin && normalizeVin(vin) !== activeVin) return;
					const date =
						typeof pendingVin === "string" ? undefined : pendingVin.bookingDate;
					if (trySelectRowsByVin(event.api, vin, date))
						setPendingVinSelection(null);
				}}
				onGridReady={(gridApi) => {
					api.current = gridApi;
					props.onGridReady?.(gridApi);
				}}
			/>
		</VinFilterContext.Provider>
	);
}

function VinHeader({
	displayName,
	enableSorting,
	enableMenu,
	enableFilterButton,
	showColumnMenu,
	showFilter,
	progressSort,
	column,
}: IHeaderParams) {
	const { activeVin, clearVin } = useContext(VinFilterContext);
	const [sort, setSort] = useState(column.getSort());
	useEffect(() => {
		const update = () => setSort(column.getSort());
		column.addEventListener("sortChanged", update);
		return () => column.removeEventListener("sortChanged", update);
	}, [column]);
	return (
		<span className="inline-flex items-center gap-2">
			<button
				type="button"
				onClick={(event) => {
					event.stopPropagation();
					if (enableSorting) progressSort(event.shiftKey);
				}}
			>
				{displayName}
				{sort === "asc" ? " ↑" : sort === "desc" ? " ↓" : ""}
			</button>
			{enableFilterButton && (
				<button
					type="button"
					aria-label="Filter VIN"
					onClick={(event) => {
						event.stopPropagation();
						showFilter(event.currentTarget);
					}}
				>
					☰
				</button>
			)}
			{enableMenu && !enableFilterButton && (
				<button
					type="button"
					aria-label="VIN column menu"
					onClick={(event) => {
						event.stopPropagation();
						showColumnMenu(event.currentTarget);
					}}
				>
					☰
				</button>
			)}
			{activeVin && (
				<button
					type="button"
					aria-label="Clear VIN filter"
					onMouseDown={(event) => event.stopPropagation()}
					onClick={(event) => {
						event.stopPropagation();
						clearVin();
					}}
				>
					×
				</button>
			)}
		</span>
	);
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
