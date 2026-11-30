"use client";

import type { GridApi } from "ag-grid-community";
import {
	Archive,
	Calendar,
	CheckCircle,
	Download,
	FileCheck,
	Filter,
	Link,
	Pencil,
	Phone,
	Plus,
	Printer,
	Send,
	Snowflake,
	Tag,
	Trash2,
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
import { hasMixedVinSelection } from "@/domain/order/orderWorkflow";
import { useColumnLayoutTracker } from "@/hooks/useColumnLayoutTracker";
import {
	EMPTY_SELECTED_ROWS,
	useCopyForEmailRows,
} from "@/hooks/useCopyForEmailRows";
import { cn } from "@/lib/utils";
import type { PartStatus, PendingRow } from "@/types";

interface OrdersToolbarProps {
	selectedCount: number;
	selectedRows?: PendingRow[];
	onAddEdit: () => void;
	onDelete: () => void;
	onCommit: () => void;
	onBooking: () => void;
	onBulkAttach: () => void;
	onPrint: () => void;
	onReserve: () => void;
	onArchive: () => void;
	onFreeze: () => void;
	onShareToLogistics: () => void;
	onExtract: () => void;
	onSetAllRDate: () => void;
	onFilterToggle: () => void;
	partStatuses?: PartStatus[];
	onUpdateStatus?: (status: string) => void;
	onCallList: () => void;
	rowData?: PendingRow[];
	onSelectAllByVin: () => void;
	isSelectAllByVinDisabled: boolean;
	gridApi?: GridApi | null;
}

export const OrdersToolbar = ({
	selectedCount,
	selectedRows = EMPTY_SELECTED_ROWS,
	onAddEdit,
	onDelete,
	onCommit,
	onBooking,
	onBulkAttach,
	onPrint,
	onReserve,
	onArchive,
	onFreeze,
	onShareToLogistics,
	onExtract,
	onSetAllRDate,
	onFilterToggle,
	partStatuses = [],
	onUpdateStatus,
	onCallList,
	rowData = [],
	onSelectAllByVin,
	isSelectAllByVinDisabled,
	gridApi,
}: OrdersToolbarProps) => {
	const { isDirty, isPositionDirty, saveLayout, saveAsDefault, resetLayout } =
		useColumnLayoutTracker("orders");
	const copyForEmailRows = useCopyForEmailRows(selectedRows, gridApi);
	const uniqueVins = new Set(selectedRows.map((r) => r.vin).filter(Boolean));
	const _isSingleVin = selectedRows.length > 0 && uniqueVins.size === 1;
	const hasMixedVins = hasMixedVinSelection(selectedRows);
	const isEditDisabled = selectedCount > 0 && hasMixedVins;

	return (
		<div
			className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 dark:bg-[#141416] p-1.5 rounded-lg border border-black/10 dark:border-white/5"
			suppressHydrationWarning={true}
		>
			<div
				className="flex flex-wrap items-center gap-1.5"
				suppressHydrationWarning={true}
			>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							className={cn(
								"transition-all duration-300 h-8 w-8",
								selectedCount > 0
									? "bg-amber-500 hover:bg-amber-600 text-black"
									: "bg-renault-yellow hover:bg-renault-yellow/90 text-black",
								isEditDisabled && "opacity-50 cursor-not-allowed",
							)}
							size="icon"
							aria-label={
								isEditDisabled
									? "Cannot edit multiple VINs at once"
									: selectedCount > 0
										? "Edit order"
										: "Create order"
							}
							onClick={onAddEdit}
							disabled={isEditDisabled}
						>
							{selectedCount > 0 ? (
								<Pencil className="h-4 w-4" />
							) : (
								<Plus className="h-4 w-4" />
							)}
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						{isEditDisabled
							? "Cannot edit multiple VINs at once. Select items with the same VIN to edit."
							: selectedCount > 0
								? `Edit ${selectedCount > 1 ? "Orders" : "Order"}`
								: "Create Order"}
					</TooltipContent>
				</Tooltip>

				<div
					className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1"
					suppressHydrationWarning={true}
				/>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Set all R/DATE to today"
							className="text-amber-600 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-500/10 h-8 w-8 font-bold"
							onClick={onSetAllRDate}
						>
							<span className="text-sm font-black leading-none">R</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent>Set All R/DATE to Today</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Share to logistics"
							className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
							onClick={onShareToLogistics}
							disabled={selectedCount === 0}
						>
							<Send className="h-3.5 w-3.5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Share to Logistics</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Set link or path"
							className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-500/10 h-8 w-8"
							onClick={onBulkAttach}
							disabled={selectedCount === 0}
						>
							<Link className="h-3.5 w-3.5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Set Link / Path</TooltipContent>
				</Tooltip>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Extract"
							className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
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
							aria-label="Toggle filters"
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

				<div
					className="w-px h-5 bg-black/10 dark:bg-white/10 mx-1"
					suppressHydrationWarning={true}
				/>

				<Tooltip>
					<TooltipTrigger asChild>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="ghost"
									size="icon"
									aria-label="Update part status"
									className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
									disabled={selectedCount === 0}
								>
									<CheckCircle className="h-4 w-4" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								align="end"
								className="bg-white dark:bg-[#1c1c1e] border-black/10 dark:border-white/10 text-black dark:text-white min-w-[160px]"
							>
								{partStatuses.map((status) => {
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

				<PrintLabelBadge>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								size="icon"
								variant="ghost"
								aria-label="Print order"
								className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
								onClick={onPrint}
								disabled={selectedCount === 0}
							>
								<Printer className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Print Order</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								type="button"
								size="icon"
								variant="ghost"
								aria-label="Set label"
								className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
								onClick={onReserve}
								disabled={selectedCount === 0}
							>
								<Tag className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Set Label</TooltipContent>
					</Tooltip>
				</PrintLabelBadge>

				<StageTransferBadge>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								aria-label="Archive"
								className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white h-8 w-8"
								disabled={selectedCount === 0}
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
								disabled={selectedCount === 0}
								onClick={onFreeze}
							>
								<Snowflake className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Freeze</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								aria-label="Booking"
								className={cn(
									"h-8 w-8 transition-colors",
									selectedCount > 0
										? "text-green-500 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-500/10"
										: "text-gray-500 dark:text-gray-600 cursor-not-allowed opacity-50",
								)}
								disabled={selectedCount === 0}
								onClick={onBooking}
							>
								<Calendar className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>
							{selectedCount === 0
								? "Select items to book"
								: uniqueVins.size > 1
									? `Book items for ${uniqueVins.size} customers`
									: "Booking"}
						</TooltipContent>
					</Tooltip>

					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								aria-label="Send to call list"
								className="text-orange-500/80 hover:text-orange-500 h-8 w-8"
								onClick={onCallList}
								disabled={selectedCount === 0}
							>
								<Phone className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Send to Call List</TooltipContent>
					</Tooltip>
				</StageTransferBadge>

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							className="bg-green-600 hover:bg-green-500 text-white border-none rounded-md h-8 w-28"
							aria-label="Commit to main sheet"
							onClick={onCommit}
							disabled={selectedCount === 0}
						>
							<FileCheck className="h-5 w-5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Commit to Main Sheet</TooltipContent>
				</Tooltip>
			</div>

			<div
				className="flex flex-wrap items-center gap-1.5 ml-auto shrink-0"
				suppressHydrationWarning={true}
			>
				<CopyForEmailButton rows={copyForEmailRows} />
				<SelectAllByVinButton
					onSelectAllByVin={onSelectAllByVin}
					isDisabled={isSelectAllByVinDisabled}
				/>
				<VINLineCounter rows={rowData} />

				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							size="icon"
							variant="ghost"
							aria-label="Delete"
							className="text-red-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 h-8 w-8"
							onClick={onDelete}
							disabled={selectedCount === 0}
						>
							<Trash2 className="h-3.5 w-3.5" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>Delete</TooltipContent>
				</Tooltip>
			</div>
		</div>
	);
};
