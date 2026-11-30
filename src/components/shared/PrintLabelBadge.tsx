"use client";

import type { ReactElement, ReactNode } from "react";
import { ToolbarBadge } from "@/components/shared/ToolbarBadge";
import { useT } from "@/hooks/useT";

interface PrintLabelBadgeProps {
	children: ReactNode;
	className?: string;
}

/**
 * Pill container grouping print and label actions across stage toolbars.
 * Sets `lang` without `dir` so button order stays consistent in both locales.
 */
export const PrintLabelBadge = ({
	children,
	className,
}: PrintLabelBadgeProps): ReactElement => {
	const { t, lang } = useT();

	return (
		<ToolbarBadge
			label={t("common.printAndLabelActions")}
			lang={lang}
			className={className}
		>
			{children}
		</ToolbarBadge>
	);
};
