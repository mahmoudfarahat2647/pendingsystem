import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBookingVisitIndex } from "@/domain/booking/bookingInquiry";
import { useDeletedBookingHistoryQuery } from "@/hooks/queries/useDeletedBookingHistoryQuery";

function createQueryWrapper() {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: {
				retry: false,
			},
		},
	});

	return function QueryWrapper({ children }: { children: ReactNode }) {
		return createElement(
			QueryClientProvider,
			{ client: queryClient },
			children,
		);
	};
}

describe("useDeletedBookingHistoryQuery", () => {
	beforeEach(() => {
		vi.restoreAllMocks();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("preserves original snapshot IDs across expanded parts and keeps distinct blank-VIN snapshots separate", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			json: async () => [
				{
					id: "snap-blank-1",
					bookingDate: "2023-11-16",
					customerName: "Walk-in One",
					vin: "",
					model: "Logan",
					partNumber: "",
					description: "",
					parts: [
						{
							id: "p1",
							partNumber: "SAME-PN",
							description: "First brake pad",
							quantity: 1,
						},
						{
							id: "p2",
							partNumber: "SAME-PN",
							description: "Second brake pad",
							quantity: 2,
						},
					],
				},
				{
					id: "snap-blank-2",
					bookingDate: "2023-11-16",
					customerName: "Walk-in Two",
					vin: "",
					model: "Sandero",
					partNumber: "PN-200",
					description: "Legacy top-level part",
					parts: [],
				},
			],
		});
		vi.stubGlobal("fetch", fetchMock);

		const { result } = renderHook(() => useDeletedBookingHistoryQuery(true), {
			wrapper: createQueryWrapper(),
		});

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		const rows = result.current.data ?? [];
		expect(rows).toHaveLength(3);

		expect(rows[0]).toMatchObject({
			id: "snap-blank-1:0",
			originalRecordId: "snap-blank-1",
			partNumber: "SAME-PN",
			description: "First brake pad",
			vin: "",
		});
		expect(rows[1]).toMatchObject({
			id: "snap-blank-1:1",
			originalRecordId: "snap-blank-1",
			partNumber: "SAME-PN",
			description: "Second brake pad",
			vin: "",
		});
		expect(rows[2]).toMatchObject({
			id: "snap-blank-2",
			originalRecordId: "snap-blank-2",
			partNumber: "PN-200",
			description: "Legacy top-level part",
			vin: "",
		});

		const index = buildBookingVisitIndex(
			rows.map((row) => ({
				source: "deleted" as const,
				originalRecordId: row.originalRecordId,
				lineId: row.id,
				customerName: row.customerName,
				vin: row.vin,
				bookingDate: row.bookingDate,
			})),
		);

		expect(index.visits).toHaveLength(2);
		const firstVisit = index.visits.find(
			(visit) => visit.representativeLineId === "snap-blank-1:0",
		);
		const secondVisit = index.visits.find(
			(visit) => visit.representativeLineId === "snap-blank-2",
		);
		expect(firstVisit).toBeDefined();
		expect(firstVisit?.memberLineIds).toEqual([
			"snap-blank-1:0",
			"snap-blank-1:1",
		]);
		expect(secondVisit).toBeDefined();
		expect(secondVisit?.memberLineIds).toEqual(["snap-blank-2"]);
		expect(firstVisit?.visitKey).not.toBe(secondVisit?.visitKey);
	});
});
