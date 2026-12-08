import "@testing-library/jest-dom";
import { render, screen, within } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ArchiveToolbar } from "@/components/archive/ArchiveToolbar";
import { BookingToolbar } from "@/components/booking/BookingToolbar";
import { CallListToolbar } from "@/components/call-list/CallListToolbar";
import { FreezeToolbar } from "@/components/freeze/FreezeToolbar";
import { MainSheetToolbar } from "@/components/main-sheet/MainSheetToolbar";
import { OrdersToolbar } from "@/components/orders/OrdersToolbar";
import { SearchToolbar } from "@/components/shared/search/SearchToolbar";
import { SEARCH_SOURCES } from "@/components/shared/search/searchSources";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ALLOWED_COMPANIES } from "@/domain/order/constants";
import { useAppStore } from "@/store/useStore";
import type { PartStatus, PendingRow } from "@/types";

const makeRow = (id: string, overrides: Partial<PendingRow> = {}): PendingRow =>
	({
		id,
		customerName: `Customer ${id}`,
		vin: `VIN-${id}`,
		model: "Clio",
		partNumber: `PN-${id}`,
		description: `Part ${id}`,
		stage: "orders",
		...overrides,
	}) as PendingRow;

const rowA = makeRow("A", { stage: "main" });
const singleVinRows = [rowA];

const partStatuses: PartStatus[] = [
	{ id: "status-1", label: "Pending", color: "#f59e0b" },
];

const renderWithProvider = (ui: ReactElement) =>
	render(<TooltipProvider>{ui}</TooltipProvider>);

const getLucideIconSuffix = (button: HTMLElement): string => {
	const svg = button.querySelector("svg.lucide");
	if (!svg) {
		throw new Error("Expected button to render a Lucide SVG icon");
	}
	const suffixClass = Array.from(svg.classList).find(
		(cls) => cls.startsWith("lucide-") && cls !== "lucide",
	);
	if (!suffixClass) {
		throw new Error(
			`Expected Lucide suffix class on SVG, got: ${svg.getAttribute("class") ?? ""}`,
		);
	}
	return suffixClass.slice("lucide-".length);
};

const getButtonByIcon = (
	container: HTMLElement,
	suffix: string,
): HTMLElement => {
	const button = container
		.querySelector(`.lucide-${suffix}`)
		?.closest("button");
	if (!button) {
		throw new Error(`Button with icon .lucide-${suffix} not found`);
	}
	return button;
};

const isBeforeInDom = (earlier: Element, later: Element): boolean =>
	Boolean(
		earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING,
	);

const mainSheetProps: ComponentProps<typeof MainSheetToolbar> = {
	isLocked: false,
	selectedCount: singleVinRows.length,
	selectedRows: singleVinRows,
	onBooking: vi.fn(),
	onArchive: vi.fn(),
	onFreeze: vi.fn(),
	onSendToCallList: vi.fn(),
	onReorder: vi.fn(),
	onDelete: vi.fn(),
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onLockToggle: vi.fn(),
	onPrint: vi.fn(),
	onReserve: vi.fn(),
	partStatuses,
	rowData: singleVinRows,
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
};

const ordersProps: ComponentProps<typeof OrdersToolbar> = {
	selectedCount: singleVinRows.length,
	selectedRows: singleVinRows,
	onAddEdit: vi.fn(),
	onDelete: vi.fn(),
	onCommit: vi.fn(),
	onBooking: vi.fn(),
	onBulkAttach: vi.fn(),
	onPrint: vi.fn(),
	onReserve: vi.fn(),
	onArchive: vi.fn(),
	onFreeze: vi.fn(),
	onShareToLogistics: vi.fn(),
	onExtract: vi.fn(),
	onSetAllRDate: vi.fn(),
	onFilterToggle: vi.fn(),
	partStatuses,
	onCallList: vi.fn(),
	rowData: singleVinRows,
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
};

const freezeProps: ComponentProps<typeof FreezeToolbar> = {
	selectedRows: singleVinRows,
	rowData: singleVinRows,
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
	onMoveTo: vi.fn(),
};

