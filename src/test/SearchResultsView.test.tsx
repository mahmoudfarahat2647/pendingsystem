import "@testing-library/jest-dom";
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import type { ButtonHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	SEARCH_SOURCES,
	type SearchSource,
} from "@/components/shared/search/searchSources";
import { ALLOWED_COMPANIES } from "@/domain/order/constants";
import * as orderWorkflow from "@/domain/order/orderWorkflow";
import { appendTaggedUserNote } from "@/domain/order/orderWorkflow";

// 15/01/2026 08:30 UTC = 10:30 Africa/Cairo
const NOTE_STAMP = "15/01/2026 10:30";
const freezeNoteClock = () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date(Date.UTC(2026, 0, 15, 8, 30)));
};

import type { PendingRow } from "@/types";
import {
	createMockGridApi,
	createMockGridNode,
	type MockGridApi,
} from "./utils/gridTestHelpers";

type MockCellValueChangedEvent = {
	colDef: { field?: string };
	data: PendingRow;
	newValue: string;
	oldValue: string;
};

type MockSelectionChangedEvent = {
	api: MockGridApi;
};

type MockGridProps = {
	rowData: PendingRow[];
	onCellValueChanged: (event: MockCellValueChangedEvent) => Promise<void>;
	onSelectionChanged: (event: MockSelectionChangedEvent) => void;
	onGridApiReady?: (api: MockGridApi) => void;
	onDisplayedRowsChanged?: (api: MockGridApi) => void;
	onGridPreDestroyed?: () => void;
};

type MockRowValueFilterOption = { label: string; value: string };

type MockSearchToolbarProps = {
	selectedCount: number;
	isSameSource: boolean;
	disabledReason?: string;
	onReserve: () => void;
	onUpdateStatus: (status: string) => void;
	onBooking: () => void;
	onArchive: () => void;
	onSendToCallList: () => void;
	onReorder: () => void;
	onExtract: () => void;
	modelOptions: MockRowValueFilterOption[];
	selectedModels: string[];
	onModelsChange: (value: string[]) => void;
	sourceOptions: SearchSource[];
	activeSourceFilter: SearchSource | null;
	onSourceFilterChange: (source: SearchSource | null) => void;
	availableCompanies: string[];
	selectedCompanies: string[];
	onCompanyFilterChange: (company: string) => void;
	onCompanyFilterClear: () => void;
};

type MockBookingModalProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: (date: string, note: string, status?: string) => void;
	selectedRows: PendingRow[];
	bookingOnly?: boolean;
};

type MockArchiveModalProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSave: (reason: string) => void;
};

type MockSearchResultsHeaderProps = {
	searchTerm: string;
	resultsCount: number;
	counts: Record<string, number>;
	selectedCount: number;
	onClearSearch: () => void;
	onBadgeClick: (source: string) => void;
};

const mocks = vi.hoisted(() => ({
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
	toastWarning: vi.fn(),
	printReservationLabels: vi.fn(),
	exportToLogisticsXLSX: vi.fn(),
	saveMutateAsync: vi.fn(),
	deleteMutateAsync: vi.fn(),
	bulkMutations: {
		main: vi.fn(),
		orders: vi.fn(),
		booking: vi.fn(),
		call: vi.fn(),
		archive: vi.fn(),
		freeze: vi.fn(),
	},
	searchResultsHeaderProps: null as MockSearchResultsHeaderProps | null,
	routerPush: vi.fn(),
	gridProps: null as MockGridProps | null,
	gridRowData: null as PendingRow[] | null,
	gridColumnsArgs: null as unknown[] | null,
	searchToolbarProps: null as MockSearchToolbarProps | null,
	bookingModalProps: null as MockBookingModalProps | null,
	lastOpenedBookingModalProps: null as MockBookingModalProps | null,
	archiveModalProps: null as MockArchiveModalProps | null,
	bookingConfirmPayload: {
		date: "2026-03-20",
		note: "Bulk booking note",
		status: undefined as string | undefined,
	},
	archiveConfirmReason: "duplicate",
	rowModalOnUpdate: null as
		| ((id: string, updates: Partial<PendingRow>, stage?: string) => unknown)
		| null,
	storeState: {
		searchTerm: "VIN123",
		setSearchTerm: vi.fn(),
		partStatuses: [] as { id: string; label: string; color: string }[],
		bookingStatuses: [] as { id: string; label: string; color: string }[],
		setPendingSearchSelection: vi.fn(),
	},
	queryData: {
		main: [] as PendingRow[],
		orders: [] as PendingRow[],
		booking: [] as PendingRow[],
		call: [] as PendingRow[],
		archive: [] as PendingRow[],
		freeze: [] as PendingRow[],
	},
	rowModals: {
		activeModal: null,
		currentRow: null,
		handleNoteClick: vi.fn(),
		handleReminderClick: vi.fn(),
		handleAttachClick: vi.fn(),
		closeModal: vi.fn(),
		saveNote: vi.fn(),
		saveReminder: vi.fn(),
		saveAttachment: vi.fn(),
		saveArchive: vi.fn(),
		sourceTag: "search",
	},
}));

vi.mock("sonner", () => ({
	toast: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
		warning: mocks.toastWarning,
	},
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: mocks.routerPush }),
}));

vi.mock("@/lib/printing/reservationLabels", () => ({
	printReservationLabels: mocks.printReservationLabels,
}));

vi.mock("@/lib/exportUtils", () => ({
	exportToLogisticsXLSX: mocks.exportToLogisticsXLSX,
}));

vi.mock("@/store/useStore", () => ({
	useAppStore: Object.assign(
		(selector: (state: typeof mocks.storeState) => unknown) =>
			selector(mocks.storeState),
		{
			getState: () => mocks.storeState,
		},
	),
}));

vi.mock("@/hooks/queries/useOrdersQuery", () => ({
	useOrdersQuery: vi.fn((stage?: keyof typeof mocks.queryData) => ({
		data: stage ? mocks.queryData[stage] : [],
	})),
}));
vi.mock("@/hooks/queries/useSaveOrderMutation", () => ({
	useSaveOrderMutation: vi.fn(() => ({
		mutateAsync: mocks.saveMutateAsync,
	})),
}));
vi.mock("@/hooks/queries/useBulkDeleteOrdersMutation", () => ({
	useBulkDeleteOrdersMutation: vi.fn(() => ({
		mutateAsync: mocks.deleteMutateAsync,
	})),
}));
vi.mock("@/hooks/queries/useBulkUpdateOrderStageMutation", () => ({
	useBulkUpdateOrderStageMutation: vi.fn(
		(stage: keyof typeof mocks.bulkMutations) => ({
			mutateAsync: mocks.bulkMutations[stage],
		}),
	),
}));

vi.mock("@/hooks/useRowModals", () => ({
	useRowModals: vi.fn(
		(
			onUpdate: (
				id: string,
				updates: Partial<PendingRow>,
				stage?: string,
			) => unknown,
		) => {
			mocks.rowModalOnUpdate = onUpdate;
			return mocks.rowModals;
		},
	),
}));

vi.mock("@/components/shared/GridConfig", () => ({
	getGlobalSearchWorkspaceColumns: vi.fn((...args: unknown[]) => {
		mocks.gridColumnsArgs = args;
		return [];
	}),
}));

vi.mock("@/components/shared/search/SearchResultsGrid", () => ({
	SearchResultsGrid: (props: MockGridProps) => {
		mocks.gridProps = props;
		mocks.gridRowData = props.rowData;
		return <div data-testid="search-results-grid" />;
	},
}));

vi.mock("@/components/shared/search/SearchResultsHeader", () => ({
	SearchResultsHeader: (props: MockSearchResultsHeaderProps) => {
		mocks.searchResultsHeaderProps = props;
		return <div data-testid="search-results-header" />;
	},
}));

vi.mock("@/components/shared/search/SearchToolbar", () => ({
	SearchToolbar: (props: MockSearchToolbarProps) => {
		mocks.searchToolbarProps = props;
		return (
			<div data-testid="search-toolbar">
				<button
					type="button"
					aria-label="Action Reserve"
					data-testid="search-toolbar-reserve"
					disabled={props.selectedCount === 0}
					onClick={props.onReserve}
				>
					Reserve
				</button>
				<button
					type="button"
					aria-label="Action Status Arrived"
					data-testid="search-toolbar-status-arrived"
					disabled={props.selectedCount === 0 || !props.isSameSource}
					onClick={() => props.onUpdateStatus("Arrived")}
				>
					Status Arrived
				</button>
				<button
					type="button"
					aria-label="Action Booking"
					data-testid="search-toolbar-booking"
					disabled={props.selectedCount === 0 || !props.isSameSource}
					onClick={props.onBooking}
				>
					Booking
				</button>
				<button
					type="button"
					aria-label="Action Archive"
					data-testid="search-toolbar-archive"
					disabled={props.selectedCount === 0 || !props.isSameSource}
					onClick={props.onArchive}
				>
					Archive
				</button>
				<button
					type="button"
					aria-label="Action Call"
					data-testid="search-toolbar-call"
					onClick={props.onSendToCallList}
				>
					Call
				</button>
				<button
					type="button"
					aria-label="Action Reorder"
					data-testid="search-toolbar-reorder"
					disabled={props.selectedCount === 0 || !props.isSameSource}
					onClick={props.onReorder}
				>
					Reorder
				</button>
				{SEARCH_SOURCES.map(({ source }) => {
					const isAvailable = props.sourceOptions?.includes(source);
					const isActive = props.activeSourceFilter === source;
					return (
						<button
							key={source}
							type="button"
							aria-label={source}
							aria-pressed={isActive}
							disabled={!isAvailable}
							onClick={() => props.onSourceFilterChange(source)}
						>
							{source}
						</button>
					);
				})}
				{props.activeSourceFilter && (
					<button
						type="button"
						data-testid="search-toolbar-clear-source"
						onClick={() => props.onSourceFilterChange(null)}
					>
						Clear
					</button>
				)}
				{ALLOWED_COMPANIES.map((company) => {
					const isAvailable = props.availableCompanies?.includes(company);
					const isActive = props.selectedCompanies?.includes(company);
					return (
						<button
							key={company}
							type="button"
							aria-label={`Filter ${company}`}
							aria-pressed={isActive}
							disabled={!isAvailable}
							onClick={() => props.onCompanyFilterChange(company)}
						>
							{company}
						</button>
					);
				})}
				{props.selectedCompanies && props.selectedCompanies.length > 0 && (
					<button
						type="button"
						data-testid="search-toolbar-clear-company"
						onClick={() => props.onCompanyFilterClear()}
					>
						Clear Company
					</button>
				)}
			</div>
		);
	},
}));

