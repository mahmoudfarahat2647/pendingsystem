import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import {
	buildOrderDocumentHtml,
	formatPrintableDescription,
	PARTS_PER_ORDER_PAGE,
	PRINT_DESCRIPTION_MAX_LENGTH,
	parseOrderRequestDate,
	printOrderDocument,
	ROWS_PER_ORDER_COLUMN,
	resolveOrderPrintDate,
	resolvePartQuantity,
} from "@/lib/printing/orderDocument";
import type { PendingRow } from "@/types";

type MockPrintWindow = {
	document: {
		write: ReturnType<typeof vi.fn<(html: string) => void>>;
		close: ReturnType<typeof vi.fn<() => void>>;
	};
	focus: ReturnType<typeof vi.fn<() => void>>;
	print: ReturnType<typeof vi.fn<() => void>>;
	close: ReturnType<typeof vi.fn<() => void>>;
};

const mockWindowOpen = vi.fn<() => MockPrintWindow | null>();
const mockWindowPrint = vi.fn<() => void>();
const mockWindowClose = vi.fn<() => void>();
const mockWindowFocus = vi.fn<() => void>();

function createMockRow(
	id: string,
	overrides: Partial<PendingRow> = {},
): PendingRow {
	return {
		id,
		baseId: "",
		trackingId: "",
		customerName: "Ahmed Ali",
		company: "Renault",
		vin: "VF1TESTVIN0000001",
		mobile: "01000000000",
		cntrRdg: 12000,
		model: "Megane",
		parts: [],
		sabNumber: "SAB-100",
		acceptedBy: "",
		requester: "",
		requestedBy: "",
		partNumber: "PN-1001",
		description: "Oil Filter",
		quantity: 1,
		status: "Pending",
		rDate: "",
		repairSystem: "ضمان",
		startWarranty: "",
		endWarranty: "",
		remainTime: "",
		noteContent: "",
		actionNote: "",
		bookingDate: "",
		bookingNote: "",
		bookingStatus: "",
		hasAttachment: false,
		attachmentLink: "",
		attachmentFilePath: "",
		archiveReason: "",
		archivedAt: "",
		sourceType: "",
		stage: "orders",
		...overrides,
	};
}

describe("formatPrintableDescription", () => {
	it("trims leading and trailing whitespace for descriptions within 25 characters", () => {
		expect(PRINT_DESCRIPTION_MAX_LENGTH).toBe(25);
		expect(formatPrintableDescription("   SAFETY BELT DRIVER LEFT   ")).toBe(
			"SAFETY BELT DRIVER LEFT",
		);
		expect(formatPrintableDescription("D".repeat(25))).toBe("D".repeat(25));
	});

	it("collapses internal whitespace and newlines to single spaces", () => {
		expect(
			formatPrintableDescription("  فبرة   اعلى\n\tرفرف امامى   يمين  "),
		).toBe("فبرة اعلى رفرف امامى يمين");
	});

	it("truncates descriptions exceeding 25 characters with a trailing ellipsis and strips trailing space before it", () => {
		expect(formatPrintableDescription("D".repeat(26))).toBe(
			`${"D".repeat(24)}…`,
		);
		// Char 24 is a space, so it should be trimmed before appending "…"
		const withSpaceAt24 = `${"A".repeat(23)} BBBBB`;
		expect(formatPrintableDescription(withSpaceAt24)).toBe(
			`${"A".repeat(23)}…`,
		);
		expect(
			Array.from(formatPrintableDescription("ماكينة زجاج باب امامى يمين أصلية"))
				.length,
		).toBeLessThanOrEqual(25);
		expect(
			formatPrintableDescription("ماكينة زجاج باب امامى يمين أصلية").endsWith(
				"…",
			),
		).toBe(true);
	});

	it("handles multi-byte Unicode code points safely and guards maxLength <= 1", () => {
		const withEmoji = `${"A".repeat(23)}🔧XYZ`;
		const truncated = formatPrintableDescription(withEmoji, 25);
		expect(truncated).toBe(`${"A".repeat(23)}🔧…`);
		expect(formatPrintableDescription("ABCDEF", 1)).toBe("A");
		expect(formatPrintableDescription("ABCDEF", 0)).toBe("");
	});

	it("falls back to '-' when value is blank, null, or undefined", () => {
		expect(formatPrintableDescription("")).toBe("-");
		expect(formatPrintableDescription("   \t\n ")).toBe("-");
		expect(formatPrintableDescription(null)).toBe("-");
		expect(formatPrintableDescription(undefined)).toBe("-");
	});
});

