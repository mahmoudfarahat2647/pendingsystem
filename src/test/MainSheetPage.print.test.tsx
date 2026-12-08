import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MainSheetPage from "@/app/(app)/main-sheet/page";
import type { DataGridProps } from "@/components/grid/DataGrid";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PendingRowSchema } from "@/schemas/order.schema";
import { defaultPartStatuses } from "@/store/slices/uiSlice";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

const mockGridProps = vi.hoisted(() => ({
	props: null as DataGridProps<PendingRow> | null,
}));

const mockDraftSession = vi.hoisted(() => ({
	workingRows: null as PendingRow[] | null,
	applyCommand: vi.fn(),
}));

const mockPrinting = vi.hoisted(() => ({
	printOrderDocument: vi.fn(),
	printReservationLabels: vi.fn(),
}));

vi.mock("@/components/grid", () => ({
	DynamicDataGrid: (props: DataGridProps<PendingRow>) => {
		mockGridProps.props = props;
		return <div data-testid="main-sheet-data-grid">Mock DataGrid</div>;
	},
}));

const makeMainRow = (
	id: string,
	status: string,
	overrides: Partial<PendingRow> = {},
): PendingRow =>
	PendingRowSchema.parse({
		id,
		stage: "main",
		vin: `VF1BB0A0F1234567${id}`,
		customerName: `Customer ${id}`,
		parts: [
			{
				id: `part-${id}`,
				partNumber: `PN-${id}`,
				description: `Part ${id}`,
				quantity: 1,
			},
		],
		partNumber: `PN-${id}`,
		description: `Part ${id}`,
		status,
		rDate: "2026-09-01",
		...overrides,
	});

const pendingRow = makeMainRow("1", "Pending");
const reserveRow = makeMainRow("2", "Reserve");
const reorderRow = makeMainRow("3", "Reorder");
const holdRow = makeMainRow("4", "Hold");
const arrivedRow = makeMainRow("5", "Arrived");

const mockMainRows: PendingRow[] = [
	pendingRow,
	reserveRow,
	reorderRow,
	holdRow,
	arrivedRow,
];

vi.mock("@/hooks/queries/useOrdersQuery", () => ({
	useOrdersQuery: (stage?: string) => ({
		data: stage === "main" ? mockMainRows : [],
		isLoading: false,
		error: null,
	}),
}));

vi.mock("@/hooks/useDraftSession", () => ({
	useDraftSession: (_stage?: string) => ({
		workingRows: mockDraftSession.workingRows,
		applyCommand: mockDraftSession.applyCommand,
		saving: false,
	}),
}));

vi.mock("@/hooks/useColumnLayoutTracker", () => ({
	useColumnLayoutTracker: () => ({
		isDirty: false,
		isPositionDirty: false,
		saveLayout: vi.fn(),
		saveAsDefault: vi.fn(),
		resetLayout: vi.fn(),
	}),
}));

vi.mock("@/lib/printing", () => ({
	printOrderDocument: mockPrinting.printOrderDocument,
	printReservationLabels: mockPrinting.printReservationLabels,
}));

