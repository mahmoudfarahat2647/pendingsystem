import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	fireEvent,
	render,
	renderHook,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
	IFilterOptionDef,
	IRowNode,
	PostSortRowsParams,
} from "ag-grid-community";
import type React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AddGroupPopover } from "@/components/call-list/AddGroupPopover";
import { CallGroupEditDialog } from "@/components/call-list/CallGroupEditDialog";
import {
	CallGroupHeaderRenderer,
	type CallGroupHeaderRendererParams,
} from "@/components/call-list/CallGroupHeaderRenderer";
import {
	CALL_GROUP_HEADER_FILTER_SENTINEL,
	type CallGroupHeaderGridRow,
	type CallListGridRow,
	createCallListPostSortRows,
	enhanceCallListColumnsForGroups,
	exportCallListCsvWithoutGroups,
} from "@/components/call-list/callGroupGridAdapter";
import { MoveToGroupDropdown } from "@/components/call-list/MoveToGroupDropdown";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { CallGroup } from "@/domain/call-groups/callGroups";
import { filterRowsByAgFilterModel } from "@/domain/call-groups/callListFilter";
import { useDeleteCallGroupMutation } from "@/hooks/queries/useCallGroupsQuery";
import {
	COLLAPSED_CALL_GROUPS_STORAGE_KEY,
	useCollapsedCallGroups,
} from "@/hooks/useCollapsedCallGroups";
import { getCopyForEmailRows } from "@/hooks/useCopyForEmailRows";
import { CALL_GROUPS_QUERY_KEY, getOrdersQueryKey } from "@/lib/queryClient";
import {
	CallGroupApiError,
	callGroupService,
} from "@/services/call-groups/callGroupService";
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
			<TooltipProvider>
				<AddGroupPopover existingGroups={[G1]} onCreateGroup={onCreateGroup} />
			</TooltipProvider>,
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
		exportCallListCsvWithoutGroups({
			exportDataAsCsv,
			forEachNodeAfterFilter: () => undefined,
		} as never);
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

	it("preserves persisted custom groups across cold load undefined -> loaded transition and prunes deleted IDs after load", () => {
		window.localStorage.setItem(
			COLLAPSED_CALL_GROUPS_STORAGE_KEY,
			JSON.stringify([G1.id, "99999999-9999-4999-8999-999999999999"]),
		);

		const { result, rerender } = renderHook(
			({ groups }: { groups: CallGroup[] | undefined }) =>
				useCollapsedCallGroups(groups),
			{ initialProps: { groups: undefined as CallGroup[] | undefined } },
		);

		// Before query finishes loading, saved custom group IDs must not be wiped
		expect(result.current.collapsedGroupKeys.has(G1.id)).toBe(true);
		expect(
			window.localStorage.getItem(COLLAPSED_CALL_GROUPS_STORAGE_KEY),
		).toContain(G1.id);

		// Once loaded, G1 remains collapsed while deleted UUID is pruned
		rerender({ groups: [G1, G2] });
		expect(result.current.collapsedGroupKeys.has(G1.id)).toBe(true);
		expect(
			result.current.collapsedGroupKeys.has(
				"99999999-9999-4999-8999-999999999999",
			),
		).toBe(false);
	});
});