describe("resolvePartQuantity", () => {
	it("returns row.quantity when it is a valid positive integer", () => {
		expect(resolvePartQuantity({ quantity: 3, parts: [] })).toBe(3);
		expect(resolvePartQuantity({ quantity: 1, parts: [] })).toBe(1);
	});

	it("falls back to parts[0].quantity when row.quantity is invalid or missing", () => {
		const parts = [
			{
				id: "p1",
				partNumber: "PN-1",
				description: "Pad",
				quantity: 4,
			},
		];

		expect(resolvePartQuantity({ quantity: 0, parts })).toBe(4);
		expect(resolvePartQuantity({ quantity: -2, parts })).toBe(4);
		expect(resolvePartQuantity({ quantity: Number.NaN, parts })).toBe(4);
		expect(
			resolvePartQuantity({ quantity: Number.POSITIVE_INFINITY, parts }),
		).toBe(4);
		expect(resolvePartQuantity({ quantity: 2.5, parts })).toBe(4);
		expect(resolvePartQuantity({ quantity: undefined, parts })).toBe(4);
		expect(resolvePartQuantity({ quantity: null, parts })).toBe(4);
	});

	it("defaults to 1 when both row.quantity and parts[0].quantity are invalid", () => {
		expect(resolvePartQuantity({ quantity: 0, parts: [] })).toBe(1);
		expect(
			resolvePartQuantity({
				quantity: -1,
				parts: [{ quantity: 0 }],
			}),
		).toBe(1);
	});
});

describe("parseOrderRequestDate", () => {
	it("parses YYYY-MM-DD at local noon without UTC off-by-one shift", () => {
		const parsed = parseOrderRequestDate("2026-12-01");
		expect(parsed).not.toBeNull();
		expect(parsed?.getFullYear()).toBe(2026);
		expect(parsed?.getMonth()).toBe(11);
		expect(parsed?.getDate()).toBe(1);
		expect(parsed?.getHours()).toBe(12);
	});

	it("converts ISO timestamps with explicit Z or numeric offsets to local calendar date", () => {
		for (const iso of [
			"2026-11-30T22:00:00.000Z",
			"2026-12-01T00:00:00+02:00",
			"2026-12-01T00:00:00+0200",
			"2026-12-01 00:00:00.123456+0200",
		]) {
			const normalizedForJs = iso
				.replace(" ", "T")
				.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
			const expected = new Date(normalizedForJs);
			const parsed = parseOrderRequestDate(iso);
			expect(parsed).not.toBeNull();
			expect(parsed?.getFullYear()).toBe(expected.getFullYear());
			expect(parsed?.getMonth()).toBe(expected.getMonth());
			expect(parsed?.getDate()).toBe(expected.getDate());
			expect(parsed?.getHours()).toBe(12);
		}
	});

	it("treats local-naive ISO datetimes without offset as local calendar dates", () => {
		for (const value of ["2026-12-01T14:30:00", "2026-12-01 09:15"]) {
			const parsed = parseOrderRequestDate(value);
			expect(parsed).not.toBeNull();
			expect(parsed?.getFullYear()).toBe(2026);
			expect(parsed?.getMonth()).toBe(11);
			expect(parsed?.getDate()).toBe(1);
			expect(parsed?.getHours()).toBe(12);
		}
	});

	it("parses mobile-intake DD/MM/YYYY and D/M/YYYY strictly as day-first", () => {
		const padded = parseOrderRequestDate("01/12/2026");
		expect(padded?.getFullYear()).toBe(2026);
		expect(padded?.getMonth()).toBe(11);
		expect(padded?.getDate()).toBe(1);

		const unpadded = parseOrderRequestDate("1/12/2026");
		expect(unpadded?.getFullYear()).toBe(2026);
		expect(unpadded?.getMonth()).toBe(11);
		expect(unpadded?.getDate()).toBe(1);
	});

	it("normalizes Arabic-Indic and Eastern Arabic-Indic digits", () => {
		const arabicSlash = parseOrderRequestDate("٠١/١٢/٢٠٢٦");
		expect(arabicSlash?.getFullYear()).toBe(2026);
		expect(arabicSlash?.getMonth()).toBe(11);
		expect(arabicSlash?.getDate()).toBe(1);

		const arabicIso = parseOrderRequestDate("٢٠٢٦-١٢-٠١");
		expect(arabicIso?.getFullYear()).toBe(2026);
		expect(arabicIso?.getMonth()).toBe(11);
		expect(arabicIso?.getDate()).toBe(1);

		const easternSlash = parseOrderRequestDate("۰۱/۱۲/۲۰۲۶");
		expect(easternSlash?.getFullYear()).toBe(2026);
		expect(easternSlash?.getMonth()).toBe(11);
		expect(easternSlash?.getDate()).toBe(1);
	});

	it("validates leap years and rejects impossible calendar dates", () => {
		const leap = parseOrderRequestDate("2028-02-29");
		expect(leap?.getFullYear()).toBe(2028);
		expect(leap?.getMonth()).toBe(1);
		expect(leap?.getDate()).toBe(29);

		expect(parseOrderRequestDate("2027-02-29")).toBeNull();
		expect(parseOrderRequestDate("2026-02-30")).toBeNull();
		expect(parseOrderRequestDate("2026-02-30T10:00:00Z")).toBeNull();
		expect(parseOrderRequestDate("2026-12-01T25:00:00Z")).toBeNull();
		expect(parseOrderRequestDate("2026-12-01T10:00:00+25:00")).toBeNull();
	});

	it("rejects ambiguous US-style slash dates, loose textual dates, and blanks", () => {
		expect(parseOrderRequestDate("12/25/2026")).toBeNull();
		expect(parseOrderRequestDate("31/02/2026")).toBeNull();
		expect(parseOrderRequestDate("")).toBeNull();
		expect(parseOrderRequestDate("   ")).toBeNull();
		expect(parseOrderRequestDate(null)).toBeNull();
		expect(parseOrderRequestDate(undefined)).toBeNull();
		expect(parseOrderRequestDate("Test 1")).toBeNull();
		expect(parseOrderRequestDate("Dec 1")).toBeNull();
		expect(parseOrderRequestDate("12345")).toBeNull();
		expect(parseOrderRequestDate("not-a-date")).toBeNull();
	});
});

