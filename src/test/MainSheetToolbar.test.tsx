import "@testing-library/jest-dom";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MainSheetToolbar } from "@/components/main-sheet/MainSheetToolbar";
import { TooltipProvider } from "@/components/ui/tooltip";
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
		status: "Pending",
		stage: "main",
		...overrides,
	}) as PendingRow;

const partStatuses: PartStatus[] = [
	{ id: "no_stats", label: "Pending", color: "" },
	{ id: "reserve", label: "Reserve", color: "#8b5cf6" },
];

const renderWithProvider = (ui: ReactElement) =>
	render(<TooltipProvider>{ui}</TooltipProvider>);

const createProps = (
	overrides: Partial<ComponentProps<typeof MainSheetToolbar>> = {},
): ComponentProps<typeof MainSheetToolbar> => {
	const row = makeRow("1");
	return {
		isLocked: false,
		selectedCount: 1,
		selectedRows: [row],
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
		rowData: [row],
		onSelectAllByVin: vi.fn(),
		isSelectAllByVinDisabled: false,
		...overrides,
	};
};

describe("MainSheetToolbar - Print Order button", () => {
	beforeEach(() => {
		useAppStore.setState({ language: "en" });
	});

	afterEach(() => {
		cleanup();
		useAppStore.setState({ language: "en" });
	});

	it.each([
		{ isLocked: true, label: "locked" },
		{ isLocked: false, label: "unlocked" },
	])("disables Print order when selectedCount is 0 ($label) and does not call onPrint", ({
		isLocked,
	}) => {
		const onPrint = vi.fn();
		renderWithProvider(
			<MainSheetToolbar
				{...createProps({
					isLocked,
					selectedCount: 0,
					selectedRows: [],
					onPrint,
				})}
			/>,
		);

		const printLabelGroup = screen.getByRole("group", {
			name: "Print and label actions",
		});
		const printButton = within(printLabelGroup).getByRole("button", {
			name: "Print order",
		});

		expect(printButton).toBeDisabled();
		fireEvent.click(printButton);
		expect(onPrint).not.toHaveBeenCalled();
	});

	it("enables Print order when rows are selected while Main Sheet is locked and keeps Reserve and stage transfers disabled", () => {
		const onPrint = vi.fn();
		renderWithProvider(
			<MainSheetToolbar
				{...createProps({
					isLocked: true,
					onPrint,
				})}
			/>,
		);

		const printLabelGroup = screen.getByRole("group", {
			name: "Print and label actions",
		});
		const printButton = within(printLabelGroup).getByRole("button", {
			name: "Print order",
		});
		const reserveButton = within(printLabelGroup).getByRole("button", {
			name: "Reserve",
		});
		const transferGroup = screen.getByRole("group", {
			name: "Stage transfer actions",
		});

		expect(printButton).toBeEnabled();
		expect(reserveButton).toBeDisabled();
		for (const transferButton of within(transferGroup).getAllByRole("button")) {
			expect(transferButton).toBeDisabled();
		}

		fireEvent.click(printButton);
		expect(onPrint).toHaveBeenCalledTimes(1);
	});

	it("calls onPrint once when unlocked and rows are selected", () => {
		const onPrint = vi.fn();
		renderWithProvider(
			<MainSheetToolbar
				{...createProps({
					isLocked: false,
					onPrint,
				})}
			/>,
		);

		const printLabelGroup = screen.getByRole("group", {
			name: "Print and label actions",
		});
		const printButton = within(printLabelGroup).getByRole("button", {
			name: "Print order",
		});

		expect(printButton).toBeEnabled();
		fireEvent.click(printButton);
		expect(onPrint).toHaveBeenCalledTimes(1);
	});
});

describe("MainSheetToolbar - Grid tools capsule", () => {
	beforeEach(() => {
		useAppStore.setState({
			language: "en",
			dirtyLayouts: {},
			positionDirtyLayouts: {},
		});
	});

	afterEach(() => {
		cleanup();
		useAppStore.setState({
			language: "en",
			dirtyLayouts: {},
			positionDirtyLayouts: {},
		});
	});

	it("groups Extract, Toggle filters, and Layout arrangement in order inside the right-hand Grid tools capsule", () => {
		const { container } = renderWithProvider(
			<MainSheetToolbar {...createProps()} />,
		);

		const groups = screen.getAllByRole("group", { name: "Grid tools" });
		expect(groups).toHaveLength(1);
		const gridTools = groups[0];

		const buttons = within(gridTools).getAllByRole("button");
		expect(buttons.map((btn) => btn.getAttribute("aria-label"))).toEqual([
			"Extract",
			"Toggle filters",
			"Layout arrangement",
		]);

		const toolbarRoot = container.firstElementChild;
		const leftCluster = toolbarRoot?.firstElementChild;
		const rightCluster = toolbarRoot?.lastElementChild;
		expect(leftCluster).not.toBe(rightCluster);
		expect(rightCluster).toContainElement(gridTools);
		for (const btn of buttons) {
			expect(leftCluster).not.toContainElement(btn);
		}

		expect(gridTools.previousElementSibling).toHaveTextContent("VIN");
		expect(gridTools.previousElementSibling).toHaveTextContent("Lines");
		const lockButton = screen.getByRole("button", { name: "Lock Sheet" });
		const deleteButton = screen.getByRole("button", { name: "Delete" });
		expect(gridTools.nextElementSibling).toBe(lockButton);
		expect(lockButton.nextElementSibling).toBe(deleteButton);
	});

	it("calls onExtract and onFilterToggle when clicked inside Grid tools", () => {
		const onExtract = vi.fn();
		const onFilterToggle = vi.fn();
		renderWithProvider(
			<MainSheetToolbar
				{...createProps({
					onExtract,
					onFilterToggle,
				})}
			/>,
		);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		fireEvent.click(within(gridTools).getByRole("button", { name: "Extract" }));
		fireEvent.click(
			within(gridTools).getByRole("button", { name: "Toggle filters" }),
		);

		expect(onExtract).toHaveBeenCalledTimes(1);
		expect(onFilterToggle).toHaveBeenCalledTimes(1);
	});

	it("opens Layout arrangement menu items and shows Save Layout confirmation when dirty", async () => {
		const user = userEvent.setup();
		useAppStore.setState({ dirtyLayouts: { "main-sheet": true } });
		renderWithProvider(<MainSheetToolbar {...createProps()} />);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		await user.click(
			within(gridTools).getByRole("button", { name: "Layout arrangement" }),
		);

		const saveCurrentItem = await screen.findByRole("menuitem", {
			name: /Save Current Layout/i,
		});
		expect(
			screen.getByRole("menuitem", { name: /Save as Default/i }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("menuitem", { name: /Reset to Default/i }),
		).toBeInTheDocument();

		await user.click(saveCurrentItem);
		expect(await screen.findByText("Save Layout?")).toBeInTheDocument();
	});

	it("keeps Grid tools enabled when selectedCount is 0 and sheet is locked", () => {
		renderWithProvider(
			<MainSheetToolbar
				{...createProps({
					isLocked: true,
					selectedCount: 0,
					selectedRows: [],
				})}
			/>,
		);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		for (const btn of within(gridTools).getAllByRole("button")) {
			expect(btn).toBeEnabled();
		}
	});
});
