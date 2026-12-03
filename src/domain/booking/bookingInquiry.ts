import { normalizeVin } from "@/domain/order/orderWorkflow";
import type { PendingRow } from "@/types";

export type BookingInquirySource = "booking" | "archive" | "deleted";
export type BookingVisitStatus = "Active" | "Archived" | "Deleted";

export interface BookingInquirySourceLine {
	source: BookingInquirySource;
	originalRecordId: string;
	lineId: string;
	customerName: string;
	vin: string;
	bookingDate: string | undefined;
}

export interface BookingVisitNameEntry {
	lineId: string;
	originalName: string;
	normalizedName: string;
}

export interface BookingVisitRecord {
	visitKey: string;
	bookingDate: string;
	vin: string;
	normalizedVin: string;
	status: BookingVisitStatus;
	representativeLineId: string;
	representativeSource: BookingInquirySource;
	representativeName: string;
	memberLineIds: readonly string[];
	nameEntries: readonly BookingVisitNameEntry[];
}

export interface BookingVisitIndex {
	visits: readonly BookingVisitRecord[];
	visitsByKey: ReadonlyMap<string, BookingVisitRecord>;
	visitKeyByLineId: ReadonlyMap<string, string>;
	visitsByDate: ReadonlyMap<string, readonly BookingVisitRecord[]>;
}

export interface BookingVisitSearchResult {
	visitKey: string;
	representativeLineId: string;
	bookingDate: string;
	customerName: string;
	vin: string;
	status: BookingVisitStatus;
}

export const EMPTY_BOOKING_VISIT_INDEX: BookingVisitIndex = {
	visits: [],
	visitsByKey: new Map(),
	visitKeyByLineId: new Map(),
	visitsByDate: new Map(),
};

const SOURCE_PRIORITY: Record<BookingInquirySource, number> = {
	booking: 0,
	archive: 1,
	deleted: 2,
};

function compareAscii(a: string, b: string): number {
	if (a === b) return 0;
	return a < b ? -1 : 1;
}

/**
 * The local `yyyy-MM-dd` key for a given moment, in the caller's own timezone.
 *
 * This is the one "today" helper the header badge uses. `Intl`/`Date` local getters
 * (not `toISOString`, which is UTC) keep it consistent with how Booking Dates are
 * written across the app (see `useBookingCalendar`'s `parseLocalDate`).
 */
export const toLocalDateKey = (date: Date): string => {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
};

/**
 * Parses a `yyyy-MM-dd` calendar date or the date portion of a legacy ISO timestamp
 * into a local midnight Date, validating the actual year, month, and day by local
 * round-trip so impossible dates (e.g. Feb 29 on non-leap years) are rejected.
 */
export const parseLocalCalendarDate = (
	value: string | undefined | null,
): Date | null => {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ]\d{2}:\d{2})/.exec(trimmed);
	if (!match) return null;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	if (month < 1 || month > 12 || day < 1 || day > 31) return null;

	const local = new Date(year, month - 1, day);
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
 * Normalizes a valid `yyyy-MM-dd` or legacy ISO timestamp into its canonical local
 * `yyyy-MM-dd` calendar date key, or returns `null` if missing or invalid.
 */
export const normalizeBookingDateKey = (
	value: string | undefined | null,
): string | null => {
	const parsed = parseLocalCalendarDate(value);
	return parsed ? toLocalDateKey(parsed) : null;
};

/**
 * Normalizes a customer name for Inquiry substring matching:
 * trims, lowercases, folds `أ إ آ` to `ا`, and strips Arabic vowel marks and tatweel,
 * while preserving `ة` vs `ه` and `ى` vs `ي`.
 */
export const normalizeInquiryCustomerName = (
	value: string | undefined | null,
): string => {
	if (typeof value !== "string") return "";
	return value
		.trim()
		.toLowerCase()
		.replace(/[أإآ]/g, "ا")
		.replace(/[\u0640\u064B-\u065F\u0670]/g, "")
		.trim();
};

/**
 * Identifies a Booked Vehicle: one VIN on one Booking Date.
 *
 * A customer with two vehicles on the same day is two Booked Vehicles; one vehicle
 * needing four parts is one.
 *
 * `vin` is `z.string().default("")` on PendingRow, so an absent VIN arrives as an empty
 * string rather than undefined. Empty VINs collapse onto a single "unknown" key, matching
 * how the existing calendar already groups them. No booked line lacks a VIN in practice —
 * Beast Mode requires one before a line can reach the booking stage.
 */
export const bookedVehicleKey = (
	vin: string | undefined,
	bookingDate: string | undefined,
): string => {
	const normalizedVin = vin ? normalizeVin(vin) : "";
	const normalizedDate =
		normalizeBookingDateKey(bookingDate) ?? (bookingDate || "");
	return `${normalizedVin || "unknown"}|${normalizedDate}`;
};

