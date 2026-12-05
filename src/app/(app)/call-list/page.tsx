"use client";

import type {
	CellValueChangedEvent,
	FilterChangedEvent,
	FilterModel,
	GridApi,
	IsFullWidthRowParams,
	RowDragEndEvent,
	RowDragMoveEvent,
	RowHeightParams,
} from "ag-grid-community";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
	CallGroupEditDialog,
	type CallGroupEditMode,
} from "@/components/call-list/CallGroupEditDialog";
import {
	type CallGroupHeaderContextValue,
	CallGroupHeaderProvider,
	CallGroupHeaderRenderer,
} from "@/components/call-list/CallGroupHeaderRenderer";
import { CallListToolbar } from "@/components/call-list/CallListToolbar";
import {
	type CallListGridRow,
	createCallListPostSortRows,
	enhanceCallListColumnsForGroups,
	exportCallListCsvWithoutGroups,
	isCallGroupHeaderRow,
	resolveGridDropTargetGroupId,
	toCallListGridRows,
} from "@/components/call-list/callGroupGridAdapter";
import { DynamicDataGrid as DataGrid } from "@/components/grid";
import { BookingCalendarModal } from "@/components/shared/BookingCalendarModal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { getCallColumns } from "@/components/shared/GridConfig";
import { InfoLabel } from "@/components/shared/InfoLabel";
import { MoveToMainConfirmDialog } from "@/components/shared/MoveToMainConfirmDialog";
import { ReorderReasonDialog } from "@/components/shared/ReorderReasonDialog";
import { RowModals } from "@/components/shared/RowModals";
import {
	type CallGroup,
	countMatchingRowsByGroupKey,
	projectCallListRows,
	resolveRowGroupKey,
	UNGROUPED_GROUP_KEY,
} from "@/domain/call-groups/callGroups";
import { filterRowsByAgFilterModel } from "@/domain/call-groups/callListFilter";
import { filterReservedRows } from "@/domain/order/orderWorkflow";
import {
	useCallGroupsQuery,
	useCreateCallGroupMutation,
	useDeleteCallGroupMutation,
	useUpdateCallGroupMutation,
} from "@/hooks/queries/useCallGroupsQuery";
import { useOrdersQuery } from "@/hooks/queries/useOrdersQuery";
import { useCollapsedCallGroups } from "@/hooks/useCollapsedCallGroups";
import { useDraftSession } from "@/hooks/useDraftSession";
import { useRowModals } from "@/hooks/useRowModals";
import { useSelectAllByVin } from "@/hooks/useSelectAllByVin";
import { useSelectedRowsSync } from "@/hooks/useSelectedRowsSync";
import { useT } from "@/hooks/useT";
import { trySelectRowsByVin } from "@/lib/ag-grid-helpers";
import { printReservationLabels } from "@/lib/printing/reservationLabels";
import {
	filterRowsByValues,
	getRepairSystemValue,
	getRowValueFilterOptions,
} from "@/lib/rowValueFilter";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";
import { useCallListModals } from "./useCallListModals";
import { useCallListPageActions } from "./useCallListPageActions";

const EMPTY_CALL_GROUPS: CallGroup[] = [];

