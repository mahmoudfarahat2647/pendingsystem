import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditReminderModal } from "@/components/shared/EditReminderModal";
import { useAppStore } from "@/store/useStore";

const mockToastError = vi.fn();
vi.mock("sonner", () => ({
	toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

vi.mock("@/hooks/queries/useQuickTemplatesQuery", () => ({
	useQuickTemplatesQuery: () => ({ data: [] }),
	useAddQuickTemplateMutation: () => ({ mutate: vi.fn() }),
	useRemoveQuickTemplateMutation: () => ({ mutate: vi.fn() }),
}));

const SHORTCUT_NAMES = [
	"Set reminder 2 days from today",
	"Set reminder 1 week from today",
	"Set reminder 10 days from today",
] as const;

describe("EditReminderModal quick date shortcuts", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(2026, 5, 15, 14, 30, 0));
		useAppStore.getState().setLanguage("en");
		mockToastError.mockReset();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it.each([
		{
			accessibleName: "Set reminder 2 days from today",
			expectedButtonText: "June 17th, 2026",
			expectedDate: "2026-06-17",
		},
		{
			accessibleName: "Set reminder 1 week from today",
			expectedButtonText: "June 22nd, 2026",
			expectedDate: "2026-06-22",
		},
		{
			accessibleName: "Set reminder 10 days from today",
			expectedButtonText: "June 25th, 2026",
			expectedDate: "2026-06-25",
		},
	])("updates date button and saves $expectedDate when clicking $accessibleName", async ({
		accessibleName,
		expectedButtonText,
		expectedDate,
	}) => {
		const user = userEvent.setup();
		const onSave = vi.fn();
		const onOpenChange = vi.fn();

		render(
			<EditReminderModal
				open
				onOpenChange={onOpenChange}
				initialData={null}
				onSave={onSave}
			/>,
		);

		await user.click(screen.getByRole("button", { name: accessibleName }));

		expect(
			screen.getByRole("button", { name: expectedButtonText }),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Save Reminder" }));

		expect(onSave).toHaveBeenCalledWith({
			date: expectedDate,
			time: "14:30",
			subject: "",
		});
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it("does not stack offsets when clicking the same shortcut twice or switching shortcuts", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();

		render(
			<EditReminderModal
				open
				onOpenChange={vi.fn()}
				initialData={null}
				onSave={onSave}
			/>,
		);

		const twoDaysButton = screen.getByRole("button", {
			name: "Set reminder 2 days from today",
		});
		const tenDaysButton = screen.getByRole("button", {
			name: "Set reminder 10 days from today",
		});

		await user.click(twoDaysButton);
		await user.click(twoDaysButton);
		expect(
			screen.getByRole("button", { name: "June 17th, 2026" }),
		).toBeInTheDocument();

		await user.click(tenDaysButton);
		expect(
			screen.getByRole("button", { name: "June 25th, 2026" }),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Save Reminder" }));

		expect(onSave).toHaveBeenCalledWith({
			date: "2026-06-25",
			time: "14:30",
			subject: "",
		});
	});

	it("preserves an existing reminder time and subject while counting from today", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();

		render(
			<EditReminderModal
				open
				onOpenChange={vi.fn()}
				initialData={{
					date: "2026-06-10",
					time: "09:15",
					subject: "Follow up",
				}}
				onSave={onSave}
			/>,
		);

		await user.click(
			screen.getByRole("button", { name: "Set reminder 1 week from today" }),
		);
		await user.click(screen.getByRole("button", { name: "Save Reminder" }));

		expect(onSave).toHaveBeenCalledWith({
			date: "2026-06-22",
			time: "09:15",
			subject: "Follow up",
		});
	});

	it("discards a shortcut edit when Cancel is clicked", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();
		const onOpenChange = vi.fn();

		render(
			<EditReminderModal
				open
				onOpenChange={onOpenChange}
				initialData={null}
				onSave={onSave}
			/>,
		);

		await user.click(
			screen.getByRole("button", { name: "Set reminder 2 days from today" }),
		);
		await user.click(screen.getByRole("button", { name: "Cancel" }));

		expect(onSave).not.toHaveBeenCalled();
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it("tracks the active shortcut with aria-pressed and clears it when picking a different calendar date", async () => {
		const user = userEvent.setup();

		render(
			<EditReminderModal
				open
				onOpenChange={vi.fn()}
				initialData={null}
				onSave={vi.fn()}
			/>,
		);

		for (const name of SHORTCUT_NAMES) {
			expect(screen.getByRole("button", { name })).toHaveAttribute(
				"aria-pressed",
				"false",
			);
		}

		await user.click(
			screen.getByRole("button", { name: "Set reminder 2 days from today" }),
		);
		expect(
			screen.getByRole("button", { name: "Set reminder 2 days from today" }),
		).toHaveAttribute("aria-pressed", "true");
		expect(
			screen.getByRole("button", { name: "Set reminder 1 week from today" }),
		).toHaveAttribute("aria-pressed", "false");
		expect(
			screen.getByRole("button", { name: "Set reminder 10 days from today" }),
		).toHaveAttribute("aria-pressed", "false");

		await user.click(
			screen.getByRole("button", { name: "Set reminder 1 week from today" }),
		);
		expect(
			screen.getByRole("button", { name: "Set reminder 2 days from today" }),
		).toHaveAttribute("aria-pressed", "false");
		expect(
			screen.getByRole("button", { name: "Set reminder 1 week from today" }),
		).toHaveAttribute("aria-pressed", "true");

		await user.click(screen.getByRole("button", { name: "June 22nd, 2026" }));
		const grid = await screen.findByRole("grid");
		await user.click(
			within(grid).getByRole("button", { name: /June 20th, 2026/i }),
		);

		expect(
			screen.getByRole("button", { name: "June 20th, 2026" }),
		).toBeInTheDocument();
		for (const name of SHORTCUT_NAMES) {
			expect(screen.getByRole("button", { name })).toHaveAttribute(
				"aria-pressed",
				"false",
			);
		}
	});

	it("crosses month and year boundaries accurately", async () => {
		vi.setSystemTime(new Date(2026, 11, 30, 14, 30, 0));
		const user = userEvent.setup();
		const onSave = vi.fn();

		render(
			<EditReminderModal
				open
				onOpenChange={vi.fn()}
				initialData={null}
				onSave={onSave}
			/>,
		);

		await user.click(
			screen.getByRole("button", { name: "Set reminder 10 days from today" }),
		);

		expect(
			screen.getByRole("button", { name: "January 9th, 2027" }),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Save Reminder" }));

		expect(onSave).toHaveBeenCalledWith({
			date: "2027-01-09",
			time: "14:30",
			subject: "",
		});
	});

	it("falls back to 12:00 when initial date is invalid and a shortcut is clicked", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();

		render(
			<EditReminderModal
				open
				onOpenChange={vi.fn()}
				initialData={{ date: "invalid", time: "", subject: "Check" }}
				onSave={onSave}
			/>,
		);

		await user.click(
			screen.getByRole("button", { name: "Set reminder 2 days from today" }),
		);
		await user.click(screen.getByRole("button", { name: "Save Reminder" }));

		expect(onSave).toHaveBeenCalledWith({
			date: "2026-06-17",
			time: "12:00",
			subject: "Check",
		});
	});

	it("supports keyboard activation with Enter and Space", async () => {
		const user = userEvent.setup();

		render(
			<EditReminderModal
				open
				onOpenChange={vi.fn()}
				initialData={null}
				onSave={vi.fn()}
			/>,
		);

		const twoDaysButton = screen.getByRole("button", {
			name: "Set reminder 2 days from today",
		});
		twoDaysButton.focus();
		await user.keyboard("{Enter}");
		expect(
			screen.getByRole("button", { name: "June 17th, 2026" }),
		).toBeInTheDocument();

		const oneWeekButton = screen.getByRole("button", {
			name: "Set reminder 1 week from today",
		});
		oneWeekButton.focus();
		await user.keyboard(" ");
		expect(
			screen.getByRole("button", { name: "June 22nd, 2026" }),
		).toBeInTheDocument();
	});

	it("still enforces future-date validation if a past date is picked after using a shortcut", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();
		const onOpenChange = vi.fn();

		render(
			<EditReminderModal
				open
				onOpenChange={onOpenChange}
				initialData={null}
				onSave={onSave}
			/>,
		);

		await user.click(
			screen.getByRole("button", { name: "Set reminder 2 days from today" }),
		);
		await user.click(screen.getByRole("button", { name: "June 17th, 2026" }));
		const grid = await screen.findByRole("grid");
		await user.click(
			within(grid).getByRole("button", { name: /June 10th, 2026/i }),
		);

		await user.click(screen.getByRole("button", { name: "Save Reminder" }));

		expect(mockToastError).toHaveBeenCalledWith(
			"Reminder date/time must be in the future",
		);
		expect(onSave).not.toHaveBeenCalled();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	describe("with no date selected (debate-review F1)", () => {
		// Radix Select relies on pointer-capture and scrollIntoView, which jsdom lacks.
		beforeEach(() => {
			Element.prototype.hasPointerCapture ??= () => false;
			Element.prototype.releasePointerCapture ??= () => {};
			Element.prototype.scrollIntoView ??= () => {};
		});

		const pickOption = async (
			user: ReturnType<typeof userEvent.setup>,
			trigger: HTMLElement,
			option: string,
		) => {
			await user.click(trigger);
			await user.click(await screen.findByRole("option", { name: option }));
		};

		it("keeps a time picked before any date is selected instead of resetting it to 12:00", async () => {
			const user = userEvent.setup();
			const onSave = vi.fn();

			render(
				<EditReminderModal
					open
					onOpenChange={vi.fn()}
					initialData={{ date: "invalid", time: "", subject: "Check" }}
					onSave={onSave}
				/>,
			);

			const [hour, minute, ampm] = screen.getAllByRole("combobox");
			await pickOption(user, hour, "03");
			await pickOption(user, minute, "45");
			await pickOption(user, ampm, "PM");

			await user.click(
				screen.getByRole("button", { name: "Set reminder 2 days from today" }),
			);
			await user.click(screen.getByRole("button", { name: "Save Reminder" }));

			expect(onSave).toHaveBeenCalledWith({
				date: "2026-06-17",
				time: "15:45",
				subject: "Check",
			});
		});

		it("keeps the shown time when the day is deselected and then a shortcut is clicked", async () => {
			const user = userEvent.setup();
			const onSave = vi.fn();

			render(
				<EditReminderModal
					open
					onOpenChange={vi.fn()}
					initialData={{ date: "2026-06-20", time: "09:15", subject: "" }}
					onSave={onSave}
				/>,
			);

			// Clicking the already-selected day clears the date (single mode, not required).
			await user.click(screen.getByRole("button", { name: "June 20th, 2026" }));
			const grid = await screen.findByRole("grid");
			await user.click(
				within(grid).getByRole("button", { name: /June 20th, 2026/i }),
			);
			expect(
				screen.getByRole("button", { name: "Pick a date" }),
			).toBeInTheDocument();

			await user.click(
				screen.getByRole("button", { name: "Set reminder 1 week from today" }),
			);
			await user.click(screen.getByRole("button", { name: "Save Reminder" }));

			expect(onSave).toHaveBeenCalledWith({
				date: "2026-06-22",
				time: "09:15",
				subject: "",
			});
		});
	});
});
