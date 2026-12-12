"use client";

import type { ReactElement, ReactNode } from "react";
import { ToolbarBadge } from "@/components/shared/ToolbarBadge";
import { useT } from "@/hooks/useT";

interface CopySelectBadgeProps {
	children: ReactNode;
	className?: string;
}

/**
 * Pill container grouping the Copy for Email and Select all rows for this VIN
 * actions across stage toolbars.
 * Sets `lang` without `dir` so button order stays consistent in both locales.
 */
export const CopySelectBadge = ({
	children,
	className,
}: CopySelectBadgeProps): ReactElement => {
	const { t, lang } = useT();

	return (
		<ToolbarBadge
			label={t("common.copyAndSelectActions")}
			lang={lang}
			className={className}
		>
			{children}
		</ToolbarBadge>
	);
};
