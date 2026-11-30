"use client";

import type { ReactElement, ReactNode } from "react";
import { ToolbarBadge } from "@/components/shared/ToolbarBadge";
import { useT } from "@/hooks/useT";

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
		<ToolbarBadge
			label={t("common.stageTransferActions")}
			lang={lang}
			className={className}
		>
			{children}
		</ToolbarBadge>
	);
};
