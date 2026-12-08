import { afterEach, describe, expect, it, vi } from "vitest";
import { PART_DESCRIPTION_MAX_LENGTH } from "@/domain/order/constants";
import {
	appendTaggedUserNote,
	BLANK_VIN_BUCKET,
	checkDescriptionConflict,
	checkVinPartDuplicate,
	filterPrintableRows,
	filterReservedRows,
	findSameOrderDuplicateIndices,
	findSameOrderDuplicates,
	formatNoteTimestamp,
	formatVinForDisplay,
	getEffectiveNoteHistory,
	getNormalizedVinBuckets,
	getVinAutoMoveIds,
	getVinBucket,
	hasFrozenSibling,
	hasMixedVinSelection,
	isUuid,
	isVinBlockedByFreeze,
	isVinComplete,
	isVinLongEnoughForDuplicateCheck,
	normalizeVin,
} from "@/domain/order/orderWorkflow";
import type { PartEntry, PendingRow } from "@/types";

const createMockRow = (overrides: Partial<PendingRow> = {}): PendingRow => ({
	id: "1",
	baseId: "B1",
	trackingId: "T1",
	customerName: "Test Customer",
	mobile: "123456789",
	parts: [],
	status: "Orders",
	rDate: "2024-01-01",
	requester: "Admin",
	acceptedBy: "Admin",
	sabNumber: "S1",
	model: "Clio",
	cntrRdg: 1000,
	repairSystem: "None",
	startWarranty: "",
	endWarranty: "",
	remainTime: "",
	partNumber: "P1",
	description: "Test Part",
	quantity: 1,
	vin: "VIN12345678901234",
	stage: "orders",
	...overrides,
});

describe("normalizeVin", () => {
	it("should trim and uppercase VIN", () => {
		expect(normalizeVin("  vin123  ")).toBe("VIN123");
	});

	it("should return empty string for empty input", () => {
		expect(normalizeVin("")).toBe("");
	});

	it("should handle whitespace-only input", () => {
		expect(normalizeVin("   ")).toBe("");
	});

	it("should preserve already uppercase VIN", () => {
		expect(normalizeVin("VIN123")).toBe("VIN123");
	});

	it("should convert lowercase to uppercase", () => {
		expect(normalizeVin("abc123xyz")).toBe("ABC123XYZ");
	});
});

describe("isVinComplete", () => {
	it("should return true for 17-character VIN", () => {
		expect(isVinComplete("VIN12345678901234")).toBe(true);
	});

	it("should return true for VIN longer than 17 characters", () => {
		expect(isVinComplete("VIN123456789012345")).toBe(true);
	});

	it("should return false for VIN shorter than 17 characters", () => {
		expect(isVinComplete("VIN123")).toBe(false);
	});

	it("should return false for empty string", () => {
		expect(isVinComplete("")).toBe(false);
	});

	it("should handle null-like empty strings", () => {
		expect(isVinComplete("   ")).toBe(false);
	});
});

describe("isVinLongEnoughForDuplicateCheck", () => {
	it("should return true for VIN with 6+ characters", () => {
		expect(isVinLongEnoughForDuplicateCheck("VIN123")).toBe(true);
	});

	it("should return true for 17-character VIN", () => {
		expect(isVinLongEnoughForDuplicateCheck("VIN12345678901234")).toBe(true);
	});

	it("should return false for VIN with fewer than 6 characters", () => {
		expect(isVinLongEnoughForDuplicateCheck("VIN12")).toBe(false);
	});

	it("should return false for empty string", () => {
		expect(isVinLongEnoughForDuplicateCheck("")).toBe(false);
	});
});

describe("checkVinPartDuplicate", () => {
	const mockRows: PendingRow[] = [
		createMockRow({
			id: "1",
			vin: "VIN111",
			partNumber: "PART-A",
			stage: "orders",
		}),
		createMockRow({
			id: "2",
			vin: "VIN222",
			partNumber: "PART-B",
			stage: "main",
		}),
	];

	it("should return no duplicate for unique VIN + part combination", () => {
		const result = checkVinPartDuplicate("VIN333", "PART-C", mockRows);
		expect(result.isDuplicate).toBe(false);
	});

	it("should detect duplicate VIN + part combination", () => {
		const result = checkVinPartDuplicate("VIN111", "PART-A", mockRows);
		expect(result.isDuplicate).toBe(true);
		expect(result.existingRow).toBeDefined();
		expect(result.location).toBe("orders");
	});

	it("should not flag current row as duplicate", () => {
		const result = checkVinPartDuplicate("VIN111", "PART-A", mockRows, "1");
		expect(result.isDuplicate).toBe(false);
	});

	it("should return no duplicate for short VIN", () => {
		const result = checkVinPartDuplicate("VIN1", "PART-A", mockRows);
		expect(result.isDuplicate).toBe(false);
	});

	it("should return no duplicate for empty part number", () => {
		const result = checkVinPartDuplicate("VIN111", "", mockRows);
		expect(result.isDuplicate).toBe(false);
	});

	it("should be case insensitive for VIN and part number", () => {
		const result = checkVinPartDuplicate("vin111", "part-a", mockRows);
		expect(result.isDuplicate).toBe(true);
	});
});