describe("resolveOrderPrintDate", () => {
	const fallbackDate = new Date(2026, 11, 8, 12, 0, 0);

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("returns parsed rDate from the first row when valid", () => {
		const resolved = resolveOrderPrintDate(
			[{ rDate: "2026-12-01" }],
			fallbackDate,
		);
		expect(resolved.getFullYear()).toBe(2026);
		expect(resolved.getMonth()).toBe(11);
		expect(resolved.getDate()).toBe(1);
	});

	it("scans subsequent rows when earlier rows have blank rDate", () => {
		const resolved = resolveOrderPrintDate(
			[{ rDate: "" }, { rDate: "   " }, { rDate: "2026-12-01" }],
			fallbackDate,
		);
		expect(resolved.getFullYear()).toBe(2026);
		expect(resolved.getMonth()).toBe(11);
		expect(resolved.getDate()).toBe(1);
	});

	it("picks the first valid rDate deterministically when same-VIN rows differ", () => {
		const resolved = resolveOrderPrintDate(
			[{ rDate: "2026-12-01" }, { rDate: "2026-12-08" }],
			fallbackDate,
		);
		expect(resolved.getFullYear()).toBe(2026);
		expect(resolved.getMonth()).toBe(11);
		expect(resolved.getDate()).toBe(1);
	});

	it("silently falls back to fallbackDate when all rows have empty rDate", () => {
		const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});

		const resolved = resolveOrderPrintDate(
			[{ rDate: "" }, { rDate: "  " }],
			fallbackDate,
		);

		expect(resolved).toBe(fallbackDate);
		expect(warnSpy).not.toHaveBeenCalled();
	});

	it("logs a warning once and falls back when non-empty rDate is unparseable", () => {
		const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});

		const resolved = resolveOrderPrintDate(
			[{ rDate: "not-a-date" }, { rDate: "also-bad" }],
			fallbackDate,
		);

		expect(resolved).toBe(fallbackDate);
		expect(warnSpy).toHaveBeenCalledTimes(1);
		expect(warnSpy).toHaveBeenCalledWith(
			"[OrderDocumentPrinter] Unparseable rDate; falling back to current date",
			{ rDate: "not-a-date" },
		);
	});

	it("falls back to a valid current Date when fallbackDate itself is invalid", () => {
		const resolved = resolveOrderPrintDate(
			[{ rDate: "" }],
			new Date("invalid"),
		);
		expect(Number.isNaN(resolved.getTime())).toBe(false);
	});
});

