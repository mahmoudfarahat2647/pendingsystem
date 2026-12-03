import { describe, expect, it } from "vitest";
import {
	type BookingInquirySourceLine,
	bookedVehicleKey,
	buildBookingActivityIndex,
	buildBookingVisitIndex,
	countBookedVehiclesOnDate,
	filterBookingVisits,
	getVisitHistoryDates,
	isBookedVehicleArchived,
	isBookingDateActive,
	normalizeBookingDateKey,
	normalizeInquiryCustomerName,
	parseLocalCalendarDate,
	toLocalDateKey,
} from "@/domain/booking/bookingInquiry";
import type { PendingRow } from "@/types";

const line = (
	vin: string,
	bookingDate: string | undefined,
	id = `${vin}-${bookingDate}`,
): PendingRow => ({ id, vin, bookingDate }) as PendingRow;

const bookingLine = (
	overrides: Partial<PendingRow> & { id: string },
): PendingRow =>
	({
		vin: "",
		bookingDate: undefined,
		stage: "booking",
		...overrides,
	}) as PendingRow;

describe("bookedVehicleKey", () => {
	it("keys a Booked Vehicle by VIN and Booking Date together", () => {
		expect(bookedVehicleKey("VIN1", "2026-09-16")).toBe("VIN1|2026-09-16");
	});

	it("treats the same VIN on different days as different Booked Vehicles", () => {
		expect(bookedVehicleKey("VIN1", "2026-09-16")).not.toBe(
			bookedVehicleKey("VIN1", "2026-09-17"),
		);
	});

	it("collapses an empty VIN onto a single key, matching existing grouping", () => {
		// PendingRow.vin is z.string().default(""), so an absent VIN arrives empty
		// rather than undefined. The existing calendar already groups these together.
		expect(bookedVehicleKey("", "2026-09-16")).toBe("unknown|2026-09-16");
		expect(bookedVehicleKey(undefined, "2026-09-16")).toBe(
			"unknown|2026-09-16",
		);
	});
});

describe("buildBookingActivityIndex", () => {
	it("marks a date active when it holds an active line", () => {
		const index = buildBookingActivityIndex([line("VIN1", "2026-09-20")]);

		expect(isBookingDateActive(index, "2026-09-20")).toBe(true);
	});

	it("leaves a date with no active lines inactive", () => {
		const index = buildBookingActivityIndex([line("VIN1", "2026-09-20")]);

		expect(isBookingDateActive(index, "2026-09-16")).toBe(false);
	});

	it("treats an archived-only vehicle as archived", () => {
		// Archive lines are never passed in; absence from the index is what marks them.
		const index = buildBookingActivityIndex([]);

		expect(
			isBookedVehicleArchived(index, {
				vin: "VIN9",
				bookingDate: "2026-04-22",
			}),
		).toBe(true);
	});

	it("treats a mixed day as active when one line of a VIN is still active", () => {
		// The same VIN and date may have one line archived and another still in booking.
		// Only the active line reaches the index, and that is enough.
		const index = buildBookingActivityIndex([line("VIN1", "2026-09-16", "a")]);

		expect(isBookingDateActive(index, "2026-09-16")).toBe(true);
		expect(
			isBookedVehicleArchived(index, {
				vin: "VIN1",
				bookingDate: "2026-09-16",
			}),
		).toBe(false);
	});

	it("keeps a second vehicle on a mixed day archived", () => {
		const index = buildBookingActivityIndex([line("VIN1", "2026-09-16")]);

		expect(
			isBookedVehicleArchived(index, {
				vin: "VIN2",
				bookingDate: "2026-09-16",
			}),
		).toBe(true);
	});

	it("ignores lines carrying no Booking Date", () => {
		const index = buildBookingActivityIndex([
			line("VIN1", undefined),
			line("VIN2", ""),
		]);

		expect(index.activeDates.size).toBe(0);
		expect(index.activeVehicles.size).toBe(0);
	});

	it("does not collapse distinct VINs sharing a date", () => {
		const index = buildBookingActivityIndex([
			line("VIN1", "2026-09-20"),
			line("VIN2", "2026-09-20"),
		]);

		expect(index.activeDates.size).toBe(1);
		expect(index.activeVehicles.size).toBe(2);
	});

	it("returns an empty index for no active lines", () => {
		const index = buildBookingActivityIndex([]);

		expect(index.activeDates.size).toBe(0);
		expect(index.activeVehicles.size).toBe(0);
	});
});

