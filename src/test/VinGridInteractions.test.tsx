import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GridApi } from "ag-grid-community";
import { afterEach, expect, it, vi } from "vitest";
import { DataGrid } from "@/components/grid/DataGrid";
import { getMainSheetColumns } from "@/components/shared/GridConfig";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

vi.mock("@/hooks/queries/useRelatedVinPartsQuery", () => ({
	useRelatedVinPartsQuery: () => ({ data: summary }),
}));

const firstVin = "VF1RFB00XPF849317";
const nextVin = "VF1RFB00XPF849319";
const summary = new Map([[firstVin, { freeze: 1, archive: 1 }]]);
const rows = [
	{ id: "first", vin: firstVin },
	{ id: "next", vin: nextVin },
] as PendingRow[];
const columns = getMainSheetColumns();
const badgeName = `Filter VIN ${firstVin}, 2 related parts`;
const selectedIds = (api: GridApi) =>
	api.getSelectedRows().map((row) => row.id);

async function mount(readOnly = false) {
	let api!: GridApi;
	const onSelectionChange = vi.fn();
	render(
		<TooltipProvider>
			<div style={{ width: 1100, height: 500 }}>
				<DataGrid
					stage="main"
					rowData={rows}
					columnDefs={columns}
					readOnly={readOnly}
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
		await new Promise((resolve) => setTimeout(resolve, 120));
		api.ensureColumnVisible("vin");
	});
	return { api, user: userEvent.setup(), onSelectionChange };
}

afterEach(() => {
	act(() => useAppStore.getState().setHighlightedRowId(null));
});

it("VIN text clicks still select a row", async () => {
	const { api, user } = await mount();
	expect(selectedIds(api)).toEqual([]);
	await user.click(await screen.findByText(firstVin));
	expect(selectedIds(api)).toEqual(["first"]);
});

it("without a VIN filter a Main Sheet row notification selects and consumes its target", async () => {
	const { api } = await mount();
	act(() =>
		useAppStore.getState().setHighlightedRowId({ stage: "main", id: "next" }),
	);
	await waitFor(() => expect(selectedIds(api)).toEqual(["next"]));
	expect(useAppStore.getState().highlightedRowId).toBeNull();
});

it("clicking a badge preserves an empty selection", async () => {
	const { api, user, onSelectionChange } = await mount();
	expect(selectedIds(api)).toEqual([]);
	await user.click(await screen.findByRole("button", { name: badgeName }));
	await waitFor(() => expect(api.getDisplayedRowCount()).toBe(1));
	await waitFor(() => expect(onSelectionChange).toHaveBeenCalled());
	expect({
		selected: selectedIds(api),
		reported: onSelectionChange.mock.lastCall?.[0].map(
			(row: PendingRow) => row.id,
		),
	}).toEqual({ selected: [], reported: [] });
});

it("Tab enters the inline badge from the VIN cell", async () => {
	const { api, user } = await mount();
	const badge = await screen.findByRole("button", { name: badgeName });
	act(() => {
		api.setFocusedCell(0, "vin");
	});
	expect(document.activeElement?.getAttribute("col-id")).toBe("vin");
	await user.tab();
	const active = document.activeElement;
	expect({
		badge: active === badge,
		cell: active?.getAttribute("col-id"),
		tag: active?.tagName,
	}).toEqual({ badge: true, cell: null, tag: "BUTTON" });
});

it.each([
	["Enter", "{Enter}"],
	["Space", " "],
])("focused badge responds to %s without editing or selecting", async (_name, key) => {
	const { api, user } = await mount();
	const badge = await screen.findByRole("button", { name: badgeName });
	act(() => badge.focus());
	expect(document.activeElement).toBe(badge);
	await user.keyboard(key);
	expect({
		displayedRows: api.getDisplayedRowCount(),
		editingCells: api.getEditingCells().map((cell) => cell.column.getColId()),
		selectedIds: selectedIds(api),
	}).toEqual({ displayedRows: 1, editingCells: [], selectedIds: [] });
});

it("toggling the VIN filter preserves a manually resized Mobile column", async () => {
	const { api, user } = await mount();
	const badge = await screen.findByRole("button", { name: badgeName });
	act(() => {
		api.setColumnWidths([{ key: "mobile", newWidth: 319 }]);
	});
	expect(api.getColumn("mobile")?.getActualWidth()).toBe(319);
	await user.click(badge);
	await waitFor(() => expect(api.getDisplayedRowCount()).toBe(1));
	expect(api.getColumn("mobile")?.getActualWidth()).toBe(319);
});