describe("buildOrderDocumentHtml", () => {
	const fixedDate = new Date(2026, 11, 7, 12, 0, 0);

	it("renders the quantity badge on the right (first child in RTL) before description and part number", () => {
		const singleQtyRow = createMockRow("1", {
			description: "Oil Filter",
			partNumber: "1520800Q0F",
			quantity: 1,
		});
		const multiQtyRow = createMockRow("2", {
			description: "Spark Plug",
			partNumber: "224018760R",
			quantity: 4,
		});

		const html = buildOrderDocumentHtml([singleQtyRow, multiQtyRow], fixedDate);

		expect(html).toContain('<span class="part-qty">1</span>');
		expect(html).toContain('<span class="part-qty part-qty-multi">4</span>');
		expect(html).not.toMatch(/class="part-qty[^"]*">×/);

		// Verify DOM order inside each part-item (qty -> desc -> num, so qty sits on the far right in RTL)
		const qtyIdx = html.indexOf(
			'<span class="part-qty part-qty-multi">4</span>',
		);
		const descIdx = html.indexOf("Spark Plug", qtyIdx);
		const numIdx = html.indexOf(
			'<span class="part-num">224018760R</span>',
			descIdx,
		);
		expect(qtyIdx).toBeGreaterThan(-1);
		expect(descIdx).toBeGreaterThan(qtyIdx);
		expect(numIdx).toBeGreaterThan(descIdx);
	});

	it("uses parts[0].quantity when row.quantity is not a valid positive integer", () => {
		const row = createMockRow("1", {
			quantity: 0,
			parts: [
				{
					id: "p1",
					partNumber: "PN-55",
					description: "Wiper Blade",
					quantity: 2,
				},
			],
		});

		const html = buildOrderDocumentHtml([row], fixedDate);
		expect(html).toContain('<span class="part-qty part-qty-multi">2</span>');
		expect(html).not.toMatch(/class="part-qty[^"]*">×/);
	});

	it("emits HTML5 DOCTYPE and UTF-8 meta tag for standards-mode rendering", () => {
		const html = buildOrderDocumentHtml([createMockRow("1")], fixedDate);

		expect(html.trimStart().startsWith("<!DOCTYPE html>")).toBe(true);
		expect(html).toContain("<!DOCTYPE html>");
		expect(html).toContain('<meta charset="UTF-8">');
		expect(html.indexOf("<!DOCTYPE html>")).toBeLessThan(
			html.indexOf("<html>"),
		);
		expect(html.indexOf('<meta charset="UTF-8">')).toBeGreaterThan(
			html.indexOf("<head>"),
		);
		expect(html.indexOf('<meta charset="UTF-8">')).toBeLessThan(
			html.indexOf("</head>"),
		);
	});

	it("includes layout-safe 2-column grid, wrapping guards, flow footer, minimal borderless quantity styles, and RTL bidi isolation", () => {
		const html = buildOrderDocumentHtml([createMockRow("1")], fixedDate);

		expect(html).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
		expect(html).not.toContain('class="parts-col"');
		expect(html).toContain("overflow-wrap: anywhere;");
		expect(html).toContain("word-break: break-word;");
		expect(html).toContain("-webkit-line-clamp: 2;");
		expect(html).not.toContain("max-height: 36px;");
		expect(html).toContain("align-items: flex-start;");
		expect(html).toContain(".page:last-child");
		expect(html).toContain("print-color-adjust: exact;");
		expect(html).toContain("flex-shrink: 0;");
		expect(html).toContain("min-width: 0;");

		const bodyRule = html.match(/body\s*\{[^}]*\}/)?.[0] ?? "";
		const pageRule = html.match(/\.page\s*\{[^}]*\}/)?.[0] ?? "";
		const mainTitleRule = html.match(/\.main-title\s*\{[^}]*\}/)?.[0] ?? "";
		const customerSectionRule =
			html.match(/\.customer-section\s*\{[^}]*\}/)?.[0] ?? "";
		const infoRowRule = html.match(/\.info-row\s*\{[^}]*\}/)?.[0] ?? "";
		const sectionHeaderRule =
			html.match(/\.section-header\s*\{[^}]*\}/)?.[0] ?? "";
		const partsContainerRule =
			html.match(/\.parts-container\s*\{[^}]*\}/)?.[0] ?? "";
		const partItemRule = html.match(/\.part-item\s*\{[^}]*\}/)?.[0] ?? "";
		const qtyRule = html.match(/\.part-qty\s*\{[^}]*\}/)?.[0] ?? "";
		const qtyMultiRule = html.match(/\.part-qty-multi\s*\{[^}]*\}/)?.[0] ?? "";
		const descRule = html.match(/\.part-desc\s*\{[^}]*\}/)?.[0] ?? "";
		const numRule = html.match(/\.part-num\s*\{[^}]*\}/)?.[0] ?? "";
		const footerRule = html.match(/\.footer\s*\{[^}]*\}/)?.[0] ?? "";
		const engineerNameRule =
			html.match(/\.engineer-name\s*\{[^}]*\}/)?.[0] ?? "";
		const noteLineRule = html.match(/\.note-line\s*\{[^}]*\}/)?.[0] ?? "";
		const signaturesRule = html.match(/\.signatures\s*\{[^}]*\}/)?.[0] ?? "";

		expect(ROWS_PER_ORDER_COLUMN).toBe(9);
		expect(PARTS_PER_ORDER_PAGE).toBe(18);
		expect(partsContainerRule).toContain(
			`grid-template-rows: repeat(${ROWS_PER_ORDER_COLUMN}, auto);`,
		);
		expect(partsContainerRule).toContain("grid-auto-flow: column;");
		expect(bodyRule).toContain("line-height: 1.35;");
		expect(pageRule).toContain("padding: 22px 36px 10mm 36px;");
		expect(mainTitleRule).toContain("line-height: 1.3;");
		expect(mainTitleRule).toContain("margin: 8px 0 10px 0;");
		expect(customerSectionRule).toContain("margin-bottom: 10px;");
		expect(infoRowRule).toContain("padding: 2px 0;");
		expect(sectionHeaderRule).toContain("margin: 5px 0;");
		expect(sectionHeaderRule).toContain("padding: 3px 10px;");
		expect(partItemRule).toContain("padding: 4px 0;");

		expect(qtyRule).not.toBe("");
		expect(qtyRule).not.toContain("border:");
		expect(qtyRule).toContain("margin-top: 2px;");
		expect(qtyRule).toContain("unicode-bidi: isolate;");
		expect(qtyMultiRule).not.toBe("");
		expect(qtyMultiRule).not.toContain("border-color:");
		expect(descRule).toContain("line-height: 21px;");
		expect(descRule).toContain("max-height: 42px;");
		expect(descRule).toContain("unicode-bidi: isolate;");
		expect(numRule).toContain("line-height: 21px;");
		expect(numRule).toContain("unicode-bidi: isolate;");
		expect(footerRule).toContain("margin-top: auto;");
		expect(footerRule).toContain("padding-top: 10px;");
		expect(footerRule).not.toContain("position: absolute;");
		expect(engineerNameRule).toContain("margin-bottom: 10px;");
		expect(noteLineRule).toContain("margin-bottom: 10px;");
		expect(signaturesRule).toContain("margin-top: 24px;");
	});

	it("escapes HTML characters in customer and part fields", () => {
		const row = createMockRow("1", {
			customerName: "<script>alert(1)</script>",
			description: 'Filter "A" & <B>',
			partNumber: "PN<1>",
			quantity: 2,
		});

		const html = buildOrderDocumentHtml([row], fixedDate);

		expect(html).not.toContain("<script>alert(1)</script>");
		expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
		expect(html).toContain("Filter &quot;A&quot; &amp; &lt;B&gt;");
		expect(html).toContain("PN&lt;1&gt;");
	});

	it("normalizes whitespace in partNumber and falls back to '-' when blank or undefined", () => {
		const rows = [
			createMockRow("1", { partNumber: "   PN-100   " }),
			createMockRow("2", { partNumber: "  80871\t\n  0001R  " }),
			createMockRow("3", { partNumber: "   \t\n " }),
			createMockRow("4", { partNumber: undefined }),
		];

		const html = buildOrderDocumentHtml(rows, fixedDate);

		expect(html).toContain('<span class="part-num">PN-100</span>');
		expect(html).toContain('<span class="part-num">80871 0001R</span>');
		expect(html).not.toContain("80871\t");
		const dashMatches = html.match(/<span class="part-num">-<\/span>/g) ?? [];
		expect(dashMatches).toHaveLength(2);
	});

	it("truncates long Arabic, English, and unbroken descriptions with ellipsis on print without mutating stored rows", () => {
		const arabicLong = "  باكتة   باب امامى شمال سفلية أصلية  ";
		const unbrokenLong = `${"X".repeat(23)}&${"Y".repeat(24)}`;
		const rows = [
			createMockRow("1", {
				description: arabicLong,
				partNumber: "808710001R",
				quantity: 2,
			}),
			createMockRow("2", {
				description: unbrokenLong,
				partNumber: "PN-UNBROKEN-99",
				quantity: 1,
			}),
		];

		const html = buildOrderDocumentHtml(rows, fixedDate);

		expect(html).toContain('<span class="part-desc" dir="auto"');
		expect(html).toContain(formatPrintableDescription(arabicLong));
		expect(html).not.toContain("باكتة باب امامى شمال سفلية أصلية");
		// Stored rows must remain untouched
		expect(rows[0]?.description).toBe(arabicLong);
		expect(rows[1]?.description).toBe(unbrokenLong);

		// Truncation happens before HTML escaping, so '&' at index 23 escapes cleanly to '&amp;…'
		const escapedTruncated = `${"X".repeat(23)}&amp;…`;
		const item2QtyIdx = html.indexOf('<span class="part-qty">1</span>');
		const item2DescIdx = html.indexOf(escapedTruncated, item2QtyIdx);
		const item2NumIdx = html.indexOf(
			'<span class="part-num">PN-UNBROKEN-99</span>',
			item2DescIdx,
		);
		expect(item2QtyIdx).toBeGreaterThan(-1);
		expect(item2DescIdx).toBeGreaterThan(item2QtyIdx);
		expect(item2NumIdx).toBeGreaterThan(item2DescIdx);
	});

	it("groups rows by VIN into separate pages and renders formatted date", () => {
		const html = buildOrderDocumentHtml(
			[
				createMockRow("1", { vin: "VIN-AAA", quantity: 1 }),
				createMockRow("2", { vin: "VIN-BBB", quantity: 3 }),
			],
			fixedDate,
		);

		const pageCount = (html.match(/<div class="page">/g) || []).length;
		expect(pageCount).toBe(2);
		expect(html).toContain("December 7, 2026");
	});

	it("keeps 18 parts for a single VIN on 1 page without a page counter", () => {
		const rows = Array.from({ length: PARTS_PER_ORDER_PAGE }, (_, index) =>
			createMockRow(`row-${index + 1}`, {
				vin: "VF1SINGLEPAGE0001",
				partNumber: `PN-${index + 1}`,
				description: `Part Description ${index + 1}`,
			}),
		);

		const html = buildOrderDocumentHtml(rows, fixedDate);
		const pageCount = (html.match(/<div class="page">/g) || []).length;
		expect(pageCount).toBe(1);
		expect(html).not.toContain("(1/1)");
		expect(html).toContain("PN-18");
	});

	it("paginates more than 18 parts for the same VIN across continuation pages with page markers", () => {
		const rows = Array.from({ length: PARTS_PER_ORDER_PAGE + 1 }, (_, index) =>
			createMockRow(`row-${index + 1}`, {
				vin: "VF1MULTIPAGE00001",
				partNumber: `PN-${index + 1}`,
				description: `Part Description ${index + 1}`,
			}),
		);

		const html = buildOrderDocumentHtml(rows, fixedDate);
		const pages = html.split('<div class="page">').slice(1);
		expect(pages).toHaveLength(2);

		const [page1, page2] = pages;
		expect(page1).toContain("December 7, 2026 (1/2)");
		expect(page1).not.toContain("December 7, 2026 (2/2)");
		expect(page2).toContain("December 7, 2026 (2/2)");
		expect(page2).not.toContain("December 7, 2026 (1/2)");

		for (let i = 1; i <= PARTS_PER_ORDER_PAGE; i++) {
			expect(page1).toContain(`<span class="part-num">PN-${i}</span>`);
			expect(page2).not.toContain(`<span class="part-num">PN-${i}</span>`);
		}
		expect(page1).not.toContain('<span class="part-num">PN-19</span>');
		expect(page2).toContain('<span class="part-num">PN-19</span>');
	});

	it("paginates mixed multi-VIN selections independently without adding (1/1) to single-page VINs", () => {
		const vinARows = Array.from(
			{ length: PARTS_PER_ORDER_PAGE + 1 },
			(_, index) =>
				createMockRow(`vin-a-${index + 1}`, {
					vin: "VIN-A-00000000001",
					partNumber: `VINA-${index + 1}`,
					description: `VIN A Part ${index + 1}`,
				}),
		);
		const vinBRows = [
			createMockRow("vin-b-1", {
				vin: "VIN-B-00000000002",
				partNumber: "VINB-1",
				description: "VIN B Part 1",
			}),
			createMockRow("vin-b-2", {
				vin: "VIN-B-00000000002",
				partNumber: "VINB-2",
				description: "VIN B Part 2",
			}),
		];

		const html = buildOrderDocumentHtml([...vinARows, ...vinBRows], fixedDate);
		const pages = html.split('<div class="page">').slice(1);
		expect(pages).toHaveLength(3);

		const [vinAPage1, vinAPage2, vinBPage1] = pages;
		expect(vinAPage1).toContain("VIN-A-00000000001");
		expect(vinAPage1).toContain(
			'<div class="date">Monday, December 7, 2026 (1/2)</div>',
		);
		expect(vinAPage1).toContain('<span class="part-num">VINA-18</span>');
		expect(vinAPage1).not.toContain('<span class="part-num">VINA-19</span>');

		expect(vinAPage2).toContain("VIN-A-00000000001");
		expect(vinAPage2).toContain(
			'<div class="date">Monday, December 7, 2026 (2/2)</div>',
		);
		expect(vinAPage2).toContain('<span class="part-num">VINA-19</span>');
		expect(vinAPage2).not.toContain('<span class="part-num">VINA-1</span>');

		expect(vinBPage1).toContain("VIN-B-00000000002");
		expect(vinBPage1).toContain(
			'<div class="date">Monday, December 7, 2026</div>',
		);
		expect(vinBPage1).not.toContain("(1/1)");
		expect(vinBPage1).not.toContain("(1/2)");
		expect(vinBPage1).not.toContain("(2/2)");
		expect(vinBPage1).toContain('<span class="part-num">VINB-1</span>');
		expect(vinBPage1).toContain('<span class="part-num">VINB-2</span>');
	});

	it("renders in-stock SVG indicator inside part-desc after the quantity badge", () => {
		const inStockRow = createMockRow("1", {
			status: "Arrived",
			description: "Air Filter",
			partNumber: "AF-900",
			quantity: 3,
		});

		const html = buildOrderDocumentHtml([inStockRow], fixedDate);
		const qtyTag = '<span class="part-qty part-qty-multi">3</span>';
		const qtyIdx = html.indexOf(qtyTag);
		const descStart = html.indexOf('<span class="part-desc"', qtyIdx);
		const svgIdx = html.indexOf("<svg", descStart);
		const descTextIdx = html.indexOf("Air Filter", svgIdx);

		expect(qtyIdx).toBeGreaterThan(-1);
		expect(descStart).toBeGreaterThan(qtyIdx);
		expect(svgIdx).toBeGreaterThan(descStart);
		expect(descTextIdx).toBeGreaterThan(svgIdx);
	});

	it("renders order request date instead of current date when rDate is YYYY-MM-DD (issue #379)", () => {
		const row = createMockRow("1", { rDate: "2026-12-01" });
		const currentDate = new Date(2026, 11, 8, 12, 0, 0);

		const html = buildOrderDocumentHtml([row], currentDate);

		expect(html).toContain('<div class="date">Tuesday, December 1, 2026</div>');
		expect(html).not.toContain("December 8, 2026");
	});

	it("renders mobile-intake DD/MM/YYYY and Arabic-Indic rDate values correctly", () => {
		const mobileRow = createMockRow("1", {
			vin: "VIN-MOBILE",
			rDate: "01/12/2026",
		});
		const arabicRow = createMockRow("2", {
			vin: "VIN-ARABIC",
			rDate: "٠١/١٢/٢٠٢٦",
		});
		const currentDate = new Date(2026, 11, 8, 12, 0, 0);

		const html = buildOrderDocumentHtml([mobileRow, arabicRow], currentDate);
		const pages = html.split('<div class="page">').slice(1);
		expect(pages).toHaveLength(2);
		expect(pages[0]).toContain(
			'<div class="date">Tuesday, December 1, 2026</div>',
		);
		expect(pages[1]).toContain(
			'<div class="date">Tuesday, December 1, 2026</div>',
		);
	});

	it("renders each VIN's own rDate independently and falls back to now when blank", () => {
		const html = buildOrderDocumentHtml(
			[
				createMockRow("1", { vin: "VIN-AAA", rDate: "2026-11-20" }),
				createMockRow("2", { vin: "VIN-BBB", rDate: "2026-12-01" }),
				createMockRow("3", { vin: "VIN-CCC", rDate: "" }),
			],
			fixedDate,
		);

		const pages = html.split('<div class="page">').slice(1);
		expect(pages).toHaveLength(3);
		expect(pages[0]).toContain(
			'<div class="date">Friday, November 20, 2026</div>',
		);
		expect(pages[1]).toContain(
			'<div class="date">Tuesday, December 1, 2026</div>',
		);
		expect(pages[2]).toContain(
			'<div class="date">Monday, December 7, 2026</div>',
		);
	});

	it("keeps same-VIN rows with differing rDate values on one VIN page using the first valid rDate", () => {
		const html = buildOrderDocumentHtml(
			[
				createMockRow("1", {
					vin: "VIN-SAME-1",
					partNumber: "PN-1",
					rDate: "2026-12-01",
				}),
				createMockRow("2", {
					vin: "VIN-SAME-1",
					partNumber: "PN-2",
					rDate: "2026-12-08",
				}),
			],
			fixedDate,
		);

		const pages = html.split('<div class="page">').slice(1);
		expect(pages).toHaveLength(1);
		expect(pages[0]).toContain(
			'<div class="date">Tuesday, December 1, 2026</div>',
		);
		expect(pages[0]).toContain('<span class="part-num">PN-1</span>');
		expect(pages[0]).toContain('<span class="part-num">PN-2</span>');
	});

	it("carries the resolved rDate across multi-page continuations for the same VIN", () => {
		const rows = Array.from({ length: PARTS_PER_ORDER_PAGE + 1 }, (_, index) =>
			createMockRow(`row-${index + 1}`, {
				vin: "VF1MULTIPAGE_RDATE",
				partNumber: `PN-${index + 1}`,
				description: `Part Description ${index + 1}`,
				rDate: "2026-12-01",
			}),
		);

		const html = buildOrderDocumentHtml(rows, fixedDate);
		const pages = html.split('<div class="page">').slice(1);
		expect(pages).toHaveLength(2);
		expect(pages[0]).toContain(
			'<div class="date">Tuesday, December 1, 2026 (1/2)</div>',
		);
		expect(pages[1]).toContain(
			'<div class="date">Tuesday, December 1, 2026 (2/2)</div>',
		);
	});
});

