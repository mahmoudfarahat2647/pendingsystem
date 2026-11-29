import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GridApi } from "ag-grid-community";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataGrid } from "@/components/grid/DataGrid";
import {
	getBaseColumns,
	getGlobalSearchWorkspaceColumns,
	getMainSheetColumns,
} from "@/components/shared/GridConfig";
import { SearchResultsGrid } from "@/components/shared/search/SearchResultsGrid";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
	countRelatedVinParts,
	type RelatedVinPartCounts,
} from "@/domain/order/relatedVinParts";
import { PendingRowSchema } from "@/schemas/order.schema";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

const queryState = vi.hoisted(() => ({
	data: undefined as RelatedVinPartCounts | undefined,
}));

vi.mock("@/hooks/queries/useRelatedVinPartsQuery", () => ({
	useRelatedVinPartsQuery: () => ({ data: queryState.data }),
}));

const sharedVin = "VF1RFB00XPF849317";
const sameTabOnlyVin = "VF1SAMETAB0000001";

const makeRow = (overrides: Partial<PendingRow>): PendingRow =>
	PendingRowSchema.parse({
		customerName: "Test",
		...overrides,
	});

function buildSummary() {
	return countRelatedVinParts([
		{
			id: "m1",
			vin: sharedVin,
			stage: "main",
			metadata: { partNumber: "P1", description: "D1" },
		},
		{
			id: "m2",
			vin: sharedVin,
			stage: "main",
			metadata: {
				parts: [
					{ partNumber: "P2", description: "D2" },
					{ partNumber: "P3", description: "D3" },
				],
			},
		},
		{
			id: "b1",
			vin: sharedVin,
			stage: "booking",
			metadata: { partNumber: "P4", description: "D4" },
		},
		{
			id: "s1",
			vin: sameTabOnlyVin,
			stage: "main",
			metadata: {
				parts: [
					{ partNumber: "S1", description: "SD1" },
					{ partNumber: "S2", description: "SD2" },
				],
			},
		},
		{
			id: "s2",
			vin: sameTabOnlyVin,
			stage: "main",
			metadata: { partNumber: "S3", description: "SD3" },
		},
	]);
}

