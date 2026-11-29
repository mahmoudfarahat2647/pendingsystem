import {
	isOrderStage,
	ORDER_STAGE_VALUES,
	type OrderStage,
} from "@/domain/order/orderStage";
import { normalizeVin } from "@/domain/order/orderWorkflow";

export interface RelatedVinRowEntry {
	stage: OrderStage;
	partCount: number;
}

export interface RelatedVinSummaryEntry {
	stageCounts: Partial<Record<OrderStage, number>>;
	rows: Map<string, RelatedVinRowEntry>;
}

export type RelatedVinPartCounts = Map<string, RelatedVinSummaryEntry>;

export interface RelatedVinLocationCount {
	stage: OrderStage;
	count: number;
}

export interface RelatedVinRowResult {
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
		const partCount = countRowEligibleParts(metadata);
		if (partCount === 0) continue;
		const entry = counts.get(vin) ?? {
			stageCounts: {},
			rows: new Map<string, RelatedVinRowEntry>(),
		};
		entry.stageCounts[row.stage] =
			(entry.stageCounts[row.stage] ?? 0) + partCount;
		entry.rows.set(row.id, { stage: row.stage, partCount });
		counts.set(vin, entry);
	}
	return counts;
}

/**
 * Returns per-stage related part counts for a VIN, excluding the specified row's
 * own contribution so only parts on other saved order rows are counted.
 */
export function getRelatedVinPartsForRow(
	summary: RelatedVinPartCounts | undefined,
	vin: string | null | undefined,
	rowId: string | undefined,
): RelatedVinRowResult {
	if (!summary || !vin) return { total: 0, locations: [] };
	const normalized = normalizeVin(vin);
	if (!normalized) return { total: 0, locations: [] };
	const entry = summary.get(normalized);
	if (!entry) return { total: 0, locations: [] };

	const selfContribution = rowId ? entry.rows.get(rowId) : undefined;
	const locations: RelatedVinLocationCount[] = [];
	let total = 0;

	for (const stage of ORDER_STAGE_VALUES) {
		const rawCount = entry.stageCounts[stage] ?? 0;
		const subtracted =
			selfContribution && selfContribution.stage === stage
				? rawCount - selfContribution.partCount
				: rawCount;
		if (subtracted > 0) {
			locations.push({ stage, count: subtracted });
			total += subtracted;
		}
	}

	return { total, locations };
}
