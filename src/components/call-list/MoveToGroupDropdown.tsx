"use client";

import { FolderInput } from "lucide-react";
import { LocalizedScope } from "@/components/shared/LocalizedScope";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	type CallGroup,
	sortCallGroups,
} from "@/domain/call-groups/callGroups";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { getCallGroupColorStyle } from "./callGroupTheme";

interface MoveToGroupDropdownProps {
	groups: readonly CallGroup[];
	selectedCount: number;
	canEditRows: boolean;
	onMoveToGroup: (groupId: string | null) => void;
}

export function MoveToGroupDropdown({
	groups,
	selectedCount,
	canEditRows,
	onMoveToGroup,
}: MoveToGroupDropdownProps) {
	const { t, lang, dir } = useT();
	const menuDir = dir === "rtl" ? "rtl" : "ltr";
	const sortedGroups = sortCallGroups(groups);
	const isDisabled =
		selectedCount === 0 || !canEditRows || sortedGroups.length === 0;

	return (
		<DropdownMenu dir={menuDir}>
			<Tooltip>
				<DropdownMenuTrigger asChild>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label={t("callGroups.moveToGroupAria")}
							disabled={isDisabled}
							className="size-8 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
						>
							<FolderInput aria-hidden="true" className="size-4" />
						</Button>
					</TooltipTrigger>
				</DropdownMenuTrigger>
				<TooltipContent>
					<LocalizedScope lang={lang}>
						{t("callGroups.moveToGroup")}
					</LocalizedScope>
				</TooltipContent>
			</Tooltip>

			<DropdownMenuContent
				align="end"
				className="max-h-[min(20rem,60dvh)] overflow-y-auto overscroll-contain min-w-[190px] bg-popover text-popover-foreground border-border"
			>
				<DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
					<LocalizedScope lang={lang}>
						{t("callGroups.moveToGroup")}
					</LocalizedScope>
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					{sortedGroups.map((group) => {
						const style = getCallGroupColorStyle(group.color);
						return (
							<DropdownMenuItem
								key={group.id}
								onClick={() => onMoveToGroup(group.id)}
								className="flex items-center gap-2 text-xs cursor-pointer"
							>
								<span
									aria-hidden="true"
									className={cn("size-2 shrink-0 rounded-full", style.dotBg)}
								/>
								<span className="truncate">{group.name}</span>
							</DropdownMenuItem>
						);
					})}
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					onClick={() => onMoveToGroup(null)}
					className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer"
				>
					<span
						aria-hidden="true"
						className="size-2 shrink-0 rounded-full bg-muted-foreground/60"
					/>
					<LocalizedScope lang={lang}>
						{t("callGroups.moveToUngrouped")}
					</LocalizedScope>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
