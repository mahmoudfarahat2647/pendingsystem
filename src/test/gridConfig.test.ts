import type { ValueParserParams } from "ag-grid-community";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PART_DESCRIPTION_MAX_LENGTH } from "@/domain/order/constants";
import type { PendingRow } from "@/types";
import { defaultGridOptions } from "../components/grid/config/defaultOptions";
import {
	getBaseColumns,
	getBookingColumns,
	getGlobalSearchWorkspaceColumns,
	getMainSheetColumns,
	getOrdersColumns,
} from "../components/shared/GridConfig";

// Mock the store
vi.mock("@/store/useStore", () => ({
	useAppStore: Object.assign(
		(fn: (state: { bookingStatuses: unknown[] }) => unknown) =>
			fn({ bookingStatuses: [] }),
		{
			getState: () => ({ bookingStatuses: [] }),
		},
	),
}));

vi.mock("sonner", () => ({
	toast: {
		error: vi.fn(),
	},
}));

const createDescriptionParserParams = (
	newValue: string | null | undefined,
	oldValue?: string | null,
): ValueParserParams<PendingRow> =>
	({
		newValue,
		oldValue,
	}) as unknown as ValueParserParams<PendingRow>;

const getDescriptionColumn = () => {
	const columns = getBaseColumns();
	const descCol = columns.find((c) => c.field === "description");
	if (typeof descCol?.valueParser !== "function") {
		throw new Error("Expected description column valueParser to be a function");
	}
	return { descCol, parser: descCol.valueParser };
};

