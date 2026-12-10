"use client";

import { Download, Filter } from "lucide-react";
import { LayoutSaveButton } from "@/components/shared/LayoutSaveButton";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export interface GridToolsCapsuleProps {
	onExtract: () => void;
	onFilterToggle: () => void;
	isDirty: boolean;
	isPositionDirty: boolean;
	onSave: () => void;
	onSaveAsDefault: () => void;
	onReset: () => void;
	className?: string;
}

/**
 * Shared right-hand toolbar capsule grouping grid-level tools
 * (Extract, Toggle filters, Layout arrangement) in a compact pill.
 */
export function GridToolsCapsule({
	onExtract,
	onFilterToggle,
	isDirty,
	isPositionDirty,
	onSave,
	onSaveAsDefault,
	onReset,
	className,
}: GridToolsCapsuleProps) {
	return (
		// biome-ignore lint/a11y/useSemanticElements: inline flex toolbar capsule uses <div role="group"> to avoid <fieldset> styling defaults
		<div
			role="group"
			aria-label="Grid tools"
			className={cn(
				"inline-flex flex-nowrap items-center gap-1 shrink-0 h-8 px-1.5 rounded-lg bg-white dark:bg-[#1c1c1e] hover:bg-gray-100 dark:hover:bg-[#2c2c2e] border border-black/10 dark:border-white/5 transition-all duration-300 group",
				className,
			)}
		>
			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Extract"
						className="h-6 w-6 rounded-md text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
						onClick={onExtract}
					>
						<Download className="h-3.5 w-3.5" />
					</Button>
				</TooltipTrigger>
				<TooltipContent>Extract</TooltipContent>
			</Tooltip>

			<div
				aria-hidden="true"
				className="w-px h-3 bg-black/10 dark:bg-white/10 group-hover:bg-black/10 dark:group-hover:bg-white/20 transition-colors"
			/>

			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Toggle filters"
						className="h-6 w-6 rounded-md text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
						onClick={onFilterToggle}
					>
						<Filter className="h-3.5 w-3.5" />
					</Button>
				</TooltipTrigger>
				<TooltipContent>Filter</TooltipContent>
			</Tooltip>

			<div
				aria-hidden="true"
				className="w-px h-3 bg-black/10 dark:bg-white/10 group-hover:bg-black/10 dark:group-hover:bg-white/20 transition-colors"
			/>

			<LayoutSaveButton
				isDirty={isDirty}
				isPositionDirty={isPositionDirty}
				onSave={onSave}
				onSaveAsDefault={onSaveAsDefault}
				onReset={onReset}
				triggerClassName="h-6 w-6 rounded-md hover:bg-black/5 dark:hover:bg-white/10"
				iconClassName="h-3.5 w-3.5"
			/>
		</div>
	);
}
