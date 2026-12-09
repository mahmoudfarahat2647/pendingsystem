import type {
	ColDef,
	GridApi,
	INumberFilterParams,
	IRowNode,
	ITextFilterParams,
	PostSortRowsParams,
	RowDragCallbackParams,
	ShouldRowBeSkippedParams,
	TextMatcherParams,
	ValueGetterParams,
} from "ag-grid-community";
import {
	type CallGroup,
	type CallGroupColor,
	type CallListProjectionResult,
	resolveDropTargetGroupId,
	resolveRowGroupId,
	resolveRowGroupKey,
	sortCallGroups,
	UNGROUPED_GROUP_KEY,
} from "@/domain/call-groups/callGroups";
import { exportGridCsv } from "@/lib/ag-grid-helpers";
import type { PendingRow } from "@/types";

export const CALL_GROUP_HEADER_FILTER_SENTINEL =
	"__CALL_GROUP_HEADER_PASSTHROUGH__";

export interface CallGroupHeaderGridRow {
	__callGroupHeader: true;
	id: string;
	groupId: string | null;
	groupKey: string;
	isUngrouped: boolean;
	name: string;
	color: CallGroupColor;
	sortOrder: number;
	count: number;
	totalCount: number;
	collapsed: boolean;
	canMoveUp: boolean;
	canMoveDown: boolean;
	vin?: string;
}

export type CallListGridRow = PendingRow | CallGroupHeaderGridRow;

export function isCallGroupHeaderRow(
	row: unknown,
): row is CallGroupHeaderGridRow {
	return (
		typeof row === "object" &&
		row !== null &&
		"__callGroupHeader" in row &&
		(row as { __callGroupHeader?: unknown }).__callGroupHeader === true
	);
}

export function toCallListGridRows(
	projection: CallListProjectionResult<PendingRow>,
): CallListGridRow[] {
	return projection.items.map((item) =>
		item.kind === "group"
			? {
					__callGroupHeader: true,
					id: item.id,
					groupId: item.groupId,
					groupKey: item.groupKey,
					isUngrouped: item.isUngrouped,
					name: item.name,
					color: item.color,
					sortOrder: item.sortOrder,
					count: item.count,
					totalCount: item.totalCount,
					collapsed: item.collapsed,
					canMoveUp: item.canMoveUp,
					canMoveDown: item.canMoveDown,
				}
			: item.row,
	);
}

/**
 * AG Grid `postSortRows` hook that preserves AG Grid's native sorted order
 * of customer rows *within* each group while pinning every group header above
 * its customer rows in canonical `sortOrder` (and keeping Ungrouped last).
 */
export function createCallListPostSortRows(
	groups: readonly CallGroup[],
	validGroupIds: ReadonlySet<string>,
): (params: PostSortRowsParams<CallListGridRow>) => void {
	const sortedGroups = sortCallGroups(groups);

	return (params: PostSortRowsParams<CallListGridRow>) => {
		if (sortedGroups.length === 0) return;

		const headerByKey = new Map<string, IRowNode<CallListGridRow>>();
		const rowsByKey = new Map<string, IRowNode<CallListGridRow>[]>();
		const orderedKeys = [...sortedGroups.map((g) => g.id), UNGROUPED_GROUP_KEY];

		for (const key of orderedKeys) {
			rowsByKey.set(key, []);
		}

		for (const node of params.nodes) {
			const data = node.data;
			if (!data) continue;
			if (isCallGroupHeaderRow(data)) {
				headerByKey.set(data.groupKey, node);
			} else {
				const key = resolveRowGroupKey(data, validGroupIds);
				const bucket = rowsByKey.get(key);
				if (bucket) {
					bucket.push(node);
				} else {
					rowsByKey.get(UNGROUPED_GROUP_KEY)?.push(node);
				}
			}
		}

		const reordered: IRowNode<CallListGridRow>[] = [];
		for (const key of orderedKeys) {
			const header = headerByKey.get(key);
			if (header) {
				reordered.push(header);
			}
			const bucket = rowsByKey.get(key);
			if (bucket && bucket.length > 0) {
				reordered.push(...bucket);
			}
		}

		params.nodes.splice(0, params.nodes.length, ...reordered);
	};
}

