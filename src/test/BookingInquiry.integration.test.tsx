import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingCalendarGrid } from "@/components/booking/BookingCalendarGrid";
import { BookingSidebarCustomerList } from "@/components/booking/BookingSidebarCustomerList";
import { BookingInquiryModal } from "@/components/shared/BookingInquiryModal";
import { EMPTY_BOOKING_ACTIVITY_INDEX } from "@/domain/booking/bookingInquiry";
import type { DeletedBookingHistoryRow } from "@/hooks/queries/useDeletedBookingHistoryQuery";
import type { PendingRow } from "@/types";

/**
 * Integration seam for the Booking Inquiry.
 *
 * Everything below is real — the calendar hook, the activity index, the calendar grid and
 * the customer list. Only the data queries are mocked, keyed by the source they are asked
 * for. This is the only seam that covers the chain the feature actually depends on: which
 * query a line came from, through classification, to what is rendered.
 */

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
const LOADING: QueryState = {
	isLoading: true,
	isError: false,
	isSuccess: false,
};
/** Neither loading nor errored, but not successful either — e.g. paused offline. */
const PAUSED: QueryState = {
	isLoading: false,
	isError: false,
	isSuccess: false,
};

// Status is per stage, not shared. A single shared status object cannot express a
// mixed state, so a test claiming "archive succeeds while booking fails" would
// silently fail both instead.
const queryMocks = vi.hoisted(() => ({
	rowsByStage: {} as Record<string, PendingRow[]>,
	stateByStage: {} as Record<
		string,
		{ isLoading: boolean; isError: boolean; isSuccess: boolean }
	>,
	refetch: vi.fn(),
	refetchByStage: {
		booking: vi.fn(),
		archive: vi.fn(),
		deleted: vi.fn(),
	},
}));

vi.mock("@/hooks/queries/useOrdersQuery", () => ({
	useOrdersQuery: (stage: string) => {
		const state = queryMocks.stateByStage[stage] ?? {
			isLoading: false,
			isError: false,
			isSuccess: true,
		};
		return {
			data: queryMocks.rowsByStage[stage] ?? [],
			isLoading: state.isLoading,
			isError: state.isError,
			isSuccess: state.isSuccess,
			refetch: () => {
				queryMocks.refetch();
				if (stage === "booking") return queryMocks.refetchByStage.booking();
				if (stage === "archive") return queryMocks.refetchByStage.archive();
				return undefined;
			},
		};
	},
}));

vi.mock("@/hooks/queries/useDeletedBookingHistoryQuery", () => ({
	useDeletedBookingHistoryQuery: () => ({
		...(queryMocks.stateByStage.deleted ?? LOADED),
		data: queryMocks.rowsByStage.deleted,
		refetch: () => {
			queryMocks.refetch();
			return queryMocks.refetchByStage.deleted();
		},
	}),
}));

const setStages = (
	booking: QueryState,
	archive: QueryState,
	deleted: QueryState = LOADED,
) => {
	queryMocks.stateByStage = { booking, archive, deleted };
};

const row = (
	over: Partial<PendingRow> & { id: string; vin: string; bookingDate: string },
): PendingRow =>
	({
		customerName: `Customer ${over.vin}`,
		description: "A part",
		...over,
	}) as PendingRow;

const deletedRow = (
	over: Partial<DeletedBookingHistoryRow> & {
		id: string;
		originalRecordId: string;
		vin: string;
		bookingDate: string;
	},
): DeletedBookingHistoryRow =>
	({
		customerName: `Customer ${over.vin}`,
		description: "A deleted part",
		...over,
	}) as DeletedBookingHistoryRow;

const renderInquiry = (onOpenChange = vi.fn()) =>
	render(<BookingInquiryModal open={true} onOpenChange={onOpenChange} />);

/** The 16th is "today" in every test below. */
const dayCell = (label: RegExp) => screen.getByLabelText(label);

