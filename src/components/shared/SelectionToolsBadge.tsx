"use client";

import type { ReactElement, ReactNode } from "react";
import { ToolbarBadge } from "@/components/shared/ToolbarBadge";
import { useT } from "@/hooks/useT";

interface SelectionToolsBadgeProps {
	children: ReactNode;
	className?: string;
}

/**
 * Pill container grouping copy-for-email and select-by-VIN actions across stage toolbars.
 * Sets `lang` without `dir` so button order stays consistent in both locales.
 */
export const SelectionToolsBadge = ({
	children,
	className,
}: SelectionToolsBadgeProps): ReactElement => {
	const { t, lang } = useT();

	return (
		<ToolbarBadge
			label={t("common.selectionToolsActions")}
			lang={lang}
			className={className}
		>
			{children}
		</ToolbarBadge>
	);
};