describe("CallGroupEditDialog", () => {
	it("edits name/color, handles 409 server conflict, and skips save when unchanged", async () => {
		const user = userEvent.setup();
		const onSaveGroup = vi
			.fn()
			.mockRejectedValueOnce(new CallGroupApiError("Duplicate", 409))
			.mockResolvedValueOnce({
				group: { ...G1, name: "Renamed VIP", color: "teal" },
				groups: [{ ...G1, name: "Renamed VIP", color: "teal" }, G2],
			});
		const onOpenChange = vi.fn();

		const { rerender } = render(
			<CallGroupEditDialog
				group={G1}
				mode="rename"
				open={true}
				onOpenChange={onOpenChange}
				existingGroups={[G1, G2]}
				onSaveGroup={onSaveGroup}
			/>,
		);

		const nameInput = screen.getByLabelText("Group name");
		await user.clear(nameInput);
		await user.type(nameInput, "Urgent Updated");
		await user.click(screen.getByRole("button", { name: "Save" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"already exists",
		);

		await user.clear(nameInput);
		await user.type(nameInput, "Renamed VIP");
		await user.click(screen.getByRole("radio", { name: "Teal" }));
		await user.click(screen.getByRole("button", { name: "Save" }));

		await waitFor(() => {
			expect(onSaveGroup).toHaveBeenLastCalledWith(G1.id, {
				name: "Renamed VIP",
				color: "teal",
			});
		});

		// Unchanged submit closes without calling API when reopened on a group
		onSaveGroup.mockClear();
		onOpenChange.mockClear();
		rerender(
			<CallGroupEditDialog
				group={G1}
				mode="color"
				open={false}
				onOpenChange={onOpenChange}
				existingGroups={[G1, G2]}
				onSaveGroup={onSaveGroup}
			/>,
		);
		rerender(
			<CallGroupEditDialog
				group={G1}
				mode="color"
				open={true}
				onOpenChange={onOpenChange}
				existingGroups={[G1, G2]}
				onSaveGroup={onSaveGroup}
			/>,
		);
		await user.click(screen.getByRole("button", { name: "Save" }));
		expect(onSaveGroup).not.toHaveBeenCalled();
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});

describe("blank/notBlank/inRange filter parity & copy isolation", () => {
	beforeEach(() => {
		window.localStorage.clear();
	});

	it("keeps group headers visible on blankRows/nonBlankRows text & number filters and matches exclusive inRange", () => {
		const enhanced = enhanceCallListColumnsForGroups(
			[
				{
					headerName: "CUSTOMER NAME",
					field: "customerName",
					filter: "agTextColumnFilter",
				},
				{
					headerName: "QTY",
					field: "quantity",
					filter: "agNumberColumnFilter",
				},
			],
			{
				hasCustomGroups: true,
				canDragRows: true,
				getSelectedCount: () => 1,
				formatDragText: (_c, name) => name,
			},
		);

		const textOpts = (
			enhanced[0]?.filterParams as { filterOptions?: IFilterOptionDef[] }
		).filterOptions?.filter(
			(opt): opt is IFilterOptionDef => typeof opt === "object",
		);
		const blankText = textOpts?.find((o) => o.displayKey === "blankRows");
		const nonBlankText = textOpts?.find((o) => o.displayKey === "nonBlankRows");
		expect(blankText?.predicate?.([], CALL_GROUP_HEADER_FILTER_SENTINEL)).toBe(
			true,
		);
		expect(
			nonBlankText?.predicate?.([], CALL_GROUP_HEADER_FILTER_SENTINEL),
		).toBe(true);
		expect(blankText?.predicate?.([], "Zaid")).toBe(false);
		expect(blankText?.predicate?.([], "")).toBe(true);

		const numOpts = (
			enhanced[1]?.filterParams as { filterOptions?: IFilterOptionDef[] }
		).filterOptions?.filter(
			(opt): opt is IFilterOptionDef => typeof opt === "object",
		);
		const nonBlankNum = numOpts?.find((o) => o.displayKey === "nonBlankRows");
		expect(nonBlankNum?.predicate?.([], null)).toBe(true);
		expect(nonBlankNum?.predicate?.([], 3)).toBe(true);

		const rangeRows = [
			makeCustomerRow({ id: "r1", quantity: 1 }),
			makeCustomerRow({ id: "r2", quantity: 2 }),
			makeCustomerRow({ id: "r3", quantity: 3 }),
		];
		expect(
			filterRowsByAgFilterModel(rangeRows, {
				quantity: {
					filterType: "number",
					type: "inRange",
					filter: 1,
					filterTo: 3,
				},
			}).map((r) => r.id),
		).toEqual(["r2"]);
	});

	it("excludes group header rows in getCopyForEmailRows and cancels order queries on delete mutation", async () => {
		const header = makeHeaderRow();
		const customer = makeCustomerRow();
		const mockGridApi = {
			isDestroyed: () => false,
			forEachNodeAfterFilterAndSort: (
				cb: (node: { data: unknown; isSelected: () => boolean }) => void,
			) => {
				cb({ data: header, isSelected: () => true });
				cb({ data: customer, isSelected: () => true });
			},
		};
		expect(getCopyForEmailRows([customer], mockGridApi as never)).toHaveLength(
			1,
		);
		expect(getCopyForEmailRows([header as unknown as PendingRow])).toHaveLength(
			0,
		);

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		queryClient.setQueryData(CALL_GROUPS_QUERY_KEY, [G1]);
		queryClient.setQueryData(getOrdersQueryKey("call"), [customer]);
		queryClient.setQueryData(getOrdersQueryKey("freeze"), [
			makeCustomerRow({ id: "f1", stage: "freeze", callGroupId: G1.id }),
		]);
		const cancelSpy = vi.spyOn(queryClient, "cancelQueries");
		vi.spyOn(callGroupService, "remove").mockRejectedValueOnce(
			new Error("Boom"),
		);

		const wrapper = ({ children }: { children: React.ReactNode }) => (
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
		);
		const { result } = renderHook(() => useDeleteCallGroupMutation(), {
			wrapper,
		});
		await expect(result.current.mutateAsync(G1.id)).rejects.toThrow("Boom");

		expect(cancelSpy).toHaveBeenCalledWith({ queryKey: CALL_GROUPS_QUERY_KEY });
		expect(cancelSpy).toHaveBeenCalledWith({
			queryKey: getOrdersQueryKey("call"),
		});
		expect(cancelSpy).toHaveBeenCalledWith({
			queryKey: getOrdersQueryKey("freeze"),
		});
		// Rolled back after error
		expect(
			queryClient.getQueryData<CallGroup[]>(CALL_GROUPS_QUERY_KEY),
		).toEqual([G1]);
		expect(
			queryClient.getQueryData<PendingRow[]>(getOrdersQueryKey("call"))?.[0]
				?.callGroupId,
		).toBe(G1.id);
	});
});
