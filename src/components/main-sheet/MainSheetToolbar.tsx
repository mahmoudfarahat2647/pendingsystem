"use client";

import type { GridApi } from "ag-grid-community";
import {
	Archive,
	Calendar,
	CheckCircle,
	Download,
	Filter,
	Lock,
	Phone,
	Printer,
	RotateCcw,
	Send,
	Snowflake,
	Tag,
	Trash2,
	Unlock,
} from "lucide-react";
import { CopyForEmailButton } from "@/components/shared/CopyForEmailButton";
import { LayoutSaveButton } from "@/components/shared/LayoutSaveButton";
import { PrintLabelBadge } from "@/components/shared/PrintLabelBadge";
import { SelectAllByVinButton } from "@/components/shared/SelectAllByVinButton";
import { StageTransferBadge } from "@/components/shared/StageTransferBadge";
import { VINLineCounter } from "@/components/shared/VINLineCounter";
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
import { useColumnLayoutTracker } from "@/hooks/useColumnLayoutTracker";
import {
	EMPTY_SELECTED_ROWS,
	useCopyForEmailRows,
} from "@/hooks/useCopyForEmailRows";
import { cn } from "@/lib/utils";
import type { PartStatusDef, PendingRow } from "@/types";

interface MainSheetToolbarProps {
	isLocked: boolean;
	selectedCount: number;
	selectedRows?: PendingRow[];
	onBooking: () => void;
	onArchive: () => void;
	onFreeze: () => void;
	onSendToCallList: () => void;
	onReorder: () => void;
	onDelete: () => void;
	onExtract: () => void;
	onFilterToggle: () => void;
	onLockToggle: () => void;
	onPrint: () => void;
	onReserve: () => void;
	onUpdateStatus?: (status: string) => void;
	partStatuses?: PartStatusDef[];
	activeFilter?: string | null;
	onFilterChange?: (status: string | null) => void;
	rowData?: PendingRow[];
	onSelectAllByVin: () => void;
	isSelectAllByVinDisabled: boolean;
	gridApi?: GridApi | null;
}

