import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBookingCalendar } from "@/components/booking/hooks/useBookingCalendar";
import type { DeletedBookingHistoryRow } from "@/hooks/queries/useDeletedBookingHistoryQuery";
import type { PendingRow } from "@/types";

interface QueryState {
	isLoading: boolean;
	isError: boolean;
	isSuccess: boolean;
}

const LOADED: QueryState = {
	isLoading: false,
	isError: false,
	isSuccess: true,
};

const FAILED: QueryState = {
	isLoading: false,
	isError: true,
	isSuccess: false,
};

const PAUSED: QueryState = {
	isLoading: false,
	isError: false,
	isSuccess: false,
};

const hookMocks = vi.hoisted(() => ({
	bookingRows: [] as PendingRow[],
	archiveRows: [] as PendingRow[],
	deletedRows: [] as DeletedBookingHistoryRow[],
	stateBySource: {
		booking: { isLoading: false, isError: false, isSuccess: true },
		archive: { isLoading: false, isError: false, isSuccess: true },
		deleted: { isLoading: false, isError: false, isSuccess: true },
	} as Record<"booking" | "archive" | "deleted", QueryState>,
	refetchBySource: {
		booking: vi.fn(),
		archive: vi.fn(),
		deleted: vi.fn(),
	},
}));

vi.mock("@/hooks/queries/useOrdersQuery", () => ({
	useOrdersQuery: (stage: string) => {
		const source = stage === "archive" ? "archive" : "booking";
		const state = hookMocks.stateBySource[source];
		return {
			data:
				source === "archive" ? hookMocks.archiveRows : hookMocks.bookingRows,
			isLoading: state.isLoading,
			isError: state.isError,
			isSuccess: state.isSuccess,
			refetch: hookMocks.refetchBySource[source],
		};
	},
}));

vi.mock("@/hooks/queries/useDeletedBookingHistoryQuery", () => ({
	useDeletedBookingHistoryQuery: () => {
		const state = hookMocks.stateBySource.deleted;
		return {
			data: state.isSuccess ? hookMocks.deletedRows : undefined,
			isLoading: state.isLoading,
			isError: state.isError,
			isSuccess: state.isSuccess,
			refetch: hookMocks.refetchBySource.deleted,
		};
	},
}));

function makePendingRow(
	overrides: Partial<PendingRow> & { id: string },
): PendingRow {
	return {
		baseId: "",
		trackingId: "",
		customerName: "",
		vin: "",
		mobile: "",
		cntrRdg: 0,
		model: "",
		parts: [],
		partNumber: "",
		description: "",
		quantity: 1,
		sabNumber: "",
		acceptedBy: "",
		requester: "",
		status: "Pending",
		rDate: "",
		repairSystem: "",
		startWarranty: "",
		endWarranty: "",
		remainTime: "",
		...overrides,
	};
}

function makeDeletedRow(
	overrides: Partial<DeletedBookingHistoryRow> & {
		id: string;
		originalRecordId: string;
	},
): DeletedBookingHistoryRow {
	return {
		...makePendingRow(overrides),
		originalRecordId: overrides.originalRecordId,
	};
}

