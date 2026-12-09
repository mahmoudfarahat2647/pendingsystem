import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "@/components/shared/Header";
import { useSearchResultsState } from "@/components/shared/search/hooks/useSearchResultsState";
import type { OrderStage } from "@/domain/order/orderStage";
import { SEARCH_DEBOUNCE_MS } from "@/lib/constants";
import { PendingRowSchema } from "@/schemas/order.schema";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

const mocks = vi.hoisted(() => ({
	routerPush: vi.fn(),
	stageRows: {
		orders: [] as PendingRow[],
		main: [] as PendingRow[],
		call: [] as PendingRow[],
		booking: [] as PendingRow[],
		archive: [] as PendingRow[],
		freeze: [] as PendingRow[],
	} as Record<OrderStage, PendingRow[]>,
}));

vi.mock("next/navigation", () => ({
	usePathname: () => "/main-sheet",
	useRouter: () => ({
		push: mocks.routerPush,
		replace: vi.fn(),
	}),
}));

vi.mock("@/lib/exportUtils", () => ({
	exportAllSystemDataXLSX: vi.fn(),
	exportToLogisticsXLSX: vi.fn(),
	fetchAllRowsForExport: vi.fn(),
}));

vi.mock("@/hooks/queries/useOrdersQuery", () => ({
	useOrdersQuery: (stage: OrderStage) => ({
		data: mocks.stageRows[stage] ?? [],
		isLoading: false,
	}),
}));

vi.mock("@/hooks/queries/useNotificationCandidatesQuery", () => ({
	useNotificationCandidatesQuery: () => ({ data: [] }),
}));

vi.mock("@/hooks/queries/useReleaseFollowUpsQuery", () => ({
	useReleaseFollowUpsQuery: () => ({ data: [] }),
}));

vi.mock("@/components/shared/NotificationsDropdown", () => ({
	NotificationsDropdown: () => <div data-testid="notifications-dropdown" />,
}));

vi.mock("@/components/shared/todos/TodoButton", () => ({
	TodoButton: () => <div data-testid="todo-button" />,
}));

vi.mock("@/components/shared/BookingInquiryButton", () => ({
	BookingInquiryButton: () => <div data-testid="booking-inquiry-button" />,
}));

vi.mock("@/hooks/useWarrantyExpiryMaintenance", () => ({
	useWarrantyExpiryMaintenance: () => ({ runMaintenance: vi.fn() }),
}));

vi.mock("@/hooks/useReleaseFollowUpMaintenance", () => ({
	useReleaseFollowUpMaintenance: () => ({ runMaintenance: vi.fn() }),
}));

vi.mock("@/hooks/useDraftSession", () => ({
	useDraftSession: () => ({
		canUndo: false,
		canRedo: false,
		undoDraft: vi.fn(),
		redoDraft: vi.fn(),
		dirty: false,
		saving: false,
		pendingCommandCount: 0,
		saveDraft: vi.fn(),
	}),
}));

function makeRow(
	id: string,
	stage: OrderStage,
	overrides: Partial<PendingRow> = {},
): PendingRow {
	return PendingRowSchema.parse({
		id,
		stage,
		vin: "VF1RFB00XPF849317",
		customerName: `Customer ${id}`,
		partNumber: `PN-${id}`,
		description: `Desc ${id}`,
		mobile: "01000000000",
		company: "Renault",
		model: "Megane",
		repairSystem: "Cash",
		status: "Pending",
		rDate: "2026-11-01",
		...overrides,
	});
}

function createWrapper() {
	const qc = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={qc}>{children}</QueryClientProvider>
	);
}