/**
 * Stable visit key for Booking Inquiry:
 * groups by normalized VIN + local booking day when a VIN exists,
 * or by original record identity + local booking day when VIN is blank.
 */
export const bookingVisitKey = (
	vin: string | undefined | null,
	originalRecordId: string,
	bookingDay: string,
): string => {
	const normalizedVin = normalizeVin(vin ?? "");
	return normalizedVin
		? `vin:${normalizedVin}|${bookingDay}`
		: `record:${originalRecordId}|${bookingDay}`;
};

/**
 * Which Booking Dates and Booked Vehicles still have work outstanding.
 *
 * Membership means "Active Booking"; absence means "Archived Booking".
 */
export interface BookingActivityIndex {
	/** Booking Dates holding at least one Active Booking. */
	activeDates: ReadonlySet<string>;
	/** Booked Vehicles (see {@link bookedVehicleKey}) with at least one active line. */
	activeVehicles: ReadonlySet<string>;
}

export const EMPTY_BOOKING_ACTIVITY_INDEX: BookingActivityIndex = {
	activeDates: new Set<string>(),
	activeVehicles: new Set<string>(),
};

/**
 * Builds the activity index from the lines currently in the `booking` stage.
 *
 * Callers must pass lines classified by their source stage query rather than by reading
 * `PendingRow.stage`, which is optional in the schema and therefore unreliable. Every
 * line is considered, not a deduplicated representative: a VIN may have one line archived
 * and another still active on the same Booking Date, and that day is active.
 *
 * See docs/adr/0001-booking-inquiry-distinguishes-by-stage-not-date.md
 */
export const buildBookingActivityIndex = (
	activeBookingLines: readonly PendingRow[],
): BookingActivityIndex => {
	const activeDates = new Set<string>();
	const activeVehicles = new Set<string>();

	for (const line of activeBookingLines) {
		const bookingDay = normalizeBookingDateKey(line.bookingDate);
		if (!bookingDay) continue;
		activeDates.add(bookingDay);
		activeVehicles.add(bookedVehicleKey(line.vin, bookingDay));
	}

	return { activeDates, activeVehicles };
};

/** True when the given Booking Date holds at least one Active Booking. */
export const isBookingDateActive = (
	index: BookingActivityIndex,
	bookingDate: string,
): boolean => index.activeDates.has(bookingDate);

/** True when the given line's Booked Vehicle is an Archived Booking. */
export const isBookedVehicleArchived = (
	index: BookingActivityIndex,
	line: Pick<PendingRow, "vin" | "bookingDate">,
): boolean =>
	!index.activeVehicles.has(bookedVehicleKey(line.vin, line.bookingDate));

/**
 * Counts how many distinct Booked Vehicles fall on a given local date, among lines
 * still in the `booking` stage.
 *
 * Groups by normalized VIN, the same identity as `bookedVehicleKey` with the date
 * already fixed: a customer with two vehicles booked the same day counts as two, not
 * one. A blank VIN never merges with another blank VIN; each such line counts on its
 * own, keyed by row id, so unrelated walk-ins with no VIN on file are never undercounted.
 *
 * Every status still counts: a line stays a "booked today" line for as long as it
 * remains in the `booking` stage on this date, regardless of status text.
 *
 * `bookingDate` is expected as a leading `yyyy-MM-dd`; a value with a trailing
 * timestamp (legacy data) still matches on its date portion. A value that doesn't
 * start with a parseable date is skipped rather than mis-scored.
 */
export const countBookedVehiclesOnDate = (
	lines: readonly PendingRow[],
	dateKey: string,
): number => {
	const vehicles = new Set<string>();

	for (const line of lines) {
		if (line.stage !== "booking") continue;
		const bookingDateKey = normalizeBookingDateKey(line.bookingDate);
		if (!bookingDateKey || bookingDateKey !== dateKey) continue;

		const vin = normalizeVin(line.vin || "");
		vehicles.add(vin ? `vin:${vin}` : `id:${line.id}`);
	}

	return vehicles.size;
};

interface NormalizedVisitMember extends BookingInquirySourceLine {
	bookingDay: string;
}

function compareVisitMembers(
	a: NormalizedVisitMember,
	b: NormalizedVisitMember,
): number {
	const rankDiff = SOURCE_PRIORITY[a.source] - SOURCE_PRIORITY[b.source];
	if (rankDiff !== 0) return rankDiff;
	const recordDiff = compareAscii(a.originalRecordId, b.originalRecordId);
	if (recordDiff !== 0) return recordDiff;
	return compareAscii(a.lineId, b.lineId);
}

/**
 * Builds and sorts the Booking Inquiry visit index once per source data change.
 */
