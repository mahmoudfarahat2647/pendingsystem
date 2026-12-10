import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BookingToolbar } from "@/components/booking/BookingToolbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

const renderWithProvider = (ui: React.ReactElement) => {
	return render(<TooltipProvider>{ui}</TooltipProvider>);
};

const mockSelectedRows: PendingRow[] = [
	{
		id: "1",
		vin: "VIN123",
		customerName: "Customer 1",
	} as PendingRow,
];

const defaultProps = {
	selectedRows: mockSelectedRows,
	partStatuses: [],
	rowData: mockSelectedRows,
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
	onDelete: vi.fn(),
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
};

describe("BookingToolbar", () => {
	afterEach(() => {
		useAppStore.setState({ dirtyLayouts: {}, positionDirtyLayouts: {} });
	});

	it("disables the Reschedule Booking button when draftDirty is true (with a selection)", () => {
		const { container } = renderWithProvider(
			<BookingToolbar
				{...defaultProps}
				selectedRows={mockSelectedRows}
				draftDirty={true}
			/>,
		);
		const rescheduleButton = container
			.querySelector(".lucide-calendar")
			?.closest("button");
		expect(rescheduleButton).toBeDisabled();
	});

	it("disables Archive, Reschedule, and Reorder buttons when hasMixedVins is true", () => {
		const { container } = renderWithProvider(
			<BookingToolbar
				{...defaultProps}
				selectedRows={mockSelectedRows}
				hasMixedVins={true}
			/>,
		);
		const archiveButton = container
			.querySelector(".lucide-archive")
			?.closest("button");
		const rescheduleButton = container
			.querySelector(".lucide-calendar")
			?.closest("button");
		const reorderButton = container
			.querySelector(".lucide-rotate-ccw")
			?.closest("button");

		expect(archiveButton).toBeDisabled();
		expect(rescheduleButton).toBeDisabled();
		expect(reorderButton).toBeDisabled();
	});

	it("disables the Delete button when selectedRows is empty", () => {
		const { container } = renderWithProvider(
			<BookingToolbar {...defaultProps} selectedRows={[]} />,
		);
		const deleteButton = container
			.querySelector(".lucide-trash2")
			?.closest("button");
		expect(deleteButton).toBeDisabled();
	});

	it("calls onReorder when clicking the Reorder button with a valid selection", () => {
		const onReorder = vi.fn();
		const { container } = renderWithProvider(
			<BookingToolbar
				{...defaultProps}
				selectedRows={mockSelectedRows}
				hasMixedVins={false}
				onReorder={onReorder}
			/>,
		);
		const reorderButton = container
			.querySelector(".lucide-rotate-ccw")
			?.closest("button");
		expect(reorderButton).toBeEnabled();
		if (!reorderButton) {
			throw new Error("Reorder button not found");
		}
		fireEvent.click(reorderButton);
		expect(onReorder).toHaveBeenCalledTimes(1);
	});

	it("disables the Freeze button when selectedRows is empty or hasMixedVins is true", () => {
		const { container: emptyContainer } = renderWithProvider(
			<BookingToolbar {...defaultProps} selectedRows={[]} />,
		);
		const emptyFreezeButton = emptyContainer
			.querySelector(".lucide-snowflake")
			?.closest("button");
		expect(emptyFreezeButton).toBeDisabled();

		const { container: mixedContainer } = renderWithProvider(
			<BookingToolbar
				{...defaultProps}
				selectedRows={mockSelectedRows}
				hasMixedVins={true}
			/>,
		);
		const mixedFreezeButton = mixedContainer
			.querySelector(".lucide-snowflake")
			?.closest("button");
		expect(mixedFreezeButton).toBeDisabled();
	});

	it("calls onFreeze when clicking the Freeze button with a valid selection", () => {
		const onFreeze = vi.fn();
		const { container } = renderWithProvider(
			<BookingToolbar
				{...defaultProps}
				selectedRows={mockSelectedRows}
				hasMixedVins={false}
				onFreeze={onFreeze}
			/>,
		);
		const freezeButton = container
			.querySelector(".lucide-snowflake")
			?.closest("button");
		expect(freezeButton).toBeEnabled();
		if (!freezeButton) {
			throw new Error("Freeze button not found");
		}
		fireEvent.click(freezeButton);
		expect(onFreeze).toHaveBeenCalledTimes(1);
	});

	it("groups Extract, Toggle filters, and Layout arrangement in order inside the right-hand Grid tools capsule", () => {
		const { container } = renderWithProvider(
			<BookingToolbar {...defaultProps} />,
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
		const deleteButton = screen.getByRole("button", { name: "Delete" });
		expect(gridTools.nextElementSibling).toBe(deleteButton);
	});

	it("calls onExtract and onFilterToggle from the Grid tools capsule", () => {
		const onExtract = vi.fn();
		const onFilterToggle = vi.fn();
		renderWithProvider(
			<BookingToolbar
				{...defaultProps}
				onExtract={onExtract}
				onFilterToggle={onFilterToggle}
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

	it("opens Layout arrangement menu items and confirmation popover when dirty", async () => {
		const user = userEvent.setup();
		useAppStore.setState({ dirtyLayouts: { booking: true } });
		renderWithProvider(<BookingToolbar {...defaultProps} />);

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

	it("keeps Grid tools enabled when selectedRows is empty, draftDirty is true, and hasMixedVins is true", () => {
		renderWithProvider(
			<BookingToolbar
				{...defaultProps}
				selectedRows={[]}
				draftDirty={true}
				hasMixedVins={true}
			/>,
		);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		for (const btn of within(gridTools).getAllByRole("button")) {
			expect(btn).toBeEnabled();
		}
	});
});
