import "@testing-library/jest-dom";
import {
	act,
	fireEvent,
	render,
	renderHook,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IRowNode, PostSortRowsParams } from "ag-grid-community";
import { describe, expect, it, vi } from "vitest";
import { AddGroupPopover } from "@/components/call-list/AddGroupPopover";
import {
	CallGroupHeaderRenderer,
	type CallGroupHeaderRendererParams,
} from "@/components/call-list/CallGroupHeaderRenderer";
import {
	type CallGroupHeaderGridRow,
	type CallListGridRow,
	createCallListPostSortRows,
	enhanceCallListColumnsForGroups,
	exportCallListCsvWithoutGroups,
} from "@/components/call-list/callGroupGridAdapter";
import { MoveToGroupDropdown } from "@/components/call-list/MoveToGroupDropdown";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { CallGroup } from "@/domain/call-groups/callGroups";
import {
	COLLAPSED_CALL_GROUPS_STORAGE_KEY,
	useCollapsedCallGroups,
} from "@/hooks/useCollapsedCallGroups";
import type { PendingRow } from "@/types";

const G1: CallGroup = {
	id: "11111111-1111-4111-8111-111111111111",
	name: "Urgent",
	color: "red",
	sortOrder: 0,
	createdAt: "2026-12-01T10:00:00.000Z",
	updatedAt: "2026-12-01T10:00:00.000Z",
};

const G2: CallGroup = {
	id: "22222222-2222-4222-8222-222222222222",
	name: "Callback Later",
	color: "blue",
	sortOrder: 1,
	createdAt: "2026-12-01T10:00:00.000Z",
	updatedAt: "2026-12-01T10:00:00.000Z",
};

function makeCustomerRow(overrides: Partial<PendingRow> = {}): PendingRow {
	return {
		id: "row-1",
		baseId: "B1",
		trackingId: "T1",
		customerName: "Zaid",
		mobile: "01000000000",
		parts: [],
		status: "Pending",
		rDate: "2026-12-01",
		requester: "Req",
		acceptedBy: "Acc",
		sabNumber: "SAB-1",
		model: "Logan",
		cntrRdg: 1000,
		repairSystem: "Brakes",
		startWarranty: "",
		endWarranty: "",
		remainTime: "",
		partNumber: "PN-1",
		description: "Part",
		quantity: 1,
		vin: "VF1TESTVIN0000001",
		stage: "call",
		callGroupId: G1.id,
		...overrides,
	};
}

function makeHeaderRow(
	overrides: Partial<CallGroupHeaderGridRow> = {},
): CallGroupHeaderGridRow {
	return {
		__callGroupHeader: true,
		id: `group:${G1.id}`,
		groupId: G1.id,
		groupKey: G1.id,
		isUngrouped: false,
		name: G1.name,
		color: G1.color,
		sortOrder: 0,
		count: 2,
		totalCount: 2,
		collapsed: false,
		canMoveUp: false,
		canMoveDown: true,
		...overrides,
	};
}

