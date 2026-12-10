import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	ArchiveToolbar,
	type ArchiveToolbarProps,
} from "@/components/archive/ArchiveToolbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore } from "@/store/useStore";
import type { PartStatusDef, PendingRow } from "@/types";

const renderWithProvider = (ui: React.ReactElement) => {
	return render(<TooltipProvider>{ui}</TooltipProvider>);
};

const getButtonByIcon = (container: HTMLElement, iconClass: string) => {
	const btn = container.querySelector(`.${iconClass}`)?.closest("button");
	if (!btn) {
		throw new Error(`Button with icon .${iconClass} not found`);
	}
	return btn;
};

const mockSelectedRows: PendingRow[] = [
	{
		id: "1",
		vin: "VF1BB0A0F12345678",
		customerName: "Test Customer",
		stage: "archive",
	} as PendingRow,
];

const mockPartStatuses: PartStatusDef[] = [
	{ id: "1", label: "Reserve", color: "#ff0000" },
	{ id: "2", label: "Under Inspection", color: "text-blue-500" },
];

const defaultProps: ArchiveToolbarProps = {
	selectedRows: mockSelectedRows,
	partStatuses: mockPartStatuses,
	rowData: mockSelectedRows,
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onUpdateStatus: vi.fn(),
	onReorder: vi.fn(),
	onBooking: vi.fn(),
	onDelete: vi.fn(),
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
};

