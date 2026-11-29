import type { ICellRendererParams } from "ag-grid-community";
import { Bell, Link2, Paperclip, StickyNote } from "lucide-react";
import { useEffect, useRef } from "react";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { isOrderStage, type OrderStage } from "@/domain/order/orderStage";
import {
	getEffectiveNoteHistory,
	normalizeVin,
} from "@/domain/order/orderWorkflow";
import {
	getRelatedVinPartsForStage,
	type RelatedVinPartCounts,
} from "@/domain/order/relatedVinParts";
import { ORDER_STAGE_TAB_INFO } from "@/lib/orderStage";
import { cn } from "@/lib/utils";
import type { PendingRow } from "@/types";

export interface ActionCellRendererCustomParams {
	onNoteClick?: (row: PendingRow) => void;
	onReminderClick?: (row: PendingRow) => void;
	onAttachClick?: (row: PendingRow) => void;
	isLocked?: boolean;
	stage?: OrderStage;
	relatedVinSummary?: RelatedVinPartCounts;
	onRelatedVinClick?: (vin: string) => void;
}

type ActionCellRendererParams = ICellRendererParams<PendingRow> &
	ActionCellRendererCustomParams;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function readCallback(
	primary: ((row: PendingRow) => void) | undefined,
	fallbackSource: unknown,
	key: "onAttachClick" | "onNoteClick" | "onReminderClick",
): ((row: PendingRow) => void) | undefined {
	if (primary) return primary;
	if (!isRecord(fallbackSource)) return undefined;
	const candidate = fallbackSource[key];
	return typeof candidate === "function"
		? (candidate as (row: PendingRow) => void)
		: undefined;
}

function readVinCallback(
	primary: ((vin: string) => void) | undefined,
	fallbackSource: unknown,
): ((vin: string) => void) | undefined {
	if (primary) return primary;
	if (!isRecord(fallbackSource)) return undefined;
	const candidate = fallbackSource.onRelatedVinClick;
	return typeof candidate === "function"
		? (candidate as (vin: string) => void)
		: undefined;
}

function readRelatedSummary(
	primary: RelatedVinPartCounts | undefined,
	fallbackSource: unknown,
): RelatedVinPartCounts | undefined {
	if (primary) return primary;
	if (!isRecord(fallbackSource)) return undefined;
	const candidate = fallbackSource.relatedVinSummary;
	return candidate instanceof Map &&
		"savedRows" in candidate &&
		candidate.savedRows instanceof Map
		? (candidate as RelatedVinPartCounts)
		: undefined;
}

function readIsLocked(
	primary: boolean | undefined,
	fallbackSource: unknown,
): boolean {
	if (typeof primary === "boolean") return primary;
	if (!isRecord(fallbackSource)) return false;
	return fallbackSource.isLocked === true;
}

function readStage(
	primary: OrderStage | undefined,
	fallbackSource: unknown,
): OrderStage | undefined {
	if (isOrderStage(primary)) return primary;
	if (!isRecord(fallbackSource)) return undefined;
	return isOrderStage(fallbackSource.stage) ? fallbackSource.stage : undefined;
}