describe("checkDescriptionConflict", () => {
	it("ignores legacy >PART_DESCRIPTION_MAX_LENGTH descriptions while still catching conflicts for <=PART_DESCRIPTION_MAX_LENGTH rows", () => {
		const legacyOverlongDesc = "L".repeat(PART_DESCRIPTION_MAX_LENGTH + 5);
		const validExistingDesc = "Existing Short Part Name";
		const paddedValidDesc = `  ${"P".repeat(PART_DESCRIPTION_MAX_LENGTH - 1)}  `;

		const legacyOnlyRows: PendingRow[] = [
			createMockRow({
				id: "legacy-1",
				partNumber: "PN-100",
				description: legacyOverlongDesc,
			}),
		];

		expect(
			checkDescriptionConflict("PN-100", "Short Replacement", legacyOnlyRows),
		).toEqual({ hasConflict: false });

		const validConflictRow = createMockRow({
			id: "valid-1",
			partNumber: "PN-100",
			description: validExistingDesc,
		});
		const mixedRows: PendingRow[] = [...legacyOnlyRows, validConflictRow];

		expect(
			checkDescriptionConflict("PN-100", "Different Name", mixedRows),
		).toEqual({
			hasConflict: true,
			existingDescription: validExistingDesc,
			existingRow: validConflictRow,
		});

		const paddedRow = createMockRow({
			id: "padded-1",
			partNumber: "PN-200",
			description: paddedValidDesc,
		});

		expect(
			checkDescriptionConflict("PN-200", "Different Name", [paddedRow]),
		).toEqual({
			hasConflict: true,
			existingDescription: paddedValidDesc,
			existingRow: paddedRow,
		});
	});

	it("returns no conflict for matching descriptions or the current row", () => {
		const exactLimit = "E".repeat(PART_DESCRIPTION_MAX_LENGTH);
		const rows: PendingRow[] = [
			createMockRow({
				id: "row-1",
				partNumber: "PN-300",
				description: exactLimit,
			}),
		];

		expect(
			checkDescriptionConflict(
				"pn-300",
				`  ${exactLimit.toLowerCase()}  `,
				rows,
			),
		).toEqual({ hasConflict: false });

		expect(
			checkDescriptionConflict("PN-300", "Other Name", rows, "row-1"),
		).toEqual({ hasConflict: false });
	});
});

describe("findSameOrderDuplicates", () => {
	it("should return empty array for no duplicates", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "PART-A", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "PART-B", description: "Desc B", quantity: 1 },
		];
		expect(findSameOrderDuplicates(parts)).toEqual([]);
	});

	it("should return duplicate parts", () => {
		const partA = {
			id: "1",
			partNumber: "PART-A",
			description: "Desc A",
			quantity: 1,
		};
		const partB = {
			id: "2",
			partNumber: "PART-A",
			description: "Desc A",
			quantity: 1,
		};
		const parts: PartEntry[] = [partA, partB];
		const result = findSameOrderDuplicates(parts);
		expect(result).toHaveLength(2);
		expect(result[1].id).toBe("2");
		expect(result[0].id).toBe("1");
	});

	it("should handle multiple duplicates of same part", () => {
		const partA = {
			id: "1",
			partNumber: "PART-A",
			description: "Desc A",
			quantity: 1,
		};
		const partB = {
			id: "2",
			partNumber: "PART-A",
			description: "Desc A",
			quantity: 1,
		};
		const partC = {
			id: "3",
			partNumber: "PART-A",
			description: "Desc A",
			quantity: 1,
		};
		const parts: PartEntry[] = [partA, partB, partC];
		const result = findSameOrderDuplicates(parts);
		expect(result).toHaveLength(3);
	});

	it("should be case insensitive", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "PART-A", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "part-a", description: "Desc A", quantity: 1 },
		];
		expect(findSameOrderDuplicates(parts)).toHaveLength(2);
	});

	it("should skip empty part numbers", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "", description: "Desc B", quantity: 1 },
		];
		expect(findSameOrderDuplicates(parts)).toEqual([]);
	});

	it("should handle whitespace in part numbers", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "  PART-A  ", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "PART-A", description: "Desc A", quantity: 1 },
		];
		expect(findSameOrderDuplicates(parts)).toHaveLength(2);
	});
});

