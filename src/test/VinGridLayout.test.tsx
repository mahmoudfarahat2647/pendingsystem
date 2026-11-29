import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColDef, GridApi } from "ag-grid-community";
import { expect, it, vi } from "vitest";
import { DataGrid } from "@/components/grid/DataGrid";
import { VinCellRenderer } from "@/components/grid/renderers/VinCellRenderer";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("@/hooks/queries/useRelatedVinPartsQuery", () => ({
	useRelatedVinPartsQuery: () => ({
		data: new Map([["AAA", { freeze: 1 }]]),
	}),
}));

it("preserves resized column widths while toggling the VIN filter", async () => {
	let api: GridApi | undefined;
	const columns: ColDef[] = [
		{ field: "vin", cellRenderer: VinCellRenderer },
		{ field: "mobile", width: 130 },
	];
	const user = userEvent.setup();
	render(
		<TooltipProvider>
			<div style={{ height: 500, width: 800 }}>
				<DataGrid
					stage="main"
					rowData={[
						{ id: "1", vin: "AAA" },
						{ id: "2", vin: "BBB" },
					]}
					columnDefs={columns}
					onGridReady={(value) => {
						api = value;
					}}
				/>
			</div>
		</TooltipProvider>,
	);
	await screen.findByRole("button", {
		name: "Filter VIN AAA, 1 related parts",
	});
	// Initial grid sizing runs on the next animation frame.
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 120));
	});
	act(() => {
		api?.setColumnWidths([{ key: "mobile", newWidth: 319 }]);
	});
	expect(api?.getColumn("mobile")?.getActualWidth()).toBe(319);
	await user.click(
		screen.getByRole("button", { name: "Filter VIN AAA, 1 related parts" }),
	);
	await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(1));
	expect(api?.getColumn("mobile")?.getActualWidth()).toBe(319);
	await user.click(screen.getByRole("button", { name: "Clear VIN filter" }));
	await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(2));
	expect(api?.getColumn("mobile")?.getActualWidth()).toBe(319);
});
