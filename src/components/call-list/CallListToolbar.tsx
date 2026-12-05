"use client";

import type { GridApi } from "ag-grid-community";
import {
	Archive,
	Calendar,
	CheckCircle,
	Download,
	Filter,
	RotateCcw,
	Snowflake,
	Tag,
	Trash2,
} from "lucide-react";
import { CallCustomerCounter } from "@/components/shared/CallCustomerCounter";
import { CopyForEmailButton } from "@/components/shared/CopyForEmailButton";
import { LayoutSaveButton } from "@/components/shared/LayoutSaveButton";
import { MoveToMainButton } from "@/components/shared/MoveToMainButton";
import { RowValueFilter } from "@/components/shared/RowValueFilter";
import { SelectAllByVinButton } from "@/components/shared/SelectAllByVinButton";
import { StageTransferBadge } from "@/components/shared/StageTransferBadge";
import { ToolbarBadge } from "@/components/shared/ToolbarBadge";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CallGroup } from "@/domain/call-groups/callGroups";
import { useColumnLayoutTracker } from "@/hooks/useColumnLayoutTracker";
import {
	EMPTY_SELECTED_ROWS,
	useCopyForEmailRows,
} from "@/hooks/useCopyForEmailRows";
import { useT } from "@/hooks/useT";
import type { RowValueFilterOption } from "@/lib/rowValueFilter";
import { cn } from "@/lib/utils";
import type { CreateCallGroupInput } from "@/schemas/callGroup.schema";
import type { PartStatusDef, PendingRow } from "@/types";
import { AddGroupPopover } from "./AddGroupPopover";
import { MoveToGroupDropdown } from "./MoveToGroupDropdown";

export interface CallListToolbarProps {
	selectedRows?: PendingRow[];
	partStatuses?: PartStatusDef[];
	rowData?: PendingRow[];
	repairSystemOptions: RowValueFilterOption[];
	selectedRepairSystems: string[];
	onRepairSystemsChange: (value: string[]) => void;
	onExtract: () => void;
	onFilterToggle: () => void;
	onReserve: () => void;
	onUpdateStatus: (statusLabel: string) => void;
	onSendToBooking: () => void;
	onReorder: () => void;
	onArchive: () => void;
	onFreeze: () => void;
	onMoveToMain?: () => void;
	canMoveToMain?: boolean;
	onDelete: () => void;
	onSelectAllByVin: () => void;
	isSelectAllByVinDisabled: boolean;
	gridApi?: GridApi | null;
	callGroups?: readonly CallGroup[];
	onCreateGroup?: (input: CreateCallGroupInput) => Promise<CallGroup>;
	isGroupCreateDisabled?: boolean;
	onMoveToGroup?: (groupId: string | null) => void;
	canEditRows?: boolean;
}