describe("findSameOrderDuplicateIndices", () => {
	it("should return empty array for no duplicates", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "PART-A", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "PART-B", description: "Desc B", quantity: 1 },
		];
		expect(findSameOrderDuplicateIndices(parts)).toEqual([]);
	});

	it("should return indices of duplicate parts", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "PART-A", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "PART-B", description: "Desc B", quantity: 1 },
			{ id: "3", partNumber: "PART-A", description: "Desc A", quantity: 1 },
		];
		const result = findSameOrderDuplicateIndices(parts);
		expect(result).toEqual([0, 2]);
	});

	it("should return all duplicate indices for repeated parts", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "PART-A", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "PART-A", description: "Desc A", quantity: 1 },
			{ id: "3", partNumber: "PART-A", description: "Desc A", quantity: 1 },
		];
		const result = findSameOrderDuplicateIndices(parts);
		expect(result).toEqual([0, 1, 2]);
	});

	it("should be case insensitive", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "PART-A", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "part-a", description: "Desc A", quantity: 1 },
		];
		expect(findSameOrderDuplicateIndices(parts)).toEqual([0, 1]);
	});

	it("should skip empty part numbers", () => {
		const parts: PartEntry[] = [
			{ id: "1", partNumber: "", description: "Desc A", quantity: 1 },
			{ id: "2", partNumber: "", description: "Desc B", quantity: 1 },
		];
		expect(findSameOrderDuplicateIndices(parts)).toEqual([]);
	});
});

describe("getVinBucket", () => {
	it("should return BLANK_VIN_BUCKET for empty string", () => {
		expect(getVinBucket("")).toBe(BLANK_VIN_BUCKET);
	});

	it("should return BLANK_VIN_BUCKET for null", () => {
		expect(getVinBucket(null)).toBe(BLANK_VIN_BUCKET);
	});

	it("should return BLANK_VIN_BUCKET for undefined", () => {
		expect(getVinBucket(undefined)).toBe(BLANK_VIN_BUCKET);
	});

	it("should return normalized uppercase VIN for valid VINs", () => {
		expect(getVinBucket("vin123")).toBe("VIN123");
		expect(getVinBucket("VIN12345678901234")).toBe("VIN12345678901234");
	});

	it("should trim whitespace", () => {
		expect(getVinBucket("  vin123  ")).toBe("VIN123");
		expect(getVinBucket("  ")).toBe(BLANK_VIN_BUCKET);
	});
});

describe("getNormalizedVinBuckets", () => {
	const rows = [
		createMockRow({ id: "1", vin: "VIN111" }),
		createMockRow({ id: "2", vin: "VIN111" }),
		createMockRow({ id: "3", vin: "VIN222" }),
		createMockRow({ id: "4", vin: "" }),
		createMockRow({ id: "5", vin: null as unknown as string }),
		createMockRow({ id: "6", vin: undefined as unknown as string }),
	];

	it("should return single bucket for all same VINs", () => {
		const sameVinRows = [
			createMockRow({ id: "1", vin: "VIN111" }),
			createMockRow({ id: "2", vin: "VIN111" }),
		];
		const buckets = getNormalizedVinBuckets(sameVinRows);
		expect(buckets.size).toBe(1);
		expect(buckets.get("VIN111")).toHaveLength(2);
	});

	it("should return multiple buckets for different VINs", () => {
		const differentVinRows = [
			createMockRow({ id: "1", vin: "VIN111" }),
			createMockRow({ id: "2", vin: "VIN222" }),
		];
		const buckets = getNormalizedVinBuckets(differentVinRows);
		expect(buckets.size).toBe(2);
	});

	it("should treat blank VIN as its own bucket", () => {
		const buckets = getNormalizedVinBuckets(rows);
		expect(buckets.has(BLANK_VIN_BUCKET)).toBe(true);
		const blankBucket = buckets.get(BLANK_VIN_BUCKET);
		expect(blankBucket).toHaveLength(3);
	});

	it("should handle mixed blank and non-blank VINs", () => {
		const mixedRows = [
			createMockRow({ id: "1", vin: "VIN111" }),
			createMockRow({ id: "2", vin: "" }),
			createMockRow({ id: "3", vin: "VIN222" }),
		];
		const buckets = getNormalizedVinBuckets(mixedRows);
		expect(buckets.size).toBe(3);
	});
});