export default function CallListPage() {
	const { t } = useT();
	const { data: callRowData = [] } = useOrdersQuery("call");
	const { data: freezeRowData = [] } = useOrdersQuery("freeze");
	const { data: callGroupsData } = useCallGroupsQuery();
	const callGroups = callGroupsData ?? EMPTY_CALL_GROUPS;
	const createCallGroupMutation = useCreateCallGroupMutation();
	const updateCallGroupMutation = useUpdateCallGroupMutation();
	const deleteCallGroupMutation = useDeleteCallGroupMutation();

	// Draft session for undo/redo
	const {
		workingRows: draftWorkingRows,
		dirty: draftDirty,
		applyCommand,
		saving: draftSaving,
	} = useDraftSession("call");

	// Use draft working rows if available, fallback to query data
	const effectiveData = draftWorkingRows || callRowData;

	const checkNotifications = useAppStore((state) => state.checkNotifications);

	useEffect(() => {
		if (callRowData) {
			checkNotifications();
		}
	}, [callRowData, checkNotifications]);

	const partStatuses = useAppStore((state) => state.partStatuses);
	const gridEditPermission = useAppStore((s) => s.gridEditPermission);
	const moveToMainPermission = useAppStore((s) => s.moveToMainPermission);
	const highlightedRowId = useAppStore((s) => s.highlightedRowId);
	const pendingSearchSelection = useAppStore((s) => s.pendingSearchSelection);

	const [gridApi, setGridApi] = useState<GridApi | null>(null);
	const [selectedRows, setSelectedRows] = useState<PendingRow[]>([]);
	const selectedRowsRef = useRef<PendingRow[]>([]);
	selectedRowsRef.current = selectedRows;

	const { onSelectAllByVin, isSelectAllByVinDisabled } = useSelectAllByVin(
		selectedRows,
		gridApi,
	);
	const {
		isReorderModalOpen,
		setReorderModalOpen,
		openReorder,
		closeReorder,
		reorderReason,
		setReorderReason,
		resetReorder,
		isBookingModalOpen,
		setBookingModalOpen,
		openBooking,
		showDeleteConfirm,
		setShowDeleteConfirm,
		openDeleteConfirm,
		showMoveToMainConfirm,
		setShowMoveToMainConfirm,
		openMoveToMainConfirm,
	} = useCallListModals();
	const [showFilters, setShowFilters] = useState(false);
	const [scrollDir, setScrollDir] = useState<"vertical" | "horizontal">(
		"vertical",
	);
	const [selectedRepairSystems, setSelectedRepairSystems] = useState<string[]>(
		[],
	);
	const [agFilterModel, setAgFilterModel] = useState<FilterModel | null>(null);
	const [dragOverGroupKey, setDragOverGroupKey] = useState<string | null>(null);
	const dragOverGroupKeyRef = useRef<string | null>(null);
	const pendingVinSelectRef = useRef<string | null>(null);

	const [editingGroupState, setEditingGroupState] = useState<{
		group: CallGroup;
		mode: CallGroupEditMode;
	} | null>(null);
	const [groupToDelete, setGroupToDelete] = useState<{
		group: CallGroup;
		rowCount: number;
	} | null>(null);

	const repairSystemOptions = useMemo(
		() => getRowValueFilterOptions(effectiveData, getRepairSystemValue),
		[effectiveData],
	);

	const filteredEffectiveData = useMemo(
		() =>
			filterRowsByValues(
				effectiveData,
				selectedRepairSystems,
				getRepairSystemValue,
			),
		[effectiveData, selectedRepairSystems],
	);

	useEffect(() => {
		setSelectedRepairSystems((current) => {
			const availableValues = new Set(
				repairSystemOptions.map((option) => option.value),
			);
			const next = current.filter((value) => availableValues.has(value));
			return next.length === current.length ? current : next;
		});
	}, [repairSystemOptions]);

	// Sync selectedRows with the latest effectiveData to prevent stale data
	useSelectedRowsSync(
		"call",
		filteredEffectiveData,
		selectedRows,
		setSelectedRows,
	);

	const { collapsedGroupKeys, toggleGroup, expandGroupsForRows } =
		useCollapsedCallGroups(callGroupsData);

	const validGroupIds = useMemo(
		() => new Set(callGroups.map((group) => group.id)),
		[callGroups],
	);

	const matchingFilteredRows = useMemo(
		() => filterRowsByAgFilterModel(filteredEffectiveData, agFilterModel),
		[filteredEffectiveData, agFilterModel],
	);

	const matchingCountsByGroupKey = useMemo(
		() => countMatchingRowsByGroupKey(matchingFilteredRows, validGroupIds),
		[matchingFilteredRows, validGroupIds],
	);

	const ungroupedLabel = t("callGroups.ungrouped");
	const projection = useMemo(
		() =>
			projectCallListRows({
				rows: filteredEffectiveData,
				groups: callGroups,
				collapsedGroupKeys,
				matchingCountsByGroupKey,
				ungroupedLabel,
			}),
		[
			filteredEffectiveData,
			callGroups,
			collapsedGroupKeys,
			matchingCountsByGroupKey,
			ungroupedLabel,
		],
	);

	const gridRowData = useMemo(
		() => toCallListGridRows(projection),
		[projection],
	);

	const hasCustomGroups = callGroups.length > 0;
	const canEditCells = gridEditPermission && !draftSaving;
	const canMoveRowsToGroup = !draftSaving;

	// Auto-expand collapsed group when jumping from a Notification
	useEffect(() => {
		if (!highlightedRowId || highlightedRowId.stage !== "call") return;
		if (callGroups.length === 0) return;
		const target = effectiveData.find(
			(row) =>
				row.id === highlightedRowId.id || row.vin === highlightedRowId.id,
		);
		if (target) {
			expandGroupsForRows([target], validGroupIds);
		}
	}, [
		highlightedRowId,
		effectiveData,
		callGroups.length,
		expandGroupsForRows,
		validGroupIds,
	]);

	// Auto-expand collapsed group(s) when navigating from Global Search
	useEffect(() => {
		if (!pendingSearchSelection || pendingSearchSelection.stage !== "call") {
			return;
		}
		if (callGroups.length === 0) return;
		const idSet = new Set(pendingSearchSelection.ids);
		const targets = effectiveData.filter((row) => idSet.has(row.id));
		if (targets.length > 0) {
			expandGroupsForRows(targets, validGroupIds);
		}
	}, [
		pendingSearchSelection,
		effectiveData,
		callGroups.length,
		expandGroupsForRows,
		validGroupIds,
	]);

	// Complete deferred VIN selection after expanding collapsed groups
	useEffect(() => {
		const vin = pendingVinSelectRef.current;
		if (!vin || !gridApi) return;
		pendingVinSelectRef.current = null;
		trySelectRowsByVin(gridApi, vin);
	}, [gridRowData, gridApi]);

	const {
		handleUpdateOrder,
		handleSendToArchive,
		handleSendToFreeze,
		handleConfirmBooking,
		handleConfirmReorder,
		handleConfirmMoveToMain,
		handleUpdatePartStatus,
		handleMoveRowsToGroup,
		handleDelete,
		handleConfirmDelete,
	} = useCallListPageActions({
		applyCommand,
		effectiveRows: effectiveData,
		selectedRows,
		setSelectedRows,
	});

	const {
		activeModal,
		currentRow,
		handleNoteClick,
		handleReminderClick,
		handleAttachClick,
		handleArchiveClick,
		handleFreezeClick,
		closeModal,
		saveNote,
		saveReminder,
		saveAttachment,
		saveArchive,
		saveFreeze,
	} = useRowModals(handleUpdateOrder, handleSendToArchive, handleSendToFreeze);

	const handleMoveSelectionToGroup = useCallback(
		(targetGroupId: string | null) => {
			if (!canMoveRowsToGroup) return;
			const targetGroup = targetGroupId
				? callGroups.find((group) => group.id === targetGroupId)
				: undefined;
			const label = targetGroup?.name ?? t("callGroups.ungrouped");
			handleMoveRowsToGroup(selectedRowsRef.current, targetGroupId, label);
		},
		[canMoveRowsToGroup, callGroups, handleMoveRowsToGroup, t],
	);

	const handleSelectAllByVinWithExpand = useCallback(() => {
		if (selectedRows.length === 0) return;
		const vin = selectedRows[0]?.vin;
		if (!vin) return;
		const matchingRows = filteredEffectiveData.filter((row) => row.vin === vin);
		const didExpand =
			hasCustomGroups && expandGroupsForRows(matchingRows, validGroupIds);
		if (didExpand) {
			pendingVinSelectRef.current = vin;
			return;
		}
		onSelectAllByVin();
	}, [
		selectedRows,
		filteredEffectiveData,
		hasCustomGroups,
		expandGroupsForRows,
		validGroupIds,
		onSelectAllByVin,
	]);

	const handleToggleCollapse = useCallback(
		(groupKey: string) => {
			const isCurrentlyCollapsed = collapsedGroupKeys.has(groupKey);
			if (!isCurrentlyCollapsed) {
				if (gridApi && !gridApi.isDestroyed?.()) {
					gridApi.forEachNode((node) => {
						const data = node.data as CallListGridRow | undefined;
						if (
							data &&
							!isCallGroupHeaderRow(data) &&
							resolveRowGroupKey(data, validGroupIds) === groupKey &&
							node.isSelected?.()
						) {
							node.setSelected(false);
						}
					});
				}
				setSelectedRows((prev) =>
					prev.filter(
						(row) => resolveRowGroupKey(row, validGroupIds) !== groupKey,
					),
				);
			}
			toggleGroup(groupKey);
		},
		[collapsedGroupKeys, gridApi, validGroupIds, toggleGroup],
	);

	const handleOpenRename = useCallback(
		(groupId: string) => {
			const target = callGroups.find((g) => g.id === groupId);
			if (target) setEditingGroupState({ group: target, mode: "rename" });
		},
		[callGroups],
	);

	const handleOpenChangeColor = useCallback(
		(groupId: string) => {
			const target = callGroups.find((g) => g.id === groupId);
			if (target) setEditingGroupState({ group: target, mode: "color" });
		},
		[callGroups],
	);

	const handleReorderGroup = useCallback(
		async (groupId: string, direction: "up" | "down") => {
			try {
				await updateCallGroupMutation.mutateAsync({
					id: groupId,
					patch: { direction },
				});
				toast.success(t("callGroups.reorderedSuccess"));
			} catch (error: unknown) {
				toast.error(
					error instanceof Error && error.message
						? error.message
						: t("callGroups.errorReorder"),
				);
			}
		},
		[updateCallGroupMutation, t],
	);

	const handleMoveUp = useCallback(
		(groupId: string) => {
			void handleReorderGroup(groupId, "up");
		},
		[handleReorderGroup],
	);

	const handleMoveDown = useCallback(
		(groupId: string) => {
			void handleReorderGroup(groupId, "down");
		},
		[handleReorderGroup],
	);

	const executeDeleteGroup = useCallback(
		async (group: CallGroup) => {
			try {
				await deleteCallGroupMutation.mutateAsync(group.id);
				toast.success(t("callGroups.deletedSuccess", { name: group.name }));
			} catch (error: unknown) {
				toast.error(
					error instanceof Error && error.message
						? error.message
						: t("callGroups.errorDelete"),
				);
			}
		},
		[deleteCallGroupMutation, t],
	);

	const handleRequestDeleteGroup = useCallback(
		(groupId: string) => {
			if (draftDirty) {
				toast.warning(t("callGroups.deleteBlockedByDraft"));
				return;
			}
			const group = callGroups.find((g) => g.id === groupId);
			if (!group) return;
			const callCount = effectiveData.filter(
				(row) => row.callGroupId === groupId,
			).length;
			const freezeCount = freezeRowData.filter(
				(row) => row.callGroupId === groupId,
			).length;
			const rowCount = callCount + freezeCount;
			if (rowCount === 0) {
				void executeDeleteGroup(group);
				return;
			}
			setGroupToDelete({ group, rowCount });
		},
		[
			draftDirty,
			callGroups,
			effectiveData,
			freezeRowData,
			executeDeleteGroup,
			t,
		],
	);

	const baseColumns = useMemo(() => {
		return getCallColumns(
			partStatuses,
			handleNoteClick,
			handleReminderClick,
			handleAttachClick,
		);
	}, [partStatuses, handleNoteClick, handleReminderClick, handleAttachClick]);

	const columns = useMemo(
		() =>
			enhanceCallListColumnsForGroups(baseColumns, {
				hasCustomGroups,
				canDragRows: canMoveRowsToGroup,
				getSelectedCount: () => selectedRowsRef.current.length,
				formatDragText: (count, fallbackName) =>
					count > 1
						? t("callGroups.draggingRows", {
								count,
								name: fallbackName,
							})
						: fallbackName,
			}),
		[baseColumns, hasCustomGroups, canMoveRowsToGroup, t],
	);

	const postSortRows = useMemo(
		() => createCallListPostSortRows(callGroups, validGroupIds),
		[callGroups, validGroupIds],
	);

	const isFullWidthRow = useCallback(
		(params: IsFullWidthRowParams<CallListGridRow>) =>
			Boolean(params.rowNode.data && isCallGroupHeaderRow(params.rowNode.data)),
		[],
	);

	const isNonDataRow = useCallback(
		(row: unknown) => isCallGroupHeaderRow(row),
		[],
	);

	const getRowHeight = useCallback(
		(params: RowHeightParams<CallListGridRow>) => {
			if (params.data && isCallGroupHeaderRow(params.data)) {
				return 40;
			}
			return undefined;
		},
		[],
	);

	const callGroupHeaderContextValue = useMemo<CallGroupHeaderContextValue>(
		() => ({
			onToggleCollapse: handleToggleCollapse,
			onOpenRename: handleOpenRename,
			onOpenChangeColor: handleOpenChangeColor,
			onMoveUp: handleMoveUp,
			onMoveDown: handleMoveDown,
			onRequestDelete: handleRequestDeleteGroup,
			dragOverGroupKey,
			isMutationLocked: draftSaving,
		}),
		[
			handleToggleCollapse,
			handleOpenRename,
			handleOpenChangeColor,
			handleMoveUp,
			handleMoveDown,
			handleRequestDeleteGroup,
			dragOverGroupKey,
			draftSaving,
		],
	);

	const handleRowDragMove = useCallback(
		(event: RowDragMoveEvent<CallListGridRow>) => {
			if (!canMoveRowsToGroup || !hasCustomGroups) return;
			const draggedData = event.node.data;
			if (!draggedData || isCallGroupHeaderRow(draggedData)) return;

			const targetGroupId = resolveGridDropTargetGroupId(
				event.api,
				event.overIndex,
				validGroupIds,
				event.overNode?.data,
			);
			const nextKey =
				targetGroupId === undefined
					? null
					: (targetGroupId ?? UNGROUPED_GROUP_KEY);
			if (dragOverGroupKeyRef.current !== nextKey) {
				dragOverGroupKeyRef.current = nextKey;
				setDragOverGroupKey(nextKey);
			}
		},
		[canMoveRowsToGroup, hasCustomGroups, validGroupIds],
	);

	const clearDragHighlight = useCallback(() => {
		if (dragOverGroupKeyRef.current !== null) {
			dragOverGroupKeyRef.current = null;
			setDragOverGroupKey(null);
		}
	}, []);

	const handleRowDragEnd = useCallback(
		(event: RowDragEndEvent<CallListGridRow>) => {
			clearDragHighlight();
			if (!canMoveRowsToGroup || !hasCustomGroups) return;
			const draggedData = event.node.data;
			if (!draggedData || isCallGroupHeaderRow(draggedData)) return;

			const targetGroupId = resolveGridDropTargetGroupId(
				event.api,
				event.overIndex,
				validGroupIds,
				event.overNode?.data,
			);
			if (targetGroupId === undefined) return;

			const currentSelection = selectedRowsRef.current;
			const isDraggedRowSelected = currentSelection.some(
				(row) => row.id === draggedData.id,
			);
			const rowsToMove =
				isDraggedRowSelected && currentSelection.length > 0
					? currentSelection
					: [draggedData];

			const targetGroup = targetGroupId
				? callGroups.find((g) => g.id === targetGroupId)
				: undefined;
			const targetLabel = targetGroup?.name ?? t("callGroups.ungrouped");
			handleMoveRowsToGroup(rowsToMove, targetGroupId, targetLabel);
		},
		[
			clearDragHighlight,
			canMoveRowsToGroup,
			hasCustomGroups,
			validGroupIds,
			callGroups,
			handleMoveRowsToGroup,
			t,
		],
	);

	const handleSelectionChange = useCallback((rows: CallListGridRow[]) => {
		setSelectedRows(
			rows.filter((row): row is PendingRow => !isCallGroupHeaderRow(row)),
		);
	}, []);

	const handleGridReady = useCallback((api: GridApi) => {
		setGridApi(api);
		setAgFilterModel(api.getFilterModel());
	}, []);

	const handleFilterChanged = useCallback(
		(event: FilterChangedEvent<CallListGridRow>) => {
			setAgFilterModel(event.api.getFilterModel());
		},
		[],
	);

	const handleCellValueChanged = useCallback(
		async (params: CellValueChangedEvent<CallListGridRow>) => {
			if (!params.data || isCallGroupHeaderRow(params.data)) return;
			if (
				params.colDef.field === "rDate" &&
				params.newValue !== params.oldValue
			) {
				const v = params.newValue as string;
				if (!v?.trim() || Number.isNaN(Date.parse(v))) return;
				await handleUpdateOrder(params.data.id, { rDate: v });
			} else if (
				params.colDef.field &&
				params.colDef.field !== "rDate" &&
				params.colDef.field !== "status" &&
				params.newValue !== params.oldValue
			) {
				await handleUpdateOrder(params.data.id, {
					[params.colDef.field]: params.newValue,
				});
			}
		},
		[handleUpdateOrder],
	);

	return (
		<div className="flex h-full flex-col gap-4">
			<InfoLabel data={selectedRows[0] || null} />

			<CallListToolbar
				selectedRows={selectedRows}
				partStatuses={partStatuses}
				rowData={filteredEffectiveData}
				repairSystemOptions={repairSystemOptions}
				selectedRepairSystems={selectedRepairSystems}
				onRepairSystemsChange={setSelectedRepairSystems}
				onExtract={() => exportCallListCsvWithoutGroups(gridApi)}
				onFilterToggle={() => setShowFilters(!showFilters)}
				onReserve={() => {
					const reservedRows = filterReservedRows(selectedRows, partStatuses);
					if (reservedRows.length === 0) return;
					printReservationLabels(reservedRows);
				}}
				onUpdateStatus={handleUpdatePartStatus}
				callGroups={callGroups}
				onCreateGroup={(input) => createCallGroupMutation.mutateAsync(input)}
				isGroupCreateDisabled={draftSaving}
				onMoveToGroup={handleMoveSelectionToGroup}
				canEditRows={canMoveRowsToGroup}
				onSendToBooking={openBooking}
				onReorder={openReorder}
				onArchive={() =>
					handleArchiveClick(
						selectedRows[0],
						selectedRows.map((r) => r.id),
					)
				}
				onFreeze={() =>
					handleFreezeClick(
						selectedRows[0],
						selectedRows.map((r) => r.id),
					)
				}
				onMoveToMain={openMoveToMainConfirm}
				canMoveToMain={moveToMainPermission}
				onDelete={() => handleDelete(() => openDeleteConfirm())}
				onSelectAllByVin={handleSelectAllByVinWithExpand}
				isSelectAllByVinDisabled={isSelectAllByVinDisabled}
				gridApi={gridApi}
			/>

			{/* biome-ignore lint/a11y/noStaticElementInteractions: outer wrapper captures contextmenu events; AG Grid owns all real a11y/focus management */}
			<div
				role="presentation"
				className={cn(
					"flex-1 min-h-[500px] flex flex-col border border-border rounded-xl",
					scrollDir === "horizontal"
						? "overflow-x-auto overflow-y-hidden"
						: "overflow-hidden",
				)}
				onContextMenu={(e) => {
					e.preventDefault();
					setScrollDir((d) => (d === "vertical" ? "horizontal" : "vertical"));
				}}
			>
				<div className="flex-1 min-h-0">
					<CallGroupHeaderProvider value={callGroupHeaderContextValue}>
						<DataGrid<CallListGridRow>
							rowData={gridRowData}
							columnDefs={columns}
							gridStateKey="call-list"
							stage="call"
							readOnly={!canEditCells}
							onSelectionChange={handleSelectionChange}
							onCellValueChanged={handleCellValueChanged}
							onGridReady={handleGridReady}
							onFilterChanged={handleFilterChanged}
							showFloatingFilters={showFilters}
							disablePagination={true}
							isNonDataRow={isNonDataRow}
							isFullWidthRow={isFullWidthRow}
							fullWidthCellRenderer={CallGroupHeaderRenderer}
							postSortRows={postSortRows}
							getRowHeight={getRowHeight}
							onRowDragMove={handleRowDragMove}
							onRowDragEnd={handleRowDragEnd}
							onRowDragLeave={clearDragHighlight}
							onRowDragCancel={clearDragHighlight}
						/>
					</CallGroupHeaderProvider>
				</div>
			</div>

			<CallGroupEditDialog
				group={editingGroupState?.group ?? null}
				mode={editingGroupState?.mode ?? "rename"}
				open={Boolean(editingGroupState)}
				onOpenChange={(open) => {
					if (!open) setEditingGroupState(null);
				}}
				existingGroups={callGroups}
				onSaveGroup={(id, patch) =>
					updateCallGroupMutation.mutateAsync({ id, patch })
				}
			/>

			<ConfirmDialog
				open={Boolean(groupToDelete)}
				onOpenChange={(open) => {
					if (!open) setGroupToDelete(null);
				}}
				onConfirm={() => {
					if (groupToDelete) {
						void executeDeleteGroup(groupToDelete.group);
						setGroupToDelete(null);
					}
				}}
				title={t("callGroups.deleteConfirmTitle", {
					name: groupToDelete?.group.name ?? "",
				})}
				description={t("callGroups.deleteConfirmDescription", {
					count: groupToDelete?.rowCount ?? 0,
				})}
				confirmText={t("callGroups.deleteConfirmButton")}
			/>

			<ReorderReasonDialog
				open={isReorderModalOpen}
				onOpenChange={setReorderModalOpen}
				reason={reorderReason}
				onReasonChange={setReorderReason}
				onCancel={closeReorder}
				onConfirm={() => handleConfirmReorder(reorderReason, resetReorder)}
				placeholder={t("modals.reorder.placeholderWrongPart")}
				helperText={t("modals.reorder.helperBackToOrders")}
			/>

			<BookingCalendarModal
				open={isBookingModalOpen}
				onOpenChange={setBookingModalOpen}
				onConfirm={handleConfirmBooking}
				selectedRows={selectedRows}
			/>

			<RowModals
				activeModal={activeModal}
				currentRow={currentRow}
				onClose={closeModal}
				onSaveNote={saveNote}
				onSaveReminder={saveReminder}
				onSaveAttachment={saveAttachment}
				onSaveArchive={saveArchive}
				onSaveFreeze={saveFreeze}
			/>

			<ConfirmDialog
				open={showDeleteConfirm}
				onOpenChange={setShowDeleteConfirm}
				onConfirm={handleConfirmDelete}
				title={t("modals.stageConfirm.recordsDeleteTitle")}
				description={t("modals.stageConfirm.recordsDeleteDescription", {
					count: selectedRows.length,
				})}
				confirmText={t("modals.stageConfirm.delete")}
			/>

			<MoveToMainConfirmDialog
				open={showMoveToMainConfirm}
				onOpenChange={setShowMoveToMainConfirm}
				count={selectedRows.length}
				onConfirm={handleConfirmMoveToMain}
			/>
		</div>
	);
}
