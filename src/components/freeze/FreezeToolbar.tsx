"use client";

import type { GridApi } from "ag-grid-community";
import { MoveRight } from "lucide-react";
import { CopyForEmailButton } from "@/components/shared/CopyForEmailButton";
import { GridToolsCapsule } from "@/components/shared/GridToolsCapsule";
import { SelectAllByVinButton } from "@/components/shared/SelectAllByVinButton";
import { SelectionToolsBadge } from "@/components/shared/SelectionToolsBadge";
import { StageTransferBadge } from "@/components/shared/StageTransferBadge";
import { VINLineCounter } from "@/components/shared/VINLineCounter";
import { Button } from "@/components/ui/button";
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
import type { PendingRow } from "@/types";

export interface FreezeToolbarProps {
	selectedRows?: PendingRow[];
	rowData?: PendingRow[];
	onExtract: () => void;
	onFilterToggle: () => void;
	onSelectAllByVin: () => void;
	isSelectAllByVinDisabled: boolean;
	/** Opens the "Move to…" unfreeze picker for the current selection. */
	onMoveTo?: () => void;
	gridApi?: GridApi | null;
}

export function FreezeToolbar({
	selectedRows = EMPTY_SELECTED_ROWS,
	rowData = [],
	onExtract,
	onFilterToggle,
	onSelectAllByVin,
	isSelectAllByVinDisabled,
	onMoveTo,
	gridApi,
}: FreezeToolbarProps) {
	const { isDirty, isPositionDirty, saveLayout, saveAsDefault, resetLayout } =
		useColumnLayoutTracker("freeze");
	const copyForEmailRows = useCopyForEmailRows(selectedRows, gridApi);

	return (
		<div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 dark:bg-[#141416] p-1.5 rounded-lg border border-black/10 dark:border-white/5">
			<div className="flex flex-wrap items-center gap-1.5">
				<StageTransferBadge>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								size="icon"
								variant="ghost"
								className="text-sky-600/80 dark:text-sky-400/80 hover:text-sky-600 dark:hover:text-sky-400 h-8 w-8"
								onClick={onMoveTo}
								disabled={selectedRows.length === 0 || !onMoveTo}
							>
								<MoveRight className="h-3.5 w-3.5" />
							</Button>
						</TooltipTrigger>
						<TooltipContent>Move to… (unfreeze)</TooltipContent>
					</Tooltip>
				</StageTransferBadge>
			</div>

			<div className="flex flex-nowrap items-center gap-1.5 ml-auto shrink-0">
				<SelectionToolsBadge>
					<CopyForEmailButton rows={copyForEmailRows} />
					<SelectAllByVinButton
						onSelectAllByVin={onSelectAllByVin}
						isDisabled={isSelectAllByVinDisabled}
					/>
				</SelectionToolsBadge>
				<VINLineCounter rows={rowData} />
				<GridToolsCapsule
					onExtract={onExtract}
					onFilterToggle={onFilterToggle}
					isDirty={isDirty}
					isPositionDirty={isPositionDirty}
					onSave={saveLayout}
					onSaveAsDefault={saveAsDefault}
					onReset={resetLayout}
				/>
			</div>
		</div>
	);
}