const callListProps: ComponentProps<typeof CallListToolbar> = {
	selectedRows: singleVinRows,
	partStatuses,
	rowData: singleVinRows,
	repairSystemOptions: [{ label: "Brakes", value: "Brakes" }],
	selectedRepairSystems: [],
	onRepairSystemsChange: vi.fn(),
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onReserve: vi.fn(),
	onUpdateStatus: vi.fn(),
	onSendToBooking: vi.fn(),
	onReorder: vi.fn(),
	onArchive: vi.fn(),
	onFreeze: vi.fn(),
	onMoveToMain: vi.fn(),
	canMoveToMain: true,
	onDelete: vi.fn(),
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
};

const bookingProps: ComponentProps<typeof BookingToolbar> = {
	selectedRows: singleVinRows,
	partStatuses,
	rowData: singleVinRows,
	draftDirty: false,
	hasMixedVins: false,
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onReserve: vi.fn(),
	onUpdateStatus: vi.fn(),
	onArchive: vi.fn(),
	onFreeze: vi.fn(),
	onRebook: vi.fn(),
	onReorder: vi.fn(),
	onMoveToMain: vi.fn(),
	canMoveToMain: true,
	onDelete: vi.fn(),
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
};

const archiveProps: ComponentProps<typeof ArchiveToolbar> = {
	selectedRows: singleVinRows,
	partStatuses,
	rowData: singleVinRows,
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onUpdateStatus: vi.fn(),
	onReorder: vi.fn(),
	onBooking: vi.fn(),
	onMoveToMain: vi.fn(),
	canMoveToMain: true,
	onDelete: vi.fn(),
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
};

const searchProps: ComponentProps<typeof SearchToolbar> = {
	selectedCount: singleVinRows.length,
	selectedRows: singleVinRows,
	isSameSource: true,
	disabledReason: "",
	onBooking: vi.fn(),
	onArchive: vi.fn(),
	onSendToCallList: vi.fn(),
	onReorder: vi.fn(),
	onMoveToMain: vi.fn(),
	canMoveToMain: true,
	isMoveToMainEligible: true,
	onDelete: vi.fn(),
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onReserve: vi.fn(),
	onUpdateStatus: vi.fn(),
	partStatuses,
	showFilters: false,
	modelOptions: [{ label: "Clio", value: "Clio" }],
	selectedModels: [],
	onModelsChange: vi.fn(),
	sourceOptions: SEARCH_SOURCES.map((entry) => entry.source),
	activeSourceFilter: null,
	onSourceFilterChange: vi.fn(),
	availableCompanies: [...ALLOWED_COMPANIES],
	selectedCompanies: [],
	onCompanyFilterChange: vi.fn(),
	onCompanyFilterClear: vi.fn(),
};

interface ToolbarTestCase {
	name: string;
	element: ReactElement;
	expectedIcons: string[];
	getPrecedingControls: (container: HTMLElement) => HTMLElement[];
}

