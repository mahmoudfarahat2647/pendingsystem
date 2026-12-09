import type { CsvExportParams, GridApi, IRowNode } from "ag-grid-community";

export function ensurePagedRowVisible(api: GridApi, node: IRowNode): void {
	if (api.paginationGetTotalPages() > 1) {
		const pageSize = api.paginationGetPageSize();
		const targetPage = Math.floor((node.rowIndex ?? 0) / pageSize);
		api.paginationGoToPage(targetPage);
	}
	api.ensureNodeVisible(node, "middle");
}

/**
 * Represents the outcome of an attempt to jump to a specific row in the AG Grid.
 * The `reason` property is only populated when `success` is `false`.
 */
interface JumpResult {
	success: boolean;
	reason?: "no-row-id" | "grid-not-ready" | "grid-destroyed" | "row-not-found";
}

/**
 * Attempts to safely jump to a row in the AG Grid instance.
 * Ensures that grid is ready, locates the row, deselects others,
 * selects the target, scrolls to it, and flashes it for visual confirmation.
 */
export function tryJumpToRow(
	gridApi: GridApi | null | undefined,
	rowId: string | null | undefined,
): JumpResult {
	if (!rowId) {
		return { success: false, reason: "no-row-id" };
	}

	if (!gridApi) {
		return { success: false, reason: "grid-not-ready" };
	}

	try {
		// A safe way to check if the grid API is destroyed
		if (gridApi.isDestroyed()) {
			return { success: false, reason: "grid-destroyed" };
		}
		// Also verify we can access rows
		gridApi.getDisplayedRowCount();
	} catch {
		return { success: false, reason: "grid-destroyed" };
	}

	const rowNode: IRowNode | undefined = gridApi.getRowNode(rowId) ?? undefined;

	if (!rowNode) {
		return { success: false, reason: "row-not-found" };
	}

	// 1. Clear any previous selections
	gridApi.deselectAll();

	// 2. Select ONLY the target row
	rowNode.setSelected(true, true, "api");

	// 3. Ensure the node is visible in the viewport
	ensurePagedRowVisible(gridApi, rowNode);

	// 4. Flash the cells to draw attention
	gridApi.flashCells({
		rowNodes: [rowNode],
		flashDuration: 500,
		fadeDuration: 500,
	});

	return { success: true };
}

export function trySelectRowsByVin(
	gridApi: GridApi | null | undefined,
	vin: string | null | undefined,
	bookingDate?: string | null,
): boolean {
	if (!vin || !gridApi) return false;
	try {
		if (gridApi.isDestroyed()) return false;
	} catch {
		return false;
	}

	gridApi.deselectAll();
	const matchingNodes: IRowNode[] = [];

	gridApi.forEachNode((node) => {
		if (
			node.data?.vin === vin &&
			(!bookingDate || node.data?.bookingDate === bookingDate)
		) {
			node.setSelected(true, false, "api");
			matchingNodes.push(node);
		}
	});

	if (matchingNodes.length > 0) {
		ensurePagedRowVisible(gridApi, matchingNodes[0]);
		gridApi.flashCells({
			rowNodes: matchingNodes,
			flashDuration: 500,
			fadeDuration: 500,
		});
	}

	return matchingNodes.length > 0;
}

/**
 * Context-aware CSV export: the selected rows that are currently visible when any
 * are, otherwise every row that passes the grid's active filters (in the current
 * sort order). Selected rows hidden by a filter are not counted, so a selection
 * that is entirely filtered out falls back to the visible rows instead of
 * producing an empty file.
 */
export function exportGridCsv<T>(
	api: GridApi<T> | null,
	params: CsvExportParams = {},
): void {
	if (!api) return;
	let visibleSelected = 0;
	api.forEachNodeAfterFilter((node) => {
		if (!node.group && node.isSelected()) visibleSelected += 1;
	});
	api.exportDataAsCsv({
		...params,
		exportedRows: "filteredAndSorted",
		onlySelected: visibleSelected > 0,
	});
}
