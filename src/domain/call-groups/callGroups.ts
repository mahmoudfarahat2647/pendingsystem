import type { OrderStage } from "@/domain/order/orderStage";

/**
 * Call List customizable customer groups domain rules (issue #364).
 * Pure TypeScript: zero imports from React, AG Grid, Supabase, Zustand, or schemas.
 */

export interface CallGroupAssignableRow {
	id: string;
	callGroupId?: string | null;
}

export const CALL_GROUP_COLORS = [
	"red",
	"orange",
	"amber",
	"green",
	"teal",
	"blue",
	"indigo",
	"purple",
	"pink",
	"slate",
] as const;

export type CallGroupColor = (typeof CALL_GROUP_COLORS)[number];

export const CALL_GROUP_NAME_MAX = 40;
export const UNGROUPED_GROUP_KEY = "__ungrouped__" as const;
export const CALL_GROUP_ROW_ID_PREFIX = "group:" as const;

export interface CallGroup {
	id: string;
	name: string;
	color: CallGroupColor;
	sortOrder: number;
	createdAt: string;
	updatedAt: string;
}

export type CallGroupReorderDirection = "up" | "down";

export interface CallListGroupHeaderItem {
	kind: "group";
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
}

export interface CallListCustomerRowItem<
	TRow extends CallGroupAssignableRow = CallGroupAssignableRow,
> {
	kind: "row";
	id: string;
	groupId: string | null;
	groupKey: string;
	row: TRow;
}

export type CallListProjectionItem<
	TRow extends CallGroupAssignableRow = CallGroupAssignableRow,
> = CallListGroupHeaderItem | CallListCustomerRowItem<TRow>;

export interface CallListProjectionResult<
	TRow extends CallGroupAssignableRow = CallGroupAssignableRow,
> {
	mode: "flat" | "grouped";
	items: CallListProjectionItem<TRow>[];
}

export function isCallGroupColor(value: string): value is CallGroupColor {
	return (CALL_GROUP_COLORS as readonly string[]).includes(value);
}

export function normalizeCallGroupName(name: string): string {
	return name.trim().toLowerCase();
}

export function hasDuplicateCallGroupName(
	groups: readonly Pick<CallGroup, "id" | "name">[],
	name: string,
	excludeId?: string,
): boolean {
	const normalized = normalizeCallGroupName(name);
	if (!normalized) return false;
	return groups.some(
		(group) =>
			group.id !== excludeId &&
			normalizeCallGroupName(group.name) === normalized,
	);
}

export function sortCallGroups(groups: readonly CallGroup[]): CallGroup[] {
	return [...groups].sort((a, b) => {
		if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
		const createdCmp = a.createdAt.localeCompare(b.createdAt);
		if (createdCmp !== 0) return createdCmp;
		return a.id.localeCompare(b.id);
	});
}

export function toCallGroupRowId(groupId: string | null): string {
	return `${CALL_GROUP_ROW_ID_PREFIX}${groupId ?? UNGROUPED_GROUP_KEY}`;
}

export function resolveRowGroupId(
	row: Pick<CallGroupAssignableRow, "callGroupId">,
	validGroupIds: ReadonlySet<string>,
): string | null {
	const raw = row.callGroupId;
	if (!raw) return null;
	return validGroupIds.has(raw) ? raw : null;
}

export function resolveRowGroupKey(
	row: Pick<CallGroupAssignableRow, "callGroupId">,
	validGroupIds: ReadonlySet<string>,
): string {
	return resolveRowGroupId(row, validGroupIds) ?? UNGROUPED_GROUP_KEY;
}

/**
 * Stage-transition invariant for `callGroupId`:
 * - Same stage (`call -> call`, etc.): preserve (`false`)
 * - Paired freeze transitions (`call -> freeze` and `freeze -> call`): preserve (`false`)
 * - Every other stage change (leaving Call List or entering Call List from any
 *   non-freeze stage): clear to `null` (`true`)
 */
export function shouldClearCallGroupOnStageChange(
	fromStage: OrderStage | undefined,
	toStage: OrderStage,
): boolean {
	if (!fromStage) return toStage !== "call";
	if (fromStage === toStage) return false;
	if (fromStage === "call" && toStage === "freeze") return false;
	if (fromStage === "freeze" && toStage === "call") return false;
	return true;
}

export interface ProjectCallListRowsParams<
	TRow extends CallGroupAssignableRow = CallGroupAssignableRow,
> {
	rows: readonly TRow[];
	groups: readonly CallGroup[];
	collapsedGroupKeys: ReadonlySet<string>;
	matchingCountsByGroupKey?: ReadonlyMap<string, number>;
	ungroupedLabel: string;
}