function matchesDefaultTextOption(
	filterOption: string | null | undefined,
	value: unknown,
	filterText: string | null,
): boolean {
	const target = (filterText ?? "").toLowerCase();
	const cell =
		value === null || value === undefined ? "" : String(value).toLowerCase();
	switch (filterOption) {
		case "equals":
			return cell === target;
		case "notEqual":
			return cell !== target;
		case "contains":
			return cell.includes(target);
		case "notContains":
			return !cell.includes(target);
		case "startsWith":
			return cell.startsWith(target);
		case "endsWith":
			return cell.endsWith(target);
		default:
			return cell.includes(target);
	}
}

export interface EnhanceCallListColumnsOptions {
	hasCustomGroups: boolean;
	canDragRows: boolean;
	getSelectedCount: () => number;
	formatDragText: (count: number, fallbackName: string) => string;
}

/**
 * Enhances Call List columns for grouped grids without modifying shared
 * `getCallColumns`:
 * 1. Keeps group header rows visible through column/floating filters.
 * 2. Enables unmanaged row drag on customer rows (never on headers) when
 *    custom groups exist and editing is unlocked.
 */
export function enhanceCallListColumnsForGroups(
	columns: ColDef<PendingRow>[],
	options: EnhanceCallListColumnsOptions,
): ColDef<CallListGridRow>[] {
	return columns.map((col) => {
		const typedCol = col as unknown as ColDef<CallListGridRow>;
		let nextCol: ColDef<CallListGridRow> = { ...typedCol };

		// Preserve group headers through AG Grid number filter on quantity
		if (typedCol.filter === "agNumberColumnFilter") {
			const existingNumberParams =
				(typedCol.filterParams as INumberFilterParams | undefined) ?? {};
			nextCol = {
				...nextCol,
				filterParams: {
					...existingNumberParams,
					includeBlanksInEquals: true,
					includeBlanksInNotEqual: true,
					includeBlanksInGreaterThan: true,
					includeBlanksInLessThan: true,
					includeBlanksInRange: true,
					filterOptions: existingNumberParams.filterOptions ?? [
						"equals",
						"notEqual",
						"lessThan",
						"lessThanOrEqual",
						"greaterThan",
						"greaterThanOrEqual",
						"inRange",
						{
							displayKey: "blankRows",
							displayName: "Blank",
							numberOfInputs: 0,
							predicate: (_filterValues, cellValue) =>
								cellValue === null ||
								cellValue === undefined ||
								(typeof cellValue === "string" && cellValue.trim() === ""),
						},
						{
							displayKey: "nonBlankRows",
							displayName: "Not blank",
							numberOfInputs: 0,
							predicate: (_filterValues, cellValue) => {
								if (cellValue === null || cellValue === undefined) {
									// Header nodes have null quantity; always pass them through
									return true;
								}
								return (
									typeof cellValue !== "string" || cellValue.trim().length > 0
								);
							},
						},
					],
				} satisfies INumberFilterParams,
			};
		} else if (typedCol.filter !== false && typedCol.field) {
			// Pass group header rows through default/text column filters via sentinel
			const fieldName = typedCol.field as keyof PendingRow;
			const baseValueGetter = typedCol.valueGetter;
			const existingFilterParams =
				(typedCol.filterParams as ITextFilterParams | undefined) ?? {};
			const existingMatcher = existingFilterParams.textMatcher;

			nextCol = {
				...nextCol,
				filterValueGetter: (params: ValueGetterParams<CallListGridRow>) => {
					if (!params.data) return "";
					if (isCallGroupHeaderRow(params.data)) {
						return CALL_GROUP_HEADER_FILTER_SENTINEL;
					}
					if (typeof typedCol.filterValueGetter === "function") {
						return typedCol.filterValueGetter(params);
					}
					if (typeof baseValueGetter === "function") {
						return baseValueGetter(params);
					}
					return (params.data as PendingRow)[fieldName] ?? "";
				},
				filterParams: {
					...existingFilterParams,
					filterOptions: existingFilterParams.filterOptions ?? [
						"contains",
						"notContains",
						"equals",
						"notEqual",
						"startsWith",
						"endsWith",
						{
							displayKey: "blankRows",
							displayName: "Blank",
							numberOfInputs: 0,
							predicate: (_filterValues, cellValue) => {
								if (
									typeof cellValue === "string" &&
									cellValue.toLowerCase() ===
										CALL_GROUP_HEADER_FILTER_SENTINEL.toLowerCase()
								) {
									return true;
								}
								return (
									cellValue === null ||
									cellValue === undefined ||
									(typeof cellValue === "string" && cellValue.trim() === "")
								);
							},
						},
						{
							displayKey: "nonBlankRows",
							displayName: "Not blank",
							numberOfInputs: 0,
							predicate: (_filterValues, cellValue) => {
								if (
									typeof cellValue === "string" &&
									cellValue.toLowerCase() ===
										CALL_GROUP_HEADER_FILTER_SENTINEL.toLowerCase()
								) {
									return true;
								}
								if (cellValue === null || cellValue === undefined) {
									return false;
								}
								return (
									typeof cellValue !== "string" || cellValue.trim().length > 0
								);
							},
						},
					],
					textMatcher: (params: TextMatcherParams) => {
						const rawVal =
							params.value === null || params.value === undefined
								? ""
								: String(params.value);
						if (
							rawVal.toLowerCase() ===
							CALL_GROUP_HEADER_FILTER_SENTINEL.toLowerCase()
						) {
							return true;
						}
						if (existingMatcher) {
							return existingMatcher(params);
						}
						return matchesDefaultTextOption(
							params.filterOption,
							params.value,
							params.filterText,
						);
					},
				} satisfies ITextFilterParams,
			};
		}

		// Enable row drag handle directly on CUSTOMER NAME when grouped and unlocked
		if (typedCol.field === "customerName" && options.hasCustomGroups) {
			nextCol = {
				...nextCol,
				rowDrag: (params: RowDragCallbackParams<CallListGridRow>) =>
					options.canDragRows &&
					Boolean(params.data) &&
					!isCallGroupHeaderRow(params.data),
				rowDragText: (params) => {
					const data = params.rowNode?.data;
					const fallbackName =
						data && !isCallGroupHeaderRow(data)
							? data.customerName || data.vin || ""
							: "";
					const selectedCount = options.getSelectedCount();
					const count =
						params.rowNode?.isSelected?.() && selectedCount > 1
							? selectedCount
							: 1;
					return options.formatDragText(count, fallbackName);
				},
			};
		}

		return nextCol;
	});
}

