import type { GridApi } from "ag-grid-community";
import { describe, expect, it, vi } from "vitest";
import { exportGridCsv } from "@/lib/ag-grid-helpers";

const makeApi = (selectedCount: number) => {
	const exportDataAsCsv = vi.fn();
	const api = {
		exportDataAsCsv,
		forEachNodeAfterFilter: (cb: (n: unknown) => void) => {
			for (let i = 0; i < selectedCount; i += 1) {
				cb({ group: false, isSelected: () => true });
			}
			cb({ group: false, isSelected: () => false });
		},
	} as unknown as GridApi;
	return { api, exportDataAsCsv };
};

describe("exportGridCsv", () => {
	it("exports all filtered rows when nothing is selected", () => {
		const { api, exportDataAsCsv } = makeApi(0);
		exportGridCsv(api);
		expect(exportDataAsCsv).toHaveBeenCalledWith({
			exportedRows: "filteredAndSorted",
			onlySelected: false,
		});
	});

	it("exports only selected rows when a selection exists", () => {
		const { api, exportDataAsCsv } = makeApi(2);
		exportGridCsv(api);
		expect(exportDataAsCsv).toHaveBeenCalledWith({
			exportedRows: "filteredAndSorted",
			onlySelected: true,
		});
	});

	it("ignores selected rows that a filter hides", () => {
		const exportDataAsCsv = vi.fn();
		const api = {
			exportDataAsCsv,
			// getSelectedNodes would report 2, but none are in the filtered set.
			getSelectedNodes: () => [{}, {}],
			forEachNodeAfterFilter: (cb: (n: unknown) => void) => {
				cb({ group: false, isSelected: () => false });
			},
		} as unknown as GridApi;
		exportGridCsv(api);
		expect(exportDataAsCsv.mock.calls[0][0].onlySelected).toBe(false);
	});

	it("passes extra params through", () => {
		const { api, exportDataAsCsv } = makeApi(0);
		const shouldRowBeSkipped = vi.fn();
		exportGridCsv(api, { shouldRowBeSkipped });
		expect(exportDataAsCsv.mock.calls[0][0].shouldRowBeSkipped).toBe(
			shouldRowBeSkipped,
		);
	});

	it("does nothing without an api", () => {
		expect(() => exportGridCsv(null)).not.toThrow();
	});
});