const toolbarCases: ToolbarTestCase[] = [
	{
		name: "Main Sheet",
		element: <MainSheetToolbar {...mainSheetProps} />,
		expectedIcons: ["calendar", "archive", "snowflake", "phone", "rotate-ccw"],
		getPrecedingControls: (container) => [
			getButtonByIcon(container, "filter"),
			getButtonByIcon(container, "circle-check-big"),
			getButtonByIcon(container, "send"),
		],
	},
	{
		name: "Orders",
		element: <OrdersToolbar {...ordersProps} />,
		expectedIcons: ["archive", "snowflake", "calendar", "phone"],
		getPrecedingControls: (container) => [
			getButtonByIcon(container, "filter"),
			getButtonByIcon(container, "circle-check-big"),
		],
	},
	{
		name: "Freeze",
		element: <FreezeToolbar {...freezeProps} />,
		expectedIcons: ["move-right"],
		getPrecedingControls: (container) => [
			getButtonByIcon(container, "filter"),
			getButtonByIcon(container, "save"),
		],
	},
	{
		name: "Call List",
		element: <CallListToolbar {...callListProps} />,
		expectedIcons: [
			"calendar",
			"rotate-ccw",
			"archive",
			"snowflake",
			"file-check",
		],
		getPrecedingControls: (container) => [
			getButtonByIcon(container, "filter"),
			getButtonByIcon(container, "circle-check-big"),
		],
	},
	{
		name: "Booking",
		element: <BookingToolbar {...bookingProps} />,
		expectedIcons: [
			"calendar",
			"archive",
			"snowflake",
			"rotate-ccw",
			"file-check",
		],
		getPrecedingControls: (container) => [
			getButtonByIcon(container, "filter"),
			getButtonByIcon(container, "save"),
		],
	},
	{
		name: "Archive",
		element: <ArchiveToolbar {...archiveProps} />,
		expectedIcons: ["rotate-ccw", "calendar", "file-check"],
		getPrecedingControls: (container) => [
			getButtonByIcon(container, "filter"),
			getButtonByIcon(container, "save"),
			getButtonByIcon(container, "circle-check-big"),
		],
	},
	{
		name: "Global Search",
		element: <SearchToolbar {...searchProps} />,
		expectedIcons: ["calendar", "archive", "phone", "rotate-ccw", "file-check"],
		getPrecedingControls: () => [
			screen.getByRole("button", { name: SEARCH_SOURCES[0].source }),
			screen.getByRole("button", { name: `Filter ${ALLOWED_COMPANIES[0]}` }),
			screen.getByLabelText("Filter car model"),
		],
	},
];

interface HiddenMoveToMainCase {
	name: string;
	element: ReactElement;
	expectedIconsWithoutMoveToMain: string[];
}

const hiddenMoveToMainCases: HiddenMoveToMainCase[] = [
	{
		name: "Call List",
		element: <CallListToolbar {...callListProps} canMoveToMain={false} />,
		expectedIconsWithoutMoveToMain: [
			"calendar",
			"rotate-ccw",
			"archive",
			"snowflake",
		],
	},
	{
		name: "Booking",
		element: <BookingToolbar {...bookingProps} canMoveToMain={false} />,
		expectedIconsWithoutMoveToMain: [
			"calendar",
			"archive",
			"snowflake",
			"rotate-ccw",
		],
	},
	{
		name: "Archive",
		element: <ArchiveToolbar {...archiveProps} canMoveToMain={false} />,
		expectedIconsWithoutMoveToMain: ["rotate-ccw", "calendar"],
	},
	{
		name: "Global Search",
		element: <SearchToolbar {...searchProps} canMoveToMain={false} />,
		expectedIconsWithoutMoveToMain: [
			"calendar",
			"archive",
			"phone",
			"rotate-ccw",
		],
	},
];

interface SearchIneligibleCase {
	label: string;
	isSameSource: boolean;
	isMoveToMainEligible: boolean;
	disabledReason: string;
}

const searchIneligibleCases: SearchIneligibleCase[] = [
	{
		label: "mixed-source selection",
		isSameSource: false,
		isMoveToMainEligible: false,
		disabledReason: "Select items from one stage",
	},
	{
		label: "ineligible same-source selection",
		isSameSource: true,
		isMoveToMainEligible: false,
		disabledReason: "",
	},
];