describe("hasMixedVinSelection", () => {
	it("should return false for empty selection", () => {
		expect(hasMixedVinSelection([])).toBe(false);
	});

	it("should return false for single row", () => {
		const rows = [createMockRow({ id: "1", vin: "VIN111" })];
		expect(hasMixedVinSelection(rows)).toBe(false);
	});

	it("should return false for multiple rows with same VIN", () => {
		const rows = [
			createMockRow({ id: "1", vin: "VIN111" }),
			createMockRow({ id: "2", vin: "VIN111" }),
		];
		expect(hasMixedVinSelection(rows)).toBe(false);
	});

	it("should return true for multiple rows with different VINs", () => {
		const rows = [
			createMockRow({ id: "1", vin: "VIN111" }),
			createMockRow({ id: "2", vin: "VIN222" }),
		];
		expect(hasMixedVinSelection(rows)).toBe(true);
	});

	it("should return true when mixing blank and non-blank VINs", () => {
		const rows = [
			createMockRow({ id: "1", vin: "VIN111" }),
			createMockRow({ id: "2", vin: "" }),
		];
		expect(hasMixedVinSelection(rows)).toBe(true);
	});

	it("should be case insensitive when comparing VINs", () => {
		const rows = [
			createMockRow({ id: "1", vin: "vin111" }),
			createMockRow({ id: "2", vin: "VIN111" }),
		];
		expect(hasMixedVinSelection(rows)).toBe(false);
	});
});

describe("getVinAutoMoveIds", () => {
	it("returns all VIN ids when the last outstanding part becomes Arrived", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: "VIN111",
				status: "Not Arrived",
			}),
			createMockRow({
				id: "2",
				stage: "main",
				vin: "VIN111",
				status: "Arrived",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "VIN111",
				nextStatus: "Arrived",
			}),
		).toEqual(["1", "2"]);
	});

	it("returns an empty array when another part for the VIN is still not arrived", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "orders",
				vin: "VIN111",
				status: "Not Arrived",
			}),
			createMockRow({
				id: "2",
				stage: "orders",
				vin: "VIN111",
				status: "Backordered",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "orders",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "VIN111",
				nextStatus: "Arrived",
			}),
		).toEqual([]);
	});

	it("normalizes stage, VIN, and status before evaluating auto-move eligibility", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: " vin111 ",
				status: "not arrived",
			}),
			createMockRow({
				id: "2",
				stage: "main",
				vin: "VIN111",
				status: " arrived ",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: " Main Sheet ",
				stageRows: rows,
				editedRowId: "1",
				editedVin: " vin111 ",
				nextStatus: " arrived ",
			}),
		).toEqual(["1", "2"]);
	});

	it("returns an empty array for blank VINs", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: "",
				status: "Arrived",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "   ",
				nextStatus: "Arrived",
			}),
		).toEqual([]);
	});

	it("returns an empty array when the new status is not Arrived", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: "VIN111",
				status: "Not Arrived",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "VIN111",
				nextStatus: "Backordered",
			}),
		).toEqual([]);
	});

	it("returns an empty array for non-eligible stages", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "booking",
				vin: "VIN111",
				status: "Arrived",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "booking",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "VIN111",
				nextStatus: "Arrived",
			}),
		).toEqual([]);
	});

	it("ignores rows from other stages even if they share the VIN", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "orders",
				vin: "VIN111",
				status: "Not Arrived",
			}),
			createMockRow({
				id: "2",
				stage: "orders",
				vin: "VIN111",
				status: "Arrived",
			}),
			createMockRow({
				id: "3",
				stage: "call",
				vin: "VIN111",
				status: "Not Arrived",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "orders",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "VIN111",
				nextStatus: "Arrived",
			}),
		).toEqual(["1", "2"]);
	});

	it("returns the single row id when a VIN has exactly one part and it is Arrived", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: "VIN111",
				status: "Not Arrived",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "VIN111",
				nextStatus: "Arrived",
			}),
		).toEqual(["1"]);
	});

	it("hard blocks auto-move when a line for the VIN is currently in freeze stage within stageRows", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: "VIN111",
				status: "Not Arrived",
			}),
			createMockRow({
				id: "2",
				stage: "main",
				vin: "VIN111",
				status: "Arrived",
			}),
			createMockRow({
				id: "3",
				stage: "freeze",
				vin: "VIN111",
				status: "Arrived",
			}),
		];

		// Even though both parts 1 and 2 in main are arrived and part 3 in freeze is arrived,
		// the vehicle cannot advance while any line remains frozen
		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "VIN111",
				nextStatus: "Arrived",
			}),
		).toEqual([]);
	});

	it("hard blocks auto-move when a line for the VIN is provided in frozenRows", () => {
		const mainRows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: "VIN222",
				status: "Not Arrived",
			}),
			createMockRow({
				id: "2",
				stage: "main",
				vin: "VIN222",
				status: "Arrived",
			}),
		];
		const frozenRows = [
			createMockRow({
				id: "f1",
				stage: "freeze",
				vin: "VIN222",
				status: "Pending",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: mainRows,
				editedRowId: "1",
				editedVin: "VIN222",
				nextStatus: "Arrived",
				frozenRows,
			}),
		).toEqual([]);
	});

	it("blocks auto-move with case-insensitive VIN matching on frozen sibling", () => {
		const rows = [
			createMockRow({
				id: "1",
				stage: "orders",
				vin: "vin333",
				status: "Not Arrived",
			}),
		];
		const frozenRows = [
			createMockRow({
				id: "f1",
				stage: "freeze",
				vin: "VIN333",
				status: "Pending",
			}),
		];

		expect(
			getVinAutoMoveIds({
				stage: "orders",
				stageRows: rows,
				editedRowId: "1",
				editedVin: "vin333",
				nextStatus: "Arrived",
				frozenRows,
			}),
		).toEqual([]);
	});

	it("resumes normal auto-move once the frozen sibling is unfrozen (removed from freeze)", () => {
		const mainRows = [
			createMockRow({
				id: "1",
				stage: "main",
				vin: "VIN444",
				status: "Not Arrived",
			}),
			createMockRow({
				id: "2",
				stage: "main",
				vin: "VIN444",
				status: "Arrived",
			}),
		];
		const frozenRows = [
			createMockRow({
				id: "f1",
				stage: "freeze",
				vin: "VIN444",
				status: "Pending",
			}),
		];

		// Blocked while frozen sibling exists
		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: mainRows,
				editedRowId: "1",
				editedVin: "VIN444",
				nextStatus: "Arrived",
				frozenRows,
			}),
		).toEqual([]);

		// Once unfrozen (empty frozenRows), auto-move returns all arrived line IDs normally
		expect(
			getVinAutoMoveIds({
				stage: "main",
				stageRows: mainRows,
				editedRowId: "1",
				editedVin: "VIN444",
				nextStatus: "Arrived",
				frozenRows: [],
			}),
		).toEqual(["1", "2"]);
	});
});