vi.mock("@/components/shared/RowModals", () => ({
	RowModals: () => null,
}));

vi.mock("@/components/shared/ConfirmDialog", () => ({
	ConfirmDialog: () => null,
}));

vi.mock("@/components/shared/BookingCalendarModal", () => ({
	BookingCalendarModal: (props: MockBookingModalProps) => {
		mocks.bookingModalProps = props;
		if (props.open) {
			mocks.lastOpenedBookingModalProps = props;
		}

		if (!props.open) {
			return null;
		}

		return (
			<div data-testid="booking-modal">
				<div data-testid="booking-modal-selected-count">
					{props.selectedRows.length}
				</div>
				<button
					type="button"
					data-testid="booking-modal-confirm"
					onClick={() =>
						props.onConfirm(
							mocks.bookingConfirmPayload.date,
							mocks.bookingConfirmPayload.note,
							mocks.bookingConfirmPayload.status,
						)
					}
				>
					Confirm booking
				</button>
			</div>
		);
	},
}));

vi.mock("@/components/shared/ArchiveReasonModal", () => ({
	ArchiveReasonModal: (props: MockArchiveModalProps) => {
		mocks.archiveModalProps = props;
		if (!props.open) {
			return null;
		}

		return (
			<div data-testid="archive-modal">
				<button
					type="button"
					data-testid="archive-modal-confirm"
					onClick={() => props.onSave(mocks.archiveConfirmReason)}
				>
					Confirm archive
				</button>
			</div>
		);
	},
}));

vi.mock("@/components/ui/button", () => ({
	Button: (props: ButtonHTMLAttributes<HTMLButtonElement>) => (
		<button type="button" {...props} />
	),
}));

import { SearchResultsView } from "@/components/shared/SearchResultsView";

const createRow = (overrides: Partial<PendingRow> = {}): PendingRow =>
	({
		id: "row-1",
		baseId: "B1",
		trackingId: "T1",
		customerName: "Test Customer",
		company: "pendingsystem",
		vin: "VIN123",
		mobile: "0100000000",
		cntrRdg: 0,
		model: "Clio",
		parts: [],
		sabNumber: "SAB-1",
		acceptedBy: "Agent",
		requester: "Requester",
		partNumber: "P1",
		description: "Front bumper",
		status: "Not Arrived",
		rDate: "2024-01-01",
		repairSystem: "System",
		startWarranty: "",
		endWarranty: "",
		remainTime: "",
		stage: "main",
		sourceType: "Main Sheet",
		...overrides,
	}) as PendingRow;

const renderView = () => render(<SearchResultsView />);

const getRenderedRowIds = () => (mocks.gridRowData ?? []).map((row) => row.id);

const getMasterCheckboxState = () =>
	(mocks.gridColumnsArgs?.[4] as { current?: unknown } | undefined)?.current;

const getOnSelectAllFiltered = () =>
	mocks.gridColumnsArgs?.[5] as ((selected: boolean) => void) | undefined;

const triggerCellValueChanged = async (event: MockCellValueChangedEvent) => {
	expect(mocks.gridProps).toBeTruthy();
	await act(async () => {
		await mocks.gridProps?.onCellValueChanged(event);
	});
};

const connectGridApi = async (api: MockGridApi) => {
	expect(mocks.gridProps).toBeTruthy();
	await act(async () => {
		mocks.gridProps?.onGridApiReady?.(api);
	});
};

const triggerSelectionChanged = async (
	rows: PendingRow[],
	api = createMockGridApi({
		filteredNodes: rows.map((r) =>
			createMockGridNode({ selected: true, data: r }),
		),
	}),
) => {
	expect(mocks.gridProps).toBeTruthy();
	await act(async () => {
		mocks.gridProps?.onSelectionChanged({ api });
	});
};

const triggerDisplayedRowsChanged = async (api: MockGridApi) => {
	expect(mocks.gridProps).toBeTruthy();
	await act(async () => {
		mocks.gridProps?.onDisplayedRowsChanged?.(api);
	});
};

const triggerGridPreDestroyed = async () => {
	expect(mocks.gridProps).toBeTruthy();
	await act(async () => {
		mocks.gridProps?.onGridPreDestroyed?.();
	});
};

const openBookingModal = async (rows: PendingRow[]) => {
	await triggerSelectionChanged(rows);

	const bookingButton = screen.getByTestId("search-toolbar-booking");
	expect(bookingButton).toBeEnabled();

	fireEvent.click(bookingButton);

	await waitFor(() => {
		expect(screen.getByTestId("booking-modal")).toBeInTheDocument();
	});
};

const openArchiveModal = async (rows: PendingRow[]) => {
	await triggerSelectionChanged(rows);

	const archiveButton = screen.getByTestId("search-toolbar-archive");
	expect(archiveButton).toBeEnabled();

	fireEvent.click(archiveButton);

	await screen.findByTestId("archive-modal");
};