describe("Stage transfer toolbar badge", () => {
	beforeEach(() => {
		useAppStore.setState({ language: "en" });
	});

	afterEach(() => {
		useAppStore.setState({ language: "en" });
	});

	it.each(
		toolbarCases,
	)("$name: groups the existing transfer buttons in order", ({
		element,
		expectedIcons,
	}) => {
		renderWithProvider(element);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const buttons = within(group).getAllByRole("button");

		expect(buttons.map(getLucideIconSuffix)).toEqual(expectedIcons);
	});

	it.each(
		toolbarCases,
	)("$name: places the badge between primary tools and utilities", ({
		element,
		getPrecedingControls,
	}) => {
		const { container } = renderWithProvider(element);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const copyForEmailButton = screen.getByRole("button", {
			name: "Copy for Email",
		});

		for (const primaryControl of getPrecedingControls(container)) {
			expect(group).not.toContainElement(primaryControl);
			expect(isBeforeInDom(primaryControl, group)).toBe(true);
		}

		expect(group).not.toContainElement(copyForEmailButton);
		expect(isBeforeInDom(group, copyForEmailButton)).toBe(true);
	});

	it("places Main Sheet Share beside Update Status before the group, renders part status filters after the group, and disables all 5 transfers when locked", () => {
		const { container } = renderWithProvider(
			<MainSheetToolbar {...mainSheetProps} isLocked={true} />,
		);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const updateStatusButton = getButtonByIcon(container, "circle-check-big");
		const sendButton = getButtonByIcon(container, "send");
		const copyForEmailButton = screen.getByRole("button", {
			name: "Copy for Email",
		});
		const pendingStatusFilter = Array.from(
			container.querySelectorAll("button"),
		).find(
			(button) =>
				button.classList.contains("rounded-full") &&
				button.style.backgroundColor === "rgb(245, 158, 11)",
		);

		expect(group).not.toContainElement(sendButton);
		expect(updateStatusButton.nextElementSibling).toBe(sendButton);
		expect(isBeforeInDom(sendButton, group)).toBe(true);

		if (!pendingStatusFilter) {
			throw new Error("Expected Pending status filter button to render");
		}
		expect(group).not.toContainElement(pendingStatusFilter);
		expect(isBeforeInDom(group, pendingStatusFilter)).toBe(true);
		expect(isBeforeInDom(pendingStatusFilter, copyForEmailButton)).toBe(true);

		const transferButtons = within(group).getAllByRole("button");
		expect(transferButtons).toHaveLength(5);
		for (const button of transferButtons) {
			expect(button).toBeDisabled();
		}
	});

	it("places Commit to main sheet outside and after Orders group and keeps it disabled with zero selected rows", () => {
		renderWithProvider(
			<OrdersToolbar {...ordersProps} selectedCount={0} selectedRows={[]} />,
		);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const commitButton = screen.getByRole("button", {
			name: "Commit to main sheet",
		});

		expect(group).not.toContainElement(commitButton);
		expect(isBeforeInDom(group, commitButton)).toBe(true);
		expect(commitButton).toBeDisabled();
	});

	it("enables Freeze transfer button with selection and handler, and disables it with empty selection", () => {
		const { rerender } = renderWithProvider(<FreezeToolbar {...freezeProps} />);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const transferButton = within(group).getByRole("button");
		expect(getLucideIconSuffix(transferButton)).toBe("move-right");
		expect(transferButton).toBeEnabled();

		rerender(
			<TooltipProvider>
				<FreezeToolbar {...freezeProps} selectedRows={[]} />
			</TooltipProvider>,
		);

		const emptyGroup = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		expect(within(emptyGroup).getByRole("button")).toBeDisabled();
	});

	it("places the Call List repair system filter and customer counter outside and after the transfer badge", () => {
		renderWithProvider(<CallListToolbar {...callListProps} />);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const repairSystemFilter = screen.getByLabelText("Filter repair system");
		const copyForEmailButton = screen.getByRole("button", {
			name: "Copy for Email",
		});
		const customerCounter = screen.getByText(/Customers?/i);

		expect(group).not.toContainElement(repairSystemFilter);
		expect(isBeforeInDom(group, repairSystemFilter)).toBe(true);
		expect(isBeforeInDom(repairSystemFilter, copyForEmailButton)).toBe(true);

		expect(group).not.toContainElement(customerCounter);
		expect(isBeforeInDom(group, customerCounter)).toBe(true);
	});

	it("places both Booking and Archive reschedule inside the transfer group", () => {
		const { container: bookingContainer, unmount } = renderWithProvider(
			<BookingToolbar {...bookingProps} />,
		);
		const bookingGroup = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const bookingCalendar = getButtonByIcon(bookingContainer, "calendar");
		const bookingArchive = getButtonByIcon(bookingContainer, "archive");

		expect(bookingGroup).toContainElement(bookingCalendar);
		expect(bookingGroup).toContainElement(bookingArchive);
		expect(isBeforeInDom(bookingCalendar, bookingArchive)).toBe(true);
		unmount();

		const { container: archiveContainer } = renderWithProvider(
			<ArchiveToolbar {...archiveProps} />,
		);
		const archiveGroup = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const archiveCalendar = getButtonByIcon(archiveContainer, "calendar");

		expect(archiveGroup).toContainElement(archiveCalendar);
	});

	it.each(
		hiddenMoveToMainCases,
	)("$name: keeps the remaining transfers when Move to Main Sheet is hidden", ({
		element,
		expectedIconsWithoutMoveToMain,
	}) => {
		renderWithProvider(element);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const icons = within(group).getAllByRole("button").map(getLucideIconSuffix);

		expect(icons).toEqual(expectedIconsWithoutMoveToMain);
		expect(icons).not.toContain("file-check");
	});

	it.each(
		searchIneligibleCases,
	)("keeps Move to Main Sheet disabled for mixed or ineligible Global Search selections ($label)", ({
		isSameSource,
		isMoveToMainEligible,
		disabledReason,
	}) => {
		renderWithProvider(
			<SearchToolbar
				{...searchProps}
				isSameSource={isSameSource}
				isMoveToMainEligible={isMoveToMainEligible}
				disabledReason={disabledReason}
			/>,
		);

		const group = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const moveToMainButton = within(group).getByRole("button", {
			name: "Move to Main Sheet",
		});

		expect(moveToMainButton).toBeDisabled();
	});
});

