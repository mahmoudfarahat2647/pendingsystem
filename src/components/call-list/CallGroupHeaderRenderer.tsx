"use client";

import type { ICellRendererParams } from "ag-grid-community";
import {
	ArrowDown,
	ArrowUp,
	ChevronDown,
	ChevronRight,
	MoreHorizontal,
	Palette,
	Pencil,
	Trash2,
} from "lucide-react";
import { createContext, memo, useContext } from "react";
import { LocalizedScope } from "@/components/shared/LocalizedScope";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import {
	type CallGroupHeaderGridRow,
	type CallListGridRow,
	isCallGroupHeaderRow,
} from "./callGroupGridAdapter";
import { getCallGroupColorStyle } from "./callGroupTheme";

export interface CallGroupHeaderRendererExtraParams {
	onToggleCollapse?: (groupKey: string) => void;
	onOpenRename?: (groupId: string) => void;
	onOpenChangeColor?: (groupId: string) => void;
	onMoveUp?: (groupId: string) => void;
	onMoveDown?: (groupId: string) => void;
	onRequestDelete?: (groupId: string) => void;
	dragOverGroupKey?: string | null;
	isMutationLocked?: boolean;
}

export interface CallGroupHeaderContextValue {
	onToggleCollapse: (groupKey: string) => void;
	onOpenRename: (groupId: string) => void;
	onOpenChangeColor: (groupId: string) => void;
	onMoveUp: (groupId: string) => void;
	onMoveDown: (groupId: string) => void;
	onRequestDelete: (groupId: string) => void;
	dragOverGroupKey: string | null;
	isMutationLocked: boolean;
}

const CallGroupHeaderContext =
	createContext<CallGroupHeaderContextValue | null>(null);

export const CallGroupHeaderProvider = CallGroupHeaderContext.Provider;

export type CallGroupHeaderRendererParams =
	ICellRendererParams<CallListGridRow> & CallGroupHeaderRendererExtraParams;

export const CallGroupHeaderRenderer = memo(function CallGroupHeaderRenderer(
	params: CallGroupHeaderRendererParams,
) {
	const ctx = useContext(CallGroupHeaderContext);
	const { t, lang, dir } = useT();
	const layoutDir = dir === "rtl" ? "rtl" : "ltr";
	const data = params.data;
	if (!data || !isCallGroupHeaderRow(data)) {
		return null;
	}

	const onToggleCollapse = ctx?.onToggleCollapse ?? params.onToggleCollapse;
	const onOpenRename = ctx?.onOpenRename ?? params.onOpenRename;
	const onOpenChangeColor = ctx?.onOpenChangeColor ?? params.onOpenChangeColor;
	const onMoveUp = ctx?.onMoveUp ?? params.onMoveUp;
	const onMoveDown = ctx?.onMoveDown ?? params.onMoveDown;
	const onRequestDelete = ctx?.onRequestDelete ?? params.onRequestDelete;
	const dragOverGroupKey = ctx ? ctx.dragOverGroupKey : params.dragOverGroupKey;
	const isMutationLocked = ctx
		? ctx.isMutationLocked
		: Boolean(params.isMutationLocked);

	const headerData: CallGroupHeaderGridRow = data;
	const style = getCallGroupColorStyle(headerData.color);
	const isDragTarget = dragOverGroupKey === headerData.groupKey;
	const groupId = headerData.groupId;

	return (
		<div
			dir={layoutDir}
			data-testid={`call-group-header-${headerData.groupKey}`}
			className={cn(
				"flex h-full w-full items-center justify-between gap-2 border-b border-border bg-card px-3 select-none",
				style.accentBorder,
				style.headerTint,
				isDragTarget && style.dropRingClass,
			)}
		>
			<button
				type="button"
				aria-expanded={!headerData.collapsed}
				aria-label={`${t("callGroups.toggleGroupAria")}: ${headerData.name}`}
				onClick={(e) => {
					e.stopPropagation();
					onToggleCollapse?.(headerData.groupKey);
				}}
				className="flex min-w-0 flex-1 items-center gap-2 py-1 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
			>
				{headerData.collapsed ? (
					<ChevronRight
						aria-hidden="true"
						className="size-4 shrink-0 text-muted-foreground transition-transform rtl:rotate-180"
					/>
				) : (
					<ChevronDown
						aria-hidden="true"
						className="size-4 shrink-0 text-muted-foreground transition-transform"
					/>
				)}

				<span
					aria-hidden="true"
					className={cn("size-2.5 shrink-0 rounded-full", style.dotBg)}
				/>

				<span className="truncate text-sm font-semibold text-foreground">
					{headerData.isUngrouped ? (
						<LocalizedScope lang={lang}>{headerData.name}</LocalizedScope>
					) : (
						headerData.name
					)}
				</span>

				<Badge
					variant="outline"
					className={cn(
						"h-5 shrink-0 px-1.5 text-xs font-medium tabular-nums",
						style.badgeClass,
					)}
				>
					{headerData.count}
				</Badge>
			</button>

			{!headerData.isUngrouped && groupId && (
				<DropdownMenu dir={layoutDir}>
					<DropdownMenuTrigger asChild>
						<Button
							type="button"
							size="icon"
							variant="ghost"
							aria-label={`${t("callGroups.groupActionsAria")}: ${headerData.name}`}
							disabled={isMutationLocked}
							onClick={(e) => e.stopPropagation()}
							className="size-7 shrink-0 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
						>
							<MoreHorizontal aria-hidden="true" className="size-4" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						align="end"
						className="min-w-[170px] bg-popover text-popover-foreground border-border"
						onClick={(e) => e.stopPropagation()}
					>
						<DropdownMenuGroup>
							<DropdownMenuItem
								onClick={() => onOpenRename?.(groupId)}
								className="gap-2 text-xs cursor-pointer"
							>
								<Pencil aria-hidden="true" className="size-3.5" />
								<LocalizedScope lang={lang}>
									{t("callGroups.rename")}
								</LocalizedScope>
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={() => onOpenChangeColor?.(groupId)}
								className="gap-2 text-xs cursor-pointer"
							>
								<Palette aria-hidden="true" className="size-3.5" />
								<LocalizedScope lang={lang}>
									{t("callGroups.changeColor")}
								</LocalizedScope>
							</DropdownMenuItem>
						</DropdownMenuGroup>

						<DropdownMenuSeparator />

						<DropdownMenuGroup>
							<DropdownMenuItem
								disabled={!headerData.canMoveUp}
								onClick={() => onMoveUp?.(groupId)}
								className="gap-2 text-xs cursor-pointer"
							>
								<ArrowUp aria-hidden="true" className="size-3.5" />
								<LocalizedScope lang={lang}>
									{t("callGroups.moveUp")}
								</LocalizedScope>
							</DropdownMenuItem>
							<DropdownMenuItem
								disabled={!headerData.canMoveDown}
								onClick={() => onMoveDown?.(groupId)}
								className="gap-2 text-xs cursor-pointer"
							>
								<ArrowDown aria-hidden="true" className="size-3.5" />
								<LocalizedScope lang={lang}>
									{t("callGroups.moveDown")}
								</LocalizedScope>
							</DropdownMenuItem>
						</DropdownMenuGroup>

						<DropdownMenuSeparator />

						<DropdownMenuGroup>
							<DropdownMenuItem
								onClick={() => onRequestDelete?.(groupId)}
								className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
							>
								<Trash2 aria-hidden="true" className="size-3.5" />
								<LocalizedScope lang={lang}>
									{t("callGroups.deleteGroup")}
								</LocalizedScope>
							</DropdownMenuItem>
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</div>
	);
});