describe("SearchResultsView", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	beforeEach(() => {
		vi.clearAllMocks();
		mocks.searchResultsHeaderProps = null;
		mocks.routerPush.mockReset();
		mocks.storeState.setPendingSearchSelection.mockReset();
		mocks.gridProps = null;
		mocks.gridRowData = null;
		mocks.gridColumnsArgs = null;
		mocks.searchToolbarProps = null;
		mocks.bookingModalProps = null;
		mocks.lastOpenedBookingModalProps = null;
		mocks.archiveModalProps = null;
		mocks.rowModalOnUpdate = null;
		mocks.bookingConfirmPayload = {
			date: "2026-03-20",
			note: "Bulk booking note",
			status: undefined,
		};
		mocks.archiveConfirmReason = "duplicate";
		mocks.storeState.searchTerm = "VIN123";
		mocks.storeState.partStatuses = [
			{ id: "reserve", label: "Reserve", color: "#2563eb" },
			{ id: "arrived", label: "Arrived", color: "#10b981" },
			{ id: "not_arrived", label: "Not Arrived", color: "#1f2937" },
		];
		mocks.queryData.main = [];
		mocks.queryData.orders = [];
		mocks.queryData.booking = [];
		mocks.queryData.call = [];
		mocks.queryData.archive = [];
		mocks.queryData.freeze = [];
		mocks.printReservationLabels.mockReset();
		mocks.exportToLogisticsXLSX.mockReset();
		mocks.exportToLogisticsXLSX.mockResolvedValue(undefined);
		mocks.saveMutateAsync.mockResolvedValue(undefined);
		mocks.deleteMutateAsync.mockResolvedValue(undefined);
		for (const mutation of Object.values(mocks.bulkMutations)) {
			mutation.mockResolvedValue(undefined);
		}
	});

	it.each([
		{
			label: "baseId",
			query: "base-search-hit-1",
			matchingOverrides: { baseId: "BASE-SEARCH-HIT-1" },
			nonMatchingOverrides: { baseId: "BASE-OTHER-1" },
		},
		{
			label: "trackingId",
			query: "trk-search-hit-1",
			matchingOverrides: { trackingId: "TRK-SEARCH-HIT-1" },
			nonMatchingOverrides: { trackingId: "TRK-OTHER-1" },
		},
		{
			label: "requester",
			query: "requester-search-hit",
			matchingOverrides: { requester: "Requester-Search-Hit" },
			nonMatchingOverrides: { requester: "Different Requester" },
		},
		{
			label: "noteContent",
			query: "notecontent-search-hit",
			matchingOverrides: { noteContent: "NoteContent-Search-Hit" },
		},
		{
			label: "noteHistory",
			query: "notehistory-search-hit",
			matchingOverrides: { noteHistory: "NoteHistory-Search-Hit" },
		},
		{
			label: "actionNote",
			query: "actionnote-search-hit",
			matchingOverrides: { actionNote: "ActionNote-Search-Hit" },
		},
		{
			label: "bookingDate",
			query: "2031-07-19",
			matchingOverrides: { bookingDate: "2031-07-19" },
			nonMatchingOverrides: { bookingDate: "2031-07-20" },
		},
		{
			label: "bookingNote",
			query: "bookingnote-search-hit",
			matchingOverrides: { bookingNote: "BookingNote-Search-Hit" },
		},
		{
			label: "archiveReason",
			query: "archive-search-hit",
			matchingOverrides: { archiveReason: "Archive-Search-Hit" },
		},
		{
			label: "rDate",
			query: "2032-08-21",
			matchingOverrides: { rDate: "2032-08-21" },
			nonMatchingOverrides: { rDate: "2032-08-22" },
		},
	])("matches rows by restored $label field", (testCase) => {
		const matchingRow = createRow({
			id: "search-match",
			...testCase.matchingOverrides,
		});
		const nonMatchingRow = createRow({
			id: "search-other",
			vin: "VIN999",
			...testCase.nonMatchingOverrides,
		});
		mocks.storeState.searchTerm = testCase.query;
		mocks.queryData.main = [matchingRow, nonMatchingRow];

		renderView();

		expect(screen.getByTestId("search-results-grid")).toBeInTheDocument();
		expect(getRenderedRowIds()).toEqual(["search-match"]);
	});

	it("keeps AND semantics when a query mixes existing and restored fields", () => {
		const matchingRow = createRow({
			id: "and-match",
			customerName: "Alice Johnson",
			trackingId: "AND-TRACK-123",
		});
		const wrongTrackingRow = createRow({
			id: "and-wrong-tracking",
			customerName: "Alice Johnson",
			trackingId: "AND-TRACK-999",
		});
		const wrongNameRow = createRow({
			id: "and-wrong-name",
			customerName: "Bob Stone",
			trackingId: "AND-TRACK-123",
		});
		mocks.storeState.searchTerm = "alice and-track-123";
		mocks.queryData.main = [matchingRow, wrongTrackingRow, wrongNameRow];

		renderView();

		expect(screen.getByTestId("search-results-grid")).toBeInTheDocument();
		expect(getRenderedRowIds()).toEqual(["and-match"]);
	});

	it("treats missing restored fields as empty strings without producing false matches", () => {
		const row = createRow({
			id: "search-empty-fields",
			baseId: "",
			trackingId: "",
			requester: "",
			rDate: "",
			company: undefined,
			noteContent: undefined,
			noteHistory: undefined,
			actionNote: undefined,
			bookingDate: undefined,
			bookingNote: undefined,
			archiveReason: undefined,
		});
		mocks.storeState.searchTerm = "missing-restored-field-token";
		mocks.queryData.main = [row];

		renderView();

		expect(screen.queryByTestId("search-results-grid")).not.toBeInTheDocument();
		expect(screen.getByText("No results found")).toBeInTheDocument();
		expect(mocks.gridRowData).toBeNull();
	});

	it("does not inject pendingsystem into rows with an empty company field", () => {
		const emptyCompanyRow = createRow({
			id: "company-empty",
			company: undefined,
			noteContent: undefined,
			noteHistory: undefined,
			actionNote: undefined,
			bookingNote: undefined,
			archiveReason: undefined,
		});
		const legitimateMatchRow = createRow({
			id: "company-real-match",
			company: undefined,
			noteContent: "Pendingsystem follow-up note",
		});
		mocks.storeState.searchTerm = "pendingsystem";
		mocks.queryData.main = [emptyCompanyRow, legitimateMatchRow];

		renderView();

		expect(screen.getByTestId("search-results-grid")).toBeInTheDocument();
		expect(getRenderedRowIds()).toEqual(["company-real-match"]);
	});

	describe("car model filter", () => {
		it("derives model options from the current search results", () => {
			mocks.queryData.main = [
				createRow({ id: "main-1", model: "Megane IV" }),
				createRow({ id: "main-2", model: "Clio V" }),
				createRow({ id: "main-3", model: "Megane IV" }),
			];

			renderView();

			expect(mocks.searchToolbarProps?.modelOptions).toEqual([
				{ label: "Megane IV", value: "Megane IV" },
				{ label: "Clio V", value: "Clio V" },
			]);
		});

		it("narrows the grid rows, match count, and stage chips when a model is selected", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-megane", model: "Megane IV" }),
			];
			mocks.queryData.archive = [
				createRow({
					id: "archive-clio",
					model: "Clio V",
					sourceType: "Archive",
					stage: "archive",
				}),
			];

			renderView();

			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-megane", "archive-clio"]),
			);
			expect(mocks.searchResultsHeaderProps?.resultsCount).toBe(2);
			expect(mocks.searchResultsHeaderProps?.counts).toEqual({
				"Main Sheet": 1,
				Archive: 1,
			});

			await act(async () => {
				mocks.searchToolbarProps?.onModelsChange(["Megane IV"]);
			});

			expect(getRenderedRowIds()).toEqual(["main-megane"]);
			expect(mocks.searchResultsHeaderProps?.resultsCount).toBe(1);
			// A source with zero surviving rows loses its key entirely rather than
			// rendering as a "0" badge.
			expect(mocks.searchResultsHeaderProps?.counts).toEqual({
				"Main Sheet": 1,
			});
		});

		it("exports only the filtered rows", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-megane", model: "Megane IV" }),
				createRow({ id: "main-clio", vin: "VIN888", model: "Clio V" }),
			];

			renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onModelsChange(["Megane IV"]);
			});

			await act(async () => {
				mocks.searchToolbarProps?.onExtract();
			});

			expect(mocks.exportToLogisticsXLSX).toHaveBeenCalledWith([
				expect.objectContaining({ id: "main-megane" }),
			]);
		});

		it("exports only the selected rows when a selection exists", async () => {
			const rowA = createRow({ id: "main-a" });
			const rowB = createRow({ id: "main-b" });
			mocks.queryData.main = [rowA, rowB];

			renderView();

			const gridApi = createMockGridApi({
				filteredNodes: [
					createMockGridNode({ selected: true, data: rowA }),
					createMockGridNode({ data: rowB }),
				],
			});
			await connectGridApi(gridApi);
			await triggerSelectionChanged([rowA], gridApi);

			await act(async () => {
				mocks.searchToolbarProps?.onExtract();
			});

			expect(mocks.exportToLogisticsXLSX).toHaveBeenCalledWith([
				expect.objectContaining({ id: "main-a" }),
			]);
		});

		it("exports the grid-filtered rows when nothing is selected", async () => {
			const rowA = createRow({ id: "main-a" });
			const rowB = createRow({ id: "main-b" });
			mocks.queryData.main = [rowA, rowB];

			renderView();

			const gridApi = createMockGridApi({
				filteredNodes: [createMockGridNode({ data: rowB })],
			});
			await connectGridApi(gridApi);

			await act(async () => {
				mocks.searchToolbarProps?.onExtract();
			});

			expect(mocks.exportToLogisticsXLSX).toHaveBeenCalledWith([
				expect.objectContaining({ id: "main-b" }),
			]);
		});

		it("exports selected rows in grid sort order", async () => {
			const rowA = createRow({ id: "main-a" });
			const rowB = createRow({ id: "main-b" });
			mocks.queryData.main = [rowA, rowB];

			renderView();

			const nodeA = createMockGridNode({ selected: true, data: rowA });
			const nodeB = createMockGridNode({ selected: true, data: rowB });
			const gridApi = createMockGridApi({
				filteredNodes: [nodeA, nodeB],
			});
			await connectGridApi(gridApi);
			await triggerSelectionChanged([rowB, rowA], gridApi);

			await act(async () => {
				mocks.searchToolbarProps?.onExtract();
			});

			expect(mocks.exportToLogisticsXLSX).toHaveBeenCalledWith([
				expect.objectContaining({ id: "main-a" }),
				expect.objectContaining({ id: "main-b" }),
			]);
		});

		it("warns instead of exporting when the grid filter hides every row", async () => {
			mocks.queryData.main = [createRow({ id: "main-a" })];

			renderView();

			await connectGridApi(createMockGridApi({ filteredNodes: [] }));

			await act(async () => {
				mocks.searchToolbarProps?.onExtract();
			});

			expect(mocks.exportToLogisticsXLSX).not.toHaveBeenCalled();
			expect(mocks.toastWarning).toHaveBeenCalledWith("Nothing to export");
		});

		it("never renders 'No results found' from a model selection alone, since every chip matches at least one row", async () => {
			// Options are derived from the current search results, so every
			// selectable model is guaranteed to match >= 1 row, and a value that
			// isn't a real option gets dropped by the render-time intersection
			// rather than producing zero rows. "No results found" can only come
			// from an empty search, never from the model filter.
			mocks.queryData.main = [
				createRow({ id: "main-megane", model: "Megane IV" }),
			];

			renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onModelsChange(["Megane IV"]);
			});
			expect(screen.getByTestId("search-results-grid")).toBeInTheDocument();

			await act(async () => {
				mocks.searchToolbarProps?.onModelsChange(["Not A Real Model"]);
			});

			expect(screen.getByTestId("search-results-grid")).toBeInTheDocument();
			expect(getRenderedRowIds()).toEqual(["main-megane"]);
			expect(screen.queryByText("No results found")).not.toBeInTheDocument();
		});

		it("drops a selected model that disappears when the underlying results change, without flashing an empty grid", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-megane", model: "Megane IV" }),
			];

			const { rerender } = renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onModelsChange(["Megane IV"]);
			});

			expect(getRenderedRowIds()).toEqual(["main-megane"]);

			// Keep the same search term (so the row still matches) but replace the
			// result set with one that no longer contains "Megane IV" — the
			// render-time intersection should keep the grid showing the new
			// result set instead of flashing empty before the prune effect runs.
			mocks.queryData.main = [createRow({ id: "main-other", model: "Duster" })];

			await act(async () => {
				rerender(<SearchResultsView />);
			});

			expect(getRenderedRowIds()).toEqual(["main-other"]);
			expect(mocks.searchToolbarProps?.selectedModels).toEqual([]);
		});
	});

	describe("source filter", () => {
		it("renders one dot per source, and dots for sources absent from current results are disabled", () => {
			mocks.queryData.main = [createRow({ id: "main-1" })];
			mocks.queryData.call = [
				createRow({
					id: "call-1",
					sourceType: "Call",
					stage: "call",
				}),
			];

			renderView();

			expect(mocks.searchToolbarProps?.sourceOptions).toEqual([
				"Main Sheet",
				"Call",
			]);

			expect(screen.getByRole("button", { name: "Main Sheet" })).toBeEnabled();
			expect(screen.getByRole("button", { name: "Call" })).toBeEnabled();
			expect(screen.getByRole("button", { name: "Orders" })).toBeDisabled();
			expect(screen.getByRole("button", { name: "Booking" })).toBeDisabled();
			expect(screen.getByRole("button", { name: "Archive" })).toBeDisabled();
			expect(screen.getByRole("button", { name: "Freeze" })).toBeDisabled();
		});

		it("narrows the grid rows, match count, and stage badges when a source is selected", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-1" }),
				createRow({ id: "main-2", vin: "VIN123-2" }),
			];
			mocks.queryData.archive = [
				createRow({
					id: "archive-1",
					sourceType: "Archive",
					stage: "archive",
				}),
			];

			renderView();

			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-1", "main-2", "archive-1"]),
			);
			expect(mocks.searchResultsHeaderProps?.resultsCount).toBe(3);
			expect(mocks.searchResultsHeaderProps?.counts).toEqual({
				"Main Sheet": 2,
				Archive: 1,
			});

			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Main Sheet");
			});

			expect(getRenderedRowIds()).toEqual(["main-1", "main-2"]);
			expect(mocks.searchResultsHeaderProps?.resultsCount).toBe(2);
			expect(mocks.searchResultsHeaderProps?.counts).toEqual({
				"Main Sheet": 2,
			});
		});

		it("clears when clicking the active dot, and switches when clicking another", async () => {
			mocks.queryData.main = [createRow({ id: "main-1" })];
			mocks.queryData.booking = [
				createRow({
					id: "booking-1",
					sourceType: "Booking",
					stage: "booking",
				}),
			];

			renderView();

			// 1. Click Main Sheet -> selects Main Sheet
			await act(async () => {
				fireEvent.click(screen.getByRole("button", { name: "Main Sheet" }));
			});

			expect(mocks.searchToolbarProps?.activeSourceFilter).toBe("Main Sheet");
			expect(getRenderedRowIds()).toEqual(["main-1"]);

			// 2. Click Main Sheet again -> clears filter
			await act(async () => {
				fireEvent.click(screen.getByRole("button", { name: "Main Sheet" }));
			});

			expect(mocks.searchToolbarProps?.activeSourceFilter).toBeNull();
			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-1", "booking-1"]),
			);

			// 3. Click Main Sheet then click Booking -> switches to Booking
			await act(async () => {
				fireEvent.click(screen.getByRole("button", { name: "Main Sheet" }));
			});
			expect(mocks.searchToolbarProps?.activeSourceFilter).toBe("Main Sheet");

			await act(async () => {
				fireEvent.click(screen.getByRole("button", { name: "Booking" }));
			});

			expect(mocks.searchToolbarProps?.activeSourceFilter).toBe("Booking");
			expect(getRenderedRowIds()).toEqual(["booking-1"]);
		});

		it("resets when clicking Clear", async () => {
			mocks.queryData.main = [createRow({ id: "main-1" })];
			mocks.queryData.orders = [
				createRow({
					id: "orders-1",
					sourceType: "Orders",
					stage: "orders",
				}),
			];

			renderView();

			expect(screen.queryByText("Clear")).not.toBeInTheDocument();

			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Orders");
			});

			expect(mocks.searchToolbarProps?.activeSourceFilter).toBe("Orders");
			expect(getRenderedRowIds()).toEqual(["orders-1"]);
			expect(screen.getByText("Clear")).toBeInTheDocument();

			await act(async () => {
				fireEvent.click(screen.getByText("Clear"));
			});

			expect(mocks.searchToolbarProps?.activeSourceFilter).toBeNull();
			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-1", "orders-1"]),
			);
			expect(screen.queryByText("Clear")).not.toBeInTheDocument();
		});

		it("exports only the filtered rows", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-1" }),
				createRow({ id: "main-2", vin: "VIN123-2" }),
			];
			mocks.queryData.archive = [
				createRow({
					id: "archive-1",
					sourceType: "Archive",
					stage: "archive",
				}),
			];

			renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Main Sheet");
			});

			await act(async () => {
				mocks.searchToolbarProps?.onExtract();
			});

			expect(mocks.exportToLogisticsXLSX).toHaveBeenCalledWith([
				expect.objectContaining({ id: "main-1" }),
				expect.objectContaining({ id: "main-2" }),
			]);
			expect(mocks.exportToLogisticsXLSX).not.toHaveBeenCalledWith(
				expect.arrayContaining([expect.objectContaining({ id: "archive-1" })]),
			);
		});

		it("drops a stale model chip when switching source, without flashing an empty grid", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-megane", model: "Megane IV" }),
			];
			mocks.queryData.orders = [
				createRow({
					id: "orders-clio",
					model: "Clio V",
					sourceType: "Orders",
					stage: "orders",
				}),
			];

			renderView();

			// Initially both models are available
			expect(mocks.searchToolbarProps?.modelOptions).toEqual([
				{ label: "Megane IV", value: "Megane IV" },
				{ label: "Clio V", value: "Clio V" },
			]);

			// Select Main Sheet -> model options narrows to Megane IV only
			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Main Sheet");
			});
			expect(mocks.searchToolbarProps?.modelOptions).toEqual([
				{ label: "Megane IV", value: "Megane IV" },
			]);

			// Select model Megane IV
			await act(async () => {
				mocks.searchToolbarProps?.onModelsChange(["Megane IV"]);
			});
			expect(getRenderedRowIds()).toEqual(["main-megane"]);

			// Switch source to Orders. Orders has Clio V, not Megane IV.
			// Render-time intersection in effectiveSelectedModels drops "Megane IV"
			// immediately, avoiding an empty grid frame.
			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Orders");
			});

			expect(getRenderedRowIds()).toEqual(["orders-clio"]);
			expect(mocks.searchToolbarProps?.modelOptions).toEqual([
				{ label: "Clio V", value: "Clio V" },
			]);
			expect(mocks.searchToolbarProps?.selectedModels).toEqual([]);
		});

		it("self-heals when search term changes so selected source has no matches, avoiding empty panel", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-alice", customerName: "Alice" }),
			];
			mocks.queryData.orders = [
				createRow({
					id: "orders-bob",
					customerName: "Bob",
					sourceType: "Orders",
					stage: "orders",
				}),
			];

			const { rerender } = renderView();

			// Select Main Sheet
			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Main Sheet");
			});
			expect(getRenderedRowIds()).toEqual(["main-alice"]);

			// Change search term to "Bob", which matches only the Orders row.
			// Main Sheet has 0 matches for "Bob", so effectiveSourceFilter self-heals
			// to null during render rather than showing an empty grid or "No results found".
			mocks.storeState.searchTerm = "Bob";

			await act(async () => {
				rerender(<SearchResultsView />);
			});

			expect(screen.getByTestId("search-results-grid")).toBeInTheDocument();
			expect(screen.queryByText("No results found")).not.toBeInTheDocument();
			expect(getRenderedRowIds()).toEqual(["orders-bob"]);
			expect(mocks.searchToolbarProps?.activeSourceFilter).toBeNull();
		});

		it("prunes selection and recomputes toolbar state when filtering rows across sources", async () => {
			const mainRow = createRow({ id: "main-1" });
			const ordersRow = createRow({
				id: "orders-1",
				sourceType: "Orders",
				stage: "orders",
			});
			mocks.queryData.main = [mainRow];
			mocks.queryData.orders = [ordersRow];

			renderView();

			const mainNode = createMockGridNode({ selected: true, data: mainRow });
			const ordersNode = createMockGridNode({
				selected: true,
				data: ordersRow,
			});
			const filteredNodes = [mainNode, ordersNode];
			const gridApi = createMockGridApi({
				allNodes: [mainNode, ordersNode],
				filteredNodes,
			});

			await connectGridApi(gridApi);
			await triggerSelectionChanged([mainRow, ordersRow], gridApi);

			// Two different sources selected -> isSameSource is false, booking disabled
			expect(mocks.searchToolbarProps?.selectedCount).toBe(2);
			expect(mocks.searchToolbarProps?.isSameSource).toBe(false);
			expect(screen.getByTestId("search-toolbar-booking")).toBeDisabled();

			// Filter to Main Sheet
			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Main Sheet");
			});

			// Now only mainNode is in filteredNodes, but ordersNode was selected.
			// Simulating grid displayed rows change (post-filter pruning):
			filteredNodes.length = 0;
			filteredNodes.push(mainNode);
			await triggerDisplayedRowsChanged(gridApi);

			// ordersNode was deselected because it is not in displayed rows
			expect(ordersNode.setSelected).toHaveBeenCalledWith(false);
			expect(mocks.searchToolbarProps?.selectedCount).toBe(1);
			expect(mocks.searchToolbarProps?.isSameSource).toBe(true);
			expect(getMasterCheckboxState()).toBe(true);
			expect(screen.getByTestId("search-toolbar-booking")).toBeEnabled();
		});
	});

	describe("company filter", () => {
		it("marks a company disabled when absent from the current results", () => {
			mocks.queryData.main = [createRow({ id: "main-1", company: "Zeekr" })];

			renderView();

			expect(mocks.searchToolbarProps?.availableCompanies).toEqual(["Zeekr"]);
		});

		it("narrows the grid to the selected company", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-zeekr", company: "Zeekr" }),
				createRow({
					id: "main-renault",
					company: "Renault",
				}),
			];

			renderView();

			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-zeekr", "main-renault"]),
			);

			await act(async () => {
				mocks.searchToolbarProps?.onCompanyFilterChange("Zeekr");
			});

			expect(getRenderedRowIds()).toEqual(["main-zeekr"]);
		});

		it("still filters when only one company has matching rows and it's selected, even with a blank-company row present", async () => {
			// Guards against comparing the selection to `availableCompanies` (which
			// would be length 1 here) instead of the fixed ALLOWED_COMPANIES list:
			// selecting the one available company must not be mistaken for "every
			// company selected" and fall through to showing everything.
			mocks.queryData.main = [
				createRow({ id: "main-zeekr", company: "Zeekr" }),
				createRow({ id: "main-blank", company: "" }),
			];

			renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onCompanyFilterChange("Zeekr");
			});

			expect(getRenderedRowIds()).toEqual(["main-zeekr"]);
		});

		it("matches a legacy company alias to the Renault button", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-legacy", company: "renalt" }),
				createRow({ id: "main-zeekr", company: "Zeekr" }),
			];

			renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onCompanyFilterChange("Renault");
			});

			expect(getRenderedRowIds()).toEqual(["main-legacy"]);
		});

		it("selecting both companies is equivalent to selecting neither, including rows with no company", async () => {
			// A row with a blank/unrecognized company is included when neither
			// button is selected. Selecting both must not hide it: "both selected"
			// is treated as no filter rather than an OR-match against only the two
			// allowed company values.
			mocks.queryData.main = [
				createRow({ id: "main-zeekr", company: "Zeekr" }),
				createRow({ id: "main-renault", company: "Renault" }),
				createRow({ id: "main-blank", company: "" }),
			];

			renderView();

			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-zeekr", "main-renault", "main-blank"]),
			);

			await act(async () => {
				mocks.searchToolbarProps?.onCompanyFilterChange("Zeekr");
			});
			await act(async () => {
				mocks.searchToolbarProps?.onCompanyFilterChange("Renault");
			});

			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-zeekr", "main-renault", "main-blank"]),
			);
		});

		it("composes with the stage and car model filters as AND", async () => {
			mocks.queryData.main = [
				createRow({
					id: "main-zeekr-megane",
					company: "Zeekr",
					model: "Megane IV",
				}),
				createRow({
					id: "main-zeekr-clio",
					company: "Zeekr",
					model: "Clio V",
				}),
			];
			mocks.queryData.archive = [
				createRow({
					id: "archive-zeekr-megane",
					company: "Zeekr",
					model: "Megane IV",
					sourceType: "Archive",
					stage: "archive",
				}),
			];

			renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onCompanyFilterChange("Zeekr");
			});
			await act(async () => {
				mocks.searchToolbarProps?.onSourceFilterChange("Main Sheet");
			});
			await act(async () => {
				mocks.searchToolbarProps?.onModelsChange(["Megane IV"]);
			});

			expect(getRenderedRowIds()).toEqual(["main-zeekr-megane"]);
		});

		it("drops a selected company that disappears when the underlying results change, without flashing an empty grid", async () => {
			mocks.queryData.main = [
				createRow({ id: "main-zeekr", company: "Zeekr" }),
			];

			const { rerender } = renderView();

			await act(async () => {
				mocks.searchToolbarProps?.onCompanyFilterChange("Zeekr");
			});

			expect(getRenderedRowIds()).toEqual(["main-zeekr"]);

			mocks.queryData.main = [
				createRow({ id: "main-renault", company: "Renault" }),
			];

			await act(async () => {
				rerender(<SearchResultsView />);
			});

			expect(getRenderedRowIds()).toEqual(["main-renault"]);
			expect(mocks.searchToolbarProps?.selectedCompanies).toEqual([]);
		});
	});
	it("wires the header checkbox to filtered select-all and clear-all", async () => {
		const firstRow = createRow({ id: "main-1" });
		const secondRow = createRow({ id: "main-2", vin: "VIN456" });
		mocks.queryData.main = [firstRow, secondRow];

		renderView();

		const gridApi = createMockGridApi();
		await connectGridApi(gridApi);

		const onSelectAllFiltered = getOnSelectAllFiltered();
		expect(onSelectAllFiltered).toBeTypeOf("function");

		await act(async () => {
			onSelectAllFiltered?.(true);
		});
		expect(gridApi.selectAllFiltered).toHaveBeenCalledTimes(1);

		await act(async () => {
			onSelectAllFiltered?.(false);
		});
		expect(gridApi.deselectAllFiltered).toHaveBeenCalledTimes(1);
		expect(mocks.searchToolbarProps?.selectedCount).toBe(0);
	});

	it("enables bulk actions only after the grid emits selectionChanged", async () => {
		const firstRow = createRow({ id: "main-1" });
		const secondRow = createRow({ id: "main-2", vin: "VIN456" });
		mocks.queryData.main = [firstRow, secondRow];

		renderView();

		const gridApi = createMockGridApi();
		await connectGridApi(gridApi);

		await act(async () => {
			getOnSelectAllFiltered()?.(true);
		});
		expect(mocks.searchToolbarProps?.selectedCount).toBe(0);

		await triggerSelectionChanged(
			[firstRow, secondRow],
			createMockGridApi({
				selectedRows: [firstRow, secondRow],
				filteredNodes: [
					createMockGridNode({ selected: true, data: firstRow }),
					createMockGridNode({ selected: true, data: secondRow }),
				],
			}),
		);

		expect(mocks.searchToolbarProps?.selectedCount).toBe(2);
		expect(screen.getByTestId("search-toolbar-booking")).toBeEnabled();
	});

	it("sets the header checkbox state to indeterminate for partial visible selection", async () => {
		const firstRow = createRow({ id: "main-1" });
		const secondRow = createRow({ id: "main-2", vin: "VIN456" });
		const thirdRow = createRow({ id: "main-3", vin: "VIN789" });
		mocks.queryData.main = [firstRow, secondRow, thirdRow];

		renderView();

		const gridApi = createMockGridApi({
			filteredNodes: [
				createMockGridNode({ selected: true }),
				createMockGridNode({ selected: false }),
				createMockGridNode({ selected: false }),
			],
		});

		await connectGridApi(gridApi);
		await triggerDisplayedRowsChanged(gridApi);

		expect(getMasterCheckboxState()).toBe("indeterminate");
	});

	it("recomputes the header checkbox state from visible rows on model updates", async () => {
		mocks.storeState.searchTerm = "VIN";
		const rows = [
			createRow({ id: "main-1", vin: "VIN001" }),
			createRow({ id: "main-2", vin: "VIN002" }),
			createRow({ id: "main-3", vin: "VIN003" }),
			createRow({ id: "main-4", vin: "VIN004" }),
			createRow({ id: "main-5", vin: "VIN005" }),
		];
		mocks.queryData.main = rows;

		renderView();

		const mockNodes = rows.map((r) =>
			createMockGridNode({ selected: true, data: r }),
		);
		await triggerSelectionChanged(
			rows,
			createMockGridApi({
				filteredNodes: mockNodes,
			}),
		);
		expect(getMasterCheckboxState()).toBe(true);

		await triggerDisplayedRowsChanged(
			createMockGridApi({
				filteredNodes: [
					createMockGridNode({ selected: false }),
					createMockGridNode({ selected: false }),
				],
				allNodes: mockNodes,
			}),
		);

		expect(getMasterCheckboxState()).toBe(false);
		expect(mocks.searchToolbarProps?.selectedCount).toBe(0);
	});

	it("filter prunes selection count and prevents hidden rows from reaching bulk actions", async () => {
		const rows = [
			createRow({ id: "main-1", vin: "VIN123" }),
			createRow({ id: "main-2", vin: "VIN123" }),
			createRow({ id: "main-3", vin: "VIN123" }),
		];
		mocks.queryData.main = rows;
		renderView();

		const mockNodes = rows.map((r) =>
			createMockGridNode({ selected: true, data: r }),
		);

		await triggerSelectionChanged(
			rows,
			createMockGridApi({
				filteredNodes: mockNodes,
			}),
		);

		// Now filter to just 1 row visible
		const visibleNode = mockNodes[0];
		await triggerDisplayedRowsChanged(
			createMockGridApi({
				filteredNodes: [visibleNode],
				allNodes: mockNodes,
			}),
		);

		expect(mocks.searchToolbarProps?.selectedCount).toBe(1);

		// Open booking - should only have 1 row
		await openBookingModal([rows[0]]);
		await act(async () => {
			fireEvent.click(screen.getByTestId("booking-modal-confirm"));
		});

		await waitFor(() => {
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
			expect(mocks.saveMutateAsync).toHaveBeenCalledWith(
				expect.objectContaining({ id: "main-1" }),
			);
		});
	});

	it("clears the stored grid API state when the grid is destroyed", async () => {
		const firstRow = createRow({ id: "main-1" });
		const secondRow = createRow({ id: "main-2", vin: "VIN456" });
		mocks.queryData.main = [firstRow, secondRow];

		renderView();

		const gridApi = createMockGridApi({
			filteredNodes: [
				createMockGridNode({ selected: true }),
				createMockGridNode({ selected: false }),
			],
		});
		await connectGridApi(gridApi);
		await triggerDisplayedRowsChanged(gridApi);
		await triggerSelectionChanged(
			[firstRow],
			createMockGridApi({
				selectedRows: [firstRow],
				filteredNodes: [
					createMockGridNode({ selected: true, data: firstRow }),
					createMockGridNode({ selected: false, data: secondRow }),
				],
			}),
		);

		expect(getMasterCheckboxState()).toBe("indeterminate");
		expect(mocks.searchToolbarProps?.selectedCount).toBe(1);

		await triggerGridPreDestroyed();
		expect(getMasterCheckboxState()).toBe(false);
		expect(mocks.searchToolbarProps?.selectedCount).toBe(0);

		await act(async () => {
			getOnSelectAllFiltered()?.(true);
		});
		expect(gridApi.selectAllFiltered).not.toHaveBeenCalled();
	});

	it("moves a main VIN group to call when the last part becomes Arrived", async () => {
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Not Arrived",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Arrived",
		});
		mocks.queryData.main = [firstRow, secondRow];

		renderView();

		await triggerCellValueChanged({
			colDef: { field: "status" },
			data: firstRow,
			newValue: "Arrived",
			oldValue: "Not Arrived",
		});

		expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
			id: "main-1",
			updates: { status: "Arrived" },
			stage: "main",
			sourceStage: "main",
		});
		expect(mocks.bulkMutations.main).toHaveBeenCalledWith({
			ids: ["main-1", "main-2"],
			stage: "call",
			silentErrorToast: true,
			guardFrozenVins: true,
		});
		expect(mocks.toastSuccess).toHaveBeenCalledWith(
			"All parts for VIN VIN123 arrived! Moved to Call List.",
			{ duration: 5000 },
		);
	});

	it("opens bulk booking with selected rows and without the removed bookingOnly prop", async () => {
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
		});
		mocks.queryData.main = [firstRow, secondRow];

		renderView();
		await openBookingModal([firstRow, secondRow]);

		expect(mocks.lastOpenedBookingModalProps?.selectedRows).toEqual([
			firstRow,
			secondRow,
		]);
		expect(
			mocks.lastOpenedBookingModalProps
				? "bookingOnly" in mocks.lastOpenedBookingModalProps
				: true,
		).toBe(false);
		expect(
			screen.getByTestId("booking-modal-selected-count"),
		).toHaveTextContent("2");
	});

	it("prints reservation labels for selected search rows without mutating orders", async () => {
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Reserve",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Reserve",
		});
		mocks.queryData.main = [firstRow, secondRow];

		renderView();
		await triggerSelectionChanged([firstRow, secondRow]);

		const reserveButton = screen.getByTestId("search-toolbar-reserve");
		expect(reserveButton).toBeEnabled();

		fireEvent.click(reserveButton);

		expect(mocks.printReservationLabels).toHaveBeenCalledTimes(1);
		expect(mocks.printReservationLabels).toHaveBeenCalledWith([
			firstRow,
			secondRow,
		]);
		expect(mocks.saveMutateAsync).not.toHaveBeenCalled();
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
		expect(mocks.toastError).not.toHaveBeenCalled();
	});

	it("updates the STATS status field from the toolbar for selected search rows", async () => {
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
		});
		mocks.queryData.main = [firstRow, secondRow];

		renderView();
		await triggerSelectionChanged([firstRow, secondRow]);

		fireEvent.click(screen.getByTestId("search-toolbar-status-arrived"));

		await waitFor(() => {
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(2);
		});
		expect(mocks.saveMutateAsync).toHaveBeenNthCalledWith(1, {
			id: "main-1",
			updates: { status: "Arrived" },
			stage: "main",
			sourceStage: "main",
		});
		expect(mocks.saveMutateAsync).toHaveBeenNthCalledWith(2, {
			id: "main-2",
			updates: { status: "Arrived" },
			stage: "main",
			sourceStage: "main",
		});
		expect(mocks.toastSuccess).toHaveBeenCalledWith(
			"Updated status for 2 rows",
		);
	});

	it("books all selected rows and closes the modal on confirm", async () => {
		freezeNoteClock();
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
		});
		mocks.queryData.main = [firstRow, secondRow];

		renderView();
		await openBookingModal([firstRow, secondRow]);

		await act(async () => {
			fireEvent.click(screen.getByTestId("booking-modal-confirm"));
		});

		await waitFor(() => {
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(2);
		});
		expect(mocks.saveMutateAsync).toHaveBeenNthCalledWith(1, {
			id: "main-1",
			updates: {
				bookingDate: "2026-03-20",
				bookingNote: "Bulk booking note",
				noteHistory: `Bulk booking note #booking ${NOTE_STAMP}`,
				rebookedFromArchive: null,
			},
			stage: "booking",
			sourceStage: "main",
		});
		expect(mocks.saveMutateAsync).toHaveBeenNthCalledWith(2, {
			id: "main-2",
			updates: {
				bookingDate: "2026-03-20",
				bookingNote: "Bulk booking note",
				noteHistory: `Bulk booking note #booking ${NOTE_STAMP}`,
				rebookedFromArchive: null,
			},
			stage: "booking",
			sourceStage: "main",
		});
		expect(mocks.toastSuccess).toHaveBeenCalledWith(
			"Booked 2 rows for 2026-03-20",
		);
		await waitFor(() => {
			expect(screen.queryByTestId("booking-modal")).not.toBeInTheDocument();
		});
	});

	it("sets rebookedFromArchive when booking an archived row (#332)", async () => {
		const archivedRow = createRow({
			id: "archive-1",
			stage: "archive",
			sourceType: "Archive",
		});
		mocks.queryData.archive = [archivedRow];

		renderView();
		await openBookingModal([archivedRow]);
		await act(async () => {
			fireEvent.click(screen.getByTestId("booking-modal-confirm"));
		});
		await waitFor(() => {
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
		});
		expect(mocks.saveMutateAsync.mock.calls[0]?.[0].updates).toHaveProperty(
			"rebookedFromArchive",
			true,
		);
	});

	it("does not touch rebookedFromArchive when rescheduling a row already in Booking (#332)", async () => {
		const bookingRow = createRow({
			id: "booking-1",
			stage: "booking",
			sourceType: "Booking",
			rebookedFromArchive: true,
		});
		mocks.queryData.booking = [bookingRow];

		renderView();
		await openBookingModal([bookingRow]);
		await act(async () => {
			fireEvent.click(screen.getByTestId("booking-modal-confirm"));
		});
		await waitFor(() => {
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
		});
		expect(mocks.saveMutateAsync.mock.calls[0]?.[0].updates).not.toHaveProperty(
			"rebookedFromArchive",
		);
	});

	it("blank status omits bookingStatus but writes noteHistory", async () => {
		freezeNoteClock();
		const row = createRow({ id: "main-1", noteHistory: "Old note" });
		mocks.queryData.main = [row];
		mocks.bookingConfirmPayload.status = undefined;

		renderView();
		await openBookingModal([row]);
		await act(async () => {
			fireEvent.click(screen.getByTestId("booking-modal-confirm"));
		});

		await waitFor(() => {
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
		});
		const payload = mocks.saveMutateAsync.mock.calls[0][0];
		expect(payload.updates).not.toHaveProperty("bookingStatus");
		expect(payload.updates.noteHistory).toBe(
			`Old note\nBulk booking note #booking ${NOTE_STAMP}`,
		);
	});

	it("explicit status includes bookingStatus alongside noteHistory", async () => {
		freezeNoteClock();
		const row = createRow({ id: "main-1" });
		mocks.queryData.main = [row];
		mocks.bookingConfirmPayload.status = "Delivered";

		renderView();
		await openBookingModal([row]);
		await act(async () => {
			fireEvent.click(screen.getByTestId("booking-modal-confirm"));
		});

		await waitFor(() => {
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
		});
		const payload = mocks.saveMutateAsync.mock.calls[0][0];
		expect(payload.updates.bookingStatus).toBe("Delivered");
		expect(payload.updates.noteHistory).toBe(
			`Bulk booking note #booking ${NOTE_STAMP}`,
		);
	});

	it("shows a booking error toast and keeps the modal open when any booking save fails", async () => {
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
		});
		mocks.queryData.main = [firstRow, secondRow];
		mocks.saveMutateAsync.mockReset();
		mocks.saveMutateAsync
			.mockRejectedValueOnce(new Error("save failed"))
			.mockRejectedValueOnce(new Error("save failed"));

		renderView();
		await openBookingModal([firstRow, secondRow]);

		await act(async () => {
			fireEvent.click(screen.getByTestId("booking-modal-confirm"));
		});

		await waitFor(() => {
			expect(mocks.toastError).toHaveBeenCalledWith("Booking failed");
		});
		expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(2);
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
		expect(screen.getByTestId("booking-modal")).toBeInTheDocument();
	});

	it("archives legacy notes by seeding from effective note history", async () => {
		const row = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			noteHistory: undefined,
			actionNote: "legacy action text",
		});
		const noteHistorySpy = vi.spyOn(orderWorkflow, "getEffectiveNoteHistory");
		mocks.queryData.main = [row];

		try {
			renderView();
			await openArchiveModal([row]);

			await act(async () => {
				freezeNoteClock();
				fireEvent.click(screen.getByTestId("archive-modal-confirm"));
			});

			await waitFor(() => {
				expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
			});

			expect(noteHistorySpy).toHaveBeenCalledTimes(1);
			expect(noteHistorySpy).toHaveBeenCalledWith(row);
			expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
				id: "main-1",
				updates: {
					archiveReason: "duplicate",
					noteHistory: appendTaggedUserNote(
						"legacy action text",
						"duplicate",
						"archive",
					),
				},
				stage: "archive",
				sourceStage: "main",
			});
			await waitFor(() => {
				expect(screen.queryByTestId("archive-modal")).not.toBeInTheDocument();
			});
		} finally {
			noteHistorySpy.mockRestore();
		}
	});

	it("does not revive legacy notes when noteHistory was explicitly cleared", async () => {
		freezeNoteClock();
		const row = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			noteHistory: "",
			actionNote: "stale legacy data",
		});
		const noteHistorySpy = vi.spyOn(orderWorkflow, "getEffectiveNoteHistory");
		mocks.queryData.main = [row];

		try {
			renderView();
			await openArchiveModal([row]);

			await act(async () => {
				fireEvent.click(screen.getByTestId("archive-modal-confirm"));
			});

			await waitFor(() => {
				expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
			});

			expect(noteHistorySpy).toHaveBeenCalledTimes(1);
			expect(noteHistorySpy).toHaveBeenCalledWith(row);

			const savedPayload = mocks.saveMutateAsync.mock.calls[0][0];
			expect(savedPayload).toEqual({
				id: "main-1",
				updates: {
					archiveReason: "duplicate",
					noteHistory: appendTaggedUserNote("", "duplicate", "archive"),
				},
				stage: "archive",
				sourceStage: "main",
			});
			expect(savedPayload.updates.noteHistory).not.toContain(
				"stale legacy data",
			);
			expect(savedPayload.updates.noteHistory).toBe(
				`duplicate #archive ${NOTE_STAMP}`,
			);
			await waitFor(() => {
				expect(screen.queryByTestId("archive-modal")).not.toBeInTheDocument();
			});
		} finally {
			noteHistorySpy.mockRestore();
		}
	});

	it("keeps the booking action disabled for mixed-source selections", async () => {
		const mainRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
		});
		const ordersRow = createRow({
			id: "orders-1",
			stage: "orders",
			sourceType: "Orders",
		});
		mocks.queryData.main = [mainRow];
		mocks.queryData.orders = [ordersRow];

		renderView();
		await triggerSelectionChanged([mainRow, ordersRow]);

		const bookingButton = screen.getByTestId("search-toolbar-booking");
		expect(bookingButton).toBeDisabled();
		expect(screen.queryByTestId("booking-modal")).not.toBeInTheDocument();
		expect(mocks.lastOpenedBookingModalProps).toBeNull();
	});

	it("keeps reserve enabled for mixed-source selections while booking stays disabled", async () => {
		const mainRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Reserve",
		});
		const ordersRow = createRow({
			id: "orders-1",
			stage: "orders",
			sourceType: "Orders",
			status: "Not Arrived",
		});
		mocks.queryData.main = [mainRow];
		mocks.queryData.orders = [ordersRow];

		renderView();
		await triggerSelectionChanged([mainRow, ordersRow]);

		const reserveButton = screen.getByTestId("search-toolbar-reserve");
		const bookingButton = screen.getByTestId("search-toolbar-booking");

		expect(reserveButton).toBeEnabled();
		expect(bookingButton).toBeDisabled();

		fireEvent.click(reserveButton);

		// Only the reserved row (mainRow) should be passed; ordersRow is skipped
		expect(mocks.printReservationLabels).toHaveBeenCalledTimes(1);
		expect(mocks.printReservationLabels).toHaveBeenCalledWith([mainRow]);
		expect(mocks.saveMutateAsync).not.toHaveBeenCalled();
	});

	it("does not call printReservationLabels when no selected rows are reserved", async () => {
		const mainRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Not Arrived",
		});
		const ordersRow = createRow({
			id: "orders-1",
			stage: "orders",
			sourceType: "Orders",
			status: "Arrived",
		});
		mocks.queryData.main = [mainRow];
		mocks.queryData.orders = [ordersRow];

		renderView();
		await triggerSelectionChanged([mainRow, ordersRow]);

		const reserveButton = screen.getByTestId("search-toolbar-reserve");
		expect(reserveButton).toBeEnabled();

		fireEvent.click(reserveButton);

		expect(mocks.printReservationLabels).not.toHaveBeenCalled();
		expect(mocks.saveMutateAsync).not.toHaveBeenCalled();
	});

	it("normalizes explicit Main Sheet stage input before saving modal updates", async () => {
		renderView();

		expect(mocks.rowModalOnUpdate).toBeTruthy();

		await act(async () => {
			await mocks.rowModalOnUpdate?.(
				"row-1",
				{ noteHistory: "Saved from modal" },
				"Main Sheet",
			);
		});

		expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
			id: "row-1",
			updates: { noteHistory: "Saved from modal" },
			stage: "main",
			sourceStage: "main",
		});
	});

	it("logs and falls back to the selected stage when an explicit stage is invalid", async () => {
		const consoleErrorSpy = vi
			.spyOn(console, "error")
			.mockImplementation(() => {});
		const ordersRow = createRow({
			id: "orders-1",
			stage: "orders",
			sourceType: "Orders",
		});
		mocks.queryData.orders = [ordersRow];

		renderView();
		await triggerSelectionChanged([ordersRow]);

		expect(mocks.rowModalOnUpdate).toBeTruthy();

		await act(async () => {
			await mocks.rowModalOnUpdate?.(
				"orders-1",
				{ noteHistory: "Fallback save" },
				"Unknown Stage",
			);
		});

		expect(consoleErrorSpy).toHaveBeenCalledWith(
			"[SearchResultsView] invalid_stage_fallback",
			{
				rowId: "orders-1",
				rawStage: "Unknown Stage",
				fallbackStage: "orders",
			},
		);
		expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
			id: "orders-1",
			updates: { noteHistory: "Fallback save" },
			stage: "orders",
			sourceStage: "orders",
		});

		consoleErrorSpy.mockRestore();
	});

	it("falls back to main when no stage context is available", async () => {
		renderView();

		expect(mocks.rowModalOnUpdate).toBeTruthy();

		await act(async () => {
			await mocks.rowModalOnUpdate?.("row-1", { noteHistory: "Default stage" });
		});

		expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
			id: "row-1",
			updates: { noteHistory: "Default stage" },
			stage: "main",
			sourceStage: "main",
		});
	});

	it("moves an orders VIN group to call when the last part becomes Arrived", async () => {
		const firstRow = createRow({
			id: "orders-1",
			stage: "orders",
			sourceType: "Orders",
			status: "Backordered",
		});
		const secondRow = createRow({
			id: "orders-2",
			stage: "orders",
			sourceType: "Orders",
			status: "Arrived",
		});
		mocks.queryData.orders = [firstRow, secondRow];

		renderView();

		await triggerCellValueChanged({
			colDef: { field: "status" },
			data: firstRow,
			newValue: "Arrived",
			oldValue: "Backordered",
		});

		expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
			id: "orders-1",
			updates: { status: "Arrived" },
			stage: "orders",
			sourceStage: "orders",
		});
		expect(mocks.bulkMutations.orders).toHaveBeenCalledWith({
			ids: ["orders-1", "orders-2"],
			stage: "call",
			silentErrorToast: true,
			guardFrozenVins: true,
		});
	});

	it("only saves the edited status when the VIN group is still incomplete", async () => {
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Not Arrived",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Backordered",
		});
		mocks.queryData.main = [firstRow, secondRow];

		renderView();

		await triggerCellValueChanged({
			colDef: { field: "status" },
			data: firstRow,
			newValue: "Arrived",
			oldValue: "Not Arrived",
		});

		expect(mocks.bulkMutations.main).not.toHaveBeenCalled();
		expect(mocks.toastSuccess).toHaveBeenCalledWith("Status updated");
	});

	it("only saves the edited status for non-eligible stages", async () => {
		const bookingRow = createRow({
			id: "booking-1",
			stage: "booking",
			sourceType: "Booking",
			status: "Not Arrived",
		});
		mocks.queryData.booking = [bookingRow];

		renderView();

		await triggerCellValueChanged({
			colDef: { field: "status" },
			data: bookingRow,
			newValue: "Arrived",
			oldValue: "Not Arrived",
		});

		for (const mutation of Object.values(mocks.bulkMutations)) {
			expect(mutation).not.toHaveBeenCalled();
		}
		expect(mocks.toastSuccess).toHaveBeenCalledWith("Status updated");
	});

	it("stops after a save failure and never attempts auto-move", async () => {
		const mainRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
		});
		mocks.queryData.main = [mainRow];
		mocks.saveMutateAsync.mockImplementationOnce(async () => {
			mocks.toastError("Error saving order: boom");
			throw new Error("boom");
		});

		renderView();

		await triggerCellValueChanged({
			colDef: { field: "status" },
			data: mainRow,
			newValue: "Arrived",
			oldValue: "Not Arrived",
		});

		expect(mocks.bulkMutations.main).not.toHaveBeenCalled();
		expect(mocks.toastError).toHaveBeenCalledWith("Error saving order: boom");
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
	});

	it("shows a contextual error toast when the VIN auto-move fails", async () => {
		const consoleErrorSpy = vi
			.spyOn(console, "error")
			.mockImplementation(() => {});
		const firstRow = createRow({
			id: "main-1",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Not Arrived",
		});
		const secondRow = createRow({
			id: "main-2",
			stage: "main",
			sourceType: "Main Sheet",
			status: "Arrived",
		});
		mocks.queryData.main = [firstRow, secondRow];
		mocks.bulkMutations.main.mockRejectedValueOnce(new Error("move failed"));

		renderView();

		await triggerCellValueChanged({
			colDef: { field: "status" },
			data: firstRow,
			newValue: "Arrived",
			oldValue: "Not Arrived",
		});

		expect(mocks.toastError).toHaveBeenCalledWith(
			"Part saved, but VIN group move failed - refresh and try again.",
		);
		expect(consoleErrorSpy).toHaveBeenCalledWith(
			"[SearchResultsView] vin_auto_move_failed",
			expect.objectContaining({
				vin: "VIN123",
				stage: "main",
				ids: ["main-1", "main-2"],
			}),
		);
	});

	describe("frozen search results", () => {
		it("includes frozen rows with the Freeze source tag alongside the other five stages", () => {
			const mainRow = createRow({ id: "main-1" });
			const freezeRow = createRow({
				id: "freeze-1",
				stage: "freeze",
				sourceType: "Freeze",
			});
			mocks.queryData.main = [mainRow];
			mocks.queryData.freeze = [freezeRow];

			renderView();

			expect(getRenderedRowIds()).toEqual(
				expect.arrayContaining(["main-1", "freeze-1"]),
			);
			const renderedFreeze = (mocks.gridRowData ?? []).find(
				(row) => row.id === "freeze-1",
			);
			expect(renderedFreeze?.sourceType).toBe("Freeze");
			expect(renderedFreeze?.stage).toBe("freeze");
			expect(mocks.searchResultsHeaderProps?.counts).toEqual({
				"Main Sheet": 1,
				Freeze: 1,
			});

			mocks.queryData.main = [];
			mocks.queryData.freeze = [];
		});

		it("saves a frozen row status edit with the freeze stage instead of falling back to main", async () => {
			const freezeRow = createRow({
				id: "freeze-1",
				stage: "freeze",
				sourceType: "Freeze",
				status: "Not Arrived",
			});
			mocks.queryData.freeze = [freezeRow];

			renderView();

			await triggerCellValueChanged({
				colDef: { field: "status" },
				data: freezeRow,
				newValue: "Arrived",
				oldValue: "Not Arrived",
			});

			expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
				id: "freeze-1",
				updates: { status: "Arrived" },
				stage: "freeze",
				sourceStage: "freeze",
			});
			expect(mocks.toastSuccess).toHaveBeenCalledWith("Status updated");

			mocks.queryData.freeze = [];
		});

		it("updates a frozen row status from the toolbar without restricting the action", async () => {
			const freezeRow = createRow({
				id: "freeze-1",
				stage: "freeze",
				sourceType: "Freeze",
			});
			mocks.queryData.freeze = [freezeRow];

			renderView();
			await triggerSelectionChanged([freezeRow]);

			fireEvent.click(screen.getByTestId("search-toolbar-status-arrived"));

			await waitFor(() => {
				expect(mocks.saveMutateAsync).toHaveBeenCalledWith({
					id: "freeze-1",
					updates: { status: "Arrived" },
					stage: "freeze",
					sourceStage: "freeze",
				});
			});
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				"Updated status for 1 rows",
			);

			mocks.queryData.freeze = [];
		});

		it("routes a frozen row to the call list preserving its freeze source stage", async () => {
			const freezeRow = createRow({
				id: "freeze-1",
				stage: "freeze",
				sourceType: "Freeze",
			});
			mocks.queryData.freeze = [freezeRow];

			renderView();
			await triggerSelectionChanged([freezeRow]);

			fireEvent.click(screen.getByTestId("search-toolbar-call"));

			await waitFor(() => {
				expect(mocks.bulkMutations.freeze).toHaveBeenCalledWith({
					ids: ["freeze-1"],
					stage: "call",
				});
			});
			expect(mocks.toastSuccess).toHaveBeenCalledWith(
				"Moved 1 rows to Call List",
			);

			mocks.queryData.freeze = [];
		});
	});

	describe("Orders missing parts guards", () => {
		it("orders rows missing part data -> booking shows Orders error toast and no save", async () => {
			const row = createRow({
				id: "orders-1",
				stage: "orders",
				sourceType: "Orders",
				partNumber: "",
			});
			mocks.queryData.orders = [row];

			renderView();
			await openBookingModal([row]);

			await act(async () => {
				fireEvent.click(screen.getByTestId("booking-modal-confirm"));
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				"1 order(s) missing part number or description. Complete all part fields before booking.",
			);
			expect(mocks.saveMutateAsync).not.toHaveBeenCalled();
		});

		it("orders rows missing part data -> Call List shows Orders error toast and no bulk stage mutation", async () => {
			const row = createRow({
				id: "orders-1",
				stage: "orders",
				sourceType: "Orders",
				description: "",
			});
			mocks.queryData.orders = [row];

			renderView();
			await triggerSelectionChanged([row]);

			await act(async () => {
				mocks.searchToolbarProps?.onSendToCallList();
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				"1 order(s) missing part number or description. Complete all part fields before sending to Call List.",
			);
			expect(mocks.bulkMutations.orders).not.toHaveBeenCalled();
		});

		it("non-orders rows missing part data -> booking bypasses guard", async () => {
			const row = createRow({
				id: "main-1",
				stage: "main",
				sourceType: "Main Sheet",
				partNumber: "",
			});
			mocks.queryData.main = [row];

			renderView();
			await openBookingModal([row]);

			await act(async () => {
				fireEvent.click(screen.getByTestId("booking-modal-confirm"));
			});

			expect(mocks.toastError).not.toHaveBeenCalled();
			expect(mocks.saveMutateAsync).toHaveBeenCalledTimes(1);
		});

		it("non-orders rows missing part data -> Call List bypasses guard", async () => {
			const row = createRow({
				id: "main-1",
				stage: "main",
				sourceType: "Main Sheet",
				description: "",
			});
			mocks.queryData.main = [row];

			renderView();
			await triggerSelectionChanged([row]);

			await act(async () => {
				mocks.searchToolbarProps?.onSendToCallList();
			});

			expect(mocks.toastError).not.toHaveBeenCalled();
			expect(mocks.bulkMutations.main).toHaveBeenCalledTimes(1);
		});
	});

	describe("badge navigation", () => {
		it("calls setPendingSearchSelection, clears search, and navigates when a badge is clicked with no rows selected", async () => {
			const row = createRow({
				id: "main-1",
				stage: "main",
				sourceType: "Main Sheet",
			});
			mocks.queryData.main = [row];
			renderView();

			act(() => {
				mocks.searchResultsHeaderProps?.onBadgeClick("Main Sheet");
			});

			expect(mocks.storeState.setPendingSearchSelection).toHaveBeenCalledWith({
				stage: "main",
				ids: ["main-1"],
			});
			expect(mocks.storeState.setSearchTerm).toHaveBeenCalledWith("");
			expect(mocks.routerPush).toHaveBeenCalledWith("/main-sheet");
		});

		it("navigates with only selected rows for the clicked source when selection is active", async () => {
			const mainRow = createRow({
				id: "main-1",
				stage: "main",
				sourceType: "Main Sheet",
			});
			const ordersRow = createRow({
				id: "orders-1",
				stage: "orders",
				sourceType: "Orders",
			});
			mocks.queryData.main = [mainRow];
			mocks.queryData.orders = [ordersRow];
			renderView();

			await triggerSelectionChanged([mainRow]);

			act(() => {
				mocks.searchResultsHeaderProps?.onBadgeClick("Main Sheet");
			});

			expect(mocks.storeState.setPendingSearchSelection).toHaveBeenCalledWith({
				stage: "main",
				ids: ["main-1"],
			});
			expect(mocks.routerPush).toHaveBeenCalledWith("/main-sheet");
		});

		it("does nothing when the clicked source has 0 matching IDs", async () => {
			const ordersRow = createRow({
				id: "orders-1",
				stage: "orders",
				sourceType: "Orders",
			});
			mocks.queryData.orders = [ordersRow];
			renderView();

			// Select the orders row so Main Sheet has 0 selected
			await triggerSelectionChanged([ordersRow]);

			act(() => {
				mocks.searchResultsHeaderProps?.onBadgeClick("Main Sheet");
			});

			expect(mocks.storeState.setPendingSearchSelection).not.toHaveBeenCalled();
			expect(mocks.routerPush).not.toHaveBeenCalled();
		});

		it.each([
			{ sourceType: "Orders", stage: "orders", route: "/orders" },
			{ sourceType: "Booking", stage: "booking", route: "/booking" },
			{ sourceType: "Call", stage: "call", route: "/call-list" },
			{ sourceType: "Archive", stage: "archive", route: "/archive" },
			{ sourceType: "Freeze", stage: "freeze", route: "/freeze" },
		] as const)("routes to $route when clicking the $sourceType badge", async ({
			sourceType,
			stage,
			route,
		}) => {
			vi.clearAllMocks();
			mocks.searchResultsHeaderProps = null;
			mocks.storeState.searchTerm = "VIN123";
			const row = createRow({ id: `${stage}-1`, stage, sourceType });
			mocks.queryData[stage] = [row];
			renderView();

			act(() => {
				mocks.searchResultsHeaderProps?.onBadgeClick(sourceType);
			});

			expect(mocks.routerPush).toHaveBeenCalledWith(route);
			mocks.queryData[stage] = [];
		});
	});

	describe("badge counts", () => {
		it("shows total results per source when no rows are selected", () => {
			const main1 = createRow({ id: "main-1", sourceType: "Main Sheet" });
			const main2 = createRow({ id: "main-2", sourceType: "Main Sheet" });
			const ordersRow = createRow({
				id: "orders-1",
				sourceType: "Orders",
				stage: "orders",
			});
			mocks.queryData.main = [main1, main2];
			mocks.queryData.orders = [ordersRow];
			renderView();

			expect(mocks.searchResultsHeaderProps?.counts).toEqual({
				"Main Sheet": 2,
				Orders: 1,
			});
			expect(mocks.searchResultsHeaderProps?.selectedCount).toBe(0);
		});

		it("shows selected count per source, 0 for unselected sources, when selection is active", async () => {
			const main1 = createRow({ id: "main-1", sourceType: "Main Sheet" });
			const main2 = createRow({ id: "main-2", sourceType: "Main Sheet" });
			const ordersRow = createRow({
				id: "orders-1",
				sourceType: "Orders",
				stage: "orders",
			});
			mocks.queryData.main = [main1, main2];
			mocks.queryData.orders = [ordersRow];
			renderView();

			await triggerSelectionChanged([main1]);

			expect(mocks.searchResultsHeaderProps?.counts).toEqual({
				"Main Sheet": 1,
				Orders: 0,
			});
			expect(mocks.searchResultsHeaderProps?.selectedCount).toBe(1);
		});
	});

	describe("reorder flow", () => {
		const openReorderModal = async (rows: PendingRow[]) => {
			await triggerSelectionChanged(rows);
			const reorderButton = screen.getByTestId("search-toolbar-reorder");
			expect(reorderButton).toBeEnabled();
			fireEvent.click(reorderButton);
			await waitFor(() => {
				expect(
					screen.getByPlaceholderText(/customer called back/i),
				).toBeInTheDocument();
			});
		};

		it("toasts full success when all rows are moved successfully", async () => {
			const row = createRow({ id: "row-1", stage: "main" });
			mocks.queryData.main = [row];
			mocks.saveMutateAsync.mockResolvedValueOnce({
				id: "row-1",
				stage: "orders",
			});

			renderView();
			await openReorderModal([row]);

			fireEvent.change(screen.getByPlaceholderText(/customer called back/i), {
				target: { value: "Test reason" },
			});

			await act(async () => {
				fireEvent.click(
					screen.getByRole("button", { name: /confirm reorder/i }),
				);
			});

			await waitFor(() => {
				expect(mocks.toastSuccess).toHaveBeenCalledWith(
					expect.stringContaining("1 row(s) sent back to Orders (Reorder)"),
				);
			});
			expect(mocks.toastError).not.toHaveBeenCalled();
		});

		it("Bug 1: toasts warning (not success) when some rows are skipped (null return)", async () => {
			const row1 = createRow({ id: "row-1", stage: "main" });
			const row2 = createRow({ id: "row-2", stage: "main" });
			mocks.queryData.main = [row1, row2];

			// row1 succeeds, row2 is skipped (already moved — null return)
			mocks.saveMutateAsync
				.mockResolvedValueOnce({ id: "row-1", stage: "orders" })
				.mockResolvedValueOnce(null);

			renderView();
			await openReorderModal([row1, row2]);

			fireEvent.change(screen.getByPlaceholderText(/customer called back/i), {
				target: { value: "Test reason" },
			});

			await act(async () => {
				fireEvent.click(
					screen.getByRole("button", { name: /confirm reorder/i }),
				);
			});

			await waitFor(() => {
				expect(mocks.toastSuccess).not.toHaveBeenCalled();
				expect(mocks.toastError).not.toHaveBeenCalled();
				// Warning should mention how many succeeded and how many could not be moved
				expect(mocks.toastWarning).toHaveBeenCalledWith(
					expect.stringContaining("1 reordered"),
				);
			});
		});

		it("Bug 1: toasts warning when all rows are skipped (all null returns)", async () => {
			const row = createRow({ id: "row-1", stage: "main" });
			mocks.queryData.main = [row];
			mocks.saveMutateAsync.mockResolvedValueOnce(null);

			renderView();
			await openReorderModal([row]);

			fireEvent.change(screen.getByPlaceholderText(/customer called back/i), {
				target: { value: "Test reason" },
			});

			await act(async () => {
				fireEvent.click(
					screen.getByRole("button", { name: /confirm reorder/i }),
				);
			});

			await waitFor(() => {
				expect(mocks.toastSuccess).not.toHaveBeenCalled();
				expect(mocks.toastError).not.toHaveBeenCalled();
			});
		});

		it("Bug 2: clears reason when Cancel button is clicked", async () => {
			const row = createRow({ id: "row-1", stage: "main" });
			mocks.queryData.main = [row];

			renderView();
			await openReorderModal([row]);

			const input = screen.getByPlaceholderText(/customer called back/i);
			fireEvent.change(input, { target: { value: "stale reason" } });
			expect(input).toHaveValue("stale reason");

			// Click Cancel
			fireEvent.click(screen.getByRole("button", { name: /cancel/i }));

			// Reopen
			await act(async () => {
				fireEvent.click(screen.getByTestId("search-toolbar-reorder"));
			});

			await waitFor(() => {
				expect(
					screen.getByPlaceholderText(/customer called back/i),
				).toHaveValue("");
			});
		});
	});
});