describe("Grid Column Configuration Selection Fix", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe("Native Checkbox Selection", () => {
		it("should enable native checkbox selection with header checkbox", () => {
			const selection = defaultGridOptions.rowSelection;
			expect(selection).toBeDefined();
			expect(typeof selection).toBe("object");
			if (
				typeof selection !== "object" ||
				selection === null ||
				!("headerCheckbox" in selection)
			) {
				throw new Error("Expected multi-row rowSelection options object");
			}
			expect(selection.checkboxes).toBe(true);
			expect(selection.headerCheckbox).toBe(true);
		});
	});

	describe("getBaseColumns", () => {
		it("should expose ACTIONS as the first configured column", () => {
			const columns = getBaseColumns();
			const actionsCol = columns[0];
			expect(actionsCol).toBeDefined();
			expect(actionsCol?.headerName).toBe("ACTIONS");
			expect(actionsCol?.colId).toBe("row-actions");
			expect(columns.find((c) => c.colId === "checkbox-selection-col")).toBe(
				undefined,
			);
		});

		it("should use a pure comparator for COMPANY column aligning with pendingsystem display value", () => {
			const columns = getBaseColumns();
			const companyCol = columns.find((c) => c.headerName === "COMPANY");

			expect(companyCol).toBeDefined();
			expect(typeof companyCol?.comparator).toBe("function");

			const compare = companyCol?.comparator as (
				a: unknown,
				b: unknown,
			) => number;

			// 1. Equal fallbacks (empty, null, undefined) all sort identically
			expect(compare("", "")).toBe(0);
			expect(compare(null, undefined)).toBe(0);

			// 2. Empty/null/undefined fall back to "pendingsystem" (lowercase),
			// which sorts before "Toyota" after case normalization ("p" < "t")
			expect(compare("", "Toyota")).toBeLessThan(0);
			expect(compare(undefined, "Toyota")).toBeLessThan(0);
			expect(compare(null, "Toyota")).toBeLessThan(0);

			// 3. Transitive negative behaviour ("Toyota" > "pendingsystem" after normalization)
			expect(compare("Toyota", "")).toBeGreaterThan(0);

			// 4. Normal string comparison for non-empty values (case-insensitive)
			expect(compare("Abc", "Xyz")).toBeLessThan(0);
			expect(compare("BMW", "Audi")).toBeGreaterThan(0);

			// 5. Case-insensitive equivalence (mixed case treated as equal)
			expect(compare("renault", "Renault")).toBe(0);
		});

		it("should include ICM DATE column for the startWarranty field", () => {
			const columns = getBaseColumns();
			const icmDateCol = columns.find((c) => c.headerName === "ICM DATE");
			expect(icmDateCol).toBeDefined();
			expect(icmDateCol?.field).toBe("startWarranty");
			expect(icmDateCol?.width).toBe(110);
			expect(typeof icmDateCol?.valueFormatter).toBe("function");
		});

		it("should configure description inline editor with PART_DESCRIPTION_MAX_LENGTH", () => {
			const { descCol } = getDescriptionColumn();

			expect(descCol.cellEditor).toBe("agTextCellEditor");
			expect(descCol.cellEditorParams).toEqual({
				maxLength: PART_DESCRIPTION_MAX_LENGTH,
			});
			expect(typeof descCol.valueParser).toBe("function");
		});

		it("should keep unchanged legacy >PART_DESCRIPTION_MAX_LENGTH description without truncating or toasting", () => {
			const { parser } = getDescriptionColumn();
			const legacyOverlong = "D".repeat(PART_DESCRIPTION_MAX_LENGTH + 15);

			expect(
				parser(createDescriptionParserParams(legacyOverlong, legacyOverlong)),
			).toBe(legacyOverlong);
			expect(toast.error).not.toHaveBeenCalled();
		});

		it("should trim valid edited descriptions within PART_DESCRIPTION_MAX_LENGTH", () => {
			const { parser } = getDescriptionColumn();
			const paddedAtLimit = `  ${"D".repeat(PART_DESCRIPTION_MAX_LENGTH)}  `;

			expect(
				parser(createDescriptionParserParams("  Oil Filter  ", "Old Filter")),
			).toBe("Oil Filter");
			expect(
				parser(createDescriptionParserParams(paddedAtLimit, "Old Filter")),
			).toBe("D".repeat(PART_DESCRIPTION_MAX_LENGTH));
			expect(toast.error).not.toHaveBeenCalled();
		});

		it("should toast error and return oldValue when edited description exceeds PART_DESCRIPTION_MAX_LENGTH", () => {
			const { parser } = getDescriptionColumn();
			const oldDescription = "Existing Description";
			const paddedOverlong = `  ${"D".repeat(PART_DESCRIPTION_MAX_LENGTH + 15)}  `;

			expect(
				parser(createDescriptionParserParams(paddedOverlong, oldDescription)),
			).toBe(oldDescription);
			expect(toast.error).toHaveBeenCalledTimes(1);
			expect(toast.error).toHaveBeenCalledWith(
				`Part description must be ${PART_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
			);
		});

		it("should pass through non-string newValue unchanged", () => {
			const { parser } = getDescriptionColumn();

			expect(
				parser(createDescriptionParserParams(null, "Existing Description")),
			).toBeNull();
			expect(
				parser(
					createDescriptionParserParams(undefined, "Existing Description"),
				),
			).toBeUndefined();
			expect(toast.error).not.toHaveBeenCalled();
		});
	});

	describe("Other column getters", () => {
		it("getOrdersColumns: ACTIONS should be the first configured column", () => {
			const columns = getOrdersColumns([]);
			const actionsCol = columns[0];
			expect(actionsCol?.colId).toBe("row-actions");
		});

		it("getMainSheetColumns: ACTIONS should be the first configured column", () => {
			const columns = getMainSheetColumns([]);
			const actionsCol = columns[0];
			expect(actionsCol?.colId).toBe("row-actions");
		});

		it("getBookingColumns: ACTIONS should be the first configured column", () => {
			const columns = getBookingColumns();
			const actionsCol = columns[0];
			expect(actionsCol?.colId).toBe("row-actions");
		});
	});

	describe("getGlobalSearchWorkspaceColumns", () => {
		it("should have correct column order and fit-mode protections", () => {
			const columns = getGlobalSearchWorkspaceColumns([]);

			// 1. SOURCE (Index 0)
			expect(columns[0].field).toBe("sourceType");
			expect(columns[0].width).toBe(96);
			expect(columns[0].suppressSizeToFit).toBe(true);
			expect(columns[0].pinned).toBe("left");

			// 2. CHECKBOX (Index 1)
			expect(columns[1].colId).toBe("search-checkbox");
			expect(columns[1].width).toBe(52);
			expect(columns[1].suppressSizeToFit).toBe(true);
			expect(columns[1].pinned).toBe("left");

			// 3. ACTIONS (Index 2)
			expect(columns[2].colId).toBe("row-actions");
			expect(columns[2].width).toBe(96);
			expect(columns[2].suppressSizeToFit).toBe(true);
			expect(columns[2].pinned).toBe("left");

			// 4. Sequence Assertions
			const fields = columns.map((c) => c.field || c.colId);
			expect(fields).toContain("vin");
			expect(fields).toContain("mobile");
			expect(fields).toContain("customerName");
			expect(fields[fields.length - 1]).toBe("requester");

			// 5. MinWidth protections
			const vinCol = columns.find((c) => c.field === "vin");
			const mobileCol = columns.find((c) => c.field === "mobile");
			const customerCol = columns.find((c) => c.field === "customerName");
			const descCol = columns.find((c) => c.field === "description");

			expect(vinCol?.minWidth).toBeGreaterThanOrEqual(180);
			expect(mobileCol?.minWidth).toBeGreaterThanOrEqual(130);
			expect(customerCol?.minWidth).toBeGreaterThanOrEqual(180);
			expect(descCol?.cellEditor).toBe("agTextCellEditor");
			expect(descCol?.cellEditorParams).toEqual({
				maxLength: PART_DESCRIPTION_MAX_LENGTH,
			});
			expect(typeof descCol?.valueParser).toBe("function");

			// 6. Native checkbox placeholder must be ABSENT
			expect(
				columns.find((c) => c.colId === "ag-Grid-AutoColumn"),
			).toBeUndefined();
		});
	});
});