/**
 * Projects Call List customer rows and group definitions into a flat or grouped
 * ordered list ready for any grid/list adapter.
 *
 * Rules:
 * - When `groups.length === 0`, returns `mode: "flat"` (no Ungrouped header).
 * - When >=1 custom group exists, returns `mode: "grouped"`:
 *   - Custom groups appear in `sortOrder`, remaining visible even when empty.
 *   - Ungrouped appears at the bottom ONLY when it has at least one row.
 *   - Rows referencing missing/deleted group IDs fall back to Ungrouped.
 *   - Collapsed groups emit their header (with accurate count) and omit child rows.
 */
export function projectCallListRows<TRow extends CallGroupAssignableRow>({
	rows,
	groups,
	collapsedGroupKeys,
	matchingCountsByGroupKey,
	ungroupedLabel,
}: ProjectCallListRowsParams<TRow>): CallListProjectionResult<TRow> {
	if (groups.length === 0) {
		return {
			mode: "flat",
			items: rows.map((row) => ({
				kind: "row",
				id: row.id,
				groupId: null,
				groupKey: UNGROUPED_GROUP_KEY,
				row,
			})),
		};
	}

	const sortedGroups = sortCallGroups(groups);
	const validGroupIds = new Set(sortedGroups.map((group) => group.id));
	const buckets = new Map<string, TRow[]>();

	for (const group of sortedGroups) {
		buckets.set(group.id, []);
	}
	buckets.set(UNGROUPED_GROUP_KEY, []);

	for (const row of rows) {
		const key = resolveRowGroupKey(row, validGroupIds);
		const bucket = buckets.get(key);
		if (bucket) {
			bucket.push(row);
		} else {
			buckets.get(UNGROUPED_GROUP_KEY)?.push(row);
		}
	}

	const items: CallListProjectionItem<TRow>[] = [];

	sortedGroups.forEach((group, index) => {
		const groupRows = buckets.get(group.id) ?? [];
		const collapsed = collapsedGroupKeys.has(group.id);
		const count = matchingCountsByGroupKey?.get(group.id) ?? groupRows.length;

		items.push({
			kind: "group",
			id: toCallGroupRowId(group.id),
			groupId: group.id,
			groupKey: group.id,
			isUngrouped: false,
			name: group.name,
			color: group.color,
			sortOrder: group.sortOrder,
			count,
			totalCount: groupRows.length,
			collapsed,
			canMoveUp: index > 0,
			canMoveDown: index < sortedGroups.length - 1,
		});

		if (!collapsed) {
			for (const row of groupRows) {
				items.push({
					kind: "row",
					id: row.id,
					groupId: group.id,
					groupKey: group.id,
					row,
				});
			}
		}
	});

	const ungroupedRows = buckets.get(UNGROUPED_GROUP_KEY) ?? [];
	if (ungroupedRows.length > 0) {
		const collapsed = collapsedGroupKeys.has(UNGROUPED_GROUP_KEY);
		const count =
			matchingCountsByGroupKey?.get(UNGROUPED_GROUP_KEY) ??
			ungroupedRows.length;

		items.push({
			kind: "group",
			id: toCallGroupRowId(null),
			groupId: null,
			groupKey: UNGROUPED_GROUP_KEY,
			isUngrouped: true,
			name: ungroupedLabel,
			color: "slate",
			sortOrder: Number.MAX_SAFE_INTEGER,
			count,
			totalCount: ungroupedRows.length,
			collapsed,
			canMoveUp: false,
			canMoveDown: false,
		});

		if (!collapsed) {
			for (const row of ungroupedRows) {
				items.push({
					kind: "row",
					id: row.id,
					groupId: null,
					groupKey: UNGROUPED_GROUP_KEY,
					row,
				});
			}
		}
	}

	return {
		mode: "grouped",
		items,
	};
}

export function countMatchingRowsByGroupKey(
	rows: readonly Pick<CallGroupAssignableRow, "callGroupId">[],
	validGroupIds: ReadonlySet<string>,
): Map<string, number> {
	const counts = new Map<string, number>();
	for (const row of rows) {
		const key = resolveRowGroupKey(row, validGroupIds);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return counts;
}

export interface DisplayedGroupSlot {
	isGroupHeader: boolean;
	groupId: string | null;
}

/**
 * Resolves the target custom group ID (or `null` for Ungrouped) from a visual
 * drop index in the displayed item list. Returns `undefined` if there are no
 * displayed items to target.
 */
export function resolveDropTargetGroupId(
	displayedItems: readonly DisplayedGroupSlot[],
	overIndex: number,
): string | null | undefined {
	if (displayedItems.length === 0) return undefined;

	const clampedIndex =
		overIndex < 0
			? displayedItems.length - 1
			: Math.min(overIndex, displayedItems.length - 1);

	const directItem = displayedItems[clampedIndex];
	if (directItem) {
		return directItem.groupId;
	}

	for (let i = clampedIndex; i >= 0; i -= 1) {
		const item = displayedItems[i];
		if (item?.isGroupHeader) {
			return item.groupId;
		}
	}

	return undefined;
}
