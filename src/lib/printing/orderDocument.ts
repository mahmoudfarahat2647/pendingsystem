import { logger } from "@/lib/logger";
import type { PartEntry, PendingRow } from "@/types";

const escapeHtml = (value: unknown): string => {
	const normalized = value == null ? "" : String(value);
	return normalized
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
};

/**
 * @module OrderDocumentPrinter
 * @description Professional spare parts order document generator for Egyptian International Motors (EiM)
 *
 * ## Purpose
 * Generates official A4 order request forms (نموذج طلب قطع غيار غير متوفرة) for unavailable spare parts.
 * These documents are used for formal procurement and workshop approval processes.
 *
 * ## Features
 * - **VIN Grouping**: Automatically groups orders by vehicle (VIN) for organized processing
 * - **2-Column Grid**: Displays up to 18 parts per page (2 columns × 9 rows, filled vertically column-first) with automatic continuation pages
 * - **RTL Layout**: Arabic-first design with proper right-to-left text flow
 * - **Dual Typography**: Cairo font for Arabic, Inter for technical data (VIN, Part Numbers)
 * - **Signature Sections**: Dedicated approval areas for workshop manager and parts supervisor
 *
 * ## Document Structure
 * - Header: EiM branding + order request date (falling back to current date if unavailable, with page indicator when a VIN spans multiple pages)
 * - Title: "نموذج طلب قطع غيار غير متوفرة"
 * - Customer/Vehicle Information Section
 * - Parts Grid (2 columns)
 * - Footer: Notes, approval stamps, and signatures
 *
 * @author pendingsystem Development Team
 * @since 2025-12-25
 */

export const ROWS_PER_ORDER_COLUMN = 9;
export const PARTS_PER_ORDER_PAGE = ROWS_PER_ORDER_COLUMN * 2;
export const PRINT_DESCRIPTION_MAX_LENGTH = 25;

/**
 * Normalizes whitespace in a printable part description, truncates values exceeding
 * `maxLength` with a trailing ellipsis ("…"), and falls back to "-" when empty.
 */
export const formatPrintableDescription = (
	value: string | null | undefined,
	maxLength: number = PRINT_DESCRIPTION_MAX_LENGTH,
): string => {
	const normalized = (value ?? "").trim().replace(/\s+/g, " ");
	if (!normalized) return "-";
	const chars = Array.from(normalized);
	if (chars.length <= maxLength) return normalized;
	if (maxLength <= 1) return chars.slice(0, Math.max(0, maxLength)).join("");
	return `${chars
		.slice(0, maxLength - 1)
		.join("")
		.trimEnd()}…`;
};

/**
 * Checks if a part is in stock based on its status.
 *
 * @param {string} [status] - The status label of the part
 * @returns {boolean} True if status indicates part is in stock
 */
const isPartInStock = (status?: string): boolean => {
	if (!status) return false;
	const inStockStatuses = ["arrived", "reserve", "labeled", "available"];
	const normalized = status.toLowerCase().trim();
	return inStockStatuses.includes(normalized);
};

const parsePositiveInt = (value: unknown): number | null =>
	typeof value === "number" && Number.isInteger(value) && value > 0
		? value
		: null;

export type PrintablePartQuantitySource = {
	quantity?: number | null;
	parts?: ReadonlyArray<Pick<PartEntry, "quantity">>;
};

/**
 * Resolves a validated positive integer quantity for a printable part row.
 * Falls back to the first part entry quantity, then to 1.
 */
export const resolvePartQuantity = (row: PrintablePartQuantitySource): number =>
	parsePositiveInt(row.quantity) ??
	parsePositiveInt(row.parts?.[0]?.quantity) ??
	1;

const normalizeDigits = (value: string): string =>
	value
		.replace(/[\u0660-\u0669]/g, (ch) =>
			String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48),
		)
		.replace(/[\u06F0-\u06F9]/g, (ch) =>
			String.fromCharCode(ch.charCodeAt(0) - 0x06f0 + 48),
		);