export const MainSheetToolbar = ({
	isLocked,
	selectedCount,
	selectedRows = EMPTY_SELECTED_ROWS,
	onBooking,
	onArchive,
	onFreeze,
	onSendToCallList,
	onReorder,
	onDelete,
	onExtract,
	onFilterToggle,
	onLockToggle,
	onPrint,
	onReserve,
	onUpdateStatus,
	partStatuses = [],
	activeFilter,
	onFilterChange,
	rowData = [],
	onSelectAllByVin,
	isSelectAllByVinDisabled,
	gridApi,
}: MainSheetToolbarProps) => {
	const { isDirty, isPositionDirty, saveLayout, saveAsDefault, resetLayout } =
		useColumnLayoutTracker("main-sheet");
	const copyForEmailRows = useCopyForEmailRows(selectedRows, gridApi);
	const uniqueVins = new Set(selectedRows.map((r) => r.vin).filter(Boolean));
	const isSingleVin = selectedRows.length > 0 && uniqueVins.size === 1;

	return (
		<div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 dark:bg-[#141416] p-2 rounded-xl border border-black/10 dark:border-white/5">
			<div className="flex flex-wrap items-center gap-2">
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label="Extract"
							className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 h-8 w-8"
							onClick={onExtract}
						>
							<Download className="h-4 w-4" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Extract</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label="Filter"
							className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 h-8 w-8"
							onClick={onFilterToggle}
						>
							<Filter className="h-4 w-4" />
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
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label="Update Status"
									className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 h-8 w-8"
									disabled={isLocked || selectedCount === 0}
								>
									<CheckCircle className="h-4 w-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								align="end"
								className="bg-white dark:bg-[#1c1c1e] border-black/10 dark:border-white/10 text-black dark:text-white min-w-[160px]"
							>
								{partStatuses?.map((status: PartStatusDef) => {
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
											onClick={() => onUpdateStatus?.(status.label)}
											className="flex items-center gap-2 focus:bg-black/5 dark:focus:bg-white/5 cursor-pointer"
										>
											<div
												className={cn("w-2 h-2 rounded-full", colorClass)}
												style={dotStyle}
											/>
											<span
												className="text-xs font-semibold"
												style={isHex ? { color: status.color } : undefined}
											>
												{status.label}
											</span>
										</DropdownMenuItem>
									);
								})}
							</DropdownMenuContent>
						</DropdownMenu>
					</TooltipTrigger>
					<TooltipContent>Update Status</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label="Share"
							className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 h-8 w-8"
						>
							<Send className="h-4 w-4" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Share</TooltipContent>
				</Tooltip>

				<div className="w-px h-6 bg-black/10 dark:bg-white/10 mx-1" />

				<PrintLabelBadge>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Print order"
								className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 h-8 w-8"
								onClick={onPrint}
								disabled={selectedCount === 0}
							>
								<Printer className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Print Order</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Reserve"
								className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 h-8 w-8"
								onClick={onReserve}
								disabled={isLocked || selectedCount === 0}
							>
								<Tag className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Reserve</TooltipContent>
					</Tooltip>
				</PrintLabelBadge>

				<StageTransferBadge>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Booking"
								className={cn(
									"h-8 w-8 transition-colors",
									isSingleVin && !isLocked
										? "text-green-500 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-500/10"
										: "text-gray-500 dark:text-gray-600 cursor-not-allowed opacity-50",
								)}
								disabled={isLocked || !isSingleVin}
								onClick={onBooking}
							>
								<Calendar className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>
							{!isSingleVin && selectedCount > 0
								? "Select items for a single VIN to book"
								: isLocked
									? "Sheet is locked"
									: "Booking"}
						</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Archive"
								className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 h-8 w-8"
								disabled={isLocked || selectedCount === 0}
								onClick={onArchive}
							>
								<Archive className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Archive</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Freeze"
								className="text-sky-600 dark:text-sky-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-sky-500/10 h-8 w-8"
								disabled={isLocked || selectedCount === 0}
								onClick={onFreeze}
							>
								<Snowflake className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Freeze</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Send to Call List"
								onClick={onSendToCallList}
								disabled={isLocked || selectedCount === 0}
								className="text-orange-500/80 hover:text-orange-500 hover:bg-orange-500/10 h-8 w-8"
							>
								<Phone className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Send to Call List</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label="Reorder"
								onClick={onReorder}
								disabled={isLocked || selectedCount === 0}
								className="text-orange-500/80 hover:text-orange-500 hover:bg-orange-500/10 h-8 w-8"
							>
								<RotateCcw className="h-4 w-4" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Reorder</TooltipContent>
					</Tooltip>
				</StageTransferBadge>

				<div className="flex items-center gap-1.5 px-2">
					{partStatuses?.map((status: PartStatusDef) => {
						const isHex =
							status.color?.startsWith("#") || status.color?.startsWith("rgb");
						const buttonStyle = isHex
							? { backgroundColor: status.color }
							: undefined;
						const colorClass = isHex
							? ""
							: status.color?.replace?.("text-", "bg-")?.split?.(" ")?.[0] ||
								"bg-gray-400";

						return (
							<Tooltip key={status.id}>
								<TooltipTrigger asChild>
									<button
										type="button"
										aria-label={`Filter status: ${status.label}`}
										aria-pressed={activeFilter === status.label}
										onClick={() => onFilterChange?.(status.label)}
										className={cn(
											"w-3 h-3 rounded-full transition-all duration-200 hover:scale-125 hover:shadow-[0_0_8px_rgba(255,255,255,0.2)]",
											colorClass,
											activeFilter === status.label
												? "ring-2 ring-black dark:ring-white ring-offset-2 ring-offset-gray-50 dark:ring-offset-[#141416] scale-110"
												: "opacity-40 grayscale-[0.5] hover:opacity-100 hover:grayscale-0",
										)}
										style={buttonStyle}
									/>
								</TooltipTrigger>
								<TooltipContent>{status.label}</TooltipContent>
							</Tooltip>
						);
					})}
					{activeFilter && (
						<button
							type="button"
							onClick={() => onFilterChange?.(null)}
							className="text-[10px] text-gray-500 hover:text-gray-800 dark:hover:text-gray-300 ml-1 font-bold uppercase tracking-wider"
						>
							Clear
						</button>
					)}
				</div>
			</div>

			<div className="flex flex-wrap items-center gap-2 ml-auto shrink-0">
				<CopyForEmailButton rows={copyForEmailRows} />
				<SelectAllByVinButton
					onSelectAllByVin={onSelectAllByVin}
					isDisabled={isSelectAllByVinDisabled}
				/>
				<VINLineCounter rows={rowData} />

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							size="icon"
							variant="ghost"
							aria-label={isLocked ? "Unlock Sheet" : "Lock Sheet"}
							className={cn(
								"h-8 w-8 rounded-lg transition-all duration-200",
								isLocked
									? "text-red-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10"
									: "text-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10",
							)}
							onClick={onLockToggle}
						>
							{isLocked ? (
								<Lock className="h-4 w-4" />
							) : (
								<Unlock className="h-4 w-4" />
							)}
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						{isLocked ? "Unlock Sheet" : "Lock Sheet"}
					</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							type="button"
							size="icon"
							variant="ghost"
							aria-label="Delete"
							className="text-red-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 h-8 w-8"
							onClick={onDelete}
							disabled={isLocked || selectedCount === 0}
						>
							<Trash2 className="h-4 w-4" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Delete</TooltipContent>
				</Tooltip>
			</div>
		</div>
	);
};
