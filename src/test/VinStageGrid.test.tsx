import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColDef, GridApi } from "ag-grid-community";
import { describe, expect, it, vi } from "vitest";
import { DataGrid } from "@/components/grid/DataGrid";
import { VinCellRenderer } from "@/components/grid/renderers/VinCellRenderer";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

vi.mock("@/hooks/queries/useRelatedVinPartsQuery", () => ({
	useRelatedVinPartsQuery: () => ({
		data: new Map([["AAA", { freeze: 1, archive: 1 }]]),
	}),
}));

const rows = [
	{ id: "1", vin: "AAA" },
	{ id: "2", vin: "BBB" },
] as PendingRow[];
const columns: ColDef[] = [
	{
		field: "vin",
		headerName: "VIN NO/",
		cellRenderer: VinCellRenderer,
		filter: "agTextColumnFilter",
	},
];

describe("VIN stage grid", () => {
	it("releases a conflicting filter before selecting a booking notification", async () => {
		let api: GridApi | undefined;
		const user = userEvent.setup();
		const bookingRows = [
			{ id: "1", vin: "AAA", bookingDate: "2026-12-01" },
			{ id: "2", vin: "BBB", bookingDate: "2026-12-01" },
			{ id: "3", vin: "BBB", bookingDate: "2026-12-02" },
		] as PendingRow[];
		render(
			<TooltipProvider>
				<div style={{ height: 500, width: 800 }}>
					<DataGrid
						stage="booking"
						rowData={bookingRows}
						columnDefs={columns}
						onGridReady={(value) => {
							api = value;
						}}
					/>
				</div>
			</TooltipProvider>,
		);
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(3));
		await user.click(
			await screen.findByRole("button", {
				name: "Filter VIN AAA, 2 related parts",
			}),
		);
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(1));
		act(() =>
			useAppStore
				.getState()
				.setPendingVinSelection({ vin: "BBB", bookingDate: "2026-12-02" }),
		);
		await waitFor(() =>
			expect(api?.getSelectedRows().map((row) => row.id)).toEqual(["3"]),
		);
		expect(useAppStore.getState().pendingVinSelection).toBeNull();
	});
	it.each([
		["orders", 2],
		["main", 2],
		["call", 2],
		["booking", 2],
		["freeze", 1],
		["archive", 1],
	])("shows related counts in the %s grid", async (stage, count) => {
		render(
			<TooltipProvider>
				<div style={{ height: 500, width: 800 }}>
					<DataGrid stage={stage} rowData={rows} columnDefs={columns} />
				</div>
			</TooltipProvider>,
		);
		expect(
			await screen.findByRole("button", {
				name: `Filter VIN AAA, ${count} related parts`,
			}),
		).toBeInTheDocument();
	});
	it("can clear the VIN filter when a column filter leaves no rows", async () => {
		let api: GridApi | undefined;
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<div style={{ height: 500, width: 800 }}>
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
		await user.click(
			await screen.findByRole("button", {
				name: "Filter VIN AAA, 2 related parts",
			}),
		);
		await act(async () => {
			await api?.setColumnFilterModel("vin", {
				filterType: "text",
				type: "equals",
				filter: "BBB",
			});
			api?.onFilterChanged();
		});
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(0));
		await user.click(
			await screen.findByRole("button", { name: "Clear VIN filter" }),
		);
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(1));
		expect(api?.getColumnFilterModel("vin")).toMatchObject({ filter: "BBB" });
	});
	it("filters the current grid and removes selected rows for another VIN", async () => {
		let api: GridApi | undefined;
		const onSelectionChange = vi.fn();
		const user = userEvent.setup();
		render(
			<TooltipProvider>
				<div style={{ height: 500, width: 800 }}>
					<DataGrid
						stage="main"
						rowData={rows}
						columnDefs={columns}
						onSelectionChange={onSelectionChange}
						onGridReady={(value) => {
							api = value;
						}}
					/>
				</div>
			</TooltipProvider>,
		);
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(2));
		await act(async () => {
			api?.forEachNode((node) => node.setSelected(true));
		});
		await user.click(
			await screen.findByRole("button", {
				name: "Filter VIN AAA, 2 related parts",
			}),
		);
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(1));
		expect(api?.getSelectedRows().map((row) => row.id)).toEqual(["1"]);
		expect(
			onSelectionChange.mock.lastCall?.[0].map((row: PendingRow) => row.id),
		).toEqual(["1"]);
		await user.click(
			await screen.findByRole("button", { name: "Clear VIN filter" }),
		);
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(2));
	});
});
