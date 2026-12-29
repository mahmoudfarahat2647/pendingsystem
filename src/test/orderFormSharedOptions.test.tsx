import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IdentityFields } from "@/components/orders/form/IdentityFields";
import { PartsSection } from "@/components/orders/form/PartsSection";
import type { FormData } from "@/components/orders/form/types";
import { APP_SETTINGS_QUERY_KEY } from "@/hooks/queries/useAppSettingsQuery";
import type { AppSettings } from "@/services/appSettingsService";

const mocks = vi.hoisted(() => ({
	fetchAppSettings: vi.fn(),
	updateAppSettings: vi.fn(),
}));

// Only the network boundary is mocked: the query and mutation hooks are real,
// so the tests see the same `data` / `isPlaceholderData` the form sees.
vi.mock("@/services/appSettingsService", () => ({
	appSettingsService: mocks,
}));

const LOADED: AppSettings = {
	models: ["Megane IV", "Clio V"],
	repairSystems: ["Mechanical", "ضمان"],
	requesters: ["Workshop", "Reception"],
};

const EMPTY_FORM: FormData = {
	customerName: "",
	vin: "",
	mobile: "",
	cntrRdg: "",
	model: "",
	repairSystem: "",
	startWarranty: "",
	requester: "",
	sabNumber: "",
	acceptedBy: "",
	company: "Renault",
	rDate: "2026-12-07",
};

const onFieldChange = vi.fn();

const identityFields = (
	<IdentityFields
		formData={EMPTY_FORM}
		onFieldChange={onFieldChange}
		errors={{}}
		getFieldError={() => false}
		isEditMode={false}
	/>
);

const partsSection = (
	<PartsSection
		parts={[]}
		onAddPart={vi.fn()}
		onRemovePart={vi.fn()}
		onPartChange={vi.fn()}
		onQuantityChange={vi.fn()}
		onCheckDuplicate={vi.fn(async () => {})}
		onBulkImport={vi.fn()}
		partValidationWarnings={{}}
		formData={EMPTY_FORM}
		onFieldChange={onFieldChange}
		isEditMode={false}
		validationMode="easy"
		descriptionRefs={{ current: [] }}
	/>
);

const FIELDS = [
	{
		label: "Model",
		ui: identityFields,
		trigger: "Select model...",
		listKey: "models",
		orderPatch: { model: "New Option" },
	},
	{
		label: "Repair System",
		ui: identityFields,
		trigger: "Select repair system",
		listKey: "repairSystems",
		orderPatch: { repairSystem: "New Option", startWarranty: "" },
	},
	{
		label: "Requester",
		ui: partsSection,
		trigger: "Requester Name",
		listKey: "requesters",
		orderPatch: { requester: "New Option" },
	},
] as const;

function renderField(ui: React.ReactElement) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);

	return {
		/** Payload of every `app_settings` mutation started so far. */
		sentPatches: () =>
			client
				.getMutationCache()
				.getAll()
				.map((mutation) => mutation.state.variables),
		waitForStatus: (status: "success" | "error") =>
			waitFor(() =>
				expect(client.getQueryState(APP_SETTINGS_QUERY_KEY)?.status).toBe(
					status,
				),
			),
	};
}

async function addNewOption(trigger: string) {
	const user = userEvent.setup();
	await user.click(screen.getByText(trigger));
	const [input] = await screen.findAllByPlaceholderText("Add new...");
	await user.type(input, "New Option{Enter}");
}

describe("Order form shared option lists", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		// cmdk and Radix Popover rely on browser APIs jsdom does not implement.
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
		Element.prototype.scrollIntoView = vi.fn();
		mocks.updateAppSettings.mockImplementation(
			async (patch: Partial<AppSettings>) => ({ ...LOADED, ...patch }),
		);
	});

	describe("when app_settings failed to load", () => {
		it.each(
			FIELDS,
		)("$label: adding an option sets it on the order without writing the shared list", async ({
			ui,
			trigger,
			orderPatch,
		}) => {
			mocks.fetchAppSettings.mockRejectedValue(new Error("network down"));
			const { sentPatches, waitForStatus } = renderField(ui);
			await waitForStatus("error");

			await addNewOption(trigger);

			expect(onFieldChange).toHaveBeenCalledWith(orderPatch);
			expect(sentPatches()).toEqual([]);
		});

		// The list empties when the load fails, but EditableSelect still remembers
		// the default option that was hovered, so Delete reaches `onRemove`.
		// Requester has no default options, so it has nothing to hover here.
		it.each([
			{ ...FIELDS[0], hovered: "Kadjar" },
			{ ...FIELDS[1], hovered: "Electrical" },
		])("$label: pressing Delete on an option hovered before the failure writes nothing", async ({
			ui,
			trigger,
			hovered,
		}) => {
			let failLoad: (error: Error) => void = () => {};
			mocks.fetchAppSettings.mockReturnValue(
				new Promise((_resolve, reject) => {
					failLoad = reject;
				}),
			);
			const { sentPatches, waitForStatus } = renderField(ui);
			const user = userEvent.setup();
			await user.click(screen.getByText(trigger));
			fireEvent.mouseEnter(
				await screen.findByRole("option", { name: hovered }),
			);

			await act(async () => failLoad(new Error("network down")));
			await waitForStatus("error");
			await waitFor(() =>
				expect(screen.queryByRole("option", { name: hovered })).toBeNull(),
			);
			fireEvent.keyDown(document, { key: "Delete" });

			expect(sentPatches()).toEqual([]);
		});
	});

	describe("while app_settings is still loading", () => {
		it.each(
			FIELDS,
		)("$label: adding an option sets it on the order without writing the shared list", async ({
			ui,
			trigger,
			orderPatch,
		}) => {
			mocks.fetchAppSettings.mockReturnValue(new Promise(() => {}));
			const { sentPatches } = renderField(ui);

			await addNewOption(trigger);

			expect(onFieldChange).toHaveBeenCalledWith(orderPatch);
			expect(sentPatches()).toEqual([]);
		});
	});

	describe("when app_settings is loaded", () => {
		beforeEach(() => {
			mocks.fetchAppSettings.mockResolvedValue(LOADED);
		});

		it.each(
			FIELDS,
		)("$label: adding an option appends it to the shared list", async ({
			ui,
			trigger,
			listKey,
			orderPatch,
		}) => {
			const { sentPatches, waitForStatus } = renderField(ui);
			await waitForStatus("success");

			await addNewOption(trigger);

			expect(onFieldChange).toHaveBeenCalledWith(orderPatch);
			expect(sentPatches()).toEqual([
				{ [listKey]: [...LOADED[listKey], "New Option"] },
			]);
		});

		it.each(
			FIELDS,
		)("$label: removing an option keeps the rest of the shared list", async ({
			ui,
			trigger,
			listKey,
		}) => {
			const { sentPatches, waitForStatus } = renderField(ui);
			await waitForStatus("success");
			const user = userEvent.setup();
			await user.click(screen.getByText(trigger));
			const [removed, ...rest] = LOADED[listKey];
			const option = await screen.findByRole("option", { name: removed });

			await user.click(option.querySelector("button") as HTMLButtonElement);

			expect(sentPatches()).toEqual([{ [listKey]: rest }]);
		});
	});
});