describe("ArchiveToolbar", () => {
	afterEach(() => {
		useAppStore.setState({ dirtyLayouts: {}, positionDirtyLayouts: {} });
	});

	it("disables Update Status, Reorder, Reschedule Booking, and Delete when selectedRows is empty", () => {
		const { container } = renderWithProvider(
			<ArchiveToolbar {...defaultProps} selectedRows={[]} />,
		);

		expect(
			getButtonByIcon(container, "lucide-circle-check-big"),
		).toBeDisabled();
		expect(getButtonByIcon(container, "lucide-rotate-ccw")).toBeDisabled();
		expect(getButtonByIcon(container, "lucide-calendar")).toBeDisabled();
		expect(getButtonByIcon(container, "lucide-trash2")).toBeDisabled();
	});

	it("enables action buttons when rows are selected", () => {
		const { container } = renderWithProvider(
			<ArchiveToolbar {...defaultProps} selectedRows={mockSelectedRows} />,
		);

		expect(getButtonByIcon(container, "lucide-circle-check-big")).toBeEnabled();
		expect(getButtonByIcon(container, "lucide-rotate-ccw")).toBeEnabled();
		expect(getButtonByIcon(container, "lucide-calendar")).toBeEnabled();
		expect(getButtonByIcon(container, "lucide-trash2")).toBeEnabled();
	});

	it("calls onExtract when Extract is clicked", () => {
		const onExtract = vi.fn();
		renderWithProvider(
			<ArchiveToolbar {...defaultProps} onExtract={onExtract} />,
		);
		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		const btn = within(gridTools).getByRole("button", { name: "Extract" });
		fireEvent.click(btn);
		expect(onExtract).toHaveBeenCalledTimes(1);
	});

	it("calls onFilterToggle when Filter is clicked", () => {
		const onFilterToggle = vi.fn();
		renderWithProvider(
			<ArchiveToolbar {...defaultProps} onFilterToggle={onFilterToggle} />,
		);
		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		const btn = within(gridTools).getByRole("button", {
			name: "Toggle filters",
		});
		fireEvent.click(btn);
		expect(onFilterToggle).toHaveBeenCalledTimes(1);
	});

	it("groups Extract, Toggle filters, and Layout arrangement in order inside the right-hand Grid tools capsule", () => {
		const { container } = renderWithProvider(
			<ArchiveToolbar {...defaultProps} />,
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

	it("opens the Layout arrangement menu and shows Save Layout confirmation when dirty", async () => {
		const user = userEvent.setup();
		const { rerender } = renderWithProvider(
			<ArchiveToolbar {...defaultProps} />,
		);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		const saveButton = within(gridTools).getByRole("button", {
			name: "Layout arrangement",
		});
		await user.click(saveButton);

		const saveCurrentClean = await screen.findByRole("menuitem", {
			name: /Save Current Layout/i,
		});
		const saveDefaultClean = screen.getByRole("menuitem", {
			name: /Save as Default/i,
		});
		const resetItem = screen.getByRole("menuitem", {
			name: /Reset to Default/i,
		});
		expect(saveCurrentClean).toHaveAttribute("aria-disabled", "true");
		expect(saveDefaultClean).toHaveAttribute("aria-disabled", "true");
		expect(resetItem).not.toHaveAttribute("aria-disabled", "true");

		await user.keyboard("{Escape}");
		useAppStore.setState({ dirtyLayouts: { archive: true } });
		rerender(
			<TooltipProvider>
				<ArchiveToolbar {...defaultProps} />
			</TooltipProvider>,
		);

		await user.click(
			within(screen.getByRole("group", { name: "Grid tools" })).getByRole(
				"button",
				{ name: "Layout arrangement" },
			),
		);
		const saveCurrentDirty = await screen.findByRole("menuitem", {
			name: /Save Current Layout/i,
		});
		expect(saveCurrentDirty).not.toHaveAttribute("aria-disabled", "true");
		await user.click(saveCurrentDirty);

		expect(await screen.findByText("Save Layout?")).toBeInTheDocument();
	});

	it("keeps Grid tools enabled when selectedRows is empty", () => {
		renderWithProvider(<ArchiveToolbar {...defaultProps} selectedRows={[]} />);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		for (const btn of within(gridTools).getAllByRole("button")) {
			expect(btn).toBeEnabled();
		}
	});

	it("calls onReorder when Reorder button is clicked", () => {
		const onReorder = vi.fn();
		const { container } = renderWithProvider(
			<ArchiveToolbar {...defaultProps} onReorder={onReorder} />,
		);
		const btn = getButtonByIcon(container, "lucide-rotate-ccw");
		fireEvent.click(btn);
		expect(onReorder).toHaveBeenCalledTimes(1);
	});

	it("calls onBooking when Reschedule Booking button is clicked", () => {
		const onBooking = vi.fn();
		const { container } = renderWithProvider(
			<ArchiveToolbar {...defaultProps} onBooking={onBooking} />,
		);
		const btn = getButtonByIcon(container, "lucide-calendar");
		fireEvent.click(btn);
		expect(onBooking).toHaveBeenCalledTimes(1);
	});

	it("calls onDelete when Delete button is clicked", () => {
		const onDelete = vi.fn();
		const { container } = renderWithProvider(
			<ArchiveToolbar {...defaultProps} onDelete={onDelete} />,
		);
		const btn = getButtonByIcon(container, "lucide-trash2");
		fireEvent.click(btn);
		expect(onDelete).toHaveBeenCalledTimes(1);
	});

	it("renders items for each partStatus and calls onUpdateStatus when clicked", async () => {
		const user = userEvent.setup();
		const onUpdateStatus = vi.fn();
		const { container } = renderWithProvider(
			<ArchiveToolbar
				{...defaultProps}
				partStatuses={mockPartStatuses}
				onUpdateStatus={onUpdateStatus}
			/>,
		);
		const trigger = getButtonByIcon(container, "lucide-circle-check-big");
		await user.click(trigger);

		const reserveItem = await screen.findByText("Reserve");
		const inspectionItem = await screen.findByText("Under Inspection");
		expect(reserveItem).toBeInTheDocument();
		expect(inspectionItem).toBeInTheDocument();

		await user.click(reserveItem);
		expect(onUpdateStatus).toHaveBeenCalledWith("Reserve");
	});
});