const buildValidatedLocalDate = (
	year: number,
	month: number,
	day: number,
): Date | null => {
	if (month < 1 || month > 12 || day < 1 || day > 31) return null;
	const local = new Date(year, month - 1, day, 12, 0, 0, 0);
	if (
		local.getFullYear() !== year ||
		local.getMonth() !== month - 1 ||
		local.getDate() !== day
	) {
		return null;
	}
	return local;
};

/**
 * Parses an order request date (`rDate`) into a local-noon `Date` to avoid
 * UTC-midnight off-by-one shifts and DST edge cases.
 *
 * Supported formats:
 * - Date-only ISO (`YYYY-MM-DD`)
 * - ISO timestamps (`YYYY-MM-DD[T ]HH:mm...` with optional seconds, fractional seconds, and `Z` / `±HH:MM` / `±HHMM` offset)
 * - Regional day-first (`DD/MM/YYYY` or `D/M/YYYY`, as produced by mobile intake)
 */
export const parseOrderRequestDate = (
	value: string | null | undefined,
): Date | null => {
	if (typeof value !== "string") return null;
	const normalized = normalizeDigits(value).trim();
	if (!normalized) return null;

	const isoDateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
	if (isoDateOnlyMatch) {
		return buildValidatedLocalDate(
			Number(isoDateOnlyMatch[1]),
			Number(isoDateOnlyMatch[2]),
			Number(isoDateOnlyMatch[3]),
		);
	}

	const isoTimestampMatch =
		/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(
			normalized,
		);
	if (isoTimestampMatch) {
		const year = Number(isoTimestampMatch[1]);
		const month = Number(isoTimestampMatch[2]);
		const day = Number(isoTimestampMatch[3]);
		const calendarDate = buildValidatedLocalDate(year, month, day);
		if (!calendarDate) return null;

		const hour = Number(isoTimestampMatch[4]);
		const minute = Number(isoTimestampMatch[5]);
		const second = isoTimestampMatch[6] ? Number(isoTimestampMatch[6]) : 0;
		if (hour > 23 || minute > 59 || second > 59) return null;

		const tz = isoTimestampMatch[8];
		if (tz) {
			if (tz !== "Z") {
				const tzHour = Number(tz.slice(1, 3));
				const tzMinute = Number(tz.slice(-2));
				if (tzHour > 23 || tzMinute > 59) return null;
			}
			const normalizedTz =
				tz.length === 5 ? `${tz.slice(0, 3)}:${tz.slice(3)}` : tz;
			const secPart = isoTimestampMatch[6] ?? "00";
			const msPart = isoTimestampMatch[7]
				? `.${isoTimestampMatch[7].slice(0, 3).padEnd(3, "0")}`
				: "";
			const isoString = `${isoTimestampMatch[1]}-${isoTimestampMatch[2]}-${isoTimestampMatch[3]}T${isoTimestampMatch[4]}:${isoTimestampMatch[5]}:${secPart}${msPart}${normalizedTz}`;
			const instant = new Date(isoString);
			if (Number.isNaN(instant.getTime())) return null;
			return new Date(
				instant.getFullYear(),
				instant.getMonth(),
				instant.getDate(),
				12,
				0,
				0,
				0,
			);
		}

		return calendarDate;
	}

	const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(normalized);
	if (slashMatch) {
		const day = Number(slashMatch[1]);
		const month = Number(slashMatch[2]);
		const year = Number(slashMatch[3]);
		return buildValidatedLocalDate(year, month, day);
	}

	return null;
};

/**
 * Resolves the header print date for a VIN group from the first valid `rDate`
 * in `rows`, falling back to `fallbackDate` when none is present or parseable.
 */
