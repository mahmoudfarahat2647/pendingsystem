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
import { OrdersToolbar } from "@/components/orders/OrdersToolbar";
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
		stage: "orders",
		...overrides,
	}) as PendingRow;

const partStatuses: PartStatus[] = [
	{ id: "no_stats", label: "Pending", color: "" },
	{ id: "reserve", label: "Reserve", color: "#8b5cf6" },
];

const renderWithProvider = (ui: ReactElement) =>
	render(<TooltipProvider>{ui}</TooltipProvider>);

const createProps = (
	overrides: Partial<ComponentProps<typeof OrdersToolbar>> = {},
): ComponentProps<typeof OrdersToolbar> => {
	const row = makeRow("1");
	return {
		selectedCount: 1,
		selectedRows: [row],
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
		onUpdateStatus: vi.fn(),
		onCallList: vi.fn(),
		rowData: [row],
		onSelectAllByVin: vi.fn(),
		isSelectAllByVinDisabled: false,
		...overrides,
	};
};

describe("OrdersToolbar - Grid tools capsule", () => {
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

	it("groups Extract, Toggle filters, and Layout arrangement in order inside the right-hand Grid tools capsule and keeps Set label on the left", () => {
		const { container } = renderWithProvider(
			<OrdersToolbar {...createProps()} />,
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

		const printLabelGroup = screen.getByRole("group", {
			name: "Print and label actions",
		});
		const setLabelButton = within(printLabelGroup).getByRole("button", {
			name: "Set label",
		});
		expect(leftCluster).toContainElement(setLabelButton);

		expect(gridTools.previousElementSibling).toHaveTextContent("VIN");
		expect(gridTools.previousElementSibling).toHaveTextContent("Lines");
		const deleteButton = screen.getByRole("button", { name: "Delete" });
		expect(gridTools.nextElementSibling).toBe(deleteButton);
	});

	it("calls onExtract and onFilterToggle when clicked inside Grid tools", () => {
		const onExtract = vi.fn();
		const onFilterToggle = vi.fn();
		renderWithProvider(
			<OrdersToolbar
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

	it("disables save menu items when clean and opens Save Layout confirmation when dirty", async () => {
		const user = userEvent.setup();
		const { rerender } = renderWithProvider(
			<OrdersToolbar {...createProps()} />,
		);

		await user.click(
			within(screen.getByRole("group", { name: "Grid tools" })).getByRole(
				"button",
				{ name: "Layout arrangement" },
			),
		);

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
		useAppStore.setState({ dirtyLayouts: { orders: true } });
		rerender(
			<TooltipProvider>
				<OrdersToolbar {...createProps()} />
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

	it("keeps Grid tools enabled when selectedCount is 0 and selectedRows is empty", () => {
		renderWithProvider(
			<OrdersToolbar
				{...createProps({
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
