"use client";

import type {
	BookingVisitSearchResult,
	BookingVisitStatus,
} from "@/domain/booking/bookingInquiry";
import { cn } from "@/lib/utils";
import { safeFormatDate } from "@/utils/safeFormatDate";

export interface BookingInquirySearchResultsProps {
	/** Matching visit DTOs sorted newest first. */
	results: readonly BookingVisitSearchResult[];
	/** Currently selected visit key in the calendar, if any. */
	selectedVisitKey: string | null;
	/** Navigates the calendar and details panel to the chosen visit. */
	onSelectResult: (visitKey: string) => void;
}

const STATUS_BADGE_CLASSES: Record<BookingVisitStatus, string> = {
	Active:
		"border-renault-yellow/40 bg-renault-yellow/15 text-amber-800 dark:text-renault-yellow",
	Archived:
		"border-dashed border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400",
	Deleted: "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-300",
};

/**
 * Middle-column search results list for Booking Inquiry global visit search.
 */
export const BookingInquirySearchResults = ({
	results,
	selectedVisitKey,
	onSelectResult,
}: BookingInquirySearchResultsProps) => {
	return (
		<div className="flex-1 min-h-0 p-6 flex flex-col">
			<h4 className="shrink-0 text-[10px] font-bold text-gray-500 dark:text-gray-600 uppercase tracking-widest mb-4 py-2">
				Search Results
			</h4>
			<div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable]">
				{results.length === 0 ? (
					<output
						aria-live="polite"
						className="block text-xs text-gray-500 dark:text-gray-400 italic"
					>
						No bookings match your search.
					</output>
				) : (
					<ul className="flex flex-col gap-2">
						{results.map((result) => {
							const isSelected = selectedVisitKey === result.visitKey;
							return (
								<li key={result.visitKey}>
									<button
										type="button"
										aria-current={isSelected ? "true" : undefined}
										onClick={() => onSelectResult(result.visitKey)}
										className={cn(
											"w-full text-left p-3 rounded-lg border transition-all duration-200 flex flex-col gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
											isSelected
												? "bg-renault-yellow/10 border-renault-yellow ring-1 ring-renault-yellow text-black dark:text-white"
												: "border-black/5 dark:border-white/5 hover:border-black/15 dark:hover:border-white/15 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] text-gray-700 dark:text-gray-300",
										)}
									>
										<div className="flex items-center justify-between gap-2 min-w-0">
											<span className="text-sm font-medium truncate">
												<bdi>{result.customerName || "—"}</bdi>
											</span>
											<span
												className={cn(
													"shrink-0 rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider",
													STATUS_BADGE_CLASSES[result.status],
												)}
											>
												{result.status}
											</span>
										</div>
										<div className="flex items-center justify-between gap-2 text-[10px] font-mono text-gray-500 dark:text-gray-400">
											<span className="truncate">{result.vin || "—"}</span>
											<span className="shrink-0">
												{safeFormatDate(result.bookingDate, "MMM d, yyyy")}
											</span>
										</div>
									</button>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</div>
	);
};
