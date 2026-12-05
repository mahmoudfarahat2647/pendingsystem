import { describe, expect, it } from "vitest";
import {
	CALL_GROUP_ROW_ID_PREFIX,
	type CallGroup,
	countMatchingRowsByGroupKey,
	hasDuplicateCallGroupName,
	projectCallListRows,
	resolveDropTargetGroupId,
	shouldClearCallGroupOnStageChange,
	UNGROUPED_GROUP_KEY,
} from "@/domain/call-groups/callGroups";
import { filterRowsByAgFilterModel } from "@/domain/call-groups/callListFilter";
import { ORDER_STAGE_VALUES } from "@/domain/order/orderStage";
import type { PendingRow } from "@/types";

function makeRow(overrides: Partial<PendingRow> = {}): PendingRow {
	return {
		id: "row-1",
		baseId: "B1",
		trackingId: "T1",
		customerName: "Alice",
		mobile: "01000000000",
		parts: [],
		status: "Pending",
		rDate: "2026-01-01",
		requester: "Req",
		acceptedBy: "Acc",
		sabNumber: "SAB-1",
		model: "Logan",
		cntrRdg: 1200,
		repairSystem: "Brakes",
		startWarranty: "",
		endWarranty: "",
		remainTime: "",
		partNumber: "PN-1",
		description: "Pad Set",
		quantity: 2,
		vin: "VF1TESTVIN0000001",
		stage: "call",
		callGroupId: null,
		...overrides,
	};
}

function makeGroup(overrides: Partial<CallGroup> = {}): CallGroup {
	return {
		id: "11111111-1111-4111-8111-111111111111",
		name: "Urgent",
		color: "red",
		sortOrder: 0,
		createdAt: "2026-12-01T10:00:00.000Z",
		updatedAt: "2026-12-01T10:00:00.000Z",
		...overrides,
	};
}