describe("hasFrozenSibling and isVinBlockedByFreeze", () => {
	it("detects a frozen row for a matching VIN in stageRows", () => {
		const rows = [
			createMockRow({ id: "1", vin: "VIN100", stage: "main" }),
			createMockRow({ id: "2", vin: "VIN100", stage: "freeze" }),
		];
		expect(hasFrozenSibling("VIN100", rows)).toBe(true);
		expect(hasFrozenSibling("vin100", rows)).toBe(true);
		expect(isVinBlockedByFreeze({ vin: "VIN100", stageRows: rows })).toBe(true);
	});

	it("detects a frozen row in dedicated frozenRows array", () => {
		const frozenRows = [
			createMockRow({ id: "f1", vin: "VIN200", stage: "freeze" }),
		];
		expect(isVinBlockedByFreeze({ vin: "VIN200", frozenRows })).toBe(true);
		expect(isVinBlockedByFreeze({ vin: "vin200", frozenRows })).toBe(true);
	});

	it("returns false when no rows for the VIN are in freeze stage", () => {
		const rows = [
			createMockRow({ id: "1", vin: "VIN300", stage: "main" }),
			createMockRow({ id: "2", vin: "VIN300", stage: "orders" }),
		];
		expect(hasFrozenSibling("VIN300", rows)).toBe(false);
		expect(isVinBlockedByFreeze({ vin: "VIN300", stageRows: rows })).toBe(
			false,
		);
		expect(
			isVinBlockedByFreeze({
				vin: "VIN300",
				stageRows: rows,
				frozenRows: [],
			}),
		).toBe(false);
	});

	it("returns false for empty or blank VIN", () => {
		const rows = [createMockRow({ id: "1", vin: "", stage: "freeze" })];
		expect(hasFrozenSibling("", rows)).toBe(false);
		expect(hasFrozenSibling(null, rows)).toBe(false);
		expect(hasFrozenSibling(undefined, rows)).toBe(false);
		expect(isVinBlockedByFreeze({ vin: "", stageRows: rows })).toBe(false);
	});
});

describe("formatVinForDisplay", () => {
	it('should return "(blank VIN)" for empty string', () => {
		expect(formatVinForDisplay("")).toBe("(blank VIN)");
	});

	it('should return "(blank VIN)" for null', () => {
		expect(formatVinForDisplay(null)).toBe("(blank VIN)");
	});

	it('should return "(blank VIN)" for undefined', () => {
		expect(formatVinForDisplay(undefined)).toBe("(blank VIN)");
	});

	it("should return normalized VIN for valid input", () => {
		expect(formatVinForDisplay("  vin123  ")).toBe("VIN123");
		expect(formatVinForDisplay("VIN12345678901234")).toBe("VIN12345678901234");
	});

	it("should handle whitespace-only input", () => {
		expect(formatVinForDisplay("   ")).toBe("(blank VIN)");
	});
});

