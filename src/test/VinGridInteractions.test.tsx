import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GridApi } from "ag-grid-community";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataGrid } from "@/components/grid/DataGrid";
import {
	getBookingColumns,
	getMainSheetColumns,
} from "@/components/shared/GridConfig";
import { TooltipProvider } from "@/components/ui/tooltip";
import { countRelatedVinParts } from "@/domain/order/relatedVinParts";
import { trySelectRowsByVin } from "@/lib/ag-grid-helpers";
import { PendingRowSchema } from "@/schemas/order.schema";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

const sharedVin = "VF1RFB00XPF849317";
const nextVin = "VF1RFB00XPF849319";

const summary = countRelatedVinParts([
	{
		id: "first",
		vin: sharedVin,
		stage: "main",
		metadata: { partNumber: "P1", description: "D1" },
	},
	{
		id: "other",
		vin: sharedVin,
		stage: "booking",
		metadata: { partNumber: "P2", description: "D2" },
	},
]);

vi.mock("@/hooks/queries/useRelatedVinPartsQuery", () => ({
	useRelatedVinPartsQuery: () => ({ data: summary }),
}));

const makeRow = (overrides: Partial<PendingRow>): PendingRow =>
	PendingRowSchema.parse({
		customerName: "Test",
		...overrides,
	});

const rows: PendingRow[] = [
	makeRow({ id: "first", vin: sharedVin, partNumber: "P1", description: "D1" }),
	makeRow({ id: "next", vin: nextVin, partNumber: "P2", description: "D2" }),
];

const selectedIds = (api: GridApi) =>
	api.getSelectedRows().map((row) => row.id);

async function mount(
	options: {
		isLocked?: boolean;
		stage?: "main" | "booking";
		rowData?: PendingRow[];
	} = {},
) {
	const { isLocked = false, stage = "main", rowData = rows } = options;
	let api!: GridApi;
	const onSelectionChange = vi.fn();
	const onNoteClick = vi.fn();
	const onReminderClick = vi.fn();
	const onAttachClick = vi.fn();

	const columns =
		stage === "booking"
			? getBookingColumns([], onNoteClick, onReminderClick, onAttachClick)
			: getMainSheetColumns(
					[],
					onNoteClick,
					onReminderClick,
					onAttachClick,
					isLocked,
				);

	render(
		<TooltipProvider delayDuration={0}>
			<div style={{ width: 1200, height: 500 }}>
				<DataGrid
					stage={stage}
					rowData={rowData}
					columnDefs={columns}
					readOnly={isLocked}
					onSelectionChange={onSelectionChange}
					onGridReady={(value) => {
						api = value;
					}}
				/>
			</div>
		</TooltipProvider>,
	);
	await waitFor(
		() => expect(api?.getDisplayedRowCount()).toBe(rowData.length),
		{
			timeout: 4000,
		},
	);
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 120));
		api.ensureColumnVisible("row-actions");
	});
	return {
		api,
		user: userEvent.setup(),
		onSelectionChange,
		onNoteClick,
		onReminderClick,
		onAttachClick,
	};
}

