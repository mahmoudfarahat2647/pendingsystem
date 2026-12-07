import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	buildOrderDocumentHtml,
	printOrderDocument,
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

	it("includes layout-safe 3-column grid, minimal borderless quantity styles, and RTL bidi isolation", () => {
		const html = buildOrderDocumentHtml([createMockRow("1")], fixedDate);

		expect(html).toContain("grid-template-columns: repeat(3, minmax(0, 1fr));");
		expect(html).toContain("unicode-bidi: isolate;");
		expect(html).toContain("print-color-adjust: exact;");
		expect(html).toContain("flex-shrink: 0;");
		expect(html).toContain("min-width: 0;");
		expect(html).not.toContain("padding-left: 8px;");

		const qtyRule = html.match(/\.part-qty\s*\{[^}]*\}/)?.[0] ?? "";
		const qtyMultiRule = html.match(/\.part-qty-multi\s*\{[^}]*\}/)?.[0] ?? "";
		expect(qtyRule).not.toBe("");
		expect(qtyRule).not.toContain("border:");
		expect(qtyMultiRule).not.toBe("");
		expect(qtyMultiRule).not.toContain("border-color:");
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
});