interface PrintLabelToolbarCase {
	name: string;
	element: ReactElement;
	getPrimaryTools: (container: HTMLElement) => HTMLElement[];
}

const printLabelToolbarCases: PrintLabelToolbarCase[] = [
	{
		name: "Orders",
		element: <OrdersToolbar {...ordersProps} />,
		getPrimaryTools: (container) => [
			getButtonByIcon(container, "circle-check-big"),
		],
	},
	{
		name: "Main Sheet",
		element: <MainSheetToolbar {...mainSheetProps} />,
		getPrimaryTools: (container) => [
			getButtonByIcon(container, "circle-check-big"),
			getButtonByIcon(container, "send"),
		],
	},
];

describe("Print and label toolbar badge", () => {
	beforeEach(() => {
		useAppStore.setState({ language: "en" });
	});

	afterEach(() => {
		useAppStore.setState({ language: "en" });
	});

	it.each(
		printLabelToolbarCases,
	)("$name: groups printer and tag buttons immediately before the stage transfer badge and after primary tools", ({
		element,
		getPrimaryTools,
	}) => {
		const { container } = renderWithProvider(element);

		const printLabelGroup = screen.getByRole("group", {
			name: "Print and label actions",
		});
		const transferGroup = screen.getByRole("group", {
			name: "Stage transfer actions",
		});
		const buttons = within(printLabelGroup).getAllByRole("button");

		expect(buttons.map(getLucideIconSuffix)).toEqual(["printer", "tag"]);
		expect(isBeforeInDom(printLabelGroup, transferGroup)).toBe(true);
		expect(printLabelGroup.nextElementSibling).toBe(transferGroup);

		for (const primaryTool of getPrimaryTools(container)) {
			expect(printLabelGroup).not.toContainElement(primaryTool);
			expect(isBeforeInDom(primaryTool, printLabelGroup)).toBe(true);
		}
	});

	it.each(
		printLabelToolbarCases,
	)('$name: renders Arabic aria-label with lang="ar" and no dir attribute', ({
		element,
	}) => {
		useAppStore.setState({ language: "ar" });
		renderWithProvider(element);

		const group = screen.getByRole("group", {
			name: "إجراءات الطباعة والتسمية",
		});

		expect(group).toHaveAttribute("lang", "ar");
		expect(group).not.toHaveAttribute("dir");
		expect(
			within(group).getAllByRole("button").map(getLucideIconSuffix),
		).toEqual(["printer", "tag"]);
	});
});