describe("AddGroupPopover", () => {
	it("validates blank and duplicate names and calls onCreateGroup with chosen color", async () => {
		const user = userEvent.setup();
		const onCreateGroup = vi.fn().mockResolvedValue({
			...G1,
			id: "33333333-3333-4333-8333-333333333333",
			name: "VIP",
			color: "green",
		});

		render(
			<AddGroupPopover existingGroups={[G1]} onCreateGroup={onCreateGroup} />,
		);

		await user.click(screen.getByRole("button", { name: /Add Group/i }));
		await user.click(screen.getByRole("button", { name: "Create" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Group name is required",
		);

		const nameInput = screen.getByLabelText("Group name");
		await user.type(nameInput, "urgent");
		await user.click(screen.getByRole("button", { name: "Create" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"already exists",
		);
		expect(onCreateGroup).not.toHaveBeenCalled();

		await user.clear(nameInput);
		await user.type(nameInput, "VIP");
		await user.click(screen.getByRole("radio", { name: "Green" }));
		await user.click(screen.getByRole("button", { name: "Create" }));

		await waitFor(() => {
			expect(onCreateGroup).toHaveBeenCalledWith({
				name: "VIP",
				color: "green",
			});
		});
	});
});

function makeRendererParams(
	overrides: Partial<CallGroupHeaderRendererParams>,
): CallGroupHeaderRendererParams {
	return {
		value: undefined,
		valueFormatted: undefined,
		data: makeHeaderRow(),
		node: {} as CallGroupHeaderRendererParams["node"],
		api: {} as CallGroupHeaderRendererParams["api"],
		context: undefined,
		getValue: () => undefined,
		setValue: () => undefined,
		formatValue: () => "",
		refreshCell: () => undefined,
		eGridCell: document.createElement("div"),
		eParentOfValue: document.createElement("div"),
		registerRowDragger: () => undefined,
		setTooltip: () => undefined,
		...overrides,
	};
}

describe("CallGroupHeaderRenderer", () => {
	it("toggles collapse, shows custom group menu with boundary-disabled Move Up, and hides menu for Ungrouped", async () => {
		const user = userEvent.setup();
		const onToggleCollapse = vi.fn();
		const onOpenRename = vi.fn();
		const onRequestDelete = vi.fn();

		const { rerender } = render(
			<CallGroupHeaderRenderer
				{...makeRendererParams({
					data: makeHeaderRow(),
					onToggleCollapse,
					onOpenRename,
					onRequestDelete,
				})}
			/>,
		);

		const toggleBtn = screen.getByRole("button", {
			name: /Toggle group: Urgent/i,
		});
		expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
		await user.click(toggleBtn);
		expect(onToggleCollapse).toHaveBeenCalledWith(G1.id);

		await user.click(
			screen.getByRole("button", { name: /Group actions: Urgent/i }),
		);
		expect(screen.getByRole("menuitem", { name: "Move Up" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
		expect(
			screen.getByRole("menuitem", { name: "Move Down" }),
		).not.toHaveAttribute("aria-disabled", "true");

		await user.click(screen.getByRole("menuitem", { name: "Rename" }));
		expect(onOpenRename).toHaveBeenCalledWith(G1.id);

		rerender(
			<CallGroupHeaderRenderer
				{...makeRendererParams({
					data: makeHeaderRow({
						id: "group:__ungrouped__",
						groupId: null,
						groupKey: "__ungrouped__",
						isUngrouped: true,
						name: "Ungrouped",
						color: "slate",
					}),
					onToggleCollapse,
				})}
			/>,
		);

		expect(
			screen.queryByRole("button", { name: /Group actions/i }),
		).not.toBeInTheDocument();
	});
});

describe("MoveToGroupDropdown", () => {
	it("is disabled when canEditRows is false and triggers onMoveToGroup with target ID or null", async () => {
		const user = userEvent.setup();
		const onMoveToGroup = vi.fn();

		const { rerender } = render(
			<TooltipProvider>
				<MoveToGroupDropdown
					groups={[G1, G2]}
					selectedCount={2}
					canEditRows={false}
					onMoveToGroup={onMoveToGroup}
				/>
			</TooltipProvider>,
		);

		expect(
			screen.getByRole("button", { name: /Move selected rows to group/i }),
		).toBeDisabled();

		rerender(
			<TooltipProvider>
				<MoveToGroupDropdown
					groups={[G1, G2]}
					selectedCount={2}
					canEditRows={true}
					onMoveToGroup={onMoveToGroup}
				/>
			</TooltipProvider>,
		);

		await user.click(
			screen.getByRole("button", { name: /Move selected rows to group/i }),
		);
		await user.click(screen.getByRole("menuitem", { name: "Callback Later" }));
		expect(onMoveToGroup).toHaveBeenCalledWith(G2.id);

		await user.click(
			screen.getByRole("button", { name: /Move selected rows to group/i }),
		);
		fireEvent.click(screen.getByRole("menuitem", { name: /Ungrouped/i }));
		expect(onMoveToGroup).toHaveBeenLastCalledWith(null);
	});
});

describe("callGroupGridAdapter sorting, filtering, and CSV isolation", () => {
	it("re-groups AG Grid sorted customer rows under their group headers without scrambling groups", () => {
		const postSort = createCallListPostSortRows(
			[G1, G2],
			new Set([G1.id, G2.id]),
		);

		const nodes = [
			{
				data: makeCustomerRow({
					id: "r-g2-a",
					customerName: "Aaron",
					callGroupId: G2.id,
				}),
			},
			{
				data: makeCustomerRow({
					id: "r-g1-a",
					customerName: "Bravo",
					callGroupId: G1.id,
				}),
			},
			{
				data: makeHeaderRow({
					groupKey: G2.id,
					groupId: G2.id,
					id: `group:${G2.id}`,
				}),
			},
			{
				data: makeCustomerRow({
					id: "r-ung",
					customerName: "Charlie",
					callGroupId: null,
				}),
			},
			{
				data: makeHeaderRow({
					groupKey: G1.id,
					groupId: G1.id,
					id: `group:${G1.id}`,
				}),
			},
			{
				data: makeCustomerRow({
					id: "r-g1-b",
					customerName: "Delta",
					callGroupId: G1.id,
				}),
			},
			{
				data: makeHeaderRow({
					groupKey: "__ungrouped__",
					groupId: null,
					isUngrouped: true,
					id: "group:__ungrouped__",
				}),
			},
		] as IRowNode<CallListGridRow>[];

		postSort({ nodes } as PostSortRowsParams<CallListGridRow>);
		expect(nodes.map((n) => n.data?.id)).toEqual([
			`group:${G1.id}`,
			"r-g1-a",
			"r-g1-b",
			`group:${G2.id}`,
			"r-g2-a",
			"group:__ungrouped__",
			"r-ung",
		]);
	});

	it("keeps group headers passing text column filters and skips headers on CSV export", () => {
		const enhanced = enhanceCallListColumnsForGroups(
			[
				{
					headerName: "CUSTOMER NAME",
					field: "customerName",
					filter: "agTextColumnFilter",
				},
			],
			{
				hasCustomGroups: true,
				canDragRows: true,
				getSelectedCount: () => 1,
				formatDragText: (_c, name) => name,
			},
		);

		const col = enhanced[0];
		const header = makeHeaderRow();
		const filterVal = (
			col.filterValueGetter as (p: { data: CallListGridRow }) => unknown
		)({
			data: header,
		});
		const textMatcher = (
			col.filterParams as {
				textMatcher: (p: {
					filterOption: string;
					value: unknown;
					filterText: string;
				}) => boolean;
			}
		).textMatcher;
		expect(
			textMatcher({
				filterOption: "contains",
				value: filterVal,
				filterText: "nonmatching",
			}),
		).toBe(true);

		const exportDataAsCsv = vi.fn();
		exportCallListCsvWithoutGroups({ exportDataAsCsv } as never);
		const shouldSkip = exportDataAsCsv.mock.calls[0][0]
			.shouldRowBeSkipped as (p: {
			node: { data: CallListGridRow };
		}) => boolean;
		expect(shouldSkip({ node: { data: header } })).toBe(true);
		expect(shouldSkip({ node: { data: makeCustomerRow() } })).toBe(false);
	});
});

describe("useCollapsedCallGroups synchronous expandGroupsForRows", () => {
	it("synchronously returns true and persists expanded state when a collapsed group is expanded", () => {
		window.localStorage.setItem(
			COLLAPSED_CALL_GROUPS_STORAGE_KEY,
			JSON.stringify([G1.id]),
		);

		const { result } = renderHook(() => useCollapsedCallGroups([G1, G2]));
		expect(result.current.collapsedGroupKeys.has(G1.id)).toBe(true);

		let didExpand = false;
		act(() => {
			didExpand = result.current.expandGroupsForRows(
				[makeCustomerRow({ callGroupId: G1.id })],
				new Set([G1.id, G2.id]),
			);
		});

		expect(didExpand).toBe(true);
		expect(result.current.collapsedGroupKeys.has(G1.id)).toBe(false);

		let didExpandAgain = true;
		act(() => {
			didExpandAgain = result.current.expandGroupsForRows(
				[makeCustomerRow({ callGroupId: G1.id })],
				new Set([G1.id, G2.id]),
			);
		});
		expect(didExpandAgain).toBe(false);
	});
});