describe("MainSheetPage - Print Order integration", () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		mockGridProps.props = null;
		mockDraftSession.workingRows = null;
		useAppStore.setState({
			partStatuses: defaultPartStatuses,
			language: "en",
		});
		vi.clearAllMocks();
	});

	afterEach(() => {
		cleanup();
		useAppStore.setState({
			partStatuses: defaultPartStatuses,
			language: "en",
		});
	});

	const renderPage = () =>
		render(
			<QueryClientProvider client={queryClient}>
				<TooltipProvider>
					<MainSheetPage />
				</TooltipProvider>
			</QueryClientProvider>,
		);

	const selectRows = (rows: PendingRow[]) => {
		act(() => {
			mockGridProps.props?.onSelectionChange?.(rows);
		});
	};

	it("starts with Print order disabled while no rows are selected and sheet is locked", () => {
		renderPage();

		const printButton = screen.getByRole("button", { name: "Print order" });
		expect(printButton).toBeDisabled();
		expect(mockGridProps.props?.readOnly).toBe(true);
	});

	it("prints only Pending, Reserve, and Reorder rows when mixed statuses are selected while locked", () => {
		renderPage();

		selectRows([pendingRow, holdRow, reserveRow, arrivedRow, reorderRow]);

		const printButton = screen.getByRole("button", { name: "Print order" });
		expect(printButton).toBeEnabled();

		fireEvent.click(printButton);

		expect(mockPrinting.printOrderDocument).toHaveBeenCalledTimes(1);
		expect(mockPrinting.printOrderDocument).toHaveBeenCalledWith([
			pendingRow,
			reserveRow,
			reorderRow,
		]);
	});

	it("does not invoke printOrderDocument when only non-printable rows (Hold, Arrived) are selected", () => {
		renderPage();

		selectRows([holdRow, arrivedRow]);

		const printButton = screen.getByRole("button", { name: "Print order" });
		expect(printButton).toBeEnabled();

		fireEvent.click(printButton);

		expect(mockPrinting.printOrderDocument).not.toHaveBeenCalled();
	});

	it("uses updated draft workingRows rather than stale persisted rows when printing", () => {
		const draftUpdatedPendingRow: PendingRow = {
			...pendingRow,
			description: "Updated Draft Part",
		};
		const draftChangedToHoldRow: PendingRow = {
			...reserveRow,
			status: "Hold",
		};

		const { rerender } = renderPage();

		selectRows([pendingRow, reserveRow]);

		mockDraftSession.workingRows = [
			draftUpdatedPendingRow,
			draftChangedToHoldRow,
			reorderRow,
			holdRow,
			arrivedRow,
		];

		rerender(
			<QueryClientProvider client={queryClient}>
				<TooltipProvider>
					<MainSheetPage />
				</TooltipProvider>
			</QueryClientProvider>,
		);

		expect(mockGridProps.props?.rowData).toEqual(mockDraftSession.workingRows);

		const printButton = screen.getByRole("button", { name: "Print order" });
		expect(printButton).toBeEnabled();

		fireEvent.click(printButton);

		expect(mockPrinting.printOrderDocument).toHaveBeenCalledTimes(1);
		expect(mockPrinting.printOrderDocument).toHaveBeenCalledWith([
			draftUpdatedPendingRow,
		]);
	});

	it("records rDate cell edits via applyCommand and passes the updated rDate to printOrderDocument", async () => {
		const updatedPendingRow: PendingRow = {
			...pendingRow,
			rDate: "2026-12-01",
		};

		const { rerender } = renderPage();
		selectRows([pendingRow]);

		type CellChangedParam = Parameters<
			NonNullable<DataGridProps<PendingRow>["onCellValueChanged"]>
		>[0];

		const cellEvent = {
			data: pendingRow,
			colDef: { field: "rDate" },
			oldValue: "2026-09-01",
			newValue: "2026-12-01",
		} as CellChangedParam;

		await act(async () => {
			await mockGridProps.props?.onCellValueChanged?.(cellEvent);
		});

		expect(mockDraftSession.applyCommand).toHaveBeenCalledTimes(1);
		expect(mockDraftSession.applyCommand).toHaveBeenCalledWith({
			type: "patchRow",
			id: pendingRow.id,
			sourceStage: "main",
			destinationStage: "main",
			updates: { rDate: "2026-12-01" },
			previousValues: {},
		});

		mockDraftSession.workingRows = [
			updatedPendingRow,
			reserveRow,
			reorderRow,
			holdRow,
			arrivedRow,
		];

		rerender(
			<QueryClientProvider client={queryClient}>
				<TooltipProvider>
					<MainSheetPage />
				</TooltipProvider>
			</QueryClientProvider>,
		);

		const printButton = screen.getByRole("button", { name: "Print order" });
		expect(printButton).toBeEnabled();

		fireEvent.click(printButton);

		expect(mockPrinting.printOrderDocument).toHaveBeenCalledTimes(1);
		expect(mockPrinting.printOrderDocument).toHaveBeenCalledWith([
			updatedPendingRow,
		]);
	});
});