// Action Cell Renderer - shows icons for attachment, note, reminder, and optional related VIN lookup
export const ActionCellRenderer = (params: ActionCellRendererParams) => {
	const relatedButtonRef = useRef<HTMLButtonElement>(null);
	const colParams: unknown = params.colDef?.cellRendererParams;

	const onAttachClick = readCallback(
		params.onAttachClick,
		colParams,
		"onAttachClick",
	);
	const onNoteClick = readCallback(
		params.onNoteClick,
		colParams,
		"onNoteClick",
	);
	const onReminderClick = readCallback(
		params.onReminderClick,
		colParams,
		"onReminderClick",
	);
	const isLocked = readIsLocked(params.isLocked, colParams);
	const stage = readStage(params.stage, colParams);
	const relatedVinSummary = readRelatedSummary(
		params.relatedVinSummary,
		colParams,
	);
	const onRelatedVinClick = readVinCallback(
		params.onRelatedVinClick,
		colParams,
	);

	const onRelatedVinClickRef = useRef(onRelatedVinClick);
	onRelatedVinClickRef.current = onRelatedVinClick;

	const data = params.data;
	const normalizedVin = data?.vin ? normalizeVin(data.vin) : "";
	const savedRow = data?.id
		? relatedVinSummary?.savedRows.get(data.id)
		: undefined;
	const { showLink, total, locations } = data
		? getRelatedVinPartsForStage(relatedVinSummary, data.vin, stage)
		: { showLink: false, total: 0, locations: [] };
	const hasRelatedParts = Boolean(
		onRelatedVinClick &&
			normalizedVin &&
			showLink &&
			savedRow?.vin === normalizedVin &&
			savedRow.stage === stage,
	);

	useEffect(() => {
		const button = relatedButtonRef.current;
		if (!button || !hasRelatedParts || !normalizedVin) return;

		const stopMouseDown = (event: MouseEvent) => {
			event.stopPropagation();
		};
		const activate = (event: MouseEvent) => {
			event.stopPropagation();
			onRelatedVinClickRef.current?.(normalizedVin);
		};

		button.addEventListener("mousedown", stopMouseDown);
		button.addEventListener("click", activate);
		return () => {
			button.removeEventListener("mousedown", stopMouseDown);
			button.removeEventListener("click", activate);
		};
	}, [normalizedVin, hasRelatedParts]);

	if (!data) return null;

	const editButtonClass = (active: boolean) =>
		cn(
			"transition-colors",
			active
				? undefined
				: "text-gray-500 dark:text-gray-600 hover:text-gray-700 dark:hover:text-gray-400",
			isLocked && "pointer-events-none",
		);

	return (
		<div className="flex items-center justify-center w-full gap-2.5 h-full px-1.5">
			<button
				type="button"
				className={cn(
					editButtonClass(Boolean(data.hasAttachment)),
					data.hasAttachment && "text-indigo-600 dark:text-indigo-400",
				)}
				title="Attachment"
				disabled={isLocked}
				onClick={(e) => {
					e.stopPropagation();
					onAttachClick?.(data);
				}}
			>
				<Paperclip className="size-3.5" />
			</button>
			<button
				type="button"
				className={cn(
					editButtonClass(Boolean(getEffectiveNoteHistory(data))),
					getEffectiveNoteHistory(data) && "text-renault-yellow",
				)}
				title="Note"
				disabled={isLocked}
				onClick={(e) => {
					e.stopPropagation();
					onNoteClick?.(data);
				}}
			>
				<StickyNote className="size-3.5" />
			</button>
			<button
				type="button"
				className={cn(
					editButtonClass(Boolean(data.reminder)),
					data.reminder && "text-renault-yellow",
				)}
				title="Reminder"
				disabled={isLocked}
				onClick={(e) => {
					e.stopPropagation();
					onReminderClick?.(data);
				}}
			>
				<Bell className="size-3.5" />
			</button>
			{onRelatedVinClick &&
				(hasRelatedParts ? (
					<Tooltip>
						<TooltipTrigger asChild>
							<button
								ref={relatedButtonRef}
								type="button"
								data-related-vin-button
								aria-label={`Related parts for VIN ${normalizedVin} (${total})`}
								onKeyDown={(event) => {
									if (event.key !== "Tab") event.stopPropagation();
								}}
								className={cn(
									"inline-flex size-5 shrink-0 items-center justify-center rounded-md transition-colors",
									"text-[hsl(var(--related-vin-accent)/0.85)] hover:text-[hsl(var(--related-vin-accent))] hover:bg-accent",
									"focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
								)}
							>
								<Link2 className="size-3.5" />
							</button>
						</TooltipTrigger>
						<TooltipContent side="bottom" align="start" className="text-xs">
							<div className="font-semibold text-popover-foreground mb-1">
								Related parts
							</div>
							<div className="flex flex-col gap-0.5 text-muted-foreground">
								{locations.map(({ stage: locationStage, count }) => (
									<div key={locationStage}>
										{ORDER_STAGE_TAB_INFO[locationStage].name} · {count}
									</div>
								))}
							</div>
						</TooltipContent>
					</Tooltip>
				) : (
					<span aria-hidden="true" className="inline-flex size-5 shrink-0" />
				))}
		</div>
	);
};
