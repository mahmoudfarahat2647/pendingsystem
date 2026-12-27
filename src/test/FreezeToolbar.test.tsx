import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	FreezeToolbar,
	type FreezeToolbarProps,
} from "@/components/freeze/FreezeToolbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PendingRowSchema } from "@/schemas/order.schema";
import { useAppStore } from "@/store/useStore";
import type { PendingRow } from "@/types";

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
	PendingRowSchema.parse({
		id: "1",
		vin: "VF1BB0A0F12345678",
		customerName: "Test Customer",
		stage: "freeze",
	}),
];

const defaultProps: FreezeToolbarProps = {
	selectedRows: mockSelectedRows,
	rowData: mockSelectedRows,
	onExtract: vi.fn(),
	onFilterToggle: vi.fn(),
	onSelectAllByVin: vi.fn(),
	isSelectAllByVinDisabled: false,
	onDelete: vi.fn(),
};

describe("FreezeToolbar", () => {
	afterEach(() => {
		useAppStore.setState({ dirtyLayouts: {}, positionDirtyLayouts: {} });
	});

	it("renders toolbar elements including Grid tools and Line counter", () => {
		renderWithProvider(<FreezeToolbar {...defaultProps} />);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		expect(
			within(gridTools).getByRole("button", { name: "Extract" }),
		).toBeInTheDocument();
		expect(
			within(gridTools).getByRole("button", { name: "Toggle filters" }),
		).toBeInTheDocument();
		expect(
			within(gridTools).getByRole("button", { name: "Layout arrangement" }),
		).toBeInTheDocument();
		expect(screen.getByText("Lines")).toBeInTheDocument();
	});

	it("groups Extract, Toggle filters, and Layout arrangement in order inside the right-hand Grid tools capsule", () => {
		const { container } = renderWithProvider(
			<FreezeToolbar {...defaultProps} />,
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
	});

	it("calls onExtract when Extract is clicked", () => {
		const onExtract = vi.fn();
		renderWithProvider(
			<FreezeToolbar {...defaultProps} onExtract={onExtract} />,
		);
		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		const btn = within(gridTools).getByRole("button", { name: "Extract" });
		fireEvent.click(btn);
		expect(onExtract).toHaveBeenCalledTimes(1);
	});

	it("calls onFilterToggle when Filter is clicked", () => {
		const onFilterToggle = vi.fn();
		renderWithProvider(
			<FreezeToolbar {...defaultProps} onFilterToggle={onFilterToggle} />,
		);
		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		const btn = within(gridTools).getByRole("button", {
			name: "Toggle filters",
		});
		fireEvent.click(btn);
		expect(onFilterToggle).toHaveBeenCalledTimes(1);
	});

	it("opens Layout arrangement menu items", async () => {
		const user = userEvent.setup();
		renderWithProvider(<FreezeToolbar {...defaultProps} />);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		await user.click(
			within(gridTools).getByRole("button", { name: "Layout arrangement" }),
		);

		expect(
			await screen.findByRole("menuitem", { name: /Save Current Layout/i }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("menuitem", { name: /Save as Default/i }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("menuitem", { name: /Reset to Default/i }),
		).toBeInTheDocument();
	});

	it("keeps Grid tools enabled when selectedRows is empty", () => {
		renderWithProvider(<FreezeToolbar {...defaultProps} selectedRows={[]} />);

		const gridTools = screen.getByRole("group", { name: "Grid tools" });
		for (const btn of within(gridTools).getAllByRole("button")) {
			expect(btn).toBeEnabled();
		}
	});

	it("calls onSelectAllByVin when SelectAllByVinButton is clicked", () => {
		const onSelectAllByVin = vi.fn();
		const { container } = renderWithProvider(
			<FreezeToolbar {...defaultProps} onSelectAllByVin={onSelectAllByVin} />,
		);
		const btn = getButtonByIcon(container, "lucide-layers");
		fireEvent.click(btn);
		expect(onSelectAllByVin).toHaveBeenCalledTimes(1);
	});

	it("renders a disabled Move to button when no rows are selected", () => {
		const onMoveTo = vi.fn();
		const { container } = renderWithProvider(
			<FreezeToolbar {...defaultProps} selectedRows={[]} onMoveTo={onMoveTo} />,
		);
		const btn = getButtonByIcon(container, "lucide-move-right");
		expect(btn).toBeDisabled();
	});

	it("calls onMoveTo when the Move to button is clicked with a selection", () => {
		const onMoveTo = vi.fn();
		const { container } = renderWithProvider(
			<FreezeToolbar {...defaultProps} onMoveTo={onMoveTo} />,
		);
		const btn = getButtonByIcon(container, "lucide-move-right");
		expect(btn).not.toBeDisabled();
		fireEvent.click(btn);
		expect(onMoveTo).toHaveBeenCalledTimes(1);
	});

	it("disables Delete when no rows are selected", () => {
		renderWithProvider(<FreezeToolbar {...defaultProps} selectedRows={[]} />);
		expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
	});

	it("calls onDelete when Delete is clicked with a selection", () => {
		const onDelete = vi.fn();
		renderWithProvider(<FreezeToolbar {...defaultProps} onDelete={onDelete} />);
		fireEvent.click(screen.getByRole("button", { name: "Delete" }));
		expect(onDelete).toHaveBeenCalledTimes(1);
	});
});
