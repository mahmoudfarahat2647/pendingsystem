"use client";

import type { ReactElement, ReactNode } from "react";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";

interface StageTransferBadgeProps {
	children: ReactNode;
	className?: string;
}

/**
 * Pill container grouping stage-transfer buttons across stage toolbars.
 * Sets `lang` without `dir` so button order stays consistent in both locales.
 */
export const StageTransferBadge = ({
	children,
	className,
}: StageTransferBadgeProps): ReactElement => {
	const { t, lang } = useT();

	return (
		// biome-ignore lint/a11y/useSemanticElements: inline flex toolbar pill uses <div role="group"> to avoid <fieldset> styling defaults
		<div
			role="group"
			aria-label={t("common.stageTransferActions")}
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