describe("toLocalDateKey", () => {
	it("formats a local date as yyyy-MM-dd", () => {
		expect(toLocalDateKey(new Date(2026, 8, 28))).toBe("2026-09-28");
	});

	it("pads single-digit months and days", () => {
		expect(toLocalDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
	});
});

describe("countBookedVehiclesOnDate", () => {
	const TODAY = "2026-09-28";

	it("counts the same VIN with different case or spacing as one customer", () => {
		const count = countBookedVehiclesOnDate(
			[
				bookingLine({ id: "1", vin: " vin1 ", bookingDate: TODAY }),
				bookingLine({ id: "2", vin: "VIN1", bookingDate: TODAY }),
			],
			TODAY,
		);

		expect(count).toBe(1);
	});

	it("counts two blank-VIN lines as two separate customers", () => {
		const count = countBookedVehiclesOnDate(
			[
				bookingLine({ id: "1", vin: "", bookingDate: TODAY }),
				bookingLine({ id: "2", vin: "", bookingDate: TODAY }),
			],
			TODAY,
		);

		expect(count).toBe(2);
	});

	it("excludes lines on other dates", () => {
		const count = countBookedVehiclesOnDate(
			[bookingLine({ id: "1", vin: "VIN1", bookingDate: "2026-09-27" })],
			TODAY,
		);

		expect(count).toBe(0);
	});

	it("excludes lines not in the booking stage", () => {
		const count = countBookedVehiclesOnDate(
			[
				bookingLine({
					id: "1",
					vin: "VIN1",
					bookingDate: TODAY,
					stage: "archive",
				}),
			],
			TODAY,
		);

		expect(count).toBe(0);
	});

	it("matches a legacy bookingDate carrying a trailing timestamp", () => {
		const count = countBookedVehiclesOnDate(
			[
				bookingLine({
					id: "1",
					vin: "VIN1",
					bookingDate: `${TODAY}T10:00:00Z`,
				}),
			],
			TODAY,
		);

		expect(count).toBe(1);
	});

	it("skips a malformed bookingDate rather than mis-scoring it", () => {
		const count = countBookedVehiclesOnDate(
			[bookingLine({ id: "1", vin: "VIN1", bookingDate: "not-a-date" })],
			TODAY,
		);

		expect(count).toBe(0);
	});

	it("returns 0 for an empty list", () => {
		expect(countBookedVehiclesOnDate([], TODAY)).toBe(0);
	});
});

const sourceLine = (
	overrides: Partial<BookingInquirySourceLine> & {
		lineId: string;
	},
): BookingInquirySourceLine => ({
	source: "booking",
	originalRecordId: overrides.originalRecordId ?? overrides.lineId,
	customerName: "",
	vin: "",
	bookingDate: "2026-11-16",
	...overrides,
});

describe("local calendar date validation", () => {
	it("accepts yyyy-MM-dd and valid leap day, and rejects impossible or malformed dates", () => {
		expect(normalizeBookingDateKey("2024-02-29")).toBe("2024-02-29");
		expect(normalizeBookingDateKey("2023-02-29")).toBeNull();
		expect(normalizeBookingDateKey("2023-04-31")).toBeNull();
		expect(normalizeBookingDateKey("2023-13-01")).toBeNull();
		expect(normalizeBookingDateKey("2023-00-10")).toBeNull();
		expect(normalizeBookingDateKey("")).toBeNull();
		expect(normalizeBookingDateKey("   ")).toBeNull();
		expect(normalizeBookingDateKey(undefined)).toBeNull();
		expect(normalizeBookingDateKey("not-a-date")).toBeNull();
		expect(normalizeBookingDateKey("2023-11-16-extra")).toBeNull();
		expect(normalizeBookingDateKey("2023-11-16Tbad")).toBeNull();
	});

	it("extracts the calendar date of a legacy ISO timestamp as local November 16", () => {
		const parsed = parseLocalCalendarDate("2023-11-16T00:00:00Z");
		expect(parsed).not.toBeNull();
		expect(parsed?.getFullYear()).toBe(2023);
		expect(parsed?.getMonth()).toBe(10);
		expect(parsed?.getDate()).toBe(16);
		expect(normalizeBookingDateKey("2023-11-16T00:00:00Z")).toBe("2023-11-16");
	});
});

describe("normalizeInquiryCustomerName", () => {
	it("trims, lowercases, strips Arabic vowel marks and tatweel, folds alef variants, and preserves teh marbuta / alef maksura distinctions", () => {
		expect(normalizeInquiryCustomerName("  أَحـمد  ")).toBe("احمد");
		expect(normalizeInquiryCustomerName("إِبرَاهِيم")).toBe("ابراهيم");
		expect(normalizeInquiryCustomerName("آدَم")).toBe("ادم");
		expect(normalizeInquiryCustomerName("  Tariq ALI ")).toBe("tariq ali");
		expect(normalizeInquiryCustomerName("فاطمة")).not.toBe(
			normalizeInquiryCustomerName("فاطمه"),
		);
		expect(normalizeInquiryCustomerName("مصطفى")).not.toBe(
			normalizeInquiryCustomerName("مصطفي"),
		);
		expect(normalizeInquiryCustomerName("ـًَُ")).toBe("");
	});
});

describe("buildBookingVisitIndex & filterBookingVisits", () => {
	it("groups same VIN across parts on one day while separating November 16 in 2026 and 2023 in descending order", () => {
		const index = buildBookingVisitIndex([
			sourceLine({
				source: "archive",
				lineId: "a-2023",
				customerName: "Ahmed",
				vin: "VIN1",
				bookingDate: "2023-11-16T00:00:00Z",
			}),
			sourceLine({
				source: "booking",
				lineId: "b-2026-1",
				customerName: "Ahmed",
				vin: " vin1 ",
				bookingDate: "2026-11-16",
			}),
			sourceLine({
				source: "booking",
				lineId: "b-2026-2",
				customerName: "Ahmed",
				vin: "VIN1",
				bookingDate: "2026-11-16",
			}),
		]);

		expect(index.visits).toHaveLength(2);
		expect(index.visits[0]).toMatchObject({
			bookingDate: "2026-11-16",
			status: "Active",
			representativeLineId: "b-2026-1",
			memberLineIds: ["b-2026-1", "b-2026-2"],
		});
		expect(index.visits[1]).toMatchObject({
			bookingDate: "2023-11-16",
			status: "Archived",
			representativeLineId: "a-2023",
			memberLineIds: ["a-2023"],
		});

		const results = filterBookingVisits(index, "  vin1 ");
		expect(results).toHaveLength(2);
		expect(results.map((r) => r.bookingDate)).toEqual([
			"2026-11-16",
			"2023-11-16",
		]);
	});

	it("applies mixed-source representative precedence and deterministic identity tie-break", () => {
		const index = buildBookingVisitIndex([
			sourceLine({
				source: "deleted",
				lineId: "d-1",
				customerName: "Deleted Name",
				vin: "VINMIX",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "archive",
				lineId: "a-2",
				customerName: "Archive Name",
				vin: "VINMIX",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "booking",
				lineId: "b-2",
				customerName: "Booking Two",
				vin: "VINMIX",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "booking",
				lineId: "b-1",
				customerName: "Booking One",
				vin: "VINMIX",
				bookingDate: "2026-09-16",
			}),
		]);

		expect(index.visits).toHaveLength(1);
		expect(index.visits[0]).toMatchObject({
			status: "Active",
			representativeLineId: "b-1",
			representativeName: "Booking One",
		});

		// Archive > Deleted when no booking line exists
		const archiveDeletedIndex = buildBookingVisitIndex([
			sourceLine({
				source: "deleted",
				lineId: "d-1",
				customerName: "Deleted Name",
				vin: "VINAD",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "archive",
				lineId: "a-1",
				customerName: "Archive Name",
				vin: "VINAD",
				bookingDate: "2026-09-16",
			}),
		]);
		expect(archiveDeletedIndex.visits[0]).toMatchObject({
			status: "Archived",
			representativeLineId: "a-1",
		});
	});

	it("displays matched archive name on an active visit, prefers representative on multi-match, and uses representative on VIN-only match", () => {
		const index = buildBookingVisitIndex([
			sourceLine({
				source: "booking",
				lineId: "b-rep",
				customerName: "Tariq Mansour",
				vin: "VIN777",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "archive",
				lineId: "a-2",
				customerName: "Ziad Beta",
				vin: "VIN777",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "archive",
				lineId: "a-1",
				customerName: "Ziad Alpha",
				vin: "VIN777",
				bookingDate: "2026-09-16",
			}),
		]);

		// Matched archive name on active visit
		const archiveNameOnly = filterBookingVisits(index, "ziad");
		expect(archiveNameOnly).toHaveLength(1);
		expect(archiveNameOnly[0]).toMatchObject({
			customerName: "Ziad Alpha",
			status: "Active",
			representativeLineId: "b-rep",
		});

		// Multiple lines match "a": representative preferred
		const repPreferred = filterBookingVisits(index, "a");
		expect(repPreferred[0]?.customerName).toBe("Tariq Mansour");

		// VIN-only match: representative name used
		const vinOnly = filterBookingVisits(index, "777");
		expect(vinOnly[0]?.customerName).toBe("Tariq Mansour");
	});

	it("matches Arabic folding while preserving distinctions and ignoring empty/tatweel-only queries or non-searchable fields", () => {
		const index = buildBookingVisitIndex([
			sourceLine({
				source: "booking",
				lineId: "b-ar",
				customerName: "أَحـمد",
				vin: "VINAR1",
				bookingDate: "2023-11-16",
			}),
			sourceLine({
				source: "booking",
				lineId: "b-teh",
				customerName: "فاطمة",
				vin: "VINTEH",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "booking",
				lineId: "b-ya",
				customerName: "مصطفى",
				vin: "VINYA",
				bookingDate: "2026-09-17",
			}),
		]);

		const ahmedMatches = filterBookingVisits(index, "احمد");
		expect(ahmedMatches).toHaveLength(1);
		expect(ahmedMatches[0]?.customerName).toBe("أَحـمد");

		expect(filterBookingVisits(index, "فاطمه")).toEqual([]);
		expect(filterBookingVisits(index, "فاطمة")).toHaveLength(1);
		expect(filterBookingVisits(index, "مصطفي")).toEqual([]);
		expect(filterBookingVisits(index, "مصطفى")).toHaveLength(1);

		// Empty, whitespace, and stripped-only queries must not match
		expect(filterBookingVisits(index, "")).toEqual([]);
		expect(filterBookingVisits(index, "   ")).toEqual([]);
		expect(filterBookingVisits(index, "ـ")).toEqual([]);
		expect(filterBookingVisits(index, "َ")).toEqual([]);

		// Date strings not in customerName/VIN must not match
		expect(filterBookingVisits(index, "2023-11-16")).toEqual([]);
	});

	it("makes all >50 matching visits reachable including the oldest one", () => {
		const lines: BookingInquirySourceLine[] = Array.from(
			{ length: 55 },
			(_, idx) => {
				const year = 2020 + Math.floor(idx / 12);
				const month = String((idx % 12) + 1).padStart(2, "0");
				const day = String((idx % 28) + 1).padStart(2, "0");
				return sourceLine({
					source: "archive",
					lineId: `line-${idx}`,
					customerName: `Customer A-${idx}`,
					vin: `VIN${idx}`,
					bookingDate: `${year}-${month}-${day}`,
				});
			},
		);
		const index = buildBookingVisitIndex(lines);
		const results = filterBookingVisits(index, "a");

		expect(results).toHaveLength(55);
		expect(results[results.length - 1]?.bookingDate).toBe("2020-01-01");
	});

	it("returns sorted history dates and deleted-only dates for VIN visits and empty history for blank-VIN visits", () => {
		const index = buildBookingVisitIndex([
			sourceLine({
				source: "deleted",
				lineId: "d-old",
				customerName: "Same Car",
				vin: "vin99",
				bookingDate: "2022-05-10",
			}),
			sourceLine({
				source: "archive",
				lineId: "a-mid",
				customerName: "Same Car",
				vin: "VIN99",
				bookingDate: "2024-03-01",
			}),
			sourceLine({
				source: "booking",
				lineId: "b-new",
				customerName: "Same Car",
				vin: "VIN99",
				bookingDate: "2026-09-16",
			}),
			sourceLine({
				source: "deleted",
				originalRecordId: "snap-blank",
				lineId: "snap-blank:0",
				customerName: "Walk-in",
				vin: "",
				bookingDate: "2023-05-01",
			}),
		]);

		const vinVisitKey = index.visitKeyByLineId.get("b-new");
		expect(getVisitHistoryDates(index, vinVisitKey)).toEqual({
			historyDates: ["2026-09-16", "2024-03-01", "2022-05-10"],
			deletedHistoryDates: new Set(["2022-05-10"]),
		});

		const blankVisitKey = index.visitKeyByLineId.get("snap-blank:0");
		expect(getVisitHistoryDates(index, blankVisitKey)).toEqual({
			historyDates: [],
			deletedHistoryDates: new Set(),
		});
	});
});