export const buildBookingVisitIndex = (
	lines: readonly BookingInquirySourceLine[],
): BookingVisitIndex => {
	const groups = new Map<string, NormalizedVisitMember[]>();

	for (const line of lines) {
		const bookingDay = normalizeBookingDateKey(line.bookingDate);
		if (!bookingDay) continue;

		const recordIdentity = line.originalRecordId || line.lineId;
		const visitKey = bookingVisitKey(line.vin, recordIdentity, bookingDay);
		const existing = groups.get(visitKey);
		const member: NormalizedVisitMember = { ...line, bookingDay };
		if (existing) {
			existing.push(member);
		} else {
			groups.set(visitKey, [member]);
		}
	}

	if (groups.size === 0) return EMPTY_BOOKING_VISIT_INDEX;

	const visits: BookingVisitRecord[] = [];
	const visitsByKey = new Map<string, BookingVisitRecord>();
	const visitKeyByLineId = new Map<string, string>();
	const visitsByDate = new Map<string, BookingVisitRecord[]>();

	for (const [visitKey, members] of groups) {
		members.sort(compareVisitMembers);
		const representative = members[0];
		const hasBooking = members.some((m) => m.source === "booking");
		const hasArchive = members.some((m) => m.source === "archive");
		const status: BookingVisitStatus = hasBooking
			? "Active"
			: hasArchive
				? "Archived"
				: "Deleted";

		const nameEntries: BookingVisitNameEntry[] = members.map((member) => ({
			lineId: member.lineId,
			originalName: member.customerName,
			normalizedName: normalizeInquiryCustomerName(member.customerName),
		}));

		const visit: BookingVisitRecord = {
			visitKey,
			bookingDate: representative.bookingDay,
			vin: representative.vin.trim(),
			normalizedVin: normalizeVin(representative.vin),
			status,
			representativeLineId: representative.lineId,
			representativeSource: representative.source,
			representativeName: representative.customerName,
			memberLineIds: members.map((member) => member.lineId),
			nameEntries,
		};

		visits.push(visit);
		visitsByKey.set(visitKey, visit);
		for (const member of members) {
			visitKeyByLineId.set(member.lineId, visitKey);
		}
	}

	visits.sort((a, b) => {
		const dateDiff = compareAscii(b.bookingDate, a.bookingDate);
		if (dateDiff !== 0) return dateDiff;
		return compareAscii(a.visitKey, b.visitKey);
	});

	for (const visit of visits) {
		const dayList = visitsByDate.get(visit.bookingDate);
		if (dayList) {
			dayList.push(visit);
		} else {
			visitsByDate.set(visit.bookingDate, [visit]);
		}
	}

	return {
		visits,
		visitsByKey,
		visitKeyByLineId,
		visitsByDate,
	};
};

/**
 * Filters a prepared {@link BookingVisitIndex} by customer name or VIN substring.
 * Guards both substring checks against empty normalized queries.
 */
export const filterBookingVisits = (
	index: BookingVisitIndex,
	rawQuery: string,
): BookingVisitSearchResult[] => {
	const normalizedNameQuery = normalizeInquiryCustomerName(rawQuery);
	const normalizedVinQuery = normalizeVin(rawQuery);
	if (!normalizedNameQuery && !normalizedVinQuery) return [];

	const results: BookingVisitSearchResult[] = [];

	for (const visit of index.visits) {
		const matchedNameEntry = normalizedNameQuery
			? visit.nameEntries.find(
					(entry) =>
						entry.normalizedName.length > 0 &&
						entry.normalizedName.includes(normalizedNameQuery),
				)
			: undefined;

		const vinMatches =
			normalizedVinQuery.length > 0 &&
			visit.normalizedVin.length > 0 &&
			visit.normalizedVin.includes(normalizedVinQuery);

		if (!matchedNameEntry && !vinMatches) continue;

		results.push({
			visitKey: visit.visitKey,
			representativeLineId: visit.representativeLineId,
			bookingDate: visit.bookingDate,
			customerName: matchedNameEntry
				? matchedNameEntry.originalName
				: visit.representativeName,
			vin: visit.vin,
			status: visit.status,
		});
	}

	return results;
};

/**
 * Resolves sorted history dates (newest first) and deleted-only dates for the
 * vehicle associated with `visitKey`. Blank-VIN visits have no cross-date VIN history.
 */
export const getVisitHistoryDates = (
	index: BookingVisitIndex,
	visitKey: string | null | undefined,
): { historyDates: string[]; deletedHistoryDates: ReadonlySet<string> } => {
	if (!visitKey) {
		return { historyDates: [], deletedHistoryDates: new Set() };
	}

	const selectedVisit = index.visitsByKey.get(visitKey);
	if (!selectedVisit || !selectedVisit.normalizedVin) {
		return { historyDates: [], deletedHistoryDates: new Set() };
	}

	const historyDates: string[] = [];
	const deletedHistoryDates = new Set<string>();

	for (const visit of index.visits) {
		if (visit.normalizedVin !== selectedVisit.normalizedVin) continue;
		historyDates.push(visit.bookingDate);
		if (visit.status === "Deleted") {
			deletedHistoryDates.add(visit.bookingDate);
		}
	}

	return { historyDates, deletedHistoryDates };
};
