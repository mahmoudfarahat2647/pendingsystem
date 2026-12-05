import type { CallGroupColor } from "@/domain/call-groups/callGroups";

/**
 * Light/Dark theme token styles for Call List customer groups.
 * All Tailwind classes are complete static strings so Tailwind v3 content
 * scanning never purges them. Neutral chrome surfaces use semantic tokens
 * (`bg-card`, `border-border`, `text-foreground`, etc.).
 */
export interface CallGroupColorStyle {
	swatchBg: string;
	dotBg: string;
	accentBorder: string;
	headerTint: string;
	badgeClass: string;
	dropRingClass: string;
	checkIconClass: string;
}

export const CALL_GROUP_COLOR_STYLES: Record<
	CallGroupColor,
	CallGroupColorStyle
> = {
	red: {
		swatchBg: "bg-red-500 dark:bg-red-500",
		dotBg: "bg-red-500 dark:bg-red-400",
		accentBorder: "border-s-4 border-s-red-500 dark:border-s-red-400",
		headerTint: "bg-red-500/[0.06] dark:bg-red-500/[0.10]",
		badgeClass:
			"bg-red-500/10 text-red-700 border-red-500/20 dark:bg-red-500/15 dark:text-red-300 dark:border-red-400/25",
		dropRingClass: "ring-2 ring-inset ring-red-500/70 dark:ring-red-400/70",
		checkIconClass: "text-white",
	},
	orange: {
		swatchBg: "bg-orange-500 dark:bg-orange-500",
		dotBg: "bg-orange-500 dark:bg-orange-400",
		accentBorder: "border-s-4 border-s-orange-500 dark:border-s-orange-400",
		headerTint: "bg-orange-500/[0.06] dark:bg-orange-500/[0.10]",
		badgeClass:
			"bg-orange-500/10 text-orange-700 border-orange-500/20 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-400/25",
		dropRingClass:
			"ring-2 ring-inset ring-orange-500/70 dark:ring-orange-400/70",
		checkIconClass: "text-white",
	},
	amber: {
		swatchBg: "bg-amber-500 dark:bg-amber-500",
		dotBg: "bg-amber-500 dark:bg-amber-400",
		accentBorder: "border-s-4 border-s-amber-500 dark:border-s-amber-400",
		headerTint: "bg-amber-500/[0.07] dark:bg-amber-500/[0.10]",
		badgeClass:
			"bg-amber-500/15 text-amber-800 border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25",
		dropRingClass: "ring-2 ring-inset ring-amber-500/70 dark:ring-amber-400/70",
		checkIconClass: "text-slate-950",
	},
	green: {
		swatchBg: "bg-emerald-600 dark:bg-emerald-500",
		dotBg: "bg-emerald-600 dark:bg-emerald-400",
		accentBorder: "border-s-4 border-s-emerald-600 dark:border-s-emerald-400",
		headerTint: "bg-emerald-500/[0.06] dark:bg-emerald-500/[0.10]",
		badgeClass:
			"bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25",
		dropRingClass:
			"ring-2 ring-inset ring-emerald-600/70 dark:ring-emerald-400/70",
		checkIconClass: "text-white",
	},
	teal: {
		swatchBg: "bg-teal-600 dark:bg-teal-500",
		dotBg: "bg-teal-600 dark:bg-teal-400",
		accentBorder: "border-s-4 border-s-teal-600 dark:border-s-teal-400",
		headerTint: "bg-teal-500/[0.06] dark:bg-teal-500/[0.10]",
		badgeClass:
			"bg-teal-500/10 text-teal-700 border-teal-500/20 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-400/25",
		dropRingClass: "ring-2 ring-inset ring-teal-600/70 dark:ring-teal-400/70",
		checkIconClass: "text-white",
	},
	blue: {
		swatchBg: "bg-blue-600 dark:bg-blue-500",
		dotBg: "bg-blue-600 dark:bg-blue-400",
		accentBorder: "border-s-4 border-s-blue-600 dark:border-s-blue-400",
		headerTint: "bg-blue-500/[0.06] dark:bg-blue-500/[0.10]",
		badgeClass:
			"bg-blue-500/10 text-blue-700 border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/25",
		dropRingClass: "ring-2 ring-inset ring-blue-600/70 dark:ring-blue-400/70",
		checkIconClass: "text-white",
	},
	indigo: {
		swatchBg: "bg-indigo-600 dark:bg-indigo-500",
		dotBg: "bg-indigo-600 dark:bg-indigo-400",
		accentBorder: "border-s-4 border-s-indigo-600 dark:border-s-indigo-400",
		headerTint: "bg-indigo-500/[0.06] dark:bg-indigo-500/[0.10]",
		badgeClass:
			"bg-indigo-500/10 text-indigo-700 border-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/25",
		dropRingClass:
			"ring-2 ring-inset ring-indigo-600/70 dark:ring-indigo-400/70",
		checkIconClass: "text-white",
	},
	purple: {
		swatchBg: "bg-purple-600 dark:bg-purple-500",
		dotBg: "bg-purple-600 dark:bg-purple-400",
		accentBorder: "border-s-4 border-s-purple-600 dark:border-s-purple-400",
		headerTint: "bg-purple-500/[0.06] dark:bg-purple-500/[0.10]",
		badgeClass:
			"bg-purple-500/10 text-purple-700 border-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/25",
		dropRingClass:
			"ring-2 ring-inset ring-purple-600/70 dark:ring-purple-400/70",
		checkIconClass: "text-white",
	},
	pink: {
		swatchBg: "bg-pink-600 dark:bg-pink-500",
		dotBg: "bg-pink-600 dark:bg-pink-400",
		accentBorder: "border-s-4 border-s-pink-600 dark:border-s-pink-400",
		headerTint: "bg-pink-500/[0.06] dark:bg-pink-500/[0.10]",
		badgeClass:
			"bg-pink-500/10 text-pink-700 border-pink-500/20 dark:bg-pink-500/15 dark:text-pink-300 dark:border-pink-400/25",
		dropRingClass: "ring-2 ring-inset ring-pink-600/70 dark:ring-pink-400/70",
		checkIconClass: "text-white",
	},
	slate: {
		swatchBg: "bg-slate-500 dark:bg-slate-500",
		dotBg: "bg-slate-500 dark:bg-slate-400",
		accentBorder: "border-s-4 border-s-slate-400 dark:border-s-slate-500",
		headerTint: "bg-muted/60",
		badgeClass: "bg-muted text-muted-foreground border-border",
		dropRingClass: "ring-2 ring-inset ring-slate-500/70 dark:ring-slate-400/70",
		checkIconClass: "text-white",
	},
};

export function getCallGroupColorStyle(
	color: CallGroupColor,
): CallGroupColorStyle {
	return CALL_GROUP_COLOR_STYLES[color] ?? CALL_GROUP_COLOR_STYLES.slate;
}