describe("Booking Inquiry (integration)", () => {
	beforeEach(() => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		vi.setSystemTime(new Date(2026, 8, 16, 9, 0, 0));
		Object.defineProperty(window, "matchMedia", {
			writable: true,
			configurable: true,
			value: vi.fn().mockImplementation((query: string) => ({
				matches: false,
				media: query,
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			})),
		});
		queryMocks.rowsByStage = {};
		setStages(LOADED, LOADED);
		vi.clearAllMocks();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("retains deleted visit details and marks only its original history date", () => {
		queryMocks.rowsByStage = {
			booking: [
				row({
					id: "rebooked",
					vin: "VIN1",
					bookingDate: "2026-09-16",
					description: "New part",
				}),
			],
			deleted: [
				row({
					id: "deleted1",
					vin: "VIN1",
					bookingDate: "2026-09-10",
					model: "Austral",
					description: "Original part one",
				}),
				row({
					id: "deleted2",
					vin: "VIN1",
					bookingDate: "2026-09-10",
					description: "Original part two",
				}),
			],
		};

		renderInquiry();

		expect(screen.getByRole("button", { name: "Sep 16, 2026" })).toBeVisible();
		const deletedVisit = screen.getByRole("button", {
			name: "Sep 10, 2026 Deleted",
		});
		fireEvent.click(deletedVisit);
		expect(screen.getByText("[Austral]")).toBeVisible();
		expect(screen.getByText("Original part one")).toBeVisible();
		expect(screen.getByText("Original part two")).toBeVisible();
		expect(screen.queryByText("New part")).not.toBeInTheDocument();
	});

	describe("classification by source query", () => {
		it("marks a day holding a booking-stage line as active", () => {
			queryMocks.rowsByStage = {
				booking: [row({ id: "b1", vin: "VIN1", bookingDate: "2026-09-16" })],
				archive: [],
			};

			renderInquiry();

			const badge = within(dayCell(/16 September 2026/)).getByText("1");
			expect(badge.className).toContain("bg-renault-yellow");
			expect(badge.className).not.toContain("border-dashed");
		});

		it("marks a day holding only archive-stage lines as archived", () => {
			queryMocks.rowsByStage = {
				booking: [],
				archive: [row({ id: "a1", vin: "VIN2", bookingDate: "2026-09-16" })],
			};

			renderInquiry();

			const badge = within(dayCell(/16 September 2026/)).getByText("1");
			expect(badge.className).toContain("border-dashed");
			expect(badge.className).not.toContain("bg-renault-yellow");
		});

		it("marks a mixed day active when one line of the VIN is still in booking", () => {
			// Same VIN, same date, one line archived and one still active. The
			// deduplicated representative could be either, so the day must be judged
			// across all lines.
			queryMocks.rowsByStage = {
				booking: [row({ id: "b1", vin: "VIN3", bookingDate: "2026-09-16" })],
				archive: [row({ id: "a1", vin: "VIN3", bookingDate: "2026-09-16" })],
			};

			renderInquiry();

			const badge = within(dayCell(/16 September 2026/)).getByText("1");
			expect(badge.className).toContain("bg-renault-yellow");
		});

		it("counts Booked Vehicles, not parts", () => {
			queryMocks.rowsByStage = {
				booking: [
					row({ id: "b1", vin: "VIN4", bookingDate: "2026-09-16" }),
					row({ id: "b2", vin: "VIN4", bookingDate: "2026-09-16" }),
					row({ id: "b3", vin: "VIN5", bookingDate: "2026-09-16" }),
				],
				archive: [],
			};

			renderInquiry();

			expect(
				within(dayCell(/16 September 2026/)).getByText("2"),
			).toBeInTheDocument();
		});

		it("keeps an Active Booking whose date has passed marked active", () => {
			// 10 September is in the past relative to the 16th, but the line is still
			// in the booking stage: overdue work, not finished work.
			queryMocks.rowsByStage = {
				booking: [row({ id: "b1", vin: "VIN6", bookingDate: "2026-09-10" })],
				archive: [],
			};

			renderInquiry();

			const badge = within(dayCell(/10 September 2026/)).getByText("1");
			expect(badge.className).toContain("bg-renault-yellow");
		});
	});

	describe("the customer list", () => {
		it("tags an archived vehicle", () => {
			queryMocks.rowsByStage = {
				booking: [],
				archive: [row({ id: "a1", vin: "VIN7", bookingDate: "2026-09-16" })],
			};

			renderInquiry();

			expect(screen.getByText("Archived")).toBeInTheDocument();
		});

		it("does not tag an active vehicle", () => {
			queryMocks.rowsByStage = {
				booking: [row({ id: "b1", vin: "VIN8", bookingDate: "2026-09-16" })],
				archive: [],
			};

			renderInquiry();

			expect(screen.queryByText("Archived")).not.toBeInTheDocument();
		});
	});

	describe("navigation", () => {
		it("does not move the selected day when a customer is selected", () => {
			// VIN9 is booked on the 16th and again on the 20th. Selecting it must not
			// throw the calendar forward to the 20th — the whole point of a date-first
			// inquiry is that the chosen day stays chosen.
			queryMocks.rowsByStage = {
				booking: [row({ id: "b2", vin: "VIN9", bookingDate: "2026-09-20" })],
				archive: [row({ id: "a1", vin: "VIN9", bookingDate: "2026-09-16" })],
			};

			renderInquiry();

			// The name also appears in the details panel; target the list entry.
			fireEvent.click(screen.getByText(/Customer VIN9/, { selector: "bdi" }));

			expect(dayCell(/16 September 2026/)).toHaveAttribute(
				"aria-current",
				"date",
			);
			expect(dayCell(/20 September 2026/)).not.toHaveAttribute("aria-current");
		});

		it("keeps the same vehicle selected after clicking its own Booking History date", () => {
			// VIN20 is booked on the 10th (alone) and the 20th (alongside VIN21).
			// VIN21's row is listed first, so the naive fallback to index 0 on the
			// rebuilt day would silently select VIN21 instead of the vehicle whose
			// history the user actually clicked.
			queryMocks.rowsByStage = {
				booking: [
					row({ id: "b-vin21", vin: "VIN21", bookingDate: "2026-09-20" }),
					row({ id: "b-vin20", vin: "VIN20", bookingDate: "2026-09-20" }),
				],
				archive: [
					row({ id: "a-vin20", vin: "VIN20", bookingDate: "2026-09-10" }),
				],
			};

			renderInquiry();

			// Select VIN20 via the day it is alone on.
			fireEvent.click(dayCell(/10 September 2026/));
			expect(
				screen.getByText(/Customer VIN20/, { selector: "h2" }),
			).toBeInTheDocument();

			// Click VIN20's own Booking History entry for the 20th — a day it shares
			// with VIN21, who was inserted first.
			fireEvent.click(screen.getByText(/Sep 20, 2026/));

			expect(
				screen.getByText(/Customer VIN20/, { selector: "h2" }),
			).toBeInTheDocument();
			expect(
				screen.queryByText(/Customer VIN21/, { selector: "h2" }),
			).not.toBeInTheDocument();
		});
	});

	describe("a day with nothing booked", () => {
		it("says so plainly rather than looking broken", () => {
			// The most common state the modal opens into: most days have no bookings.
			queryMocks.rowsByStage = {
				booking: [row({ id: "b1", vin: "VIN11", bookingDate: "2026-09-20" })],
				archive: [],
			};

			renderInquiry();

			expect(screen.getByText(/no bookings found/i)).toBeInTheDocument();
			expect(screen.getByText(/select a customer/i)).toBeInTheDocument();
			// The 16th carries no badge; the 20th still does.
			expect(
				within(dayCell(/16 September 2026/)).queryByText("1"),
			).not.toBeInTheDocument();
			expect(
				within(dayCell(/20 September 2026/)).getByText("1"),
			).toBeInTheDocument();
		});
	});

	describe("the booking flow is unaffected when inquiry props are omitted", () => {
		const bookingFlowList = (extra: Record<string, unknown> = {}) =>
			render(
				<BookingSidebarCustomerList
					searchQuery=""
					sidebarGroupedBookings={[
						row({ id: "x1", vin: "VIN12", bookingDate: "2026-09-16" }),
					]}
					selectedBookingId={null}
					setSelectedBookingId={vi.fn()}
					{...extra}
				/>,
			);

		it("renders no Archived tag", () => {
			bookingFlowList();

			expect(screen.queryByText("Archived")).not.toBeInTheDocument();
		});

		it("renders the customer name without bidi isolation", () => {
			// Inquiry wraps names in <bdi> so the adjacent Archived tag cannot reorder
			// the line. With the props omitted that markup must not appear.
			const { container } = bookingFlowList();

			expect(container.querySelector("bdi")).toBeNull();
			expect(screen.getByText("Customer VIN12")).toBeInTheDocument();
		});

		it("adds the isolation only once inquiry props are supplied", () => {
			const { container } = bookingFlowList({
				activityIndex: EMPTY_BOOKING_ACTIVITY_INDEX,
			});

			expect(container.querySelector("bdi")).not.toBeNull();
		});

		it("keeps calendar day markup unchanged", () => {
			render(
				<BookingCalendarGrid
					currentMonth={new Date(2026, 8, 16)}
					selectedDate={new Date(2026, 8, 16)}
					onMonthChange={vi.fn()}
					onDateSelect={vi.fn()}
					bookingsByDateMap={{
						"2026-09-16": [
							row({ id: "x2", vin: "VIN13", bookingDate: "2026-09-16" }),
						],
					}}
					searchQuery=""
					searchMatchDates={new Set<string>()}
					activeCustomerDateSet={new Set<string>()}
				/>,
			);

			const badge = screen.getByText("1", {
				selector: ".bg-renault-yellow",
			});
			const day = badge.parentElement;
			if (!day)
				throw new Error("The booking badge must be inside its day button");

			expect(day).not.toHaveAttribute("aria-label");
			expect(day).not.toHaveAttribute("aria-current");
			expect(badge.className).toContain("bg-renault-yellow");
			expect(badge.className).not.toContain("border-dashed");
		});
	});

	describe("incomplete data", () => {
		/** An archived vehicle that would be tagged if classification were trusted. */
		const archivedOnly = () => {
			queryMocks.rowsByStage = {
				booking: [],
				archive: [row({ id: "a1", vin: "VIN10", bookingDate: "2026-09-16" })],
			};
		};

		it("refuses to classify anything while loading", () => {
			archivedOnly();
			setStages(LOADING, LOADED);

			renderInquiry();

			expect(screen.getByText(/loading bookings/i)).toBeInTheDocument();
			expect(screen.queryByText("Archived")).not.toBeInTheDocument();
		});

		it("refuses to mark anything archived when the booking query alone fails", () => {
			// The genuinely mixed case: archive succeeded and holds rows, booking
			// failed. Absent the completeness gate, every vehicle would be classified
			// as finished work purely because the active set could not be fetched.
			archivedOnly();
			setStages(FAILED, LOADED);

			renderInquiry();

			expect(screen.getByText(/incomplete data/i)).toBeInTheDocument();
			expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
			expect(screen.queryByText("Archived")).not.toBeInTheDocument();
		});

		it("refuses to mark anything archived when the booking query is merely unsuccessful", () => {
			// Neither loading nor errored, but not successful — a query paused while
			// offline. This is the state that fell through the old "not loading and
			// not errored" gate and rendered every booked day as archived.
			archivedOnly();
			setStages(PAUSED, LOADED);

			renderInquiry();

			expect(screen.getByText(/incomplete data/i)).toBeInTheDocument();
			expect(screen.getByText(/has not finished loading/i)).toBeInTheDocument();
			expect(screen.queryByText("Archived")).not.toBeInTheDocument();
		});

		it("refuses to classify when the archive query alone fails", () => {
			queryMocks.rowsByStage = {
				booking: [row({ id: "b1", vin: "VIN11", bookingDate: "2026-09-16" })],
				archive: [],
			};
			setStages(LOADED, FAILED);

			renderInquiry();

			expect(screen.getByText(/incomplete data/i)).toBeInTheDocument();
		});

		it("offers a retry that refetches", () => {
			setStages(FAILED, LOADED);

			renderInquiry();
			fireEvent.click(screen.getByRole("button", { name: /retry/i }));

			expect(queryMocks.refetch).toHaveBeenCalled();
		});

		it("retries a query that is unsuccessful without having errored", () => {
			setStages(PAUSED, LOADED);

			renderInquiry();
			fireEvent.click(screen.getByRole("button", { name: /retry/i }));

			expect(queryMocks.refetch).toHaveBeenCalled();
		});
	});

	describe("global visit search", () => {
		it("does not auto-focus the search input on open and focuses it only when clicked", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "today-1",
						vin: "VINTODAY",
						bookingDate: "2026-09-16",
						customerName: "Today Customer",
						description: "Today bumper",
					}),
				],
			};

			renderInquiry();

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			expect(searchInput).not.toHaveFocus();

			await user.click(searchInput);
			expect(searchInput).toHaveFocus();
		});

		it("searches partial name and VIN without moving current date or details until selected, then opens November 16, 2023", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "today-1",
						vin: "VINTODAY",
						bookingDate: "2026-09-16",
						customerName: "Today Customer",
						description: "Today bumper",
					}),
				],
				archive: [
					row({
						id: "nov-2023",
						vin: "VF1RFA001122",
						bookingDate: "2023-11-16T00:00:00Z",
						customerName: "أَحـمد المنصور",
						model: "Koleos",
						description: "November 2023 compressor",
					}),
				],
			};

			renderInquiry();

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			expect(searchInput).toHaveAttribute("placeholder", "Search");
			expect(searchInput).toHaveAccessibleDescription(
				"Search across all dates",
			);

			// Partial Arabic name search leaves current date and details untouched
			await user.type(searchInput, "احمد");
			expect(
				screen.getByRole("heading", { name: /search results/i }),
			).toBeInTheDocument();
			expect(dayCell(/16 September 2026/)).toHaveAttribute(
				"aria-current",
				"date",
			);
			expect(
				screen.getByRole("heading", { name: "Today Customer" }),
			).toBeInTheDocument();
			expect(screen.getByText("Today bumper")).toBeInTheDocument();

			// VIN substring search also finds the Nov 2023 visit without navigating yet
			await user.clear(searchInput);
			await user.type(searchInput, "rfa0011");
			expect(dayCell(/16 September 2026/)).toHaveAttribute(
				"aria-current",
				"date",
			);
			expect(screen.getByText("Today bumper")).toBeInTheDocument();

			const novResult = screen.getByRole("button", {
				name: /أَحـمد المنصور.*Nov 16, 2023/i,
			});
			expect(within(novResult).getByText("Archived")).toBeInTheDocument();
			expect(within(novResult).getByText("VF1RFA001122")).toBeInTheDocument();

			// Selecting the result navigates to November 16, 2023 and displays its part details
			await user.click(novResult);
			expect(
				screen.getByRole("heading", { name: /^November 2023$/i }),
			).toBeInTheDocument();
			expect(dayCell(/16 November 2023/)).toHaveAttribute(
				"aria-current",
				"date",
			);
			expect(novResult).toHaveAttribute("aria-current", "true");
			expect(novResult.className).toContain("renault-yellow");
			expect(
				screen.getByRole("heading", { name: "أَحـمد المنصور" }),
			).toBeInTheDocument();
			expect(screen.getByText("November 2023 compressor")).toBeInTheDocument();
		});

		it("displays deleted-only blank-VIN visit with Deleted label, em dash, and both part details", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				deleted: [
					deletedRow({
						id: "del-1:0",
						originalRecordId: "del-1",
						vin: "",
						bookingDate: "2024-03-12",
						customerName: "Walk-in Nadia",
						model: "Megane",
						description: "Deleted front pad",
					}),
					deletedRow({
						id: "del-1:1",
						originalRecordId: "del-1",
						vin: "",
						bookingDate: "2024-03-12",
						customerName: "Walk-in Nadia",
						model: "Megane",
						description: "Deleted rear disc",
					}),
				],
			};

			renderInquiry();

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			await user.type(searchInput, "nadia");

			const resultButton = screen.getByRole("button", {
				name: /Walk-in Nadia/i,
			});
			expect(within(resultButton).getByText("Deleted")).toBeInTheDocument();
			expect(within(resultButton).getByText("—")).toBeInTheDocument();
			expect(
				within(resultButton).getByText("Mar 12, 2024"),
			).toBeInTheDocument();

			await user.click(resultButton);
			expect(
				screen.getByRole("heading", { name: "Walk-in Nadia" }),
			).toBeInTheDocument();
			expect(screen.getByText("Deleted front pad")).toBeInTheDocument();
			expect(screen.getByText("Deleted rear disc")).toBeInTheDocument();
		});

		it("clears via keyboard, returning focus to input, switching heading to Customers, and retaining the selected visit", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			const onOpenChange = vi.fn();
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "today-1",
						vin: "VINTODAY",
						bookingDate: "2026-09-16",
						customerName: "Today Visit",
					}),
				],
				archive: [
					row({
						id: "old-1",
						vin: "VINOLD99",
						bookingDate: "2023-11-16",
						customerName: "Historical Visit",
						description: "Historical alternator",
					}),
				],
			};

			renderInquiry(onOpenChange);

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			await user.type(searchInput, "historical");
			await user.click(
				screen.getByRole("button", { name: /Historical Visit/i }),
			);

			expect(
				screen.getByRole("heading", { name: "Historical Visit" }),
			).toBeInTheDocument();

			const clearButton = screen.getByRole("button", {
				name: "Clear booking search",
			});
			clearButton.focus();
			await user.keyboard("{Enter}");

			expect(searchInput).toHaveValue("");
			expect(searchInput).toHaveFocus();
			expect(
				screen.getByRole("heading", { name: /customers/i }),
			).toBeInTheDocument();
			expect(dayCell(/16 November 2023/)).toHaveAttribute(
				"aria-current",
				"date",
			);
			expect(
				screen.getByRole("heading", { name: "Historical Visit" }),
			).toBeInTheDocument();
			expect(screen.getByText("Historical alternator")).toBeInTheDocument();

			// Escape on non-empty search clears the query, keeps focus, and does NOT close the Radix dialog
			await user.type(searchInput, "today");
			expect(
				screen.getByRole("heading", { name: /search results/i }),
			).toBeInTheDocument();
			await user.keyboard("{Escape}");
			expect(searchInput).toHaveValue("");
			expect(searchInput).toHaveFocus();
			expect(
				screen.getByRole("heading", { name: /customers/i }),
			).toBeInTheDocument();
			expect(onOpenChange).not.toHaveBeenCalledWith(false);

			// Escape when search is already empty closes the dialog normally
			await user.keyboard("{Escape}");
			expect(onOpenChange).toHaveBeenCalledWith(false);
		});

		it("supports manual day clicks, month arrows, Booking History links, and whitespace reset while searching", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "b-16",
						vin: "VINMATCH",
						bookingDate: "2026-09-16",
						customerName: "Matching Customer",
						description: "Sep 16 part",
					}),
					row({
						id: "b-20",
						vin: "VINOTHER",
						bookingDate: "2026-09-20",
						customerName: "Day Twenty Regular",
						description: "Sep 20 part",
					}),
				],
				archive: [
					row({
						id: "a-hist",
						vin: "VINMATCH",
						bookingDate: "2026-08-05",
						customerName: "Matching Customer",
						description: "Aug 5 part",
					}),
				],
			};

			renderInquiry();

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			await user.type(searchInput, "matching");

			// Clicking a faded non-matching day selects that date (no pointer-events-none in Inquiry)
			const nonMatchingDay = dayCell(/20 September 2026/);
			expect(nonMatchingDay.className).toContain("opacity-20");
			expect(nonMatchingDay.className).not.toContain("pointer-events-none");
			await user.click(nonMatchingDay);
			expect(dayCell(/20 September 2026/)).toHaveAttribute(
				"aria-current",
				"date",
			);

			// Clearing reveals that newly selected day's regular customers
			await user.click(
				screen.getByRole("button", { name: "Clear booking search" }),
			);
			expect(
				screen.getByRole("heading", { name: /customers/i }),
			).toBeInTheDocument();
			expect(
				screen.getByText("Day Twenty Regular", { selector: "bdi" }),
			).toBeInTheDocument();

			// Month arrows and Booking History link remain usable while searching
			await user.type(searchInput, "matching");
			await user.click(screen.getByRole("button", { name: /previous month/i }));
			expect(screen.getByText(/August 2026/i)).toBeInTheDocument();
			await user.click(screen.getByRole("button", { name: /next month/i }));
			expect(screen.getByText(/September 2026/i)).toBeInTheDocument();

			await user.click(
				screen.getByRole("button", {
					name: /Matching Customer.*Sep 16, 2026/i,
				}),
			);
			await user.click(screen.getByRole("button", { name: "Aug 5, 2026" }));
			expect(screen.getByText(/August 2026/i)).toBeInTheDocument();
			expect(dayCell(/^5 August 2026/)).toHaveAttribute("aria-current", "date");
			expect(screen.getByText("Aug 5 part")).toBeInTheDocument();

			// Whitespace-only input restores ordinary day styles and Customers list
			await user.clear(searchInput);
			await user.type(searchInput, "   ");
			expect(
				screen.getByRole("heading", { name: /customers/i }),
			).toBeInTheDocument();
			expect(dayCell(/10 August 2026/).className).not.toContain("opacity-20");
		});

		it("announces unmatched queries politely", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "b-1",
						vin: "VIN1",
						bookingDate: "2026-09-16",
						customerName: "Layla",
					}),
				],
			};

			renderInquiry();

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			await user.type(searchInput, "nonexistent-xyz");

			const statusRegion = screen.getByRole("status");
			expect(statusRegion).toHaveAttribute("aria-live", "polite");
			expect(statusRegion).toHaveTextContent("No bookings match your search.");
		});

		it("disables search and hides partial results when deleted history fails or is paused, then recovers on Retry", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "b-1",
						vin: "VINACTIVE",
						bookingDate: "2026-09-16",
						customerName: "Active Only",
					}),
				],
				deleted: [
					deletedRow({
						id: "del-rec:0",
						originalRecordId: "del-rec",
						vin: "VINDEL99",
						bookingDate: "2022-05-10",
						customerName: "Recovered Deleted Visit",
						description: "Recovered gasket",
					}),
				],
			};

			// Loading state disables search
			setStages(LOADING, LOADED, LOADED);
			const { rerender } = renderInquiry();
			expect(
				screen.getByRole("searchbox", {
					name: /search bookings by customer name or vin/i,
				}),
			).toBeDisabled();
			expect(
				screen.queryByRole("heading", { name: /search results/i }),
			).not.toBeInTheDocument();

			// Deleted history failure disables search, hides partial results, and retries only deleted source
			setStages(LOADED, LOADED, FAILED);
			rerender(<BookingInquiryModal open={true} onOpenChange={vi.fn()} />);

			expect(
				screen.getByRole("searchbox", {
					name: /search bookings by customer name or vin/i,
				}),
			).toBeDisabled();
			expect(
				screen.queryByRole("heading", { name: /search results/i }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: /Active Only/i }),
			).not.toBeInTheDocument();
			expect(screen.getByText("Unavailable")).toBeInTheDocument();
			expect(screen.getByText(/incomplete data/i)).toBeInTheDocument();

			await user.click(screen.getByRole("button", { name: /retry/i }));
			expect(queryMocks.refetchByStage.deleted).toHaveBeenCalledTimes(1);
			expect(queryMocks.refetchByStage.booking).not.toHaveBeenCalled();
			expect(queryMocks.refetchByStage.archive).not.toHaveBeenCalled();

			// Paused deleted history also blocks search and hides partial results
			setStages(LOADED, LOADED, PAUSED);
			rerender(<BookingInquiryModal open={true} onOpenChange={vi.fn()} />);
			expect(
				screen.getByRole("searchbox", {
					name: /search bookings by customer name or vin/i,
				}),
			).toBeDisabled();
			expect(screen.getByText(/has not finished loading/i)).toBeInTheDocument();

			// After recovery, search is enabled and preserved deleted visit is searchable
			setStages(LOADED, LOADED, LOADED);
			rerender(<BookingInquiryModal open={true} onOpenChange={vi.fn()} />);

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			expect(searchInput).toBeEnabled();
			await user.type(searchInput, "recovered deleted");

			const recoveredResult = screen.getByRole("button", {
				name: /Recovered Deleted Visit/i,
			});
			await user.click(recoveredResult);
			expect(screen.getByText("Recovered gasket")).toBeInTheDocument();
		});

		it("keeps the selected visit visible across a data refresh that changes its representative line ID", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "other-first-2023",
						vin: "VINOTHER",
						bookingDate: "2023-11-16",
						customerName: "First Day Customer",
						description: "Other customer part",
					}),
					row({
						id: "target-active",
						vin: "VINTARGET",
						bookingDate: "2023-11-16",
						customerName: "Target Refresh Customer",
						description: "Active line part",
					}),
				],
				archive: [
					row({
						id: "target-archived",
						vin: "VINTARGET",
						bookingDate: "2023-11-16",
						customerName: "Target Refresh Customer",
						description: "Remaining archived part",
					}),
				],
			};

			const { rerender } = renderInquiry();

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			await user.type(searchInput, "Target Refresh");
			await user.click(
				screen.getByRole("button", { name: /Target Refresh Customer/i }),
			);

			expect(
				screen.getByRole("heading", { name: "Target Refresh Customer" }),
			).toBeInTheDocument();
			expect(screen.getByText("Active line part")).toBeInTheDocument();
			expect(screen.getByText("Remaining archived part")).toBeInTheDocument();

			// Refresh removes the active line while the archived line for the same visit stays.
			queryMocks.rowsByStage = {
				...queryMocks.rowsByStage,
				booking: [queryMocks.rowsByStage.booking[0]],
			};
			rerender(<BookingInquiryModal open={true} onOpenChange={vi.fn()} />);

			expect(
				screen.getByRole("heading", { name: "Target Refresh Customer" }),
			).toBeInTheDocument();
			expect(screen.getByText("Remaining archived part")).toBeInTheDocument();
			expect(screen.queryByText("Other customer part")).not.toBeInTheDocument();
		});

		it("shows all saved parts when opening a multi-part booking or archive result", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "multi-b",
						vin: "VINMULTIBOOK",
						bookingDate: "2026-09-16",
						customerName: "Multi Booking Customer",
						partNumber: "PN-B1",
						description: "Booking Part One",
						parts: [
							{
								id: "pb1",
								partNumber: "PN-B1",
								description: "Booking Part One",
								quantity: 1,
							},
							{
								id: "pb2",
								partNumber: "PN-B2",
								description: "Booking Part Two",
								quantity: 2,
							},
						],
					}),
				],
				archive: [
					row({
						id: "multi-a",
						vin: "VINMULTIARCH",
						bookingDate: "2024-04-10",
						customerName: "Multi Archive Customer",
						partNumber: "PN-A1",
						description: "Archive Part One",
						parts: [
							{
								id: "pa1",
								partNumber: "PN-A1",
								description: "Archive Part One",
								quantity: 1,
							},
							{
								id: "pa2",
								partNumber: "PN-A2",
								description: "Archive Part Two",
								quantity: 1,
							},
						],
					}),
				],
			};

			renderInquiry();

			// Auto-selected booking shows both parts
			expect(screen.getByText("Booking Part One")).toBeInTheDocument();
			expect(screen.getByText("Booking Part Two")).toBeInTheDocument();

			// Selecting multi-part archive search result shows all saved parts
			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			await user.type(searchInput, "Multi Archive");
			await user.click(
				screen.getByRole("button", { name: /Multi Archive Customer/i }),
			);

			expect(screen.getByText("Archive Part One")).toBeInTheDocument();
			expect(screen.getByText("Archive Part Two")).toBeInTheDocument();
		});

		it("scrolls the details panel into view on narrow screens only on explicit selection, not on open", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			const scrollIntoViewMock = vi.fn();
			const originalScrollIntoView = Element.prototype.scrollIntoView;
			Element.prototype.scrollIntoView = scrollIntoViewMock;

			const originalRaf = window.requestAnimationFrame;
			window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
				cb(0);
				return 0;
			}) as typeof window.requestAnimationFrame;

			Object.defineProperty(window, "matchMedia", {
				writable: true,
				configurable: true,
				value: vi.fn().mockImplementation((query: string) => ({
					matches: query === "(max-width: 1023px)",
					media: query,
					onchange: null,
					addListener: vi.fn(),
					removeListener: vi.fn(),
					addEventListener: vi.fn(),
					removeEventListener: vi.fn(),
					dispatchEvent: vi.fn(),
				})),
			});

			try {
				queryMocks.rowsByStage = {
					booking: [
						row({
							id: "today-1",
							vin: "VINTODAY",
							bookingDate: "2026-09-16",
							customerName: "Today Auto Selected",
						}),
					],
					archive: [
						row({
							id: "arch-scroll",
							vin: "VINSCROLL",
							bookingDate: "2024-02-14",
							customerName: "Narrow Screen Match",
						}),
					],
				};

				renderInquiry();

				// Opening the modal + auto-selecting today's customer must NOT auto-scroll
				expect(scrollIntoViewMock).not.toHaveBeenCalled();

				const searchInput = screen.getByRole("searchbox", {
					name: /search bookings by customer name or vin/i,
				});
				await user.type(searchInput, "Narrow Screen");
				await user.click(
					screen.getByRole("button", { name: /Narrow Screen Match/i }),
				);

				expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
				expect(scrollIntoViewMock).toHaveBeenCalledWith({
					behavior: "smooth",
					block: "start",
				});
				const scrolledElement = scrollIntoViewMock.mock.instances[0];
				expect(scrolledElement).toBeInstanceOf(HTMLElement);
				expect(
					within(scrolledElement as HTMLElement).getByRole("heading", {
						name: "Narrow Screen Match",
					}),
				).toBeInTheDocument();
			} finally {
				Element.prototype.scrollIntoView = originalScrollIntoView;
				window.requestAnimationFrame = originalRaf;
			}
		});

		it("preserves Archived and Deleted badges in Customers list after clearing search, including blank-VIN mixed days", async () => {
			const user = userEvent.setup({
				advanceTimers: vi.advanceTimersByTime,
			});
			queryMocks.rowsByStage = {
				booking: [
					row({
						id: "blank-active",
						vin: "",
						bookingDate: "2024-07-20",
						customerName: "Blank VIN Active",
					}),
				],
				archive: [
					row({
						id: "blank-archived",
						vin: "",
						bookingDate: "2024-07-20",
						customerName: "Blank VIN Archived",
					}),
				],
				deleted: [
					deletedRow({
						id: "blank-deleted:0",
						originalRecordId: "blank-deleted",
						vin: "",
						bookingDate: "2024-07-20",
						customerName: "Blank VIN Deleted",
					}),
				],
			};

			renderInquiry();

			const searchInput = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			await user.type(searchInput, "Blank VIN Archived");
			await user.click(
				screen.getByRole("button", { name: /Blank VIN Archived/i }),
			);

			// Clear search to return to the Customers list for 2024-07-20
			await user.clear(searchInput);
			expect(
				screen.getByRole("heading", { name: /customers/i }),
			).toBeInTheDocument();

			const activeButton = screen.getByRole("button", {
				name: /Blank VIN Active/i,
			});
			const archivedButton = screen.getByRole("button", {
				name: /Blank VIN Archived/i,
			});
			const deletedButton = screen.getByRole("button", {
				name: /Blank VIN Deleted/i,
			});

			expect(within(activeButton).queryByText("Archived")).toBeNull();
			expect(within(activeButton).queryByText("Deleted")).toBeNull();
			expect(within(archivedButton).getByText("Archived")).toBeInTheDocument();
			expect(within(deletedButton).getByText("Deleted")).toBeInTheDocument();
		});
	});
});
