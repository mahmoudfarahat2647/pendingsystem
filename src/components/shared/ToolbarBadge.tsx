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
				"inline-flex flex-nowrap items-center gap-1 shrink-0 px-1.5 py-1 rounded-full border border-black/10 dark:border-white/10 bg-black/[0.04] dark:bg-white/[0.04] overflow-visible",
				className,
			)}
		>
			{children}
		</div>
	);
};
