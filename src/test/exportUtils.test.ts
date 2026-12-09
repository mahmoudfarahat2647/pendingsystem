import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { ORDER_STAGES } from "../lib/constants";
import {
	exportAllSystemDataXLSX,
	fetchAllRowsForExport,
} from "../lib/exportUtils";
import type { PendingRow } from "../types";

vi.mock("xlsx", async (importOriginal) => {
	const actual = await importOriginal<typeof import("xlsx")>();
	return { ...actual, writeFile: vi.fn() };
});

const TRUNCATION_MARKER = "… [truncated]";

const EXPECTED_HEADERS = [
	"source",
	"trackingId",
	"vin",
	"company",
	"customerName",
	"mobile",
	"model",
	"cntrRdg",
	"partNumber",
	"description",
	"status",
	"rDate",
	"requester",
	"acceptedBy",
	"sabNumber",
	"repairSystem",
	"startWarranty",
	"endWarranty",
	"remainTime",
	"bookingDate",
	"bookingStatus",
	"noteHistory",
	"reminderText",
	"archiveReason",
	"archivedAt",
	"freezeReason",
	"frozenAt",
];

const lastWrite = () => {
	const calls = vi.mocked(XLSX.writeFile).mock.calls;
	const [workbook, filename] = calls[calls.length - 1];
	const sheet = workbook.Sheets[workbook.SheetNames[0]];
	const aoa = XLSX.utils.sheet_to_json<string[]>(sheet, {
		header: 1,
		blankrows: false,
		defval: "",
	});
	const [headers, ...rows] = aoa;
	return { workbook, filename, sheet, headers, rows };
};

const cell = (
	rows: string[][],
	headers: string[],
	rowIndex: number,
	header: string,
) => rows[rowIndex][headers.indexOf(header)];