describe("useBookingCalendar Inquiry Search (Task 1)", () => {
	beforeEach(() => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		vi.setSystemTime(new Date(2026, 8, 16, 10, 0, 0));
		hookMocks.bookingRows = [];
		hookMocks.archiveRows = [];
		hookMocks.deletedRows = [];
		hookMocks.stateBySource = {
			booking: { ...LOADED },
			archive: { ...LOADED },
			deleted: { ...LOADED },
		};
		vi.clearAllMocks();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("searches visits older than two years and >50 matches without mutating current selection while typing", () => {
		const manyArchiveVisits: PendingRow[] = Array.from(
			{ length: 55 },
			(_, idx) => {
				const day = String((idx % 28) + 1).padStart(2, "0");
				const month = String((idx % 12) + 1).padStart(2, "0");
				const year = 2021 + Math.floor(idx / 12);
				return makePendingRow({
					id: `arch-${idx + 1}`,
					customerName: `Ahmed Bulk ${idx + 1}`,
					vin: `VINBULK${String(idx + 1).padStart(3, "0")}`,
					bookingDate: `${year}-${month}-${day}`,
					description: `Bulk part ${idx + 1}`,
				});
			},
		);

		hookMocks.bookingRows = [
			makePendingRow({
				id: "today-active",
				customerName: "Today Customer",
				vin: "VINTODAY",
				bookingDate: "2026-09-16",
				description: "Today filter",
			}),
		];
		hookMocks.archiveRows = [
			makePendingRow({
				id: "old-2023",
				customerName: "أَحـمد القديم",
				vin: "VINOLD2023",
				bookingDate: "2023-11-16T00:00:00Z",
				model: "Koleos",
				description: "Old 2023 compressor",
			}),
			...manyArchiveVisits,
		];

		const { result } = renderHook(() =>
			useBookingCalendar({
				open: true,
				initialSearchTerm: "",
				suppressHistoryJump: true,
				includeDeletedHistory: true,
			}),
		);

		// Today is auto-selected on open
		expect(result.current.selectedBookingId).toBe("today-active");
		expect(result.current.selectedDate.getFullYear()).toBe(2026);
		expect(result.current.selectedDate.getMonth()).toBe(8);
		expect(result.current.selectedDate.getDate()).toBe(16);

		// Typing a single character reaches >50 matches including 2021 oldest visit
		act(() => {
			result.current.setSearchQuery("a");
		});
		expect(result.current.searchResults.length).toBeGreaterThan(50);
		expect(
			result.current.searchResults[result.current.searchResults.length - 1]
				?.bookingDate,
		).toBe("2021-01-01");

		// Typing a query keeps currentMonth, selectedDate, selectedBookingId, and normal day list untouched
		act(() => {
			result.current.setSearchQuery("احمد");
		});
		expect(result.current.selectedDate.getFullYear()).toBe(2026);
		expect(result.current.selectedDate.getMonth()).toBe(8);
		expect(result.current.selectedDate.getDate()).toBe(16);
		expect(result.current.selectedBookingId).toBe("today-active");
		expect(result.current.sidebarGroupedBookings.map((row) => row.id)).toEqual([
			"today-active",
		]);

		const oldMatch = result.current.searchResults.find(
			(item) => item.representativeLineId === "old-2023",
		);
		expect(oldMatch).toMatchObject({
			bookingDate: "2023-11-16",
			customerName: "أَحـمد القديم",
			vin: "VINOLD2023",
			status: "Archived",
		});
		expect(result.current.searchMatchDates.has("2023-11-16")).toBe(true);

		// Selecting the >2 year old result navigates currentMonth, selectedDate, and details to exact visit
		act(() => {
			if (!oldMatch) throw new Error("Expected oldMatch");
			result.current.handleSelectSearchResult(oldMatch.visitKey);
		});

		expect(result.current.currentMonth.getFullYear()).toBe(2023);
		expect(result.current.currentMonth.getMonth()).toBe(10);
		expect(result.current.selectedDate.getFullYear()).toBe(2023);
		expect(result.current.selectedDate.getMonth()).toBe(10);
		expect(result.current.selectedDate.getDate()).toBe(16);
		expect(result.current.selectedBookingId).toBe("old-2023");
		expect(result.current.selectedVisitKey).toBe(oldMatch?.visitKey);
		expect(result.current.activeBookingRep?.id).toBe("old-2023");
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Old 2023 compressor"]);

		// Clearing the query retains the selected historical day and exact visit
		act(() => {
			result.current.setSearchQuery("");
		});
		expect(result.current.selectedDate.getFullYear()).toBe(2023);
		expect(result.current.selectedDate.getMonth()).toBe(10);
		expect(result.current.selectedDate.getDate()).toBe(16);
		expect(result.current.selectedBookingId).toBe("old-2023");
		expect(result.current.activeBookingRep?.id).toBe("old-2023");
		expect(result.current.searchResults).toEqual([]);
		expect(result.current.searchMatchDates.size).toBe(0);
	});

	it("resolves blank-VIN deleted visits from member lines and preserves scheduling two-year window", () => {
		hookMocks.bookingRows = [
			makePendingRow({
				id: "sched-recent",
				customerName: "Recent Booking",
				vin: "VINRECENT",
				bookingDate: "2026-09-16",
				description: "Recent part",
			}),
			makePendingRow({
				id: "sched-old",
				customerName: "Old Booking",
				vin: "VINOLD",
				bookingDate: "2023-11-16",
				description: "Old part",
			}),
		];
		hookMocks.deletedRows = [
			makeDeletedRow({
				id: "snap-1:0",
				originalRecordId: "snap-1",
				customerName: "Walk-in Deleted",
				vin: "",
				bookingDate: "2023-05-01",
				partNumber: "SAME-PN",
				description: "Deleted part one",
			}),
			makeDeletedRow({
				id: "snap-1:1",
				originalRecordId: "snap-1",
				customerName: "Walk-in Deleted",
				vin: "",
				bookingDate: "2023-05-01",
				partNumber: "SAME-PN",
				description: "Deleted part two",
			}),
			makeDeletedRow({
				id: "snap-2",
				originalRecordId: "snap-2",
				customerName: "Another Walk-in",
				vin: "",
				bookingDate: "2023-05-01",
				description: "Separate walk-in part",
			}),
		];

		// 1. Scheduling mode keeps 2-year window and excludes deleted rows
		const scheduling = renderHook(() =>
			useBookingCalendar({
				open: true,
				initialSearchTerm: "",
				skipAutoSelect: true,
				includeDeletedHistory: false,
			}),
		);
		expect(
			scheduling.result.current.bookingsByDateMap["2026-09-16"],
		).toHaveLength(1);
		expect(
			scheduling.result.current.bookingsByDateMap["2023-11-16"],
		).toBeUndefined();
		expect(
			scheduling.result.current.bookingsByDateMap["2023-05-01"],
		).toBeUndefined();

		// 2. Inquiry mode keeps all dates, separates blank-VIN snapshots, and resolves both member parts
		const inquiry = renderHook(() =>
			useBookingCalendar({
				open: true,
				initialSearchTerm: "",
				suppressHistoryJump: true,
				includeDeletedHistory: true,
			}),
		);

		expect(inquiry.result.current.bookingsByDateMap["2023-11-16"]).toHaveLength(
			1,
		);
		expect(inquiry.result.current.bookingsByDateMap["2023-05-01"]).toHaveLength(
			2,
		);

		act(() => {
			inquiry.result.current.setSearchQuery("  walk-in deleted  ");
		});
		expect(inquiry.result.current.effectiveSearchQuery).toBe("walk-in deleted");
		expect(inquiry.result.current.searchResults).toHaveLength(1);
		expect(inquiry.result.current.searchResults[0]).toMatchObject({
			status: "Deleted",
			vin: "",
			bookingDate: "2023-05-01",
		});

		act(() => {
			inquiry.result.current.handleSelectSearchResult(
				inquiry.result.current.searchResults[0].visitKey,
			);
		});
		expect(
			inquiry.result.current.activeCustomerBookings.map((b) => b.id),
		).toEqual(["snap-1:0", "snap-1:1"]);
		expect(
			inquiry.result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Deleted part one", "Deleted part two"]);

		// Whitespace-only query clears search matches and results
		act(() => {
			inquiry.result.current.setSearchQuery("   ");
		});
		expect(inquiry.result.current.effectiveSearchQuery).toBe("");
		expect(inquiry.result.current.searchResults).toEqual([]);
		expect(inquiry.result.current.searchMatchDates.size).toBe(0);
	});

	it("hides partial search results when deleted history fails or is paused and recovers after retry", () => {
		hookMocks.bookingRows = [
			makePendingRow({
				id: "b1",
				customerName: "Tariq",
				vin: "VINTARIQ",
				bookingDate: "2026-09-16",
			}),
		];
		hookMocks.deletedRows = [
			makeDeletedRow({
				id: "d1",
				originalRecordId: "d1",
				customerName: "Tariq Deleted",
				vin: "VINTARIQ",
				bookingDate: "2022-04-12",
			}),
		];
		hookMocks.stateBySource.deleted = { ...FAILED };

		const { result, rerender } = renderHook(() =>
			useBookingCalendar({
				open: true,
				initialSearchTerm: "",
				suppressHistoryJump: true,
				includeDeletedHistory: true,
			}),
		);

		act(() => {
			result.current.setSearchQuery("tariq");
		});
		expect(result.current.isBookingDataComplete).toBe(false);
		expect(result.current.searchResults).toEqual([]);
		expect(result.current.searchMatchDates.size).toBe(0);

		act(() => {
			result.current.retryBookingLoad();
		});
		expect(hookMocks.refetchBySource.deleted).toHaveBeenCalledTimes(1);

		// Also paused state
		hookMocks.stateBySource.deleted = { ...PAUSED };
		rerender();
		expect(result.current.isBookingDataComplete).toBe(false);
		expect(result.current.searchResults).toEqual([]);

		// Recovery
		hookMocks.stateBySource.deleted = { ...LOADED };
		rerender();
		expect(result.current.isBookingDataComplete).toBe(true);
		expect(result.current.searchResults).toHaveLength(2);
	});

	it("keeps the selected visit across data refreshes when its representative line ID changes", () => {
		hookMocks.bookingRows = [
			makePendingRow({
				id: "other-first",
				customerName: "Other First Customer",
				vin: "VINOTHER",
				bookingDate: "2023-11-16",
				description: "Other customer part",
			}),
			makePendingRow({
				id: "visit-active-line",
				customerName: "Target Customer",
				vin: "VINTARGET",
				bookingDate: "2023-11-16",
				description: "Active line part",
			}),
		];
		hookMocks.archiveRows = [
			makePendingRow({
				id: "visit-archive-line",
				customerName: "Target Customer",
				vin: "VINTARGET",
				bookingDate: "2023-11-16",
				description: "Archived line part",
			}),
		];

		const { result, rerender } = renderHook(() =>
			useBookingCalendar({
				open: true,
				initialSearchTerm: "",
				suppressHistoryJump: true,
				includeDeletedHistory: true,
			}),
		);

		act(() => {
			result.current.setSearchQuery("Target Customer");
		});
		const targetMatch = result.current.searchResults.find(
			(item) => item.vin === "VINTARGET",
		);
		expect(targetMatch).toBeDefined();
		expect(targetMatch?.representativeLineId).toBe("visit-active-line");
		expect(targetMatch?.status).toBe("Active");

		act(() => {
			if (!targetMatch) throw new Error("Expected targetMatch");
			result.current.handleSelectSearchResult(targetMatch.visitKey);
		});

		expect(result.current.selectedVisitKey).toBe(targetMatch?.visitKey);
		expect(result.current.selectedBookingId).toBe("visit-active-line");
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Active line part", "Archived line part"]);
		expect(
			result.current.inquiryVisitStatusByLineId.get("visit-active-line"),
		).toBe("Active");

		// Simulate query refresh: the active booking line is removed/archived while
		// the remaining archived line for the same visit stays on 2023-11-16, and
		// another customer ("other-first") is first in that day's sidebar list.
		hookMocks.bookingRows = [hookMocks.bookingRows[0]];
		rerender();

		expect(result.current.selectedVisitKey).toBe(targetMatch?.visitKey);
		expect(result.current.selectedBookingId).toBe("visit-archive-line");
		expect(result.current.activeCustomerBookings.map((b) => b.id)).toEqual([
			"visit-archive-line",
		]);
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Archived line part"]);
		expect(
			result.current.inquiryVisitStatusByLineId.get("visit-archive-line"),
		).toBe("Archived");
	});

	it("expands all saved parts for multi-part booking, archive, and unexpanded deleted rows without double-expanding", () => {
		hookMocks.bookingRows = [
			makePendingRow({
				id: "multi-booking",
				customerName: "Multi Booking Customer",
				vin: "VINMULTIB",
				bookingDate: "2026-09-16",
				partNumber: "PN-B1",
				description: "Booking Part 1",
				parts: [
					{
						id: "p1",
						partNumber: "PN-B1",
						description: "Booking Part 1",
						quantity: 1,
					},
					{
						id: "p2",
						partNumber: "PN-B2",
						description: "Booking Part 2",
						quantity: 2,
					},
				],
			}),
		];
		hookMocks.archiveRows = [
			makePendingRow({
				id: "multi-archive",
				customerName: "Multi Archive Customer",
				vin: "VINMULTIA",
				bookingDate: "2024-05-10",
				partNumber: "PN-A1",
				description: "Archive Part 1",
				parts: [
					{
						id: "pa1",
						partNumber: "PN-A1",
						description: "Archive Part 1",
						quantity: 1,
					},
					{
						id: "pa2",
						partNumber: "PN-A2",
						description: "Archive Part 2",
						quantity: 1,
					},
					{
						id: "pa3",
						partNumber: "PN-A3",
						description: "Archive Part 3",
						quantity: 1,
					},
				],
			}),
		];
		hookMocks.deletedRows = [
			// Unexpanded deleted row with 2 parts
			makeDeletedRow({
				id: "del-unexpanded",
				originalRecordId: "del-unexpanded",
				customerName: "Unexpanded Deleted",
				vin: "VINUNEXP",
				bookingDate: "2023-02-01",
				partNumber: "PN-D1",
				description: "Deleted Part 1",
				parts: [
					{
						id: "pd1",
						partNumber: "PN-D1",
						description: "Deleted Part 1",
						quantity: 1,
					},
					{
						id: "pd2",
						partNumber: "PN-D2",
						description: "Deleted Part 2",
						quantity: 1,
					},
				],
			}),
			// Already-expanded deleted rows (shape returned by useDeletedBookingHistoryQuery)
			makeDeletedRow({
				id: "del-expanded:0",
				originalRecordId: "del-expanded",
				customerName: "Already Expanded Deleted",
				vin: "VINEXP",
				bookingDate: "2023-03-01",
				partNumber: "PN-E1",
				description: "Expanded Part 1",
				parts: [
					{
						id: "pe1",
						partNumber: "PN-E1",
						description: "Expanded Part 1",
						quantity: 1,
					},
					{
						id: "pe2",
						partNumber: "PN-E2",
						description: "Expanded Part 2",
						quantity: 1,
					},
				],
			}),
			makeDeletedRow({
				id: "del-expanded:1",
				originalRecordId: "del-expanded",
				customerName: "Already Expanded Deleted",
				vin: "VINEXP",
				bookingDate: "2023-03-01",
				partNumber: "PN-E2",
				description: "Expanded Part 2",
				parts: [
					{
						id: "pe1",
						partNumber: "PN-E1",
						description: "Expanded Part 1",
						quantity: 1,
					},
					{
						id: "pe2",
						partNumber: "PN-E2",
						description: "Expanded Part 2",
						quantity: 1,
					},
				],
			}),
		];

		const { result } = renderHook(() =>
			useBookingCalendar({
				open: true,
				initialSearchTerm: "",
				suppressHistoryJump: true,
				includeDeletedHistory: true,
			}),
		);

		// Auto-selected today's multi-part booking
		expect(result.current.selectedBookingId).toBe("multi-booking");
		expect(
			result.current.activeCustomerBookings.map((b) => ({
				partNumber: b.partNumber,
				description: b.description,
			})),
		).toEqual([
			{ partNumber: "PN-B1", description: "Booking Part 1" },
			{ partNumber: "PN-B2", description: "Booking Part 2" },
		]);

		// Multi-part archive result
		act(() => {
			result.current.setSearchQuery("Multi Archive");
		});
		const archiveMatch = result.current.searchResults[0];
		expect(archiveMatch).toBeDefined();
		act(() => {
			result.current.handleSelectSearchResult(archiveMatch.visitKey);
		});
		expect(result.current.selectedBookingId).toBe("multi-archive");
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Archive Part 1", "Archive Part 2", "Archive Part 3"]);

		// Unexpanded deleted row with 2 parts
		act(() => {
			result.current.setSearchQuery("Unexpanded Deleted");
		});
		const unexpandedMatch = result.current.searchResults[0];
		act(() => {
			result.current.handleSelectSearchResult(unexpandedMatch.visitKey);
		});
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Deleted Part 1", "Deleted Part 2"]);

		// Already-expanded deleted rows are NOT double-expanded
		act(() => {
			result.current.setSearchQuery("Already Expanded");
		});
		const expandedMatch = result.current.searchResults[0];
		act(() => {
			result.current.handleSelectSearchResult(expandedMatch.visitKey);
		});
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Expanded Part 1", "Expanded Part 2"]);
	});

	it("prevents cross-source ID collisions across booking, archive, and deleted rows", () => {
		hookMocks.bookingRows = [
			makePendingRow({
				id: "shared-id",
				customerName: "Booking Shared",
				vin: "VINBOOKING",
				bookingDate: "2026-09-16",
				description: "Booking shared part",
			}),
		];
		hookMocks.archiveRows = [
			makePendingRow({
				id: "shared-id",
				customerName: "Archive Shared",
				vin: "VINARCHIVE",
				bookingDate: "2024-06-01",
				description: "Archive shared part",
			}),
		];
		hookMocks.deletedRows = [
			makeDeletedRow({
				id: "shared-id",
				originalRecordId: "shared-id",
				customerName: "Deleted Shared",
				vin: "VINDELETED",
				bookingDate: "2023-04-01",
				description: "Deleted shared part",
			}),
		];

		const { result } = renderHook(() =>
			useBookingCalendar({
				open: true,
				initialSearchTerm: "",
				suppressHistoryJump: true,
				includeDeletedHistory: true,
			}),
		);

		expect(result.current.selectedBookingId).toBe("shared-id");
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Booking shared part"]);

		act(() => {
			result.current.setSearchQuery("Archive Shared");
		});
		expect(result.current.searchResults).toHaveLength(1);
		act(() => {
			result.current.handleSelectSearchResult(
				result.current.searchResults[0].visitKey,
			);
		});
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Archive shared part"]);

		act(() => {
			result.current.setSearchQuery("Deleted Shared");
		});
		expect(result.current.searchResults).toHaveLength(1);
		act(() => {
			result.current.handleSelectSearchResult(
				result.current.searchResults[0].visitKey,
			);
		});
		expect(
			result.current.activeCustomerBookings.map((b) => b.description),
		).toEqual(["Deleted shared part"]);
	});
});