describe("isUuid", () => {
	it("should return true for a valid UUID v4", () => {
		expect(isUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
		expect(isUuid("f47ac10b-58cc-4372-a567-0e02b2c3d479")).toBe(true);
	});

	it("should return true for valid UUID v4 in uppercase", () => {
		expect(isUuid("550E8400-E29B-41D4-A716-446655440000")).toBe(true);
	});

	it("should return false for an empty string", () => {
		expect(isUuid("")).toBe(false);
	});

	it("should return false for invalid format (missing hyphens)", () => {
		expect(isUuid("550e8400e29b41d4a716446655440000")).toBe(false);
	});

	it("should return false for incorrect length", () => {
		expect(isUuid("550e8400-e29b-41d4-a716-44665544000")).toBe(false);
		expect(isUuid("550e8400-e29b-41d4-a716-4466554400000")).toBe(false);
	});

	it("should return false for non-v4 UUID (v1)", () => {
		expect(isUuid("123e4567-e89b-12d3-a456-426614174000")).toBe(false);
	});

	it("should return false for invalid characters outside [0-9a-f]", () => {
		expect(isUuid("550e8400-g29b-41d4-a716-446655440000")).toBe(false);
	});
});

describe("appendTaggedUserNote", () => {
	// 15/01/2026 08:30 UTC = 10:30 Africa/Cairo (winter, UTC+2)
	const AT = new Date(Date.UTC(2026, 0, 15, 8, 30));
	const STAMP = "15/01/2026 10:30";

	afterEach(() => {
		vi.useRealTimers();
	});

	it("should return the tagged note if existing string is undefined", () => {
		expect(appendTaggedUserNote(undefined, "new note", "archive", AT)).toBe(
			`new note #archive ${STAMP}`,
		);
	});

	it("should return the tagged note if existing string is empty", () => {
		expect(appendTaggedUserNote("", "new note", "archive", AT)).toBe(
			`new note #archive ${STAMP}`,
		);
	});

	it("should append the tagged note to existing string with a newline", () => {
		expect(appendTaggedUserNote("old note", "new note", "archive", AT)).toBe(
			`old note\nnew note #archive ${STAMP}`,
		);
	});

	it("should leave existing history lines unchanged", () => {
		expect(
			appendTaggedUserNote("legacy #booking\nother #note", "new", "freeze", AT),
		).toBe(`legacy #booking\nother #note\nnew #freeze ${STAMP}`);
	});

	it("should trim the new note before appending", () => {
		expect(
			appendTaggedUserNote("old note", "  new note  ", "archive", AT),
		).toBe(`old note\nnew note #archive ${STAMP}`);
	});

	it("should add one trailing tag and timestamp to a multiline note", () => {
		expect(appendTaggedUserNote("", "line one\nline two", "note", AT)).toBe(
			`line one\nline two #note ${STAMP}`,
		);
	});

	it("should use the current time by default", () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(AT);
		expect(appendTaggedUserNote(undefined, "new note", "archive")).toBe(
			`new note #archive ${STAMP}`,
		);
	});

	it("should return existing string if new note is empty", () => {
		expect(appendTaggedUserNote("old note", "", "archive", AT)).toBe(
			"old note",
		);
	});

	it("should return existing string if new note is only whitespace", () => {
		expect(appendTaggedUserNote("old note", "   ", "archive", AT)).toBe(
			"old note",
		);
	});

	it("should return empty string if existing is undefined and new note is empty", () => {
		expect(appendTaggedUserNote(undefined, "", "archive", AT)).toBe("");
	});
});

describe("formatNoteTimestamp (Africa/Cairo)", () => {
	it("zero-pads day, month, hour and minute", () => {
		expect(formatNoteTimestamp(new Date(Date.UTC(2026, 2, 5, 7, 7)))).toBe(
			"05/03/2026 09:07",
		);
	});

	it("formats 23:59 in Cairo time", () => {
		expect(formatNoteTimestamp(new Date(Date.UTC(2026, 0, 15, 21, 59)))).toBe(
			"15/01/2026 23:59",
		);
	});

	it("rolls over to the next Cairo day at midnight while UTC is still the previous day", () => {
		expect(formatNoteTimestamp(new Date(Date.UTC(2026, 0, 15, 22, 0)))).toBe(
			"16/01/2026 00:00",
		);
	});

	it("applies Cairo summer time (UTC+3)", () => {
		expect(formatNoteTimestamp(new Date(Date.UTC(2026, 6, 1, 12, 0)))).toBe(
			"01/07/2026 15:00",
		);
	});
});

