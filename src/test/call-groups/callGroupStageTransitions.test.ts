import { renderHook } from "@testing-library/react";
import type { GridApi, IRowNode } from "ag-grid-community";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePendingSearchSelection } from "@/hooks/usePendingSearchSelection";
import { buildArchivePayload } from "@/lib/archivePayloadBuilder";
import {
	buildBookingCommands,
	buildMoveToMainCommands,
	buildReorderCommands,
	buildSendToFreezeCommands,
	buildUnfreezeCommands,
} from "@/lib/orderStageTransitions";
import { getMovedRowsById } from "@/lib/queryCacheHelpers";
import { createOrderSaveRepository } from "@/services/order/orderSaveRepository";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

const ORDER_UUID = "00000000-0000-4000-8000-000000000001";
const GROUP_UUID = "11111111-1111-4111-8111-111111111111";

function makeCallRow(overrides: Partial<PendingRow> = {}): PendingRow {
	return {
		id: ORDER_UUID,
		baseId: "B1",
		trackingId: "T1",
		customerName: "Customer A",
		mobile: "01000000000",
		parts: [],
		status: "Pending",
		rDate: "2026-12-01",
		requester: "Admin",
		acceptedBy: "Admin",
		sabNumber: "SAB-1",
		model: "Logan",
		cntrRdg: 1000,
		repairSystem: "Brakes",
		startWarranty: "",
		endWarranty: "",
		remainTime: "",
		partNumber: "PN-1",
		description: "Part",
		quantity: 1,
		vin: "VF1TESTVIN0000001",
		stage: "call",
		callGroupId: GROUP_UUID,
		...overrides,
	};
}

describe("callGroupId stage transition invariant", () => {
	it("clears callGroupId on archive, booking, reorder, and move-to-main transitions", () => {
		const row = makeCallRow();
		expect(buildArchivePayload(row, "Done").callGroupId).toBeNull();
		expect(
			buildBookingCommands([row], "call", "2026-12-10", "Booked")[0]?.updates
				.callGroupId,
		).toBeNull();
		expect(
			buildReorderCommands([row], "call", "Wrong part")[0]?.updates.callGroupId,
		).toBeNull();
		expect(
			buildMoveToMainCommands([row], "call")[0]?.updates.callGroupId,
		).toBeNull();
	});

	it("preserves callGroupId when freezing from call and unfreezing back to call, but clears it when unfreezing elsewhere", () => {
		const callRow = makeCallRow({ stage: "call", callGroupId: GROUP_UUID });
		const freezeCmd = buildSendToFreezeCommands([callRow], "Hold", "call")[0];
		expect(freezeCmd?.updates.callGroupId).toBeUndefined();

		const frozenRow = makeCallRow({
			stage: "freeze",
			previousStage: "call",
			freezeReason: "Hold",
			callGroupId: GROUP_UUID,
		});
		const toCallCmd = buildUnfreezeCommands([frozenRow], "call")[0];
		expect(toCallCmd?.updates.callGroupId).toBeUndefined();

		const toMainCmd = buildUnfreezeCommands([frozenRow], "main")[0];
		expect(toMainCmd?.updates.callGroupId).toBeNull();

		const toArchiveCmd = buildUnfreezeCommands([frozenRow], "archive")[0];
		expect(toArchiveCmd?.updates.callGroupId).toBeNull();
	});

	it("clears callGroupId in optimistic queryCacheHelpers when moving to a non-freeze destination stage", () => {
		const callRow = makeCallRow({ stage: "call", callGroupId: GROUP_UUID });
		const freezeCollector = new Map<string, PendingRow>();
		getMovedRowsById(
			[callRow],
			new Set([callRow.id]),
			"freeze",
			freezeCollector,
		);
		expect(freezeCollector.get(callRow.id)?.callGroupId).toBe(GROUP_UUID);

		const archiveCollector = new Map<string, PendingRow>();
		getMovedRowsById(
			[callRow],
			new Set([callRow.id]),
			"archive",
			archiveCollector,
		);
		expect(archiveCollector.get(callRow.id)?.callGroupId).toBeNull();
	});

	it("persists callGroupId: null inside orderSaveRepository.saveOrder when stage leaves call except to freeze", async () => {
		const updatePayloads: Record<string, unknown>[] = [];
		const makeChain = (existingStage: string) => ({
			select: vi.fn(() => ({
				eq: vi.fn(() => ({
					maybeSingle: vi.fn().mockResolvedValue({
						data: {
							metadata: { callGroupId: GROUP_UUID },
							updated_at: "2026-12-01T10:00:00Z",
							stage: existingStage,
						},
						error: null,
					}),
				})),
			})),
			update: vi.fn((payload: Record<string, unknown>) => {
				updatePayloads.push(payload);
				const q = {
					eq: vi.fn(() => q),
					select: vi.fn(() => ({
						maybeSingle: vi.fn().mockResolvedValue({
							data: {
								id: ORDER_UUID,
								stage: payload.stage,
								metadata: payload.metadata,
							},
							error: null,
						}),
					})),
				};
				return q;
			}),
		});

		const dbCallToArchive = {
			from: vi.fn(() => makeChain("call")),
		};
		const repoArchive = createOrderSaveRepository(dbCallToArchive as never);
		await repoArchive.saveOrder({
			id: ORDER_UUID,
			stage: "archive",
		});
		expect(
			(updatePayloads[0]?.metadata as Record<string, unknown>)?.callGroupId,
		).toBeNull();

		updatePayloads.length = 0;
		const dbCallToFreeze = {
			from: vi.fn(() => makeChain("call")),
		};
		const repoFreeze = createOrderSaveRepository(dbCallToFreeze as never);
		await repoFreeze.saveOrder({
			id: ORDER_UUID,
			stage: "freeze",
			freezeReason: "Wait",
		});
		expect(
			(updatePayloads[0]?.metadata as Record<string, unknown>)?.callGroupId,
		).toBe(GROUP_UUID);
	});
});

