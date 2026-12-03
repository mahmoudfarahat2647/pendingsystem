import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BookingInquiryModal } from "@/components/shared/BookingInquiryModal";
import {
	type BookingVisitSearchResult,
	type BookingVisitStatus,
	EMPTY_BOOKING_ACTIVITY_INDEX,
} from "@/domain/booking/bookingInquiry";
import type { PendingRow } from "@/types";

const inquiryMocks = vi.hoisted(() => ({
	calendarState: {
		currentMonth: new Date(2026, 8, 17),
		setCurrentMonth: vi.fn(),
		selectedDate: new Date(2026, 8, 17),
		bookingNote: "",
		setBookingNote: vi.fn(),
		preBookingStatus: "",
		setPreBookingStatus: vi.fn(),
		searchQuery: "",
		setSearchQuery: vi.fn(),
		effectiveSearchQuery: "",
		selectedBookingId: null as string | null,
		setSelectedBookingId: vi.fn(),
		selectedVisitKey: null as string | null,
		inquiryVisitStatusByLineId: new Map<string, BookingVisitStatus>(),
		searchResults: [] as BookingVisitSearchResult[],
		searchMatchDates: new Set<string>(),
		bookingsByDateMap: {} as Record<string, PendingRow[]>,
		bookingActivityIndex: {
			activeDates: new Set<string>(),
			activeVehicles: new Set<string>(),
		},
		sidebarGroupedBookings: [] as PendingRow[],
		activeBookingRep: undefined as PendingRow | undefined,
		activeCustomerBookings: [] as PendingRow[],
		consolidatedNotes: [] as string[],
		activeCustomerHistoryDates: [] as string[],
		deletedCustomerHistoryDates: new Set<string>(),
		handleDateSelect: vi.fn(),
		handleSelectSearchResult: vi.fn(),
		isDateInPast: false,
		isLoadingBookings: false,
		hasBookingLoadError: false,
		isBookingDataComplete: true,
		retryBookingLoad: vi.fn(),
	},
	useBookingCalendar: vi.fn(),
}));

vi.mock("@/components/booking/hooks/useBookingCalendar", () => ({
	useBookingCalendar: (options: unknown) => {
		inquiryMocks.useBookingCalendar(options);
		return inquiryMocks.calendarState;
	},
}));