export function resolveGridDropTargetGroupId(
	gridApi: GridApi | null,
	overIndex: number,
	validGroupIds: ReadonlySet<string>,
	overData?: CallListGridRow,
): string | null | undefined {
	if (overData) {
		return isCallGroupHeaderRow(overData)
			? overData.groupId
			: resolveRowGroupId(overData, validGroupIds);
	}
	if (!gridApi) return undefined;
	try {
		if (gridApi.isDestroyed()) return undefined;
	} catch {
		return undefined;
	}

	const count = gridApi.getDisplayedRowCount();
	if (count === 0) return undefined;

	const slots: { isGroupHeader: boolean; groupId: string | null }[] = [];
	for (let i = 0; i < count; i += 1) {
		const data = gridApi.getDisplayedRowAtIndex(i)?.data as
			| CallListGridRow
			| undefined;
		if (!data) continue;
		if (isCallGroupHeaderRow(data)) {
			slots.push({ isGroupHeader: true, groupId: data.groupId });
		} else {
			slots.push({
				isGroupHeader: false,
				groupId: resolveRowGroupId(data, validGroupIds),
			});
		}
	}

	return resolveDropTargetGroupId(slots, overIndex);
}

export function exportCallListCsvWithoutGroups(gridApi: GridApi | null): void {
	if (!gridApi) return;
	exportGridCsv(gridApi, {
		shouldRowBeSkipped: (params: ShouldRowBeSkippedParams<CallListGridRow>) =>
			isCallGroupHeaderRow(params.node?.data),
	});
}