describe("ACTIONS related VIN grid interactions", () => {
	beforeEach(() => {
		act(() => {
			useAppStore.getState().setSearchTerm("");
			useAppStore.getState().setHighlightedRowId(null);
			useAppStore.getState().setPendingVinSelection(null);
		});
	});

	afterEach(() => {
		act(() => {
			useAppStore.getState().setSearchTerm("");
			useAppStore.getState().setHighlightedRowId(null);
			useAppStore.getState().setPendingVinSelection(null);
		});
	});

	it("VIN text clicks still select a row", async () => {
		const { api, user } = await mount();
		act(() => {
			api.ensureColumnVisible("vin");
		});
		expect(selectedIds(api)).toEqual([]);
		await user.click(await screen.findByText(sharedVin));
		expect(selectedIds(api)).toEqual(["first"]);
	}, 10_000);

	it("stage row notification still selects and consumes its target", async () => {
		const { api } = await mount();
		act(() =>
			useAppStore.getState().setHighlightedRowId({ stage: "main", id: "next" }),
		);
		await waitFor(() => expect(selectedIds(api)).toEqual(["next"]));
		expect(useAppStore.getState().highlightedRowId).toBeNull();
	});

	it("booking VIN notification selection still selects matching row and clears pendingVinSelection", async () => {
		const bookingRows: PendingRow[] = [
			makeRow({ id: "1", vin: sharedVin, bookingDate: "2026-12-01" }),
			makeRow({ id: "2", vin: nextVin, bookingDate: "2026-12-01" }),
			makeRow({ id: "3", vin: nextVin, bookingDate: "2026-12-02" }),
		];
		let api!: GridApi;
		function BookingHarness() {
			const pendingVinSelection = useAppStore(
				(state) => state.pendingVinSelection,
			);
			const setPendingVinSelection = useAppStore(
				(state) => state.setPendingVinSelection,
			);
			useEffect(() => {
				if (!pendingVinSelection || !api) return;
				const vin =
					typeof pendingVinSelection === "string"
						? pendingVinSelection
						: pendingVinSelection.vin;
				const bookingDate =
					typeof pendingVinSelection === "string"
						? undefined
						: pendingVinSelection.bookingDate;
				if (trySelectRowsByVin(api, vin, bookingDate)) {
					setPendingVinSelection(null);
				}
			}, [pendingVinSelection, setPendingVinSelection]);
			return (
				<DataGrid
					stage="booking"
					rowData={bookingRows}
					columnDefs={getBookingColumns()}
					onGridReady={(value) => {
						api = value;
					}}
				/>
			);
		}
		render(
			<TooltipProvider>
				<div style={{ width: 1200, height: 500 }}>
					<BookingHarness />
				</div>
			</TooltipProvider>,
		);
		await waitFor(() => expect(api?.getDisplayedRowCount()).toBe(3));
		act(() =>
			useAppStore
				.getState()
				.setPendingVinSelection({ vin: nextVin, bookingDate: "2026-12-02" }),
		);
		await waitFor(() => expect(selectedIds(api)).toEqual(["3"]));
		expect(useAppStore.getState().pendingVinSelection).toBeNull();
	});

	it("clicking the related VIN action opens Global Search in VIN mode without selecting, editing, or firing other actions", async () => {
		const { api, user, onNoteClick, onReminderClick, onAttachClick } =
			await mount({ isLocked: true });
		const linkButton = await screen.findByRole("button", {
			name: `Related parts for VIN ${sharedVin} (2)`,
		});

		await user.click(linkButton);

		expect(useAppStore.getState().searchTerm).toBe(sharedVin);
		expect(useAppStore.getState().searchMode).toBe("vin");
		expect(selectedIds(api)).toEqual([]);
		expect(api.getEditingCells()).toEqual([]);
		expect(onNoteClick).not.toHaveBeenCalled();
		expect(onReminderClick).not.toHaveBeenCalled();
		expect(onAttachClick).not.toHaveBeenCalled();
	});

	it("Tab reaches the related VIN button directly when locked", async () => {
		const locked = await mount({ isLocked: true });
		const lockedLink = await screen.findByRole("button", {
			name: `Related parts for VIN ${sharedVin} (2)`,
		});
		act(() => {
			locked.api.setFocusedCell(0, "row-actions");
		});
		await locked.user.tab();
		expect(document.activeElement).toBe(lockedLink);
	});

	it("Tab steps through all enabled action buttons to the related VIN button when unlocked", async () => {
		const unlocked = await mount({ isLocked: false });
		const unlockedLink = await screen.findByRole("button", {
			name: `Related parts for VIN ${sharedVin} (2)`,
		});
		act(() => {
			unlocked.api.setFocusedCell(0, "row-actions");
		});
		await unlocked.user.tab();
		expect(document.activeElement).toHaveAttribute("title", "Attachment");
		await unlocked.user.tab();
		expect(document.activeElement).toHaveAttribute("title", "Note");
		await unlocked.user.tab();
		expect(document.activeElement).toHaveAttribute("title", "Reminder");
		await unlocked.user.tab();
		expect(document.activeElement).toBe(unlockedLink);
	});

	it.each([
		["Enter", "{Enter}"],
		["Space", " "],
	])("focused related VIN button responds to %s without selecting or editing", async (_name, key) => {
		const { api, user, onNoteClick, onReminderClick, onAttachClick } =
			await mount({ isLocked: true });
		const linkButton = await screen.findByRole("button", {
			name: `Related parts for VIN ${sharedVin} (2)`,
		});
		act(() => linkButton.focus());
		expect(document.activeElement).toBe(linkButton);

		await user.keyboard(key);

		expect(useAppStore.getState().searchTerm).toBe(sharedVin);
		expect(useAppStore.getState().searchMode).toBe("vin");
		expect(selectedIds(api)).toEqual([]);
		expect(api.getEditingCells()).toEqual([]);
		expect(onNoteClick).not.toHaveBeenCalled();
		expect(onReminderClick).not.toHaveBeenCalled();
		expect(onAttachClick).not.toHaveBeenCalled();
	});

	it("existing three action buttons still invoke their callbacks when unlocked", async () => {
		const { user, onNoteClick, onReminderClick, onAttachClick } = await mount({
			isLocked: false,
		});

		const attachButtons = screen.getAllByTitle("Attachment");
		const noteButtons = screen.getAllByTitle("Note");
		const reminderButtons = screen.getAllByTitle("Reminder");

		await user.click(attachButtons[0]);
		await user.click(noteButtons[0]);
		await user.click(reminderButtons[0]);

		expect(onAttachClick).toHaveBeenCalledTimes(1);
		expect(onNoteClick).toHaveBeenCalledTimes(1);
		expect(onReminderClick).toHaveBeenCalledTimes(1);
	});
});
