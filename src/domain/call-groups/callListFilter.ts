/**
 * Pure evaluator for AG Grid simple/combined column filter models so collapsed
 * group header count badges stay accurate when column/floating filters are active.
 */

interface SimpleFilterCondition {
	filterType?: string;
	type?: string | null;
	filter?: string | number | null;
	filterTo?: string | number | null;
}

interface CombinedFilterModel {
	filterType?: string;
	operator?: "AND" | "OR";
	conditions?: SimpleFilterCondition[];
	condition1?: SimpleFilterCondition;
	condition2?: SimpleFilterCondition;
}

function isBlankValue(value: unknown): boolean {
	if (value === null || value === undefined) return true;
	return typeof value === "string" && value.trim().length === 0;
}

function matchesTextCondition(
	rawValue: unknown,
	condition: SimpleFilterCondition,
): boolean {
	const type = condition.type;
	if (!type) return true;
	if (type === "blank" || type === "blankRows") return isBlankValue(rawValue);
	if (type === "notBlank" || type === "nonBlankRows")
		return !isBlankValue(rawValue);

	const filterText =
		condition.filter === null || condition.filter === undefined
			? ""
			: String(condition.filter).toLowerCase();
	if (!filterText) return true;

	if (rawValue === null || rawValue === undefined) {
		return type === "notEqual" || type === "notContains";
	}

	const cellText = String(rawValue).toLowerCase();
	switch (type) {
		case "contains":
			return cellText.includes(filterText);
		case "notContains":
			return !cellText.includes(filterText);
		case "equals":
			return cellText === filterText;
		case "notEqual":
			return cellText !== filterText;
		case "startsWith":
			return cellText.startsWith(filterText);
		case "endsWith":
			return cellText.endsWith(filterText);
		default:
			return true;
	}
}

function toFiniteNumber(value: unknown): number | null {
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	if (typeof value === "string" && value.trim() !== "") {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

function matchesNumberCondition(
	rawValue: unknown,
	condition: SimpleFilterCondition,
): boolean {
	const type = condition.type;
	if (!type) return true;
	if (type === "blank" || type === "blankRows") return isBlankValue(rawValue);
	if (type === "notBlank" || type === "nonBlankRows")
		return !isBlankValue(rawValue);

	const cellNumber = toFiniteNumber(rawValue);
	const target = toFiniteNumber(condition.filter);
	if (target === null) return true;
	if (cellNumber === null) return type === "notEqual";

	switch (type) {
		case "equals":
			return cellNumber === target;
		case "notEqual":
			return cellNumber !== target;
		case "lessThan":
			return cellNumber < target;
		case "lessThanOrEqual":
			return cellNumber <= target;
		case "greaterThan":
			return cellNumber > target;
		case "greaterThanOrEqual":
			return cellNumber >= target;
		case "inRange": {
			const to = toFiniteNumber(condition.filterTo);
			if (to === null) return cellNumber > target;
			return cellNumber > target && cellNumber < to;
		}
		default:
			return true;
	}
}

function matchesSingleCondition(
	rawValue: unknown,
	condition: SimpleFilterCondition,
	fallbackFilterType?: string,
): boolean {
	const filterType = condition.filterType ?? fallbackFilterType ?? "text";
	if (filterType === "number") {
		return matchesNumberCondition(rawValue, condition);
	}
	return matchesTextCondition(rawValue, condition);
}

function matchesColumnFilter(rawValue: unknown, model: unknown): boolean {
	if (!model || typeof model !== "object") return true;
	const candidate = model as CombinedFilterModel & SimpleFilterCondition;

	if (candidate.operator && Array.isArray(candidate.conditions)) {
		if (candidate.conditions.length === 0) return true;
		return candidate.operator === "OR"
			? candidate.conditions.some((cond) =>
					matchesSingleCondition(rawValue, cond, candidate.filterType),
				)
			: candidate.conditions.every((cond) =>
					matchesSingleCondition(rawValue, cond, candidate.filterType),
				);
	}

	if (candidate.operator && candidate.condition1 && candidate.condition2) {
		const first = matchesSingleCondition(
			rawValue,
			candidate.condition1,
			candidate.filterType,
		);
		const second = matchesSingleCondition(
			rawValue,
			candidate.condition2,
			candidate.filterType,
		);
		return candidate.operator === "OR" ? first || second : first && second;
	}

	return matchesSingleCondition(rawValue, candidate, candidate.filterType);
}

export function filterRowsByAgFilterModel<T extends object>(
	rows: readonly T[],
	filterModel: Record<string, unknown> | null | undefined,
): T[] {
	if (!filterModel) return [...rows];
	const entries = Object.entries(filterModel).filter(
		([, value]) => value !== null && value !== undefined,
	);
	if (entries.length === 0) return [...rows];

	return rows.filter((row) => {
		const record = row as unknown as Record<string, unknown>;
		return entries.every(([field, model]) =>
			matchesColumnFilter(record[field], model),
		);
	});
}
