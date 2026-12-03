"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { BookingCalendarGrid } from "../booking/BookingCalendarGrid";
import { BookingInquirySearchField } from "../booking/BookingInquirySearchField";
import { BookingInquirySearchResults } from "../booking/BookingInquirySearchResults";
import { BookingSidebarCustomerList } from "../booking/BookingSidebarCustomerList";
import { BookingSidebarDetails } from "../booking/BookingSidebarDetails";
import { BookingSidebarHeader } from "../booking/BookingSidebarHeader";
import { useBookingCalendar } from "../booking/hooks/useBookingCalendar";

interface BookingInquiryModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/**
 * Booking Inquiry: a read-only calendar answering "who is booked, and when".
 *
 * Composes the same components as {@link BookingCalendarModal} but omits every control
 * that writes — the confirm footer, the booking checklist, and note entry. It also passes
 * no notes, so the notes popover never renders.
 *
 * This component must only be rendered while open. `useBookingCalendar` issues its stage
 * queries unconditionally, so keeping it mounted would add two queries to every page load
 * across the application.
 */
export const BookingInquiryModal = ({
	open,
	onOpenChange,
}: BookingInquiryModalProps) => {
	const {
		currentMonth,
		setCurrentMonth,
		selectedDate,
		searchQuery,
		setSearchQuery,
		effectiveSearchQuery,
		selectedBookingId,
		setSelectedBookingId,
		selectedVisitKey,
		inquiryVisitStatusByLineId,
		searchResults,
		searchMatchDates,
		bookingsByDateMap,
		bookingActivityIndex,
		sidebarGroupedBookings,
		activeBookingRep,
		activeCustomerBookings,
		activeCustomerHistoryDates,
		deletedCustomerHistoryDates,
		handleDateSelect,
		handleSelectSearchResult,
		isLoadingBookings,
		hasBookingLoadError,
		isBookingDataComplete,
		retryBookingLoad,
	} = useBookingCalendar({
		open,
		initialSearchTerm: "",
		// Selecting a customer must never move the day the user chose. A date-first
		// inquiry that jumps to a vehicle's latest visit defeats its own purpose.
		suppressHistoryJump: true,
		includeDeletedHistory: true,
	});

	// "Absent from the active index" only means archived once the booking stage has
	// actually loaded, so the columns below render only when the data is complete.
	//
	// Gate on the single positive condition rather than on "not loading and not
	// errored": React Query can report a query as neither loading nor errored while
	// it is still not successful — a paused query offline, for instance. Falling
	// through in that state used to hand the grid an empty active set, which reads
	// as "no day is active" and renders every booked day as archived — precisely the
	// false claim this gate exists to prevent.
	const isUnavailable = !isLoadingBookings && !isBookingDataComplete;
	const activeCustomerDateSet = useMemo(
		() => new Set(activeCustomerHistoryDates),
		[activeCustomerHistoryDates],
	);
	const searchInputRef = useRef<HTMLInputElement | null>(null);
	const detailsRef = useRef<HTMLDivElement | null>(null);

	const scrollDetailsIntoViewOnNarrow = () => {
		if (
			typeof window === "undefined" ||
			typeof window.matchMedia !== "function" ||
			!window.matchMedia("(max-width: 1023px)").matches
		) {
			return;
		}
		const reducedMotion = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";
		const scrollToDetails = () => {
			detailsRef.current?.scrollIntoView?.({ behavior, block: "start" });
		};
		if (typeof window.requestAnimationFrame === "function") {
			window.requestAnimationFrame(scrollToDetails);
		} else {
			scrollToDetails();
		}
	};

	const handleSelectSearchResultAndReveal = (visitKey: string) => {
		handleSelectSearchResult(visitKey);
		scrollDetailsIntoViewOnNarrow();
	};

	const handleSelectCustomer = (id: string | null) => {
		setSelectedBookingId(id);
		if (id !== null) {
			scrollDetailsIntoViewOnNarrow();
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				hideClose={true}
				onOpenAutoFocus={(event) => {
					event.preventDefault();
					if (event.currentTarget instanceof HTMLElement) {
						event.currentTarget.focus({ preventScroll: true });
					}
				}}
				onEscapeKeyDown={(event) => {
					if (
						searchQuery.length > 0 &&
						document.activeElement === searchInputRef.current
					) {
						event.preventDefault();
						setSearchQuery("");
						searchInputRef.current?.focus();
					}
				}}
				className="bg-white dark:bg-[#1c1c1e] text-gray-700 dark:text-gray-300 border-black/10 dark:border-white/5 p-0 gap-0 overflow-hidden flex h-[min(620px,85dvh)] max-h-[85dvh] rounded-2xl sm:rounded-2xl shadow-2xl font-sans w-[min(95vw,640px)] lg:w-fit max-w-[95vw] focus:outline-none"
			>
				<DialogHeader className="sr-only">
					<DialogTitle>Booking Inquiry</DialogTitle>
				</DialogHeader>

				<div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 overflow-y-auto lg:overflow-y-hidden lg:overflow-x-auto overscroll-contain [scrollbar-gutter:stable]">
					{/* Column 1: Search & Calendar */}
					<div className="w-full lg:w-[400px] shrink-0 lg:min-h-0 flex flex-col bg-white dark:bg-[#1c1c1e] border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/5">
						<div className="shrink-0 pl-4 pr-14 pt-6 pb-3 sm:pl-8 sm:pr-14 sm:pt-8 sm:pb-4 lg:px-8">
							<BookingInquirySearchField
								ref={searchInputRef}
								value={searchQuery}
								onChange={setSearchQuery}
								onClear={() => setSearchQuery("")}
								disabled={isLoadingBookings || isUnavailable}
							/>
						</div>

						<div className="flex-1 min-h-0 flex flex-col lg:overflow-y-auto overscroll-contain pl-4 pr-3 pb-6 sm:pl-8 sm:pr-6 sm:pb-8 [scrollbar-gutter:stable]">
							{isLoadingBookings ? (
								<div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground">
									<Loader2 className="size-6 animate-spin" aria-hidden="true" />
									<span className="text-xs uppercase tracking-widest">
										Loading bookings
									</span>
								</div>
							) : isUnavailable ? (
								<div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
									<AlertTriangle
										className="size-6 text-amber-500"
										aria-hidden="true"
									/>
									<div className="space-y-1">
										<div className="text-xs uppercase tracking-widest text-amber-500">
											Incomplete data
										</div>
										<p className="text-xs text-muted-foreground leading-relaxed">
											{hasBookingLoadError
												? "Booking data could not be loaded, so what is shown here may be incomplete."
												: "Booking data has not finished loading, so what is shown here may be incomplete."}{" "}
											Nothing is marked as archived.
										</p>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={retryBookingLoad}
										className="rounded-lg border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 px-4 text-xs text-foreground hover:bg-black/10 dark:hover:bg-white/10"
									>
										Retry
									</Button>
								</div>
							) : (
								<BookingCalendarGrid
									currentMonth={currentMonth}
									selectedDate={selectedDate}
									onMonthChange={setCurrentMonth}
									onDateSelect={handleDateSelect}
									bookingsByDateMap={bookingsByDateMap}
									searchQuery={effectiveSearchQuery}
									searchMatchDates={searchMatchDates}
									activeCustomerDateSet={activeCustomerDateSet}
									activityIndex={bookingActivityIndex}
								/>
							)}
						</div>
					</div>

					{/* Column 2: Search Results or Customers booked on the selected day */}
					<div className="w-full lg:w-[280px] lg:min-w-[220px] shrink-0 lg:shrink min-h-0 bg-white dark:bg-[#1c1c1e] border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/5 flex flex-col">
						{isLoadingBookings || isUnavailable ? (
							<div className="flex-1 p-6 text-xs text-muted-foreground italic">
								{isLoadingBookings ? "Loading…" : "Unavailable"}
							</div>
						) : effectiveSearchQuery ? (
							<BookingInquirySearchResults
								results={searchResults}
								selectedVisitKey={selectedVisitKey}
								onSelectResult={handleSelectSearchResultAndReveal}
							/>
						) : (
							<BookingSidebarCustomerList
								searchQuery=""
								sidebarGroupedBookings={sidebarGroupedBookings}
								selectedBookingId={selectedBookingId}
								setSelectedBookingId={handleSelectCustomer}
								activityIndex={bookingActivityIndex}
								visitStatusByLineId={inquiryVisitStatusByLineId}
							/>
						)}
					</div>

					{/* Column 3: Details of the selected customer */}
					<div
						ref={detailsRef}
						className="w-full lg:w-[320px] shrink-0 min-h-0 bg-white dark:bg-[#1c1c1e] flex flex-col"
					>
						<BookingSidebarHeader
							selectedRows={[]}
							preBookingStatus=""
							setPreBookingStatus={() => {}}
							bookingStatuses={[]}
							bookingNote=""
							setBookingNote={() => {}}
							onClose={() => onOpenChange(false)}
						/>

						<div className="flex-1 min-h-0 flex flex-col lg:overflow-y-auto overscroll-contain custom-scrollbar">
							<BookingSidebarDetails
								activeBookingRep={activeBookingRep}
								selectedRows={[]}
								activeCustomerBookings={activeCustomerBookings}
								// No notes: the inquiry shows no notes at all, and passing none
								// suppresses the popover without touching the details component.
								consolidatedNotes={[]}
								activeCustomerHistoryDates={activeCustomerHistoryDates}
								deletedCustomerHistoryDates={deletedCustomerHistoryDates}
								onHistoryDateClick={(date) => {
									setCurrentMonth(date);
									handleDateSelect(date);
								}}
							/>
						</div>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
};
