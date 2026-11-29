import { render, screen, waitFor } from "@testing-library/react";
import type { GridApi, GridState } from "ag-grid-community";
import { beforeEach, expect, it, vi } from "vitest";
import { DataGrid } from "@/components/grid/DataGrid";
import { getMainSheetColumns } from "@/components/shared/GridConfig";
import { TooltipProvider } from "@/components/ui/tooltip";
import { countRelatedVinParts } from "@/domain/order/relatedVinParts";
import { PendingRowSchema } from "@/schemas/order.schema";
import { useAppStore } from "@/store/useStore";

const sharedVin = "VF1RFB00XPF849317";
const summary = countRelatedVinParts([
	{
		id: "1",
		vin: sharedVin,
		stage: "main",
		metadata: { partNumber: "P1", description: "D1" },
	},
	{
		id: "2",
		vin: sharedVin,
		stage: "booking",
		metadata: { partNumber: "P2", description: "D2" },
	},
]);

vi.mock("@/hooks/queries/useRelatedVinPartsQuery", () => ({
	useRelatedVinPartsQuery: () => ({ data: summary }),
}));

beforeEach(() => {
	localStorage.clear();
	useAppStore.setState({
		gridStates: {},
		dirtyLayouts: {},
		defaultLayouts: {},
	});
});

it("clamps an older 100px saved ACTIONS width to fit all four icons while preserving user widths for other columns", async () => {
	const legacyState: GridState = {
		columnSizing: {
			columnSizingModel: [
				{ colId: "row-actions", width: 100 },
				{ colId: "mobile", width: 319 },
			],
		},
	};
	useAppStore.getState().saveGridState("main", legacyState);

	let api: GridApi | undefined;
	const columns = getMainSheetColumns();
	render(
		<TooltipProvider>
			<div style={{ height: 500, width: 1200 }}>
				<DataGrid
					stage="main"
					gridStateKey="main"
					rowData={[
						PendingRowSchema.parse({
							id: "1",
							customerName: "Test",
							vin: sharedVin,
						}),
					]}
					columnDefs={columns}
					onGridReady={(value) => {
						api = value;
					}}
				/>
			</div>
		</TooltipProvider>,
	);

	await screen.findByRole(
		"button",
		{
			name: `Related parts for VIN ${sharedVin} (2)`,
		},
		{ timeout: 5000 },
	);
	await waitFor(() => expect(api).toBeDefined());

	expect(
		api?.getColumn("row-actions")?.getActualWidth(),
	).toBeGreaterThanOrEqual(120);
	expect(api?.getColumn("mobile")?.getActualWidth()).toBe(319);
}, 10_000);
