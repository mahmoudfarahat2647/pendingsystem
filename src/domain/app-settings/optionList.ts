export const OPTION_LIST_KEYS = [
	"models",
	"repairSystems",
	"requesters",
] as const;

export type OptionListKey = (typeof OPTION_LIST_KEYS)[number];

/**
 * One user's edit to a shared option list. It names the single option to add or
 * remove, never the resulting list: a browser's copy can be out of date, so
 * sending the list would undo other users' edits.
 */
export interface OptionListEdit {
	list: OptionListKey;
	action: "add" | "remove";
	option: string;
}

const PROTECTED_REPAIR_SYSTEMS = ["ضمان"];

/**
 * Applies an edit to the given list without mutating it. Adding an existing
 * option or removing a missing one changes nothing, and protected repair
 * systems are always present in the result.
 */
export function applyOptionListEdit(
	options: string[],
	{ list, action, option }: OptionListEdit,
): string[] {
	const others = options.filter((existing) => existing !== option);
	const edited =
		action === "remove"
			? others
			: options.includes(option)
				? options
				: [...options, option];

	if (list !== "repairSystems") return edited;
	const missing = PROTECTED_REPAIR_SYSTEMS.filter((s) => !edited.includes(s));
	return [...edited, ...missing];
}