describe("Draft Session callGroupId undo/redo", () => {
	beforeEach(() => {
		useAppStore.getState().discardDraft();
	});

	it("supports applying and undoing/redoing composite callGroupId moves in Call List", () => {
		const rows = [
			makeCallRow({ id: "r1", callGroupId: null }),
			makeCallRow({ id: "r2", callGroupId: null }),
		];

		useAppStore.setState((state) => ({
			draftSession: {
				...state.draftSession,
				isActive: true,
				dirty: false,
				baselineByStage: {
					...state.draftSession.baselineByStage,
					call: rows,
				},
				pendingCommands: [],
				past: [],
				future: [],
			},
		}));

		const applied = useAppStore.getState().applyCommand({
			type: "composite",
			label: "Move 2 rows to Urgent",
			children: [
				{
					type: "patchRow",
					id: "r1",
					sourceStage: "call",
					destinationStage: "call",
					updates: { callGroupId: GROUP_UUID },
					previousValues: {},
				},
				{
					type: "patchRow",
					id: "r2",
					sourceStage: "call",
					destinationStage: "call",
					updates: { callGroupId: GROUP_UUID },
					previousValues: {},
				},
			],
		});

		expect(applied).toBe(true);
		expect(
			useAppStore
				.getState()
				.getWorkingRows("call")
				?.map((r) => r.callGroupId),
		).toEqual([GROUP_UUID, GROUP_UUID]);

		useAppStore.getState().undoDraft();
		expect(useAppStore.getState().getWorkingRows("call")).toBeUndefined();
		expect(useAppStore.getState().draftSession.dirty).toBe(false);

		useAppStore.getState().redoDraft();
		expect(
			useAppStore
				.getState()
				.getWorkingRows("call")
				?.map((r) => r.callGroupId),
		).toEqual([GROUP_UUID, GROUP_UUID]);
	});
});

describe("usePendingSearchSelection multi-group expansion wait", () => {
	it("waits until all requested IDs are present in the grid before clearing pendingSearchSelection", () => {
		const row1 = makeCallRow({ id: "r1" });
		const row2 = makeCallRow({ id: "r2" });
		const nodes = new Map<string, IRowNode>([
			[
				"r1",
				{
					id: "r1",
					rowIndex: 0,
					setSelected: vi.fn(),
				} as unknown as IRowNode,
			],
		]);

		const gridApiRef = {
			current: {
				isDestroyed: () => false,
				deselectAll: vi.fn(),
				getRowNode: (id: string) => nodes.get(id),
				paginationGetTotalPages: () => 1,
				ensureNodeVisible: vi.fn(),
			} as unknown as GridApi,
		};

		useAppStore
			.getState()
			.setPendingSearchSelection({ stage: "call", ids: ["r1", "r2"] });

		const { rerender } = renderHook(
			({ rows }: { rows: PendingRow[] }) =>
				usePendingSearchSelection("call", gridApiRef, rows),
			{ initialProps: { rows: [row1] } },
		);

		// Partial match keeps pendingSearchSelection active until collapsed row appears
		expect(useAppStore.getState().pendingSearchSelection).toEqual({
			stage: "call",
			ids: ["r1", "r2"],
		});

		nodes.set("r2", {
			id: "r2",
			rowIndex: 1,
			setSelected: vi.fn(),
		} as unknown as IRowNode);
		rerender({ rows: [row1, row2] });

		expect(useAppStore.getState().pendingSearchSelection).toBeNull();
	});
});