describe("exportUtils", () => {
	beforeEach(() => {
		vi.mocked(XLSX.writeFile).mockClear();
	});

	const mockData: PendingRow[] = [
		{
			id: "1",
			baseId: "test-1",
			sabNumber: "123",
			company: "Renault",
			customerName: "Alice",
			vin: "VF1",
			partNumber: "P1",
			description: "D1",
			quantity: 1,
			status: "Pending",
			parts: [],
			rDate: "",
			model: "Clio",
			mobile: "123",
			cntrRdg: 0,
			trackingId: "T1",
			acceptedBy: "tester",
			requester: "tester",
			repairSystem: "system",
			startWarranty: "2024-01-01",
			endWarranty: "2025-01-01",
			remainTime: "365",
		},
		{
			id: "2",
			baseId: "test-2",
			sabNumber: "456",
			company: "Zeekr",
			customerName: "Bob",
			vin: "LZ1",
			partNumber: "P2",
			description: "D2",
			quantity: 1,
			status: "Pending",
			parts: [],
			rDate: "",
			model: "001",
			mobile: "456",
			cntrRdg: 0,
			trackingId: "T2",
			acceptedBy: "tester",
			requester: "tester",
			repairSystem: "system",
			startWarranty: "2024-01-01",
			endWarranty: "2025-01-01",
			remainTime: "365",
		},
		{
			id: "3",
			baseId: "test-3",
			sabNumber: "789",
			company: "Renault",
			customerName: "Charlie",
			vin: "VF2",
			partNumber: "P3",
			description: "D3",
			quantity: 1,
			status: "Pending",
			parts: [],
			rDate: "",
			model: "Megane",
			mobile: "789",
			cntrRdg: 0,
			trackingId: "T3",
			acceptedBy: "tester",
			requester: "tester",
			repairSystem: "system",
			startWarranty: "2024-01-01",
			endWarranty: "2025-01-01",
			remainTime: "365",
		},
	];

	it("exports only Renault rows as an .xlsx file", async () => {
		await expect(exportAllSystemDataXLSX(mockData, "Renault")).resolves.toBe(
			true,
		);

		const { filename, workbook, headers, rows } = lastWrite();
		expect(filename).toMatch(/^renault_system_all_data_.*\.xlsx$/);
		expect(workbook.SheetNames).toEqual(["Renault"]);
		const names = rows.map((r) =>
			cell(rows, headers, rows.indexOf(r), "customerName"),
		);
		expect(names).toContain("Alice");
		expect(names).toContain("Charlie");
		expect(names).not.toContain("Bob");
	});

	it("exports only Zeekr rows as an .xlsx file", async () => {
		await exportAllSystemDataXLSX(mockData, "Zeekr");

		const { filename, headers, rows } = lastWrite();
		expect(filename).toMatch(/^zeekr_system_all_data_.*\.xlsx$/);
		expect(rows).toHaveLength(1);
		expect(cell(rows, headers, 0, "customerName")).toBe("Bob");
	});

	it("loads every stage for a system export instead of relying on loaded grid cache", async () => {
		const fetchStageRows = vi.fn(async (stage) => [
			{ ...mockData[0], id: `row-${stage}`, stage },
		]);

		const rows = await fetchAllRowsForExport(fetchStageRows);

		expect(fetchStageRows).toHaveBeenCalledTimes(ORDER_STAGES.length);
		expect(fetchStageRows).toHaveBeenNthCalledWith(1, "orders");
		expect(rows.map((row) => row.stage)).toEqual(ORDER_STAGES);
	});

	it("returns false and writes nothing if the filter yields zero rows", async () => {
		await expect(exportAllSystemDataXLSX([], "Renault")).resolves.toBe(false);
		expect(XLSX.writeFile).not.toHaveBeenCalled();
	});

	it("writes the exact header row in order with no extra columns", async () => {
		await exportAllSystemDataXLSX([mockData[0]], "Renault");

		expect(lastWrite().headers).toEqual(EXPECTED_HEADERS);
	});

	it("labels freeze rows as FREEZE", async () => {
		await exportAllSystemDataXLSX(
			[{ ...mockData[0], id: "f", stage: "freeze", customerName: "Frozen" }],
			"Renault",
		);

		const { headers, rows } = lastWrite();
		expect(cell(rows, headers, 0, "source")).toBe("FREEZE");
		expect(cell(rows, headers, 0, "customerName")).toBe("Frozen");
	});

	it("labels archive rows as Archive and keeps archive fields", async () => {
		await exportAllSystemDataXLSX(
			[
				{
					...mockData[0],
					id: "a",
					stage: "archive",
					archiveReason: "Completed repair",
					archivedAt: "2026-09-01",
				},
			],
			"Renault",
		);

		const { headers, rows } = lastWrite();
		expect(cell(rows, headers, 0, "source")).toBe("Archive");
		expect(cell(rows, headers, 0, "archiveReason")).toBe("Completed repair");
		expect(cell(rows, headers, 0, "archivedAt")).toBe("2026-09-01");
	});

	it("populates freezeReason and frozenAt from direct properties or metadata", async () => {
		const direct = {
			...mockData[0],
			id: "d",
			stage: "freeze",
			freezeReason: "Awaiting customer approval",
			frozenAt: "2026-09-14T10:00:00Z",
		} as PendingRow;
		await exportAllSystemDataXLSX([direct], "Renault");
		let w = lastWrite();
		expect(cell(w.rows, w.headers, 0, "freezeReason")).toBe(
			"Awaiting customer approval",
		);
		expect(cell(w.rows, w.headers, 0, "frozenAt")).toBe("2026-09-14T10:00:00Z");

		const meta = {
			...mockData[0],
			id: "m",
			stage: "freeze",
			metadata: { freezeReason: "Parts on backorder", frozenAt: "2026-09-12" },
		} as unknown as PendingRow;
		await exportAllSystemDataXLSX([meta], "Renault");
		w = lastWrite();
		expect(cell(w.rows, w.headers, 0, "freezeReason")).toBe(
			"Parts on backorder",
		);
		expect(cell(w.rows, w.headers, 0, "frozenAt")).toBe("2026-09-12");
	});

	it("preserves legitimate 0 and false values", async () => {
		await exportAllSystemDataXLSX(
			[
				{
					...mockData[0],
					id: "z",
					cntrRdg: 0,
					model: false as unknown as string,
				},
			],
			"Renault",
		);

		const { headers, rows } = lastWrite();
		expect(cell(rows, headers, 0, "cntrRdg")).toBe(0);
		expect(cell(rows, headers, 0, "model")).toBe("false");
	});

	it("stores formula-like text as a string cell, never a formula", async () => {
		await exportAllSystemDataXLSX(
			[
				{
					...mockData[0],
					id: "x",
					customerName: '=HYPERLINK("http://evil","click")',
					description: "+2+3",
				},
			],
			"Renault",
		);

		const { sheet, headers } = lastWrite();
		const col = headers.indexOf("customerName");
		const ref = XLSX.utils.encode_cell({ r: 1, c: col });
		expect(sheet[ref].t).toBe("s");
		expect(sheet[ref].f).toBeUndefined();
		expect(sheet[ref].v).toBe('=HYPERLINK("http://evil","click")');
	});

	it("keeps leading zeros as text", async () => {
		await exportAllSystemDataXLSX(
			[{ ...mockData[0], id: "l", mobile: "0123", vin: "00ABC" }],
			"Renault",
		);

		const { sheet, headers } = lastWrite();
		const ref = XLSX.utils.encode_cell({ r: 1, c: headers.indexOf("mobile") });
		expect(sheet[ref].t).toBe("s");
		expect(sheet[ref].v).toBe("0123");
	});

	it("round-trips Arabic and multi-line text in one cell", async () => {
		const note = "مرحبا\r\nsecond line\rthird";
		await exportAllSystemDataXLSX(
			[{ ...mockData[0], id: "n", customerName: note }],
			"Renault",
		);

		const { headers, rows } = lastWrite();
		expect(rows).toHaveLength(1);
		expect(cell(rows, headers, 0, "customerName")).toBe(note);
	});

	it("writes mileage as a number cell and identifiers as text", async () => {
		await exportAllSystemDataXLSX(
			[{ ...mockData[0], id: "num", cntrRdg: 4500, mobile: "0100" }],
			"Renault",
		);

		const { sheet, headers } = lastWrite();
		const at = (header: string) =>
			sheet[XLSX.utils.encode_cell({ r: 1, c: headers.indexOf(header) })];
		expect(at("cntrRdg").t).toBe("n");
		expect(at("cntrRdg").v).toBe(4500);
		expect(at("mobile").t).toBe("s");
		expect(at("mobile").v).toBe("0100");
	});

	it("truncates values over Excel's 32,767-character cell limit with a marker", async () => {
		await exportAllSystemDataXLSX(
			[{ ...mockData[0], id: "big", description: "x".repeat(40000) }],
			"Renault",
		);

		const { headers, rows } = lastWrite();
		const value = cell(rows, headers, 0, "description");
		expect(value).toHaveLength(32767);
		expect(value.endsWith(TRUNCATION_MARKER)).toBe(true);
	});

	it("never keeps half of a surrogate pair at the truncation point", async () => {
		const keep = 32767 - TRUNCATION_MARKER.length;
		// The emoji's high surrogate lands on the last kept code unit.
		const text = `${"x".repeat(keep - 1)}\u{1F697}${"y".repeat(100)}`;
		await exportAllSystemDataXLSX(
			[{ ...mockData[0], id: "emoji", description: text }],
			"Renault",
		);

		const { headers, rows } = lastWrite();
		expect(cell(rows, headers, 0, "description")).toBe(
			`${"x".repeat(keep - 1)}${TRUNCATION_MARKER}`,
		);
	});
});
