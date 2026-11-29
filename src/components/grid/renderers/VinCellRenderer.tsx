import type { ICellRendererParams } from "ag-grid-community";
import { Link2 } from "lucide-react";
import { useEffect, useRef } from "react";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { OrderStage } from "@/domain/order/orderStage";
import { normalizeVin } from "@/domain/order/orderWorkflow";
import type { RelatedVinPartCounts } from "@/domain/order/relatedVinParts";
import { ORDER_STAGE_TAB_INFO } from "@/lib/orderStage";
import { getVinColor } from "@/lib/utils";
import type { PendingRow } from "@/types";

// VIN Cell Renderer - applies unique branded 'tonal' style based on VIN
type RelatedVinParams = ICellRendererParams<PendingRow> & {
	stage?: OrderStage;
	counts?: RelatedVinPartCounts;
	activeVin?: string | null;
	onToggleVin?: (vin: string) => void;
};

export const VinCellRenderer = (params: RelatedVinParams) => {
	const buttonRef = useRef<HTMLButtonElement>(null);
	const toggleRef = useRef(params.onToggleVin);
	toggleRef.current = params.onToggleVin;
	const vin = params.value as string;
	useEffect(() => {
		const button = buttonRef.current;
		if (!button || !vin) return;
		const stopMouseDown = (event: MouseEvent) => event.stopPropagation();
		const activate = (event: MouseEvent) => {
			event.stopPropagation();
			toggleRef.current?.(normalizeVin(vin));
		};
		button.addEventListener("mousedown", stopMouseDown);
		button.addEventListener("click", activate);
		return () => {
			button.removeEventListener("mousedown", stopMouseDown);
			button.removeEventListener("click", activate);
		};
	}, [vin, params.counts, params.stage]);
	if (!vin) return null;

	const style = getVinColor(vin);
	const normalized = normalizeVin(vin);
	const related = params.counts?.get(normalized);
	const locations = Object.entries(related ?? {}).filter(
		([stage, count]) => stage !== params.stage && count > 0,
	);
	const count = locations.reduce((sum, [, value]) => sum + value, 0);

	return (
		<div className="flex items-center justify-center h-full py-1">
			<span
				className="inline-flex items-center justify-center px-4 py-2 leading-none rounded-full text-[12px] font-bold shadow-sm border border-transparent"
				style={{
					backgroundColor: style.bg,
					color: style.text,
					borderColor: style.border,
				}}
			>
				{vin}
				{count > 0 && params.onToggleVin && (
					<Tooltip>
						<TooltipTrigger asChild>
							<button
								type="button"
								aria-label={`Filter VIN ${vin}, ${count} related parts`}
								aria-pressed={params.activeVin === normalized}
								className="ml-2 flex items-center gap-1 border-l border-current pl-2 focus-visible:outline focus-visible:outline-2 aria-pressed:rounded aria-pressed:bg-white/20"
								ref={buttonRef}
								data-vin-filter-button
								onKeyDown={(event) => {
									if (event.key !== "Tab") event.stopPropagation();
								}}
							>
								<Link2 size={14} />+{count}
							</button>
						</TooltipTrigger>
						<TooltipContent>
							{locations.map(([stage, value]) => (
								<div key={stage}>
									{ORDER_STAGE_TAB_INFO[stage as OrderStage].name} · {value}
								</div>
							))}
						</TooltipContent>
					</Tooltip>
				)}
			</span>
		</div>
	);
};
