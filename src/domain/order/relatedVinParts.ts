import { isOrderStage, type OrderStage } from "@/domain/order/orderStage";
import { normalizeVin } from "@/domain/order/orderWorkflow";

export type RelatedVinPartCounts = Map<
	string,
	Partial<Record<OrderStage, number>>
>;

export function countRelatedVinParts(
	rows: Record<string, unknown>[],
): RelatedVinPartCounts {
	const counts: RelatedVinPartCounts = new Map();
	const seen = new Set<string>();
	for (const row of rows) {
		if (
			typeof row.id !== "string" ||
			seen.has(row.id) ||
			!isOrderStage(row.stage)
		)
			continue;
		seen.add(row.id);
		const metadata =
			typeof row.metadata === "object" && row.metadata !== null
				? (row.metadata as Record<string, unknown>)
				: {};
		const rawVin =
			typeof row.vin === "string" && row.vin ? row.vin : metadata.vin;
		if (typeof rawVin !== "string") continue;
		const vin = normalizeVin(rawVin);
		if (!vin) continue;
		const parts = Array.isArray(metadata.parts) ? metadata.parts : [];
		const partCount =
			parts.length > 0
				? parts.filter((part: unknown) => {
						if (typeof part !== "object" || part === null) return false;
						const entry = part as Record<string, unknown>;
						return [entry.partNumber, entry.description].some(
							(value) => typeof value === "string" && value.trim().length > 0,
						);
					}).length
				: [metadata.partNumber, metadata.description].some(
							(value) => typeof value === "string" && value.trim().length > 0,
						)
					? 1
					: 0;
		if (partCount === 0) continue;
		const byStage = counts.get(vin) ?? {};
		byStage[row.stage] = (byStage[row.stage] ?? 0) + partCount;
		counts.set(vin, byStage);
	}
	return counts;
}