describe("ACTIONS related VIN link across stage grids", () => {
	beforeEach(() => {
		queryState.data = buildSummary();
		act(() => {
			useAppStore.getState().setSearchTerm("");
		});
	});

	it.each([
		["orders", "o1"],
		["main", "m1"],
		["call", "c1"],
		["booking", "b1"],
		["freeze", "f1"],
		["archive", "a1"],
	] as const)(
		"renders the related VIN link in the %s stage grid only when another tab has matches",
		async (stage, rowId) => {
			queryState.data?.savedRows.set(rowId, { vin: sharedVin, stage });
			const columns = getBaseColumns();
			const rows: PendingRow[] = [
				makeRow({
					id: rowId,
					vin: sharedVin,
					partNumber: "P1",
					description: "D1",
				}),
				makeRow({
					id: "s1",
					vin: sameTabOnlyVin,
					partNumber: "S1",
					description: "SD1",
				}),
				makeRow({ id: "blank", vin: "", partNumber: "B1", description: "BD1" }),
			];

			render(
				<TooltipProvider delayDuration={0}>
					<div style={{ width: 1200, height: 500 }}>
						<DataGrid stage={stage} rowData={rows} columnDefs={columns} />
					</div>
				</TooltipProvider>,
			);

			const buttons = await screen.findAllByRole(
				"button",
				{
					name: /Related parts for VIN/i,
				},
				{ timeout: 4000 },
			);
			if (stage === "main") {
				// sameTabOnlyVin only appears in Main Sheet, so it is hidden in Main Sheet
				expect(buttons).toHaveLength(1);
				expect(buttons[0]).toHaveAttribute(
					"aria-label",
					expect.stringContaining(sharedVin),
				);
				expect(
					screen.queryByRole("button", { name: new RegExp(sameTabOnlyVin) }),
				).toBeNull();
			} else {
				expect(buttons).toHaveLength(1);
			}
			expect(screen.queryByRole("button", { name: /Filter VIN/i })).toBeNull();
		},
		10_000,
	);

	it("shows tooltip with Related parts heading and all non-zero stage counts including the current tab and current row", async () => {
		const user = userEvent.setup();
		const columns = getMainSheetColumns(
			[],
			undefined,
			undefined,
			undefined,
			true,
		);
		const rows: PendingRow[] = [
			makeRow({
				id: "m1",
				vin: sharedVin,
				partNumber: "P1",
				description: "D1",
			}),
		];

		render(
			<TooltipProvider delayDuration={0}>
				<div style={{ width: 1200, height: 500 }}>
					<DataGrid stage="main" rowData={rows} columnDefs={columns} />
				</div>
			</TooltipProvider>,
		);

		const button = await screen.findByRole("button", {
			name: `Related parts for VIN ${sharedVin} (4)`,
		});
		await user.hover(button);

		const tooltip = await screen.findByRole("tooltip");
		expect(tooltip).toHaveTextContent("Related parts");
		expect(tooltip).toHaveTextContent("Main Sheet · 3");
		expect(tooltip).toHaveTextContent("Booking · 1");

		await user.unhover(button);
		act(() => button.focus());
		const focusedTooltip = await screen.findByRole("tooltip");
		expect(focusedTooltip).toHaveTextContent("Main Sheet · 3");
		expect(focusedTooltip).toHaveTextContent("Booking · 1");
	});

	it("leaves the 4th slot empty while loading and updates when related data or row VIN changes", async () => {
		queryState.data = undefined;
		const columns = getMainSheetColumns();
		const initialRows: PendingRow[] = [makeRow({ id: "m1", vin: sharedVin })];

		const { rerender } = render(
			<TooltipProvider delayDuration={0}>
				<div style={{ width: 1200, height: 500 }}>
					<DataGrid stage="main" rowData={initialRows} columnDefs={columns} />
				</div>
			</TooltipProvider>,
		);

		expect(
			screen.queryByRole("button", { name: /Related parts for VIN/i }),
		).toBeNull();

		// Resolve query data -> link appears
		queryState.data = buildSummary();
		rerender(
			<TooltipProvider delayDuration={0}>
				<div style={{ width: 1200, height: 500 }}>
					<DataGrid stage="main" rowData={initialRows} columnDefs={columns} />
				</div>
			</TooltipProvider>,
		);

		expect(
			await screen.findByRole("button", {
				name: `Related parts for VIN ${sharedVin} (4)`,
			}),
		).toBeInTheDocument();

		// Change row VIN to unmatched -> link disappears
		rerender(
			<TooltipProvider delayDuration={0}>
				<div style={{ width: 1200, height: 500 }}>
					<DataGrid
						stage="main"
						rowData={[makeRow({ id: "m1", vin: "UNMATCHED00000001" })]}
						columnDefs={columns}
					/>
				</div>
			</TooltipProvider>,
		);

		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: /Related parts for VIN/i }),
			).toBeNull(),
		);
	});

	it("shows the action only after the displayed row is saved", async () => {
		const columns = getMainSheetColumns();
		const row = makeRow({ id: "draft", vin: sharedVin });
		const grid = (data: PendingRow[]) => (
			<TooltipProvider>
				<div style={{ width: 1200, height: 500 }}>
					<DataGrid stage="main" rowData={data} columnDefs={columns} />
				</div>
			</TooltipProvider>
		);
		const { rerender } = render(grid([row]));
		await screen.findByTitle("Attachment");
		expect(
			screen.queryByRole("button", { name: /Related parts for VIN/i }),
		).toBeNull();
		queryState.data = countRelatedVinParts([
			{ id: "draft", vin: sharedVin, stage: "main", metadata: {} },
			{
				id: "other",
				vin: sharedVin,
				stage: "booking",
				metadata: { partNumber: "P" },
			},
		]);
		rerender(grid([row]));
		expect(
			await screen.findByRole("button", { name: /Related parts for VIN/i }),
		).toBeInTheDocument();
	});

	it("keeps regular VIN column filtering working without custom clear header", async () => {
		let api!: GridApi;
		const columns = getMainSheetColumns();
		const rows: PendingRow[] = [
			makeRow({ id: "m1", vin: sharedVin }),
			makeRow({ id: "other", vin: "VF1OTHER000000002" }),
		];

		render(
			<TooltipProvider delayDuration={0}>
				<div style={{ width: 1200, height: 500 }}>
					<DataGrid
						stage="main"
						rowData={rows}
						columnDefs={columns}
						onGridReady={(value) => {
							api = value;
						}}
					/>
				</div>
			</TooltipProvider>,
		);

		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(2));
		expect(
			screen.queryByRole("button", { name: "Clear VIN filter" }),
		).toBeNull();

		await act(async () => {
			await api.setColumnFilterModel("vin", {
				filterType: "text",
				type: "equals",
				filter: "VF1OTHER000000002",
			});
			api.onFilterChanged();
		});

		await waitFor(() => expect(api.getDisplayedRowCount()).toBe(1));
	});

	it("does not render the related VIN link in Global Search results", async () => {
		const searchColumns = getGlobalSearchWorkspaceColumns();
		const rows: PendingRow[] = [
			makeRow({
				id: "m1",
				vin: sharedVin,
				sourceType: "Main Sheet",
				stage: "main",
			}),
		];

		let api!: GridApi<PendingRow>;
		render(
			<TooltipProvider delayDuration={0}>
				<div style={{ width: 1200, height: 500 }}>
					<SearchResultsGrid
						rowData={rows}
						columnDefs={searchColumns}
						onCellValueChanged={vi.fn()}
						onSelectionChanged={vi.fn()}
						onGridApiReady={(value) => {
							api = value;
						}}
					/>
				</div>
			</TooltipProvider>,
		);

		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(1));
		act(() => {
			api.ensureColumnVisible("vin");
		});
		expect(await screen.findByText(sharedVin)).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /Related parts for VIN/i }),
		).toBeNull();
	});
});