describe("getEffectiveNoteHistory", () => {
	it("should return noteHistory if it exists and is non-empty", () => {
		const row = createMockRow({
			noteHistory: "existing history",
			actionNote: "ignored",
		});
		expect(getEffectiveNoteHistory(row)).toBe("existing history");
	});

	it("should fall back to actionNote if noteHistory is absent", () => {
		const row = createMockRow({ actionNote: "legacy action note" });
		expect(getEffectiveNoteHistory(row)).toBe("legacy action note");
	});

	it("should fall back to noteContent if noteHistory and actionNote are absent", () => {
		const row = createMockRow({ noteContent: "legacy note content" });
		expect(getEffectiveNoteHistory(row)).toBe("legacy note content");
	});

	it("should combine multiple legacy fields", () => {
		const row = createMockRow({
			noteContent: "content",
			actionNote: "action",
			bookingNote: "booking",
			archiveReason: "reason",
		});
		expect(getEffectiveNoteHistory(row)).toBe(
			"content\naction\nbooking\nreason #archive",
		);
	});

	it("should return empty string when all legacy fields are absent", () => {
		const row = createMockRow();
		expect(getEffectiveNoteHistory(row)).toBe("");
	});

	it("should deduplicate archiveReason if it matches actionNote exactly with tag", () => {
		const row = createMockRow({
			actionNote: "Damaged screen #archive",
			archiveReason: "Damaged screen",
		});
		// Should NOT append "Damaged screen #archive" again
		expect(getEffectiveNoteHistory(row)).toBe("Damaged screen #archive");
	});

	it("should deduplicate bookingNote if it matches actionNote exactly with tag", () => {
		const row = createMockRow({
			actionNote: "Customer requested Monday #booking",
			bookingNote: "Customer requested Monday",
		});
		// Should NOT append "Customer requested Monday" again
		expect(getEffectiveNoteHistory(row)).toBe(
			"Customer requested Monday #booking",
		);
	});

	it("should be case-insensitive and trim-tolerant for deduplication", () => {
		const row = createMockRow({
			actionNote: " DAMAGED SCREEN #archive ",
			archiveReason: "damaged screen",
		});
		expect(getEffectiveNoteHistory(row)).toBe("DAMAGED SCREEN #archive");
	});

	it("should NOT deduplicate if meanings differ", () => {
		const row = createMockRow({
			actionNote: "Old reason #archive",
			archiveReason: "New reason",
		});
		expect(getEffectiveNoteHistory(row)).toBe(
			"Old reason #archive\nNew reason #archive",
		);
	});

	it("should treat noteHistory: '' as authoritative and not fall back to actionNote", () => {
		// Regression: noteHistory:"" must mean "intentionally cleared", not "absent"
		const row = createMockRow({ noteHistory: "", actionNote: "stale note" });
		expect(getEffectiveNoteHistory(row)).toBe("");
	});

	it("should fall back to legacy fields when noteHistory is absent (undefined)", () => {
		// Regression: the migration path must still work for pre-migration rows
		const row = createMockRow({ actionNote: "legacy note" });
		// noteHistory is not set by createMockRow, so it is undefined → should fall back
		expect(getEffectiveNoteHistory(row)).toBe("legacy note");
	});
});

describe("filterReservedRows", () => {
	const defaultPartStatuses = [
		{ id: "reserve", label: "Reserve" },
		{ id: "arrived", label: "Arrived" },
		{ id: "not_arrived", label: "Not Arrived" },
	];

	it("returns only rows whose status matches the reserve label", () => {
		const reservedRow = createMockRow({ id: "1", status: "Reserve" });
		const otherRow = createMockRow({ id: "2", status: "Arrived" });
		const result = filterReservedRows(
			[reservedRow, otherRow],
			defaultPartStatuses,
		);
		expect(result).toEqual([reservedRow]);
	});

	it("matches when the reserve label was renamed (id stays 'reserve')", () => {
		const renamedStatuses = [
			{ id: "reserve", label: "Reserved" },
			{ id: "arrived", label: "Arrived" },
		];
		const reservedRow = createMockRow({ id: "1", status: "Reserved" });
		const otherRow = createMockRow({ id: "2", status: "Reserve" });
		const result = filterReservedRows([reservedRow, otherRow], renamedStatuses);
		expect(result).toEqual([reservedRow]);
	});

	it("is case-insensitive and trim-tolerant", () => {
		const row = createMockRow({ id: "1", status: "  reserve  " });
		const result = filterReservedRows([row], defaultPartStatuses);
		expect(result).toEqual([row]);
	});

	it("ignores rows with non-reserve statuses in a mixed selection", () => {
		const rows = [
			createMockRow({ id: "1", status: "Reserve" }),
			createMockRow({ id: "2", status: "Arrived" }),
			createMockRow({ id: "3", status: "Not Arrived" }),
			createMockRow({ id: "4", status: "Reserve" }),
		];
		const result = filterReservedRows(rows, defaultPartStatuses);
		expect(result.map((r) => r.id)).toEqual(["1", "4"]);
	});

	it("returns an empty array when no selected rows qualify", () => {
		const rows = [
			createMockRow({ id: "1", status: "Arrived" }),
			createMockRow({ id: "2", status: "Not Arrived" }),
		];
		expect(filterReservedRows(rows, defaultPartStatuses)).toEqual([]);
	});

	it("returns an empty array when the reserve status definition is absent", () => {
		const noReserveStatuses = [{ id: "arrived", label: "Arrived" }];
		const row = createMockRow({ id: "1", status: "Arrived" });
		expect(filterReservedRows([row], noReserveStatuses)).toEqual([]);
	});

	it("returns an empty array for an empty row list", () => {
		expect(filterReservedRows([], defaultPartStatuses)).toEqual([]);
	});
});