describe("printOrderDocument", () => {
	let originalOpenDescriptor: PropertyDescriptor | undefined;

	beforeEach(() => {
		vi.clearAllMocks();
		originalOpenDescriptor = Object.getOwnPropertyDescriptor(window, "open");
		Object.defineProperty(window, "open", {
			value: mockWindowOpen,
			configurable: true,
			writable: true,
		});

		mockWindowOpen.mockReturnValue({
			document: {
				write: vi.fn<(html: string) => void>(),
				close: vi.fn<() => void>(),
			},
			focus: mockWindowFocus,
			print: mockWindowPrint,
			close: mockWindowClose,
		});
	});

	afterEach(() => {
		if (originalOpenDescriptor) {
			Object.defineProperty(window, "open", originalOpenDescriptor);
		}
		vi.restoreAllMocks();
	});

	it("alerts and skips printing when selection is empty", () => {
		const mockAlert = vi.spyOn(window, "alert").mockImplementation(() => {});

		printOrderDocument([]);

		expect(mockAlert).toHaveBeenCalledWith("Please select orders to print.");
		expect(mockWindowOpen).not.toHaveBeenCalled();
	});

	it("handles blocked popup window gracefully", () => {
		mockWindowOpen.mockReturnValue(null);

		expect(() => printOrderDocument([createMockRow("1")])).not.toThrow();
		expect(mockWindowOpen).toHaveBeenCalledTimes(1);
	});

	it("writes HTML containing quantity badges to the print window", () => {
		vi.useFakeTimers();
		try {
			const row = createMockRow("1", {
				description: "Brake Pad",
				partNumber: "BP-200",
				quantity: 2,
			});

			printOrderDocument([row]);

			const printWin = mockWindowOpen.mock.results[0]?.value;
			const writtenHtml = printWin?.document.write.mock.calls[0]?.[0] ?? "";

			expect(writtenHtml).toContain(
				'<span class="part-qty part-qty-multi">2</span>',
			);
			expect(writtenHtml).toContain("Brake Pad");
			expect(writtenHtml).toContain("BP-200");
			expect(printWin?.document.close).toHaveBeenCalledTimes(1);

			vi.advanceTimersByTime(1000);
			expect(mockWindowFocus).toHaveBeenCalledTimes(1);
			expect(mockWindowPrint).toHaveBeenCalledTimes(1);
			expect(mockWindowClose).toHaveBeenCalledTimes(1);
		} finally {
			vi.useRealTimers();
		}
	});

	it("writes the row's request date in the header to the print popup window", () => {
		vi.useFakeTimers();
		try {
			const row = createMockRow("1", {
				rDate: "2026-12-01",
				description: "Brake Pad",
				partNumber: "BP-200",
			});

			printOrderDocument([row]);

			const printWin = mockWindowOpen.mock.results[0]?.value;
			const writtenHtml = printWin?.document.write.mock.calls[0]?.[0] ?? "";

			expect(writtenHtml).toContain(
				'<div class="date">Tuesday, December 1, 2026</div>',
			);

			vi.advanceTimersByTime(1000);
		} finally {
			vi.useRealTimers();
		}
	});
});
