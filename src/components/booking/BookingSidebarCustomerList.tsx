import { ChevronRight } from "lucide-react";
import {
	type BookingActivityIndex,
	type BookingVisitStatus,
	isBookedVehicleArchived,
} from "@/domain/booking/bookingInquiry";
import { cn } from "@/lib/utils";
import type { PendingRow } from "@/types";
import { safeFormatDate } from "@/utils/safeFormatDate";

interface BookingSidebarCustomerListProps {
	searchQuery: string;
	sidebarGroupedBookings: PendingRow[];
	selectedBookingId: string | null;
	setSelectedBookingId: (id: string | null) => void;
	/**
	 * Booking activity classified from the active booking stage.
	 *
	 * Supplied only by the Booking Inquiry, where the calendar's colour cue is no longer
	 * visible once a day has been opened. When omitted — how the booking flow calls this —
	 * no tag renders and output is unchanged.
	 */
	activityIndex?: BookingActivityIndex;
	/**
	 * Per-visit status map keyed by line ID (from `useBookingCalendar` in Inquiry mode).
	 * Preserves exact Archived / Deleted badges including blank-VIN visits.
	 */
	visitStatusByLineId?: ReadonlyMap<string, BookingVisitStatus>;
}

export const BookingSidebarCustomerList = ({
	searchQuery,
	sidebarGroupedBookings,
	selectedBookingId,
	setSelectedBookingId,
	activityIndex,
	visitStatusByLineId,
}: BookingSidebarCustomerListProps) => {
	const isInquiryMode =
		activityIndex !== undefined || visitStatusByLineId !== undefined;

	return (
		<div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
			<h4 className="text-[10px] font-bold text-gray-500 dark:text-gray-600 uppercase tracking-widest mb-4 sticky top-0 bg-white dark:bg-[#1c1c1e] py-2 z-10">
				{searchQuery ? "Search Results" : "Customers"}
			</h4>
			<div className="space-y-2">
				{sidebarGroupedBookings.length === 0 ? (
					<p className="text-xs text-gray-300 dark:text-gray-700 italic">
						No bookings found.
					</p>
				) : (
					sidebarGroupedBookings.map((booking) => {
						const visitStatus = visitStatusByLineId?.get(booking.id);
						const isArchived = visitStatus
							? visitStatus === "Archived"
							: visitStatusByLineId === undefined &&
								activityIndex !== undefined &&
								isBookedVehicleArchived(activityIndex, booking);
						const isDeleted = visitStatus === "Deleted";

						return (
							<button
								type="button"
								key={booking.id}
								onClick={() => setSelectedBookingId(booking.id)}
								className={cn(
									"w-full text-left p-3 rounded-lg border transition-all duration-200 group flex items-center justify-between",
									selectedBookingId === booking.id
										? "bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black dark:text-white"
										: "border-transparent hover:bg-black/[0.02] dark:hover:bg-white/[0.02] text-gray-500",
								)}
							>
								<span className="text-sm font-medium truncate">
									{/* Names are predominantly Arabic; isolate them so the adjacent
								    status tag cannot reorder the line. Only applied in inquiry
								    mode, leaving the booking flow's markup untouched. */}
									{isInquiryMode ? (
										<bdi>{booking.customerName}</bdi>
									) : (
										booking.customerName
									)}
								</span>
								{isInquiryMode ? (
									<span className="ml-2 flex items-center gap-2 shrink-0">
										{isArchived && (
											<span className="shrink-0 rounded border border-dashed border-gray-300 dark:border-gray-600 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-gray-500">
												Archived
											</span>
										)}
										{isDeleted && (
											<span className="shrink-0 rounded border border-red-500/25 bg-red-500/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-red-700 dark:text-red-300">
												Deleted
											</span>
										)}
										{searchQuery && booking.bookingDate && (
											<span className="text-[9px] font-mono text-gray-500 dark:text-gray-600">
												{safeFormatDate(booking.bookingDate, "MMM d")}
											</span>
										)}
										{!searchQuery && (
											<ChevronRight
												className={cn(
													"h-3 w-3 shrink-0 opacity-0 group-hover:opacity-100",
													selectedBookingId === booking.id && "opacity-100",
												)}
											/>
										)}
									</span>
								) : (
									<>
										{searchQuery && booking.bookingDate && (
											<span className="text-[9px] font-mono text-gray-500 dark:text-gray-600">
												{safeFormatDate(booking.bookingDate, "MMM d")}
											</span>
										)}
										{!searchQuery && (
											<ChevronRight
												className={cn(
													"h-3 w-3 opacity-0 group-hover:opacity-100",
													selectedBookingId === booking.id && "opacity-100",
												)}
											/>
										)}
									</>
								)}
							</button>
						);
					})
				)}
			</div>
		</div>
	);
};
