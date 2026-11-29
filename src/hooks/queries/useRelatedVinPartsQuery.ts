import { useQuery } from "@tanstack/react-query";
import { countRelatedVinParts } from "@/domain/order/relatedVinParts";
import { RELATED_VIN_PARTS_QUERY_KEY } from "@/lib/queryClient";
import { orderService } from "@/services/orderService";

export function useRelatedVinPartsQuery() {
	return useQuery({
		queryKey: RELATED_VIN_PARTS_QUERY_KEY,
		queryFn: async () =>
			countRelatedVinParts(await orderService.getRelatedVinParts()),
	});
}
