"use client";

import type { ReactElement, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ToolbarBadgeProps {
	label: string;
	lang: string;
	children: ReactNode;
	className?: string;
}

/**
 * Shared inline-flex pill container for grouping related toolbar actions.
 * Sets `lang` without `dir` so button order stays consistent across locales.
 * Expects `size="icon"` `<button>` children so the pill aligns to `h-8` (32px).
 */
export const ToolbarBadge = ({
	label,
	lang,
	children,
	className,
}: ToolbarBadgeProps): ReactElement => {
	return (
		// biome-ignore lint/a11y/useSemanticElements: inline flex toolbar pill uses <div role="group"> to avoid <fieldset> styling defaults
		<div
			role="group"
			aria-label={label}
			lang={lang}
			className={cn(
				"inline-flex flex-nowrap items-center gap-0.5 shrink-0 h-8 px-1 rounded-full border border-black/10 dark:border-white/10 bg-black/[0.04] dark:bg-white/[0.04] overflow-visible [&_button]:size-7 [&_button]:rounded-full",
				className,
			)}
		>
			{children}
		</div>
	);
};