describe("callGroups domain", () => {
	it("returns flat projection with zero headers when no custom groups exist", () => {
		const rows = [
			makeRow({ id: "r1" }),
			makeRow({ id: "r2", callGroupId: "stale-id" }),
		];
		const result = projectCallListRows({
			rows,
			groups: [],
			collapsedGroupKeys: new Set(),
			ungroupedLabel: "Ungrouped",
		});

		expect(result.mode).toBe("flat");
		expect(result.items).toHaveLength(2);
		expect(result.items.every((item) => item.kind === "row")).toBe(true);
	});

	it("projects custom groups in sortOrder, keeps empty custom groups visible, and puts Ungrouped at the bottom only when non-empty", () => {
		const g1 = makeGroup({ id: "g1", name: "Second In Input", sortOrder: 1 });
		const g2 = makeGroup({ id: "g2", name: "First In Order", sortOrder: 0 });
		const emptyGroup = makeGroup({
			id: "g3",
			name: "Empty Group",
			sortOrder: 2,
		});
		const rows = [
			makeRow({ id: "r1", callGroupId: "g1" }),
			makeRow({ id: "r2", callGroupId: "deleted-group-id" }),
			makeRow({ id: "r3", callGroupId: null }),
		];

		const result = projectCallListRows({
			rows,
			groups: [g1, g2, emptyGroup],
			collapsedGroupKeys: new Set(),
			ungroupedLabel: "Ungrouped",
		});

		expect(result.mode).toBe("grouped");
		const headers = result.items.filter((i) => i.kind === "group");
		expect(
			headers.map((h) => [h.id, h.name, h.count, h.canMoveUp, h.canMoveDown]),
		).toEqual([
			[`${CALL_GROUP_ROW_ID_PREFIX}g2`, "First In Order", 0, false, true],
			[`${CALL_GROUP_ROW_ID_PREFIX}g1`, "Second In Input", 1, true, true],
			[`${CALL_GROUP_ROW_ID_PREFIX}g3`, "Empty Group", 0, true, false],
			[
				`${CALL_GROUP_ROW_ID_PREFIX}${UNGROUPED_GROUP_KEY}`,
				"Ungrouped",
				2,
				false,
				false,
			],
		]);
	});

	it("hides Ungrouped when all rows belong to custom groups", () => {
		const g1 = makeGroup({ id: "g1" });
		const result = projectCallListRows({
			rows: [makeRow({ id: "r1", callGroupId: "g1" })],
			groups: [g1],
			collapsedGroupKeys: new Set(),
			ungroupedLabel: "Ungrouped",
		});

		expect(result.items.filter((i) => i.kind === "group")).toHaveLength(1);
	});

	it("omits child rows of collapsed groups while keeping filtered header counts accurate", () => {
		const g1 = makeGroup({ id: "g1" });
		const g2 = makeGroup({ id: "g2", name: "Other", sortOrder: 1 });
		const rows = [
			makeRow({ id: "r1", callGroupId: "g1", customerName: "Match" }),
			makeRow({ id: "r2", callGroupId: "g1", customerName: "Skip" }),
			makeRow({ id: "r3", callGroupId: "g2", customerName: "Match" }),
		];
		const validIds = new Set(["g1", "g2"]);
		const filtered = filterRowsByAgFilterModel(rows, {
			customerName: { filterType: "text", type: "equals", filter: "match" },
		});
		const counts = countMatchingRowsByGroupKey(filtered, validIds);

		const result = projectCallListRows({
			rows,
			groups: [g1, g2],
			collapsedGroupKeys: new Set(["g1"]),
			matchingCountsByGroupKey: counts,
			ungroupedLabel: "Ungrouped",
		});

		const g1Header = result.items.find(
			(i) => i.kind === "group" && i.groupId === "g1",
		);
		expect(g1Header && g1Header.kind === "group" ? g1Header.count : -1).toBe(1);
		expect(result.items.some((i) => i.kind === "row" && i.id === "r1")).toBe(
			false,
		);
		expect(result.items.some((i) => i.kind === "row" && i.id === "r3")).toBe(
			true,
		);
	});

	it("detects duplicate group names case-insensitively and ignores current group ID", () => {
		const groups = [makeGroup({ id: "g1", name: "Urgent VIP" })];
		expect(hasDuplicateCallGroupName(groups, "  urgent vip ")).toBe(true);
		expect(hasDuplicateCallGroupName(groups, "urgent vip", "g1")).toBe(false);
		expect(hasDuplicateCallGroupName(groups, "New Group")).toBe(false);
	});

	it("enforces shouldClearCallGroupOnStageChange across every stage pair", () => {
		for (const from of ORDER_STAGE_VALUES) {
			for (const to of ORDER_STAGE_VALUES) {
				const shouldClear = shouldClearCallGroupOnStageChange(from, to);
				const shouldPreserve =
					from === to ||
					(from === "call" && to === "freeze") ||
					(from === "freeze" && to === "call");
				expect(shouldClear).toBe(!shouldPreserve);
			}
		}
	});

	it("evaluates AG Grid combined/number/text filter models and resolves drop target group ID", () => {
		const rows = [
			makeRow({ id: "r1", customerName: "Alpha", quantity: 1 }),
			makeRow({ id: "r2", customerName: "Beta", quantity: 5 }),
			makeRow({ id: "r3", customerName: "Gamma", quantity: 3 }),
		];

		const filtered = filterRowsByAgFilterModel(rows, {
			quantity: {
				filterType: "number",
				operator: "OR",
				conditions: [
					{ filterType: "number", type: "equals", filter: 1 },
					{ filterType: "number", type: "greaterThan", filter: 4 },
				],
			},
		});
		expect(filtered.map((r) => r.id)).toEqual(["r1", "r2"]);

		const slots = [
			{ isGroupHeader: true, groupId: "g1" },
			{ isGroupHeader: false, groupId: "g1" },
			{ isGroupHeader: true, groupId: null },
		];
		expect(resolveDropTargetGroupId(slots, 0)).toBe("g1");
		expect(resolveDropTargetGroupId(slots, 2)).toBeNull();
		expect(resolveDropTargetGroupId(slots, -1)).toBeNull();
		expect(resolveDropTargetGroupId([], 0)).toBeUndefined();
	});
});
