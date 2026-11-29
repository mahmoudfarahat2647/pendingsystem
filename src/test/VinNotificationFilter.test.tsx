import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColDef, GridApi } from "ag-grid-community";
import { expect, it, vi } from "vitest";
import { DataGrid } from "@/components/grid/DataGrid";
import { VinCellRenderer } from "@/components/grid/renderers/VinCellRenderer";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

vi.mock("@/hooks/queries/useRelatedVinPartsQuery", () => ({
	useRelatedVinPartsQuery: () => ({
		data: new Map([["AAA", { archive: 1 }]]),
	}),
}));

it("clears a conflicting VIN filter to select a notification target", async () => {
	let api: GridApi | undefined;
	const user = userEvent.setup();
	const rows = [
		{ id: "1", vin: "AAA" },
		{ id: "2", vin: "BBB" },
	] as PendingRow[];
	const columns: ColDef[] = [{ field: "vin", cellRenderer: VinCellRenderer }];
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
	await user.click(
		await screen.findByRole("button", {
			name: "Filter VIN AAA, 1 related parts",
		}),
	);
	await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(1));
	act(() =>
		useAppStore.getState().setHighlightedRowId({ stage: "main", id: "2" }),
	);
	await waitFor(() =>
		expect(api?.getSelectedRows().map((row) => row.id)).toEqual(["2"]),
	);
	expect(useAppStore.getState().highlightedRowId).toBeNull();
});