export const resolveOrderPrintDate = (
	rows: ReadonlyArray<Pick<PendingRow, "rDate">>,
	fallbackDate: Date = new Date(),
): Date => {
	let firstInvalidRaw: string | null = null;
	for (const row of rows) {
		const raw = typeof row.rDate === "string" ? row.rDate.trim() : "";
		if (!raw) continue;
		const parsed = parseOrderRequestDate(raw);
		if (parsed) return parsed;
		firstInvalidRaw ??= raw;
	}
	if (firstInvalidRaw !== null) {
		logger.warn(
			"[OrderDocumentPrinter] Unparseable rDate; falling back to current date",
			{ rDate: firstInvalidRaw },
		);
	}
	return Number.isNaN(fallbackDate.getTime()) ? new Date() : fallbackDate;
};

const formatOrderPrintDate = (date: Date): string =>
	date.toLocaleDateString("en-US", {
		weekday: "long",
		year: "numeric",
		month: "long",
		day: "numeric",
	});

/**
 * Builds the standalone A4 HTML document for printing spare parts orders grouped by VIN.
 */
export const buildOrderDocumentHtml = (
	selected: PendingRow[],
	now: Date = new Date(),
): string => {
	// Group orders by VIN to generate page(s) per vehicle
	const grouped: Record<string, PendingRow[]> = {};
	selected.forEach((row) => {
		const key = row.vin || "Unknown";
		if (!grouped[key]) grouped[key] = [];
		grouped[key].push(row);
	});

	// Build complete HTML document
	let htmlContent = `<!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Print Orders - Pending.Sys</title>
            <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet">
            <style>
                /* Print Configuration */
                @page { margin: 0; size: A4; }
                
                body { 
                    font-family: 'Cairo', sans-serif; 
                    direction: rtl; 
                    line-height: 1.35;
                    margin: 0; 
                    padding: 0; 
                    color: #000; 
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                
                /* Page Container: Exact A4 dimensions with flex flow for footer safety */
                .page { 
                    padding: 22px 36px 10mm 36px; 
                    box-sizing: border-box; 
                    height: 297mm; 
                    width: 210mm;
                    background: #fff;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                    page-break-after: always;
                }

                .page:last-child {
                    page-break-after: auto;
                }
                
                /* Header Styling */
                .header { 
                    display: flex; 
                    justify-content: space-between; 
                    align-items: flex-start; 
                    margin-bottom: 8px; 
                }
                
                .logo-text { 
                    font-family: 'Inter', sans-serif; 
                    font-weight: 900; 
                    font-size: 32px; 
                    line-height: 0.8; 
                    letter-spacing: -1px; 
                }
                
                .logo-sub { 
                    font-family: 'Inter', sans-serif; 
                    font-size: 7px; 
                    letter-spacing: 1px; 
                    text-transform: uppercase; 
                    margin-top: 2px; 
                }
                
                .date { 
                    font-size: 10px; 
                    font-family: 'Inter', sans-serif; 
                    font-weight: 600; 
                }

                /* Document Title */
                .main-title { 
                    text-align: center; 
                    font-weight: 900; 
                    font-size: 20px; 
                    line-height: 1.3;
                    margin: 8px 0 10px 0; 
                    text-decoration: underline;
                    text-underline-offset: 6px;
                }

                /* Customer Information Section */
                .customer-section {
                    margin-bottom: 10px;
                    display: flex;
                    flex-direction: column;
                }
                
                .info-row {
                    display: flex;
                    align-items: baseline;
                    padding: 2px 0;
                }
                
                .label { 
                    font-size: 11px; 
                    color: #333; 
                    width: 110px;
                    font-weight: 800;
                }
                
                .value { 
                    font-size: 12px; 
                    font-weight: 700; 
                    color: #000;
                    flex: 1;
                }
                
                .vin-value {
                    font-family: 'Inter', monospace;
                    font-size: 15px;
                    font-weight: 900;
                    letter-spacing: 1.5px;
                    direction: ltr;
                    text-align: right;
                }

                /* Section Headers */
                .section-header {
                    font-size: 12px;
                    font-weight: 900;
                    margin: 5px 0;
                    background: #f3f4f6;
                    padding: 3px 10px;
                    border-radius: 4px;
                }

                /* Parts Grid: 2 columns × 9 rows filled vertically (col 1 rows 1-9, then col 2 rows 1-9) */
                .parts-container { 
                    display: grid; 
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    grid-template-rows: repeat(${ROWS_PER_ORDER_COLUMN}, auto);
                    grid-auto-flow: column;
                    column-gap: 24px;
                    row-gap: 0;
                    margin-top: 8px; 
                    width: 100%;
                    align-content: start;
                    flex: 1;
                    min-height: 0;
                }
                
                .part-item {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 8px;
                    padding: 4px 0;
                    min-height: 28px;
                    min-width: 0;
                    border-bottom: 1px solid #e5e7eb;
                    box-sizing: border-box;
                }

                .part-qty {
                    font-family: 'Inter', monospace;
                    font-size: 11px;
                    font-weight: 700;
                    line-height: 1.2;
                    color: #4b5563;
                    background: #f3f4f6;
                    border-radius: 3px;
                    padding: 2px 5px;
                    min-width: 20px;
                    margin-top: 2px;
                    text-align: center;
                    box-sizing: border-box;
                    direction: ltr;
                    unicode-bidi: isolate;
                    white-space: nowrap;
                    flex-shrink: 0;
                }

                .part-qty-multi {
                    background: #e5e7eb;
                    color: #000;
                    font-weight: 900;
                }
                
                .part-desc {
                    font-size: 13px;
                    font-weight: 800;
                    line-height: 21px;
                    flex: 1 1 0%;
                    min-width: 0;
                    text-align: right;
                    unicode-bidi: isolate;
                    overflow-wrap: anywhere;
                    word-break: break-word;
                    display: -webkit-box;
                    -webkit-box-orient: vertical;
                    -webkit-line-clamp: 2;
                    max-height: 42px;
                    overflow: hidden;
                }

                .part-num {
                    font-family: 'Inter', monospace;
                    font-weight: 800;
                    font-size: 14px;
                    line-height: 21px;
                    direction: ltr;
                    unicode-bidi: isolate;
                    text-align: left;
                    white-space: nowrap;
                    flex-shrink: 0;
                    max-width: 150px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }

                /* Footer Section: Signatures and Approvals */
                .footer { 
                    margin-top: auto;
                    padding-top: 10px;
                    flex-shrink: 0;
                }
                
                .engineer-name {
                    font-weight: 900;
                    font-size: 13px;
                    margin-bottom: 10px;
                    text-align: left;
                }
                
                .note-line {
                    margin-bottom: 10px;
                    font-size: 11px;
                    font-weight: 700;
                }
                
                .signatures {
                    display: flex;
                    justify-content: space-between;
                    margin-top: 24px;
                    font-weight: 900;
                    font-size: 12px;
                }
            </style>
        </head>
        <body>
    `;

	// Helper function to render a single part item
	const renderPart = (p: PendingRow) => {
		const inStock = isPartInStock(p.status);
		// Label icon SVG matching user preference
		const labelIcon = `<svg width="12" height="12" viewBox="0 0 24 24" fill="black" style="display:inline-block; vertical-align:middle; margin-left:4px;"><path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z"/></svg>`;
		const indicator = inStock ? labelIcon : "";
		const quantity = resolvePartQuantity(p);
		const qtyClass = quantity > 1 ? "part-qty part-qty-multi" : "part-qty";
		const partDescription = escapeHtml(
			formatPrintableDescription(p.description),
		);
		const normalizedPartNumber =
			(p.partNumber ?? "").trim().replace(/\s+/g, " ") || "-";
		const partNumber = escapeHtml(normalizedPartNumber);
		return `
            <div class="part-item">
                <span class="${qtyClass}">${quantity}</span>
                <span class="part-desc" dir="auto" style="${inStock ? "font-weight: 900;" : ""}">${indicator}${partDescription}</span>
                <span class="part-num">${partNumber}</span>
            </div>
        `;
	};

	// Generate page content for each VIN (chunked to PARTS_PER_ORDER_PAGE items per page)
	Object.keys(grouped).forEach((vin) => {
		const rows = grouped[vin];
		const info = rows[0];
		const totalPages = Math.max(
			1,
			Math.ceil(rows.length / PARTS_PER_ORDER_PAGE),
		);
		const formattedDate = formatOrderPrintDate(
			resolveOrderPrintDate(rows, now),
		);

		const customerName = escapeHtml(info.customerName || "-");
		const sabNumber = escapeHtml(info.sabNumber || "-");
		const model = escapeHtml(info.model || "-");
		const vinValue = escapeHtml(info.vin || "-");
		const repairSystem = escapeHtml(info.repairSystem || "-");

		for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
			const pageRows = rows.slice(
				pageIndex * PARTS_PER_ORDER_PAGE,
				(pageIndex + 1) * PARTS_PER_ORDER_PAGE,
			);
			const pageIndicator =
				totalPages > 1 ? ` (${pageIndex + 1}/${totalPages})` : "";

			htmlContent += `
            <div class="page">
                <div class="header">
                    <div>
                        <div class="logo-text">EiM</div>
                        <div class="logo-sub">EGYPTIAN INTERNATIONAL MOTORS</div>
                    </div>
                    <div class="date">${formattedDate}${pageIndicator}</div>
                </div>
                
                <div class="main-title">نموذج طلب قطع غيار غير متوفرة</div>

                <div class="section-header">بيانات العميل والسيارة</div>
                <div class="customer-section">
                    <div class="info-row"><span class="label">اسم العميل</span><span class="value" style="font-size: 15px; font-weight: 900;">${customerName}</span></div>
                    <div class="info-row"><span class="label">رقم أمر الشغل</span><span class="value" style="direction: ltr; text-align: right;">${sabNumber}</span></div>
                    <div class="info-row"><span class="label">موديل السيارة</span><span class="value">${model}</span></div>
                    <div class="info-row"><span class="label">رقم الشاسيه</span><span class="value vin-value">${vinValue}</span></div>
                    <div class="info-row"><span class="label">نظام الاصلاح</span><span class="value">${repairSystem}</span></div>
                </div>

                <div class="section-header">الأجزاء المطلوبة</div>
                <div class="parts-container">
                    ${pageRows.map(renderPart).join("")}
                </div>

                <div class="footer">
                    <div class="engineer-name">المهندس المسؤول / .............................</div>
                    <div class="section-header">ملاحظات مسؤول قطع الغيار</div>
                    <div class="note-line">1- أسباب عدم التوافر: ............................................................................</div>
                    <div class="note-line">2- الموعد المتوقع للتوافر: .......................................................................</div>
                    <div class="section-header">اعتماد مدير الورشة</div>
                    <div class="note-line">طريقة الطلب ( جوي / بحري / DHL ): ............................................................</div>
                    <div class="signatures">
                        <div>مسؤول قطع الغيار</div>
                        <div>مدير الورشة</div>
                    </div>
                </div>
            </div>
        `;
		}
	});

	htmlContent += `</body></html>`;

	return htmlContent;
};

/**
 * Prints spare parts order documents grouped by VIN
 *
 * @param {PendingRow[]} selected - Array of selected pending rows to print
 * @returns {void}
 *
 * @remarks
 * - Each unique VIN generates one or more pages (up to 18 parts per page in a 2-column × 9-row grid filled vertically)
 * - Documents open in new window for isolated printing
 *
 * @example
 * ```typescript
 * // Print orders for selected rows
 * const selectedOrders = [...];
 * printOrderDocument(selectedOrders);
 * ```
 */
export const printOrderDocument = (selected: PendingRow[]): void => {
	// Validation: Ensure orders are selected
	if (selected.length === 0) {
		alert("Please select orders to print.");
		return;
	}

	// Open new window for print-isolated context
	const printWindow = window.open("", "_blank");
	if (!printWindow) return;

	const htmlContent = buildOrderDocumentHtml(selected);

	// Inject HTML and trigger print
	printWindow.document.write(htmlContent);
	printWindow.document.close();

	// Auto-trigger print dialog after font loading
	setTimeout(() => {
		printWindow.focus();
		printWindow.print();
		printWindow.close();
	}, 1000);
};
