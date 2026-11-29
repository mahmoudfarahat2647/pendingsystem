import {
	isOrderStage,
	ORDER_STAGE_VALUES,
	type OrderStage,
} from "@/domain/order/orderStage";
import { normalizeVin } from "@/domain/order/orderWorkflow";

export type RelatedVinPartCounts = Map<
	string,
	Partial<Record<OrderStage, number>>
> & { savedRows: Map<string, { vin: string; stage: OrderStage }> };

export interface RelatedVinLocationCount {
	stage: OrderStage;
	count: number;
}

export interface RelatedVinStageResult {
	showLink: boolean;
	total: number;
	locations: RelatedVinLocationCount[];
}

function hasNonBlankText(value: unknown): boolean {
	return typeof value === "string" && value.trim().length > 0;
}

function countRowEligibleParts(metadata: Record<string, unknown>): number {
	const parts = Array.isArray(metadata.parts) ? metadata.parts : [];
	if (parts.length > 0) {
		return parts.filter((part: unknown) => {
			if (typeof part !== "object" || part === null) return false;
			const entry = part as Record<string, unknown>;
			return (
				hasNonBlankText(entry.partNumber) || hasNonBlankText(entry.description)
			);
		}).length;
	}
	return hasNonBlankText(metadata.partNumber) ||
		hasNonBlankText(metadata.description)
		? 1
		: 0;
}

export function countRelatedVinParts(
	rows: Record<string, unknown>[],
): RelatedVinPartCounts {
	const counts: RelatedVinPartCounts = Object.assign(new Map(), {
		savedRows: new Map<string, { vin: string; stage: OrderStage }>(),
	});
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
		counts.savedRows.set(row.id, { vin, stage: row.stage });
		const partCount = countRowEligibleParts(metadata);
		if (partCount === 0) continue;
		const byStage = counts.get(vin) ?? {};
		byStage[row.stage] = (byStage[row.stage] ?? 0) + partCount;
		counts.set(vin, byStage);
	}
	return counts;
}

/**
 * Returns whether the related-VIN link should appear on `currentStage`
 * (true only when at least one other stage has eligible parts for the VIN)
 * together with all non-zero stage counts including the current stage/row.
 */
export function getRelatedVinPartsForStage(
	summary: RelatedVinPartCounts | undefined,
	vin: string | null | undefined,
	currentStage: OrderStage | undefined,
): RelatedVinStageResult {
	if (!summary || !vin || !currentStage) {
		return { showLink: false, total: 0, locations: [] };
	}
	const normalized = normalizeVin(vin);
	if (!normalized) {
		return { showLink: false, total: 0, locations: [] };
	}
	const byStage = summary.get(normalized);
	if (!byStage) {
		return { showLink: false, total: 0, locations: [] };
	}

	const locations: RelatedVinLocationCount[] = [];
	let total = 0;
	let hasOtherStage = false;

	for (const stage of ORDER_STAGE_VALUES) {
		const count = byStage[stage] ?? 0;
		if (count > 0) {
			locations.push({ stage, count });
			total += count;
			if (stage !== currentStage) {
				hasOtherStage = true;
			}
		}
	}

	if (!hasOtherStage) {
		return { showLink: false, total: 0, locations: [] };
	}

	return { showLink: true, total, locations };
}
