import type { AllowedCompany } from "@/domain/order/constants";
import type { OrderStage } from "@/domain/order/orderStage";
import { getEffectiveNoteHistory } from "@/domain/order/orderWorkflow";
import { ORDER_STAGES } from "@/lib/constants";
import type { PendingRow } from "@/types";
import { calculateRemainingTime } from "./utils";

/**
 * Loads every operational stage before a full-system export. The header keeps
 * the resulting rows in React Query, but this loader never treats its cache as
 * a complete representation of the database.
 */
export const fetchAllRowsForExport = async (
	fetchStageRows: (stage: OrderStage) => Promise<PendingRow[]>,
): Promise<PendingRow[]> => {
	const stageRows = await Promise.all(
		ORDER_STAGES.map((stage) => fetchStageRows(stage)),
	);
	return stageRows.flat();
};

/**
 * Exports selected orders to an XLSX format optimized for logistics.
 * Columns: Name, VIN, Model, Part Number, Description
 */
export const exportToLogisticsXLSX = async (
	selected: PendingRow[],
): Promise<boolean> => {
	if (selected.length === 0) return false;

	const timestamp = new Date().toISOString().split("T")[0];

	const data = selected.map((row) => ({
		"Customer Name": row.customerName,
		VIN: row.vin,
		Model: row.model,
		"Part Number": row.partNumber,
		Description: row.description,
	}));

	await exportToXLSX(data, `Pending_orders_${timestamp}.xlsx`);
	return true;
};

const exportToXLSX = async (
	data: Array<Record<string, unknown>>,
	filename: string,
) => {
	const XLSX = await import("xlsx");
	const worksheet = XLSX.utils.json_to_sheet(data);
	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
	XLSX.writeFile(workbook, filename);
};

// Excel rejects a workbook whose cell holds more than this many characters.
const MAX_XLSX_CELL_LENGTH = 32767;
const TRUNCATION_MARKER = "… [truncated]";

// Columns written as numeric cells so Excel can sum/sort them. Every other
// column stays text so identifiers (mobile, VIN, part numbers) keep leading zeros.
const NUMERIC_XLSX_COLUMNS = new Set(["cntrRdg"]);

const truncateForXlsx = (text: string): string => {
	if (text.length <= MAX_XLSX_CELL_LENGTH) return text;
	let end = MAX_XLSX_CELL_LENGTH - TRUNCATION_MARKER.length;
	const lastKept = text.charCodeAt(end - 1);
	// Never keep half of a surrogate pair (e.g. an emoji) at the cut point.
	if (lastKept >= 0xd800 && lastKept <= 0xdbff) end -= 1;
	return `${text.slice(0, end)}${TRUNCATION_MARKER}`;
};

const toXlsxCell = (value: unknown, header: string): string | number => {
	if (value === null || value === undefined) return "";
	if (
		NUMERIC_XLSX_COLUMNS.has(header) &&
		typeof value === "number" &&
		Number.isFinite(value)
	) {
		return value;
	}
	const text =
		typeof value === "object" ? JSON.stringify(value) : String(value);
	return truncateForXlsx(text);
};

/**
 * Exports every row of one company to an XLSX workbook (issue #394). XLSX
 * replaced CSV because the CSV attachment was corrupted when emailed. Cells are
 * written as text, so a leading `=` is stored literally and never executed.
 */
export const exportAllSystemDataXLSX = async (
	allRows: PendingRow[],
	company: AllowedCompany,
): Promise<boolean> => {
	const timestamp = new Date().toISOString().split("T")[0];

	const filteredRows = allRows.filter((r) => r.company === company);
	if (filteredRows.length === 0) return false;

	const stageMap: Record<string, string> = {
		orders: "Orders",
		main: "Main Sheet",
		booking: "Booking",
		call: "Call List",
		archive: "Archive",
		freeze: "FREEZE",
	};

	const formatReminder = (reminder: PendingRow["reminder"]) => {
		if (!reminder) return "";
		return `[${reminder.date} ${reminder.time}] ${reminder.subject}`;
	};

	const allData = filteredRows.map((r) => {
		const rawRow: unknown = r;
		let freezeReason = "";
		let frozenAt = "";

		if (typeof rawRow === "object" && rawRow !== null) {
			const rowMap = rawRow as Record<string, unknown>;
			if (typeof rowMap.freezeReason === "string") {
				freezeReason = rowMap.freezeReason;
			}
			if (typeof rowMap.frozenAt === "string") {
				frozenAt = rowMap.frozenAt;
			}

			if (typeof rowMap.metadata === "object" && rowMap.metadata !== null) {
				const meta = rowMap.metadata as Record<string, unknown>;
				if (!freezeReason && typeof meta.freezeReason === "string") {
					freezeReason = meta.freezeReason;
				}
				if (!frozenAt && typeof meta.frozenAt === "string") {
					frozenAt = meta.frozenAt;
				}
			}
		}

		return {
			...r,
			source: stageMap[r.stage as string] || r.stage || "Unknown",
			remainTime: calculateRemainingTime(r.endWarranty),
			reminderText: formatReminder(r.reminder),
			noteHistory: getEffectiveNoteHistory(r),
			freezeReason,
			frozenAt,
		};
	});

	const headers = [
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

	const filenamePrefix = company.toLowerCase();
	const sheetRows = allData.map((item) => {
		const record = item as Record<string, unknown>;
		return Object.fromEntries(
			headers.map((header) => [header, toXlsxCell(record[header], header)]),
		);
	});

	const XLSX = await import("xlsx");
	const worksheet = XLSX.utils.json_to_sheet(sheetRows, { header: headers });
	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(workbook, worksheet, company);
	XLSX.writeFile(
		workbook,
		`${filenamePrefix}_system_all_data_${timestamp}.xlsx`,
	);
	return true;
};
