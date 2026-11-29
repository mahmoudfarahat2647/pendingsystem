import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { DELETED_BOOKING_HISTORY_QUERY_KEY } from "@/lib/queryClient";
import { PendingRowSchema } from "@/schemas/order.schema";

export function useDeletedBookingHistoryQuery(enabled: boolean) {
	return useQuery({
		queryKey: DELETED_BOOKING_HISTORY_QUERY_KEY,
		enabled,
		refetchOnMount: "always",
		queryFn: async ({ signal }) => {
			const response = await fetch("/api/booking-inquiry/deleted", { signal });
			if (!response.ok)
				throw new Error("Could not load deleted booking history");
			const rows = z.array(PendingRowSchema).parse(await response.json());

			// Booking Sidebar Details displays one part per row. Retain the
			// legacy single-part fields when a snapshot has no parts array.
			return rows.flatMap((row) =>
				row.parts.length === 0
					? [row]
					: row.parts.map((part, index) => ({
							...row,
							id: `${row.id}:${index}`,
							partNumber: part.partNumber,
							description: part.description,
						})),
			);
		},
	});
}