export function CallListToolbar({
	selectedRows = EMPTY_SELECTED_ROWS,
	partStatuses = [],
	rowData = [],
	repairSystemOptions,
	selectedRepairSystems,
	onRepairSystemsChange,
	onExtract,
	onFilterToggle,
	onReserve,
	onUpdateStatus,
	onSendToBooking,
	onReorder,
	onArchive,
	onFreeze,
	onMoveToMain,
	canMoveToMain = false,
	onDelete,
	onSelectAllByVin,
	isSelectAllByVinDisabled,
	gridApi,
	callGroups = [],
	onCreateGroup,
	isGroupCreateDisabled = false,
	onMoveToGroup,
	canEditRows = true,
}: CallListToolbarProps) {
	const { t, lang } = useT();
	const { isDirty, isPositionDirty, saveLayout, saveAsDefault, resetLayout } =
		useColumnLayoutTracker("call-list");
	const copyForEmailRows = useCopyForEmailRows(selectedRows, gridApi);

	return (
		<div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 dark:bg-[#141416] p-1.5 rounded-lg border border-black/10 dark:border-white/5">
			<div className="flex flex-wrap items-center gap-2">
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							aria-label="Extract"
							className="bg-white dark:bg-[#1c1c1e] hover:bg-gray-100 dark:hover:bg-[#2c2c2e] text-gray-700 dark:text-gray-300 border-none rounded-md h-8 w-8"
							onClick={onExtract}
						>
							<Download className="h-3.5 w-3.5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Extract</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Filter"
							className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
							onClick={onFilterToggle}
						>
							<Filter className="h-3.5 w-3.5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Filter</TooltipContent>
				</Tooltip>

				<LayoutSaveButton
					isDirty={isDirty}
					isPositionDirty={isPositionDirty}
					onSave={saveLayout}
					onSaveAsDefault={saveAsDefault}
					onReset={resetLayout}
				/>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Reserve/Print Label"
							className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
							onClick={onReserve}
							disabled={selectedRows.length === 0}
						>
							<Tag className="h-3.5 w-3.5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Reserve/Print Label</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="ghost"
									size="icon"
									aria-label="Update Status"
									className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
									disabled={selectedRows.length === 0}
								>
									<CheckCircle className="h-4 w-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								align="end"
								className="bg-white dark:bg-[#1c1c1e] border-black/10 dark:border-white/10 text-black dark:text-white min-w-[160px]"
							>
								{partStatuses?.map((status) => {
									const isHex =
										status.color?.startsWith("#") ||
										status.color?.startsWith("rgb");
									const dotStyle = isHex
										? { backgroundColor: status.color }
										: undefined;
									const colorClass = isHex ? "" : status.color;

									return (
										<DropdownMenuItem
											key={status.id}
											onClick={() => onUpdateStatus(status.label)}
											className="flex items-center gap-2 focus:bg-black/5 dark:focus:bg-white/5 cursor-pointer"
										>
											<div
												className={cn("w-2 h-2 rounded-full", colorClass)}
												style={dotStyle}
											/>
											<span className="text-xs">{status.label}</span>
										</DropdownMenuItem>
									);
								})}
							</DropdownMenuContent>
						</DropdownMenu>
					</TooltipTrigger>
					<TooltipContent>Update Status</TooltipContent>
				</Tooltip>

				{(onCreateGroup || onMoveToGroup) && (
					<ToolbarBadge label={t("callGroups.groupActionsAria")} lang={lang}>
						{onCreateGroup && (
							<AddGroupPopover
								existingGroups={callGroups}
								onCreateGroup={onCreateGroup}
								disabled={isGroupCreateDisabled}
							/>
						)}
						{onMoveToGroup && (
							<MoveToGroupDropdown
								groups={callGroups}
								selectedCount={selectedRows.length}
								canEditRows={canEditRows}
								onMoveToGroup={onMoveToGroup}
							/>
						)}
					</ToolbarBadge>
				)}

				<div className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1" />

				<StageTransferBadge>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								aria-label="Send to Booking"
								className="text-green-500/80 hover:text-green-500 h-8 w-8"
								disabled={selectedRows.length === 0}
								onClick={onSendToBooking}
							>
								<Calendar className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Send to Booking</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								aria-label="Send to Reorder"
								className="text-orange-500/80 hover:text-orange-500 h-8 w-8"
								disabled={selectedRows.length === 0}
								onClick={onReorder}
							>
								<RotateCcw className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Send to Reorder</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								aria-label="Archive"
								className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
								disabled={selectedRows.length === 0}
								onClick={onArchive}
							>
								<Archive className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Archive</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								aria-label="Freeze"
								className="text-sky-600 dark:text-sky-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-sky-500/10 h-8 w-8"
								disabled={selectedRows.length === 0}
								onClick={onFreeze}
							>
								<Snowflake className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Freeze</TooltipContent>
					</Tooltip>

					{canMoveToMain && onMoveToMain && (
						<MoveToMainButton
							onClick={onMoveToMain}
							disabled={selectedRows.length === 0}
						/>
					)}
				</StageTransferBadge>

				<RowValueFilter
					options={repairSystemOptions}
					value={selectedRepairSystems}
					onChange={onRepairSystemsChange}
					placeholder="Repair system"
					ariaLabel="Filter repair system"
					emptyText="No repair systems found."
				/>
			</div>

			<div className="flex flex-wrap items-center gap-1.5 ml-auto shrink-0">
				<CopyForEmailButton rows={copyForEmailRows} />
				<SelectAllByVinButton
					onSelectAllByVin={onSelectAllByVin}
					isDisabled={isSelectAllByVinDisabled}
				/>
				<CallCustomerCounter rows={rowData} />
				<div className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1" />
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Delete"
							className="text-red-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 h-8 w-8"
							onClick={onDelete}
							disabled={selectedRows.length === 0}
						>
							<Trash2 className="h-3.5 w-3.5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Delete</TooltipContent>
				</Tooltip>
			</div>
		</div>
	);
}
