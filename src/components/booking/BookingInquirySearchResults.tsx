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
		"border-dashed border-gray-400 dark:border-gray-500 text-muted-foreground",
	Deleted: "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-300",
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
			<h3 className="shrink-0 text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-4 py-2">
				Search Results
			</h3>
			<div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable]">
				{results.length === 0 ? (
					<output
						aria-live="polite"
						className="block text-xs text-muted-foreground italic"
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
												? "bg-renault-yellow/10 border-renault-yellow ring-1 ring-renault-yellow text-foreground"
												: "border-black/10 dark:border-white/10 hover:border-black/20 dark:hover:border-white/20 hover:bg-black/[0.03] dark:hover:bg-white/[0.03] text-foreground/90 hover:text-foreground",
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
										<div className="flex items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground">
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
