import { format, isAfter, subYears } from "date-fns";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	type BookingInquirySourceLine,
	type BookingVisitSearchResult,
	buildBookingActivityIndex,
	buildBookingVisitIndex,
	EMPTY_BOOKING_VISIT_INDEX,
	filterBookingVisits,
	getVisitHistoryDates,
	parseLocalCalendarDate,
} from "@/domain/booking/bookingInquiry";
import { normalizeVin } from "@/domain/order/orderWorkflow";
import {
	type DeletedBookingHistoryRow,
	useDeletedBookingHistoryQuery,
} from "@/hooks/queries/useDeletedBookingHistoryQuery";
import { useOrdersQuery } from "@/hooks/queries/useOrdersQuery";
import type { PendingRow } from "@/types";

const EMPTY_ROWS: PendingRow[] = [];
const EMPTY_DELETED_ROWS: DeletedBookingHistoryRow[] = [];
const EMPTY_SEARCH_RESULTS: BookingVisitSearchResult[] = [];
const EMPTY_HISTORY_DATES: string[] = [];
const EMPTY_DELETED_HISTORY_DATES: ReadonlySet<string> = new Set<string>();

interface UseBookingCalendarOptions {
	includeDeletedHistory?: boolean;
	open: boolean;
	initialSearchTerm: string;
	skipAutoSelect?: boolean;
	/**
	 * When true, selecting a customer no longer moves the calendar to that vehicle's most
	 * recent Booking Date. Explicit navigation (month arrows, day clicks, Booking History
	 * dates) still moves it.
	 *
	 * The booking flow wants the jump — picking a customer should show you their latest
	 * visit. A date-first inquiry does not: it would throw you off the day you just chose.
	 */
	suppressHistoryJump?: boolean;
}

/**
 * Safely parses a "yyyy-MM-dd" string into a local Date object at midnight local time,
 * avoiding the JS default behavior of parsing it as UTC midnight.
 */
function parseLocalDate(dateStr: string | undefined): Date {
	if (!dateStr || typeof dateStr !== "string") return new Date(NaN);
	const [year, month, day] = dateStr.split("-").map(Number);
	if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day))
		return new Date(NaN);
	return new Date(year, month - 1, day);
}

function getOriginalRecordId(
	row: PendingRow | DeletedBookingHistoryRow,
): string {
	if (
		"originalRecordId" in row &&
		typeof row.originalRecordId === "string" &&
		row.originalRecordId.length > 0
	) {
		return row.originalRecordId;
	}
	return row.id;
}

function toInquirySourceLine(
	source: BookingInquirySourceLine["source"],
	row: PendingRow | DeletedBookingHistoryRow,
): BookingInquirySourceLine {
	return {
		source,
		originalRecordId: source === "deleted" ? getOriginalRecordId(row) : row.id,
		lineId: row.id,
		customerName: row.customerName,
		vin: row.vin,
		bookingDate: row.bookingDate,
	};
}

/**
 * Manages the booking calendar state including date selection, search, and booking details.
 *
 * Note: Any UI state managed by this hook (e.g., PlayfulTodolist checkedState) is held in memory only
 * and will reset when refreshing the page or switching time slots. This is intentional -
 * the checklist is meant to be a temporary guide during the booking process only.
 */