vi.mock("@/components/ui/dialog", () => ({
	Dialog: ({ open, children }: { open: boolean; children: ReactNode }) =>
		open ? <div data-testid="inquiry-dialog">{children}</div> : null,
	DialogContent: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	DialogHeader: ({ children }: { children: ReactNode }) => (
		<div>{children}</div>
	),
	DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

const renderInquiry = (onOpenChange = vi.fn()) =>
	render(<BookingInquiryModal open={true} onOpenChange={onOpenChange} />);

describe("BookingInquiryModal", () => {
	beforeEach(() => {
		vi.clearAllMocks();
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
		Object.assign(inquiryMocks.calendarState, {
			searchQuery: "",
			effectiveSearchQuery: "",
			selectedVisitKey: null,
			inquiryVisitStatusByLineId: new Map<string, BookingVisitStatus>(),
			searchResults: [],
			sidebarGroupedBookings: [],
			activeBookingRep: undefined,
			activeCustomerBookings: [],
			activeCustomerHistoryDates: [],
			deletedCustomerHistoryDates: new Set<string>(),
			isLoadingBookings: false,
			hasBookingLoadError: false,
			isBookingDataComplete: true,
			bookingActivityIndex: EMPTY_BOOKING_ACTIVITY_INDEX,
		});
	});

	describe("the read-only contract", () => {
		it("renders no confirm control", () => {
			renderInquiry();

			expect(
				screen.queryByRole("button", { name: /confirm/i }),
			).not.toBeInTheDocument();
		});

		it("renders no booking checklist", () => {
			renderInquiry();

			expect(screen.queryByText(/required checks/i)).not.toBeInTheDocument();
			expect(screen.queryByText(/warranty expired/i)).not.toBeInTheDocument();
		});

		it("renders no note entry", () => {
			renderInquiry();

			expect(
				screen.queryByPlaceholderText(/add initial note/i),
			).not.toBeInTheDocument();
			expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
		});

		it("gives no control a tooltip", () => {
			const { container } = renderInquiry();

			expect(container.querySelector("[title]")).toBeNull();
		});
	});

	describe("navigation", () => {
		it("asks the calendar to suppress the history jump", () => {
			renderInquiry();

			expect(inquiryMocks.useBookingCalendar).toHaveBeenCalledWith(
				expect.objectContaining({ suppressHistoryJump: true }),
			);
		});
	});

	describe("data states", () => {
		it("shows a loading state distinct from an empty day", () => {
			inquiryMocks.calendarState.isLoadingBookings = true;

			renderInquiry();

			expect(screen.getByText(/loading bookings/i)).toBeInTheDocument();
			expect(screen.queryByText(/no bookings found/i)).not.toBeInTheDocument();
		});

		it("shows an incomplete-data state with a retry when loading fails", () => {
			inquiryMocks.calendarState.hasBookingLoadError = true;
			inquiryMocks.calendarState.isBookingDataComplete = false;

			renderInquiry();

			expect(screen.getByText(/incomplete data/i)).toBeInTheDocument();
			expect(
				screen.getByRole("button", { name: /retry/i }),
			).toBeInTheDocument();
		});

		it("states plainly that nothing is marked archived on failure", () => {
			inquiryMocks.calendarState.hasBookingLoadError = true;
			inquiryMocks.calendarState.isBookingDataComplete = false;

			renderInquiry();

			expect(
				screen.getByText(/nothing is marked as archived/i),
			).toBeInTheDocument();
		});

		it("disables the search field while loading and when data is unavailable", () => {
			inquiryMocks.calendarState.isLoadingBookings = true;
			const { rerender } = renderInquiry();

			expect(
				screen.getByRole("searchbox", {
					name: /search bookings by customer name or vin/i,
				}),
			).toBeDisabled();

			inquiryMocks.calendarState.isLoadingBookings = false;
			inquiryMocks.calendarState.isBookingDataComplete = false;
			rerender(<BookingInquiryModal open={true} onOpenChange={vi.fn()} />);

			expect(
				screen.getByRole("searchbox", {
					name: /search bookings by customer name or vin/i,
				}),
			).toBeDisabled();
		});
	});

	describe("search field and results panel", () => {
		it("renders the accessible search field with helper text", () => {
			renderInquiry();

			const input = screen.getByRole("searchbox", {
				name: /search bookings by customer name or vin/i,
			});
			expect(input).toHaveAttribute("placeholder", "Search");
			expect(input).toHaveAccessibleDescription("Search across all dates");
			expect(input).toBeEnabled();
		});

		it("switches column 2 between Customers and Search Results using effectiveSearchQuery", () => {
			inquiryMocks.calendarState.searchQuery = "   ";
			inquiryMocks.calendarState.effectiveSearchQuery = "";
			const { rerender } = renderInquiry();

			expect(
				screen.getByRole("heading", { name: /customers/i }),
			).toBeInTheDocument();

			inquiryMocks.calendarState.searchQuery = "nadia";
			inquiryMocks.calendarState.effectiveSearchQuery = "nadia";
			inquiryMocks.calendarState.searchResults = [
				{
					visitKey: "vin:VIN1|2023-11-16",
					representativeLineId: "row-1",
					bookingDate: "2023-11-16",
					customerName: "Nadia",
					vin: "VIN1",
					status: "Archived",
				},
			];
			rerender(<BookingInquiryModal open={true} onOpenChange={vi.fn()} />);

			expect(
				screen.getByRole("heading", { name: /search results/i }),
			).toBeInTheDocument();
			expect(screen.getByText("Nadia")).toBeInTheDocument();
			expect(screen.getByText("Nov 16, 2023")).toBeInTheDocument();
			expect(screen.getByText("Archived")).toBeInTheDocument();
		});

		it("renders a static border when prefers-reduced-motion is enabled", () => {
			Object.defineProperty(window, "matchMedia", {
				writable: true,
				configurable: true,
				value: vi.fn().mockImplementation((query: string) => ({
					matches: query === "(prefers-reduced-motion: reduce)",
					media: query,
					onchange: null,
					addListener: vi.fn(),
					removeListener: vi.fn(),
					addEventListener: vi.fn(),
					removeEventListener: vi.fn(),
					dispatchEvent: vi.fn(),
				})),
			});

			const { container } = renderInquiry();

			expect(
				container.querySelector('[data-reduced-motion="true"]'),
			).not.toBeNull();
		});
	});
});
