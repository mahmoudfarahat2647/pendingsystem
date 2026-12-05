import type { QueryClient } from "@tanstack/react-query";
import { shouldClearCallGroupOnStageChange } from "@/domain/call-groups/callGroups";
import type { OrderStage } from "@/domain/order/orderStage";
import { ERROR_MESSAGE_TRUNCATE_LENGTH, ORDER_STAGES } from "@/lib/constants";
import { getOrdersQueryKey } from "@/lib/queryClient";
import type { PendingRow } from "@/types";

export type OrdersCacheSnapshot = Partial<
	Record<OrderStage, PendingRow[] | undefined>
>;

export interface BulkStageContext {
	previousOrdersCache: OrdersCacheSnapshot;
	touchedStages: OrderStage[];
	destinationStage: OrderStage;
}

export interface DeleteContext {
	previousOrdersCache: OrdersCacheSnapshot;
	touchedStages: OrderStage[];
}

export const getErrorMessage = (error: unknown): string => {
	let message = "";
	if (error instanceof Error) {
		message = error.message;
	} else if (typeof error === "object" && error) {
		const err = error as Record<string, unknown>;
		if (typeof err.message === "string") message = err.message;
		else if (typeof err.hint === "string") message = err.hint;
		else if (typeof err.details === "string") message = err.details;
	}

	if (!message) {
		message = String(error);
	}

	// Truncate to avoid leaking huge payloads into toasts
	return message.length > ERROR_MESSAGE_TRUNCATE_LENGTH
		? `${message.slice(0, ERROR_MESSAGE_TRUNCATE_LENGTH - 3)}...`
		: message;
};

export const getMovedRowsById = (
	rows: PendingRow[] | undefined,
	idSet: Set<string>,
	destinationStage: OrderStage,
	collector: Map<string, PendingRow>,
) => {
	if (!rows) {
		return rows;
	}

	return rows.filter((row) => {
		if (!idSet.has(row.id)) {
			return true;
		}

		collector.set(
			row.id,
			shouldClearCallGroupOnStageChange(row.stage, destinationStage)
				? { ...row, stage: destinationStage, callGroupId: null }
				: { ...row, stage: destinationStage },
		);
		return false;
	});
};

export const restoreOrdersCache = (
	queryClient: QueryClient,
	cacheSnapshot: OrdersCacheSnapshot,
) => {
	for (const stage of ORDER_STAGES) {
		if (Object.hasOwn(cacheSnapshot, stage)) {
			queryClient.setQueryData(getOrdersQueryKey(stage), cacheSnapshot[stage]);
		}
	}
};