describe("filterPrintableRows", () => {
	const defaultPartStatuses = [
		{ id: "no_stats", label: "Pending" },
		{ id: "reserve", label: "Reserve" },
		{ id: "arrived", label: "Arrived" },
		{ id: "hold", label: "Hold" },
	];

	it("returns only Pending/Reserve rows from a mixed selection", () => {
		const rows = [
			createMockRow({ id: "1", status: "Pending" }),
			createMockRow({ id: "2", status: "Reserve" }),
			createMockRow({ id: "3", status: "Arrived" }),
			createMockRow({ id: "4", status: "Hold" }),
		];
		const result = filterPrintableRows(rows, defaultPartStatuses);
		expect(result.map((r) => r.id)).toEqual(["1", "2"]);
	});

	it("is case-insensitive and trim-tolerant", () => {
		const rows = [
			createMockRow({ id: "1", status: "  pending  " }),
			createMockRow({ id: "2", status: "RESERVE" }),
		];
		const result = filterPrintableRows(rows, defaultPartStatuses);
		expect(result.map((r) => r.id)).toEqual(["1", "2"]);
	});

	it("includes Reorder rows alongside Pending/Reserve", () => {
		const rows = [
			createMockRow({ id: "1", status: "Pending" }),
			createMockRow({ id: "2", status: "Reorder" }),
			createMockRow({ id: "3", status: "Arrived" }),
		];
		const result = filterPrintableRows(rows, defaultPartStatuses);
		expect(result.map((r) => r.id)).toEqual(["1", "2"]);
	});

	it("matches Reorder case-insensitively and is trim-tolerant", () => {
		const rows = [
			createMockRow({ id: "1", status: "REORDER" }),
			createMockRow({ id: "2", status: "  reorder  " }),
		];
		const result = filterPrintableRows(rows, defaultPartStatuses);
		expect(result.map((r) => r.id)).toEqual(["1", "2"]);
	});

	it("includes Reorder rows even when Pending/Reserve are not defined", () => {
		const noPrintableStatuses = [
			{ id: "arrived", label: "Arrived" },
			{ id: "hold", label: "Hold" },
		];
		const rows = [
			createMockRow({ id: "1", status: "Reorder" }),
			createMockRow({ id: "2", status: "Arrived" }),
		];
		const result = filterPrintableRows(rows, noPrintableStatuses);
		expect(result.map((r) => r.id)).toEqual(["1"]);
	});

	it("matches renamed Pending/Reserve labels via id", () => {
		const renamedStatuses = [
			{ id: "no_stats", label: "Awaiting Parts" },
			{ id: "reserve", label: "Reserved" },
			{ id: "arrived", label: "Arrived" },
		];
		const rows = [
			createMockRow({ id: "1", status: "Awaiting Parts" }),
			createMockRow({ id: "2", status: "Reserved" }),
			createMockRow({ id: "3", status: "Arrived" }),
		];
		const result = filterPrintableRows(rows, renamedStatuses);
		expect(result.map((r) => r.id)).toEqual(["1", "2"]);
	});

	it("matches Reorder alongside renamed Pending/Reserve labels", () => {
		const renamedStatuses = [
			{ id: "no_stats", label: "Awaiting Parts" },
			{ id: "reserve", label: "Reserved" },
			{ id: "arrived", label: "Arrived" },
		];
		const rows = [
			createMockRow({ id: "1", status: "  REORDER  " }),
			createMockRow({ id: "2", status: "Awaiting Parts" }),
			createMockRow({ id: "3", status: "Arrived" }),
		];
		const result = filterPrintableRows(rows, renamedStatuses);
		expect(result.map((r) => r.id)).toEqual(["1", "2"]);
	});

	it("excludes custom statuses", () => {
		const statusesWithCustom = [
			...defaultPartStatuses,
			{ id: "custom-1", label: "Backordered" },
		];
		const rows = [
			createMockRow({ id: "1", status: "Backordered" }),
			createMockRow({ id: "2", status: "Pending" }),
		];
		const result = filterPrintableRows(rows, statusesWithCustom);
		expect(result.map((r) => r.id)).toEqual(["2"]);
	});

	it("returns an empty array when neither Pending nor Reserve is defined", () => {
		const noPrintableStatuses = [
			{ id: "arrived", label: "Arrived" },
			{ id: "hold", label: "Hold" },
		];
		const row = createMockRow({ id: "1", status: "Arrived" });
		expect(filterPrintableRows([row], noPrintableStatuses)).toEqual([]);
	});

	it("returns an empty array for an empty row list", () => {
		expect(filterPrintableRows([], defaultPartStatuses)).toEqual([]);
	});
});