describe("VIN Global Search mode", () => {
	beforeEach(() => {
		localStorage.clear();
		mocks.routerPush.mockReset();
		mocks.stageRows = {
			orders: [],
			main: [],
			call: [],
			booking: [],
			archive: [],
			freeze: [],
		};
		act(() => {
			useAppStore.getState().setSearchTerm("");
		});
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("atomically sets and clears VIN search mode in store", () => {
		const store = useAppStore.getState();
		expect(store.searchMode).toBe("text");

		act(() => store.openVinSearch("  vf1rfb00xpf849317 "));
		expect(useAppStore.getState().searchTerm).toBe("VF1RFB00XPF849317");
		expect(useAppStore.getState().searchMode).toBe("vin");

		// Ignores blank VINs
		act(() => store.openVinSearch("   "));
		expect(useAppStore.getState().searchTerm).toBe("VF1RFB00XPF849317");
		expect(useAppStore.getState().searchMode).toBe("vin");

		// Calling setSearchTerm resets searchMode back to text
		act(() => store.setSearchTerm("custom text"));
		expect(useAppStore.getState().searchTerm).toBe("custom text");
		expect(useAppStore.getState().searchMode).toBe("text");
	});

	it("matches exact normalized VIN across all 6 stages in vin mode, excluding note mentions and substrings, while keeping text mode broad", () => {
		const targetVin = "VF1RFB00XPF849317";
		mocks.stageRows = {
			orders: [makeRow("o1", "orders", { vin: targetVin })],
			main: [
				makeRow("m1", "main", { vin: ` ${targetVin.toLowerCase()} ` }),
				makeRow("m2", "main", { vin: `${targetVin}99` }), // substring of different VIN
				makeRow("m3", "main", {
					vin: "OTHERVIN000000001",
					noteHistory: `Mentioned ${targetVin} in notes`,
				}),
			],
			call: [makeRow("c1", "call", { vin: targetVin })],
			booking: [makeRow("b1", "booking", { vin: targetVin })],
			freeze: [makeRow("f1", "freeze", { vin: targetVin })],
			archive: [makeRow("a1", "archive", { vin: targetVin })],
		};

		let latestState!: ReturnType<typeof useSearchResultsState>;
		function Harness() {
			latestState = useSearchResultsState();
			return null;
		}

		render(<Harness />, { wrapper: createWrapper() });

		act(() => {
			useAppStore.getState().openVinSearch(targetVin);
		});

		expect(latestState.filteredResults.map((r) => r.id)).toEqual([
			"m1",
			"o1",
			"b1",
			"c1",
			"a1",
			"f1",
		]);

		// Switching to typed text search restores broad text matching
		act(() => {
			useAppStore.getState().setSearchTerm(targetVin);
		});

		expect(latestState.filteredResults.map((r) => r.id)).toEqual([
			"m1",
			"m2",
			"m3",
			"o1",
			"b1",
			"c1",
			"a1",
			"f1",
		]);

		// Badge navigation clears searchTerm and resets searchMode to text
		act(() => {
			useAppStore.getState().openVinSearch(targetVin);
		});
		expect(useAppStore.getState().searchMode).toBe("vin");
		act(() => {
			latestState.onBadgeNavigate("Main Sheet");
		});
		expect(useAppStore.getState().searchTerm).toBe("");
		expect(useAppStore.getState().searchMode).toBe("text");
	});

	it("syncs Header input for action-triggered VIN search without debounce overwrite and resets mode on manual edit, clear, or recent search", async () => {
		vi.useFakeTimers();
		render(<Header />, { wrapper: createWrapper() });

		const input = screen.getByPlaceholderText("Search system (Cmd+K)...");
		if (!(input instanceof HTMLInputElement)) {
			throw new Error("Expected HTMLInputElement");
		}

		// User starts typing something, then before debounce finishes, triggers openVinSearch
		fireEvent.change(input, { target: { value: "partial" } });
		act(() => {
			vi.advanceTimersByTime(100);
		});
		act(() => {
			useAppStore.getState().openVinSearch("VF1RFB00XPF849317");
		});

		expect(input.value).toBe("VF1RFB00XPF849317");
		expect(useAppStore.getState().searchMode).toBe("vin");

		// Let full debounce pass — must NOT overwrite VIN search
		act(() => {
			vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS + 100);
		});
		expect(useAppStore.getState().searchTerm).toBe("VF1RFB00XPF849317");
		expect(useAppStore.getState().searchMode).toBe("vin");

		// Manual edit does not flip mode before debounce, then commits as text mode
		fireEvent.change(input, { target: { value: "VF1RFB00XPF84931" } });
		expect(useAppStore.getState().searchMode).toBe("vin");
		act(() => {
			vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS + 50);
		});
		expect(useAppStore.getState().searchTerm).toBe("VF1RFB00XPF84931");
		expect(useAppStore.getState().searchMode).toBe("text");

		// Clear button resets searchTerm and searchMode
		act(() => {
			useAppStore.getState().openVinSearch("VF1RFB00XPF849317");
		});
		expect(useAppStore.getState().searchMode).toBe("vin");
		fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
		expect(useAppStore.getState().searchTerm).toBe("");
		expect(useAppStore.getState().searchMode).toBe("text");
	});

	it("resets VIN mode when selecting a recent search or manually editing back to the same string", async () => {
		localStorage.setItem(
			"pending-sys-recent-searches",
			JSON.stringify(["PREVIOUS_TEXT"]),
		);
		const user = userEvent.setup();
		render(<Header />, { wrapper: createWrapper() });

		const input = screen.getByPlaceholderText("Search system (Cmd+K)...");
		if (!(input instanceof HTMLInputElement)) {
			throw new Error("Expected HTMLInputElement");
		}

		// Manual edit that reverts to the exact same VIN string still resets mode to text
		act(() => {
			useAppStore.getState().openVinSearch("VF1RFB00XPF849317");
		});
		await user.type(input, "X");
		await user.keyboard("{Backspace}");
		await act(async () => {
			await new Promise((r) => setTimeout(r, SEARCH_DEBOUNCE_MS + 50));
		});
		expect(useAppStore.getState().searchMode).toBe("text");

		// Recent search selection sets searchMode to text
		act(() => {
			useAppStore.getState().openVinSearch("VF1RFB00XPF849317");
		});
		await user.click(screen.getByRole("button", { name: "Clear search" }));
		await user.click(input);
		await user.click(screen.getByRole("button", { name: "PREVIOUS_TEXT" }));
		expect(useAppStore.getState().searchTerm).toBe("PREVIOUS_TEXT");
		expect(useAppStore.getState().searchMode).toBe("text");
	});
});
