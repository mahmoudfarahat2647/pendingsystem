const normalize = (value: string) =>
	value.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Returns the spelling already in `options` for a typed value that differs from
 * it only by casing or spacing, so free-text inputs don't create duplicates.
 * An exact match wins; a new value comes back trimmed; blank input gives "".
 */
export function matchExistingOption(
	value: string,
	options: readonly string[],
): string {
	const trimmed = value.trim();
	if (!trimmed || options.includes(trimmed)) return trimmed;
	const key = normalize(trimmed);
	return options.find((option) => normalize(option) === key) ?? trimmed;
}