export function useBookingCalendar({
	open,
	initialSearchTerm,
	skipAutoSelect = false,
	suppressHistoryJump = false,
	includeDeletedHistory = false,
}: UseBookingCalendarOptions) {
	// Directly fetch the required data inside the hook to prevent prop-drilling
	const bookingQuery = useOrdersQuery("booking");
	const archiveQuery = useOrdersQuery("archive");
	const { data: bookingRowData = [] } = bookingQuery;
	const { data: archiveRowData = [] } = archiveQuery;
	const deletedQuery = useDeletedBookingHistoryQuery(
		includeDeletedHistory && open,
	);
	const deletedRows = includeDeletedHistory
		? (deletedQuery.data ?? EMPTY_DELETED_ROWS)
		: EMPTY_DELETED_ROWS;

	// Classification treats "absent from the active index" as archived, which is only sound
	// once the booking source has actually loaded. Surfacing status lets callers refuse to
	// classify — otherwise a failed booking query renders every vehicle as finished work.
	const isLoadingBookings =
		bookingQuery.isLoading ||
		archiveQuery.isLoading ||
		(includeDeletedHistory && deletedQuery.isLoading);
	const hasBookingLoadError =
		bookingQuery.isError ||
		archiveQuery.isError ||
		(includeDeletedHistory && deletedQuery.isError);
	const isBookingDataComplete =
		bookingQuery.isSuccess &&
		archiveQuery.isSuccess &&
		(!includeDeletedHistory || deletedQuery.isSuccess) &&
		!hasBookingLoadError;
	// Refetch anything that has not succeeded, not merely what has errored: a query
	// can be unsuccessful without being in an error state (paused while offline, for
	// one), and those are exactly the cases where the caller is showing a retry.
	const retryBookingLoad = () => {
		if (!bookingQuery.isSuccess) void bookingQuery.refetch();
		if (!archiveQuery.isSuccess) void archiveQuery.refetch();
		if (includeDeletedHistory && !deletedQuery.isSuccess)
			void deletedQuery.refetch();
	};

	const [currentMonth, setCurrentMonth] = useState(new Date());
	const [selectedDate, setSelectedDate] = useState(new Date());
	const [bookingNote, setBookingNote] = useState("");
	const [preBookingStatus, setPreBookingStatus] = useState("");
	const [searchQuery, setSearchQuery] = useState(initialSearchTerm);
	const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
		null,
	);

	const effectiveSearchQuery = searchQuery.trim();

	const isDateInPast = useMemo(() => {
		const today = new Date();
		today.setHours(0, 0, 0, 0);
		return selectedDate < today;
	}, [selectedDate]);

	const twoYearsAgo = useMemo(() => subYears(new Date(), 2), []);

	const prevVinRef = useRef<string | undefined>(undefined);

	useEffect(() => {
		if (open) {
			setSearchQuery(initialSearchTerm);
			setBookingNote("");
			setPreBookingStatus("");
			setSelectedBookingId(null);
			setSelectedDate(new Date());
			setCurrentMonth(new Date());
			prevVinRef.current = undefined;
		}
	}, [open, initialSearchTerm]);

	const allBookings = useMemo(
		() => [...bookingRowData, ...archiveRowData],
		[bookingRowData, archiveRowData],
	);

	// Active vs Archived Booking is decided by which stage query returned the line,
	// never by PendingRow.stage (optional in the schema, so unreliable).
	// See docs/adr/0001-booking-inquiry-distinguishes-by-stage-not-date.md
	const bookingActivityIndex = useMemo(
		() => buildBookingActivityIndex(bookingRowData),
		[bookingRowData],
	);

	// Inquiry mode: build and sort the visit index once per source data change.
	const inquiryRowsByLineId = useMemo(() => {
		if (!includeDeletedHistory) return new Map<string, PendingRow>();
		const map = new Map<string, PendingRow>();
		for (const row of deletedRows) map.set(row.id, row);
		for (const row of archiveRowData) map.set(row.id, row);
		for (const row of bookingRowData) map.set(row.id, row);
		return map;
	}, [includeDeletedHistory, bookingRowData, archiveRowData, deletedRows]);

	const inquiryVisitIndex = useMemo(() => {
		if (!includeDeletedHistory) return EMPTY_BOOKING_VISIT_INDEX;
		const lines: BookingInquirySourceLine[] = [
			...bookingRowData.map((row) => toInquirySourceLine("booking", row)),
			...archiveRowData.map((row) => toInquirySourceLine("archive", row)),
			...deletedRows.map((row) => toInquirySourceLine("deleted", row)),
		];
		return buildBookingVisitIndex(lines);
	}, [includeDeletedHistory, bookingRowData, archiveRowData, deletedRows]);

	const searchResults = useMemo(() => {
		if (!includeDeletedHistory || !isBookingDataComplete) {
			return EMPTY_SEARCH_RESULTS;
		}
		if (!effectiveSearchQuery) return EMPTY_SEARCH_RESULTS;
		return filterBookingVisits(inquiryVisitIndex, effectiveSearchQuery);
	}, [
		includeDeletedHistory,
		isBookingDataComplete,
		inquiryVisitIndex,
		effectiveSearchQuery,
	]);

	// Scheduling mode: preserve the two-year window and existing search behavior.
	const schedulingFilteredBookings = useMemo(() => {
		if (includeDeletedHistory) return EMPTY_ROWS;
		return allBookings.filter((b) => {
			if (!isAfter(parseLocalDate(b.bookingDate), twoYearsAgo)) return false;
			if (!searchQuery) return true;
			const query = searchQuery.toLowerCase();
			return (
				b.customerName?.toLowerCase().includes(query) ||
				b.vin?.toLowerCase().includes(query) ||
				b.partNumber?.toLowerCase().includes(query) ||
				b.bookingDate?.includes(query)
			);
		});
	}, [includeDeletedHistory, allBookings, twoYearsAgo, searchQuery]);

	const searchMatchDates = useMemo(() => {
		if (includeDeletedHistory) {
			return new Set(searchResults.map((result) => result.bookingDate));
		}
		return new Set(
			schedulingFilteredBookings
				.map((b) => b.bookingDate)
				.filter(Boolean) as string[],
		);
	}, [includeDeletedHistory, searchResults, schedulingFilteredBookings]);

	// Group bookings by date, keeping one representative row per visit/customer.
	// This ensures the calendar shows customer count, not parts count.
	const bookingsByDateMap = useMemo(() => {
		const map: Record<string, PendingRow[]> = {};
		if (includeDeletedHistory) {
			for (const [dateKey, visits] of inquiryVisitIndex.visitsByDate) {
				const reps = visits
					.map((visit) => inquiryRowsByLineId.get(visit.representativeLineId))
					.filter((row): row is PendingRow => row !== undefined);
				if (reps.length > 0) {
					map[dateKey] = reps;
				}
			}
			return map;
		}

		allBookings.forEach((b) => {
			if (
				b.bookingDate &&
				isAfter(parseLocalDate(b.bookingDate), twoYearsAgo)
			) {
				if (!map[b.bookingDate]) map[b.bookingDate] = [];
				// Only add if this VIN is not already in the list for this date
				const vinExists = map[b.bookingDate].some(
					(existing) => existing.vin === b.vin,
				);
				if (!vinExists) {
					map[b.bookingDate].push(b);
				}
			}
		});
		return map;
	}, [
		includeDeletedHistory,
		inquiryVisitIndex,
		inquiryRowsByLineId,
		allBookings,
		twoYearsAgo,
	]);

	const selectedDateKey = format(selectedDate, "yyyy-MM-dd");

	const sidebarGroupedBookings = useMemo(() => {
		// Keep Inquiry's normal day list independent of search text so typing or
		// clearing never triggers auto-selection to swap a historical visit.
		if (includeDeletedHistory) {
			return bookingsByDateMap[selectedDateKey] || EMPTY_ROWS;
		}

		const list = searchQuery
			? schedulingFilteredBookings
			: bookingsByDateMap[selectedDateKey] || [];
		const groups: Record<string, PendingRow[]> = {};
		list.forEach((b) => {
			const key = b.vin || "unknown";
			if (!groups[key]) groups[key] = [];
			groups[key].push(b);
		});
		return Object.values(groups).map((g) => g[0]);
	}, [
		includeDeletedHistory,
		schedulingFilteredBookings,
		searchQuery,
		selectedDateKey,
		bookingsByDateMap,
	]);

	useEffect(() => {
		if (skipAutoSelect) return;
		const stillPresent =
			selectedBookingId &&
			sidebarGroupedBookings.find((b) => b.id === selectedBookingId);
		if (sidebarGroupedBookings.length > 0 && !stillPresent) {
			// Default fallback: the first entry in the rebuilt list.
			let nextId = sidebarGroupedBookings[0].id;
			// In the Booking Inquiry (suppressHistoryJump), the previous selection is
			// most often lost because the user clicked a Booking History date for the
			// vehicle they were already viewing — that vehicle just isn't first in the
			// rebuilt list. Falling back to index 0 there silently swaps in a different
			// customer. Prefer the entry matching the outgoing VIN, looked up in the
			// full line map since the outgoing row may no longer be in this day's group.
			if (suppressHistoryJump && selectedBookingId) {
				const previousRep = includeDeletedHistory
					? inquiryRowsByLineId.get(selectedBookingId)
					: allBookings.find((b) => b.id === selectedBookingId);
				const previousVin = previousRep?.vin
					? includeDeletedHistory
						? normalizeVin(previousRep.vin)
						: previousRep.vin
					: "";
				const preferred = previousVin
					? sidebarGroupedBookings.find((b) =>
							includeDeletedHistory
								? normalizeVin(b.vin) === previousVin
								: b.vin === previousVin,
						)
					: undefined;
				if (preferred) nextId = preferred.id;
			}
			setSelectedBookingId(nextId);
		} else if (sidebarGroupedBookings.length === 0) setSelectedBookingId(null);
	}, [
		sidebarGroupedBookings,
		selectedBookingId,
		skipAutoSelect,
		suppressHistoryJump,
		includeDeletedHistory,
		inquiryRowsByLineId,
		allBookings,
	]);

	const selectedVisitKey = useMemo(() => {
		if (!includeDeletedHistory || !selectedBookingId) return null;
		return inquiryVisitIndex.visitKeyByLineId.get(selectedBookingId) ?? null;
	}, [includeDeletedHistory, selectedBookingId, inquiryVisitIndex]);

	const activeCustomerBookings = useMemo(() => {
		if (includeDeletedHistory) {
			if (!selectedVisitKey) return EMPTY_ROWS;
			const visit = inquiryVisitIndex.visitsByKey.get(selectedVisitKey);
			if (!visit) return EMPTY_ROWS;
			return visit.memberLineIds
				.map((lineId) => inquiryRowsByLineId.get(lineId))
				.filter((row): row is PendingRow => row !== undefined);
		}

		const selectedRep = allBookings.find((b) => b.id === selectedBookingId);
		if (!selectedRep || !selectedRep.vin) return [];
		return allBookings.filter(
			(b) =>
				b.vin === selectedRep.vin && b.bookingDate === selectedRep.bookingDate,
		);
	}, [
		includeDeletedHistory,
		selectedVisitKey,
		inquiryVisitIndex,
		inquiryRowsByLineId,
		allBookings,
		selectedBookingId,
	]);

	const activeBookingRep = activeCustomerBookings[0];
	const consolidatedNotes = useMemo(
		() =>
			Array.from(
				new Set(
					activeCustomerBookings
						.map((b) => b.bookingNote?.trim())
						.filter(Boolean) as string[],
				),
			),
		[activeCustomerBookings],
	);

	const inquiryHistory = useMemo(() => {
		if (!includeDeletedHistory) {
			return {
				historyDates: EMPTY_HISTORY_DATES,
				deletedHistoryDates: EMPTY_DELETED_HISTORY_DATES,
			};
		}
		return getVisitHistoryDates(inquiryVisitIndex, selectedVisitKey);
	}, [includeDeletedHistory, inquiryVisitIndex, selectedVisitKey]);

	const deletedCustomerHistoryDates = useMemo(() => {
		if (includeDeletedHistory) return inquiryHistory.deletedHistoryDates;
		return EMPTY_DELETED_HISTORY_DATES;
	}, [includeDeletedHistory, inquiryHistory]);

	const activeCustomerHistoryDates = useMemo(() => {
		if (includeDeletedHistory) return inquiryHistory.historyDates;
		if (!activeBookingRep?.vin) return [];
		return Array.from(
			new Set(
				allBookings
					.filter((b) => b.vin === activeBookingRep.vin && b.bookingDate)
					.map((b) => b.bookingDate as string),
			),
		).sort((a, b) => parseLocalDate(b).getTime() - parseLocalDate(a).getTime());
	}, [includeDeletedHistory, inquiryHistory, allBookings, activeBookingRep]);

	useEffect(() => {
		if (suppressHistoryJump) return;
		const currentVin = activeBookingRep?.vin;
		// Guard: Only jump the calendar when a genuinely new VIN is selected.
		// We only update prevVinRef when currentVin is defined, so transient undefined gaps
		// (caused by a refetch or list-rebuild clearing activeBookingRep for one render)
		// are ignored — the ref retains the last known VIN, and the guard fires only on a real change.
		if (
			currentVin &&
			currentVin !== prevVinRef.current &&
			activeCustomerHistoryDates.length > 0
		) {
			const firstDate = parseLocalDate(activeCustomerHistoryDates[0]);
			setCurrentMonth(firstDate);
			setSelectedDate(firstDate);
		}
		// Only persist to ref when we have a real VIN; ignore transient undefined.
		if (currentVin) {
			prevVinRef.current = currentVin;
		}
	}, [activeCustomerHistoryDates, activeBookingRep?.vin, suppressHistoryJump]);

	const handleDateSelect = (day: Date) => {
		setSelectedDate(day);
	};

	const handleSelectSearchResult = (visitKey: string) => {
		if (!includeDeletedHistory) return;
		const visit = inquiryVisitIndex.visitsByKey.get(visitKey);
		if (!visit) return;
		const targetDate = parseLocalCalendarDate(visit.bookingDate);
		if (!targetDate) return;
		setCurrentMonth(targetDate);
		setSelectedDate(targetDate);
		setSelectedBookingId(visit.representativeLineId);
	};

	return {
		currentMonth,
		setCurrentMonth,
		selectedDate,
		setSelectedDate,
		bookingNote,
		setBookingNote,
		preBookingStatus,
		setPreBookingStatus,
		searchQuery,
		setSearchQuery,
		effectiveSearchQuery,
		selectedBookingId,
		setSelectedBookingId,
		selectedVisitKey,
		searchResults,
		searchMatchDates,
		bookingsByDateMap,
		bookingActivityIndex,
		sidebarGroupedBookings,
		activeBookingRep,
		activeCustomerBookings,
		consolidatedNotes,
		activeCustomerHistoryDates,
		deletedCustomerHistoryDates,
		handleDateSelect,
		handleSelectSearchResult,
		isDateInPast,
		isLoadingBookings,
		hasBookingLoadError,
		isBookingDataComplete,
		retryBookingLoad,
	};
}
