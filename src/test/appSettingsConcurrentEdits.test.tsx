import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/app-settings/route";
import { IdentityFields } from "@/components/orders/form/IdentityFields";
import { PartsSection } from "@/components/orders/form/PartsSection";
import type { FormData } from "@/components/orders/form/types";
import { APP_SETTINGS_QUERY_KEY } from "@/hooks/queries/useAppSettingsQuery";

// Everything from the form down to the Supabase client is real. Only the
// session check and `fetch` are faked: one in-memory `app_settings` row stands
// in for the database that every user shares.
vi.mock("@/lib/auth", () => ({
	auth: {
		api: { getSession: vi.fn(async () => ({ user: { id: "user-1" } })) },
	},
}));

interface AppSettingsRow {
	models: string[];
	repair_systems: string[];
	requesters: string[];
	updated_at: string;
}

let row: AppSettingsRow;
let clock: number;
/** Runs just before each database write, to land another user's edit first. */
let beforeWrite: () => void;

/** Another user's saved edit, landing straight in the database. */
function editElsewhere(patch: Partial<AppSettingsRow>) {
	clock += 1;
	row = {
		...row,
		...patch,
		updated_at: `2026-12-01T10:00:00.${clock}456+00:00`,
	};
}

function patchAppSettings(body: unknown) {
	return PATCH({
		headers: new Headers(),
		json: async () => body,
	} as unknown as NextRequest);
}

/** The part of PostgREST the app uses: `updated_at` filter and single-row reads. */
function fakePostgrest(url: URL, init?: RequestInit): Response {
	const single = new Headers(init?.headers)
		.get("accept")
		?.includes("vnd.pgrst.object");
	if (init?.method === "PATCH") beforeWrite();

	const expected = url.searchParams.get("updated_at");
	if (expected !== null && expected !== `eq.${row.updated_at}`) {
		return single
			? Response.json(
					{
						code: "PGRST116",
						details: "The result contains 0 rows",
						hint: null,
						message: "Cannot coerce the result to a single JSON object",
					},
					{ status: 406 },
				)
			: Response.json([]);
	}

	if (init?.method === "PATCH") {
		const patch = JSON.parse(String(init.body)) as Partial<AppSettingsRow>;
		row = { ...row, ...patch };
		row.updated_at = row.updated_at.replace("Z", "+00:00");
	}
	return Response.json(single ? row : [row]);
}

beforeEach(() => {
	clock = 123;
	beforeWrite = () => {};
	row = {
		models: ["Megane IV", "Clio V", "Kadjar"],
		repair_systems: ["Mechanical", "Electrical", "ضمان"],
		requesters: ["Workshop", "Reception", "Sales"],
		updated_at: "2026-12-01T10:00:00.123456+00:00",
	};
	vi.stubGlobal(
		"fetch",
		vi.fn(async (input: string | URL, init?: RequestInit) => {
			const url = new URL(String(input), "http://localhost");
			if (url.pathname === "/api/app-settings")
				return patchAppSettings(JSON.parse(String(init?.body)));
			if (url.pathname === "/rest/v1/app_settings")
				return fakePostgrest(url, init);
			throw new Error(`Unexpected request: ${url}`);
		}),
	);
});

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

const identityFields = (
	<IdentityFields
		formData={EMPTY_FORM}
		onFieldChange={vi.fn()}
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
		onFieldChange={vi.fn()}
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
		column: "models",
	},
	{
		label: "Repair System",
		ui: identityFields,
		trigger: "Select repair system",
		column: "repair_systems",
	},
	{
		label: "Requester",
		ui: partsSection,
		trigger: "Requester Name",
		column: "requesters",
	},
] as const;

/** Opens the field's dropdown with the lists loaded, before anyone else edits. */
async function openLoadedField(ui: React.ReactElement, trigger: string) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
	await waitFor(() =>
		expect(client.getQueryState(APP_SETTINGS_QUERY_KEY)?.status).toBe(
			"success",
		),
	);
	const user = userEvent.setup();
	await user.click(screen.getByText(trigger));
	return user;
}

describe("Order form edits from a browser with an outdated option list", () => {
	beforeEach(() => {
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
	});

	it.each(
		FIELDS,
	)("$label: adding an option keeps what other users added and removed", async ({
		ui,
		trigger,
		column,
	}) => {
		const user = await openLoadedField(ui, trigger);
		const [, ...rest] = row[column];
		editElsewhere({ [column]: [...rest, "Added Elsewhere"] });

		const [input] = await screen.findAllByPlaceholderText("Add new...");
		await user.type(input, "New Option{Enter}");

		await waitFor(() => expect(row[column]).toContain("New Option"));
		expect(row[column]).toEqual([...rest, "Added Elsewhere", "New Option"]);
	});

	it.each(
		FIELDS,
	)("$label: removing an option keeps what other users added", async ({
		ui,
		trigger,
		column,
	}) => {
		const user = await openLoadedField(ui, trigger);
		const [removed, ...rest] = row[column];
		const option = await screen.findByRole("option", { name: removed });
		editElsewhere({ [column]: [...row[column], "Added Elsewhere"] });

		await user.click(option.querySelector("button") as HTMLButtonElement);

		await waitFor(() => expect(row[column]).not.toContain(removed));
		expect(row[column]).toEqual([...rest, "Added Elsewhere"]);
	});
});

describe("PATCH /api/app-settings", () => {
	const addModel = { list: "models", action: "add", option: "New Option" };

	it("keeps another user's edit that is saved between the read and the write", async () => {
		beforeWrite = () => {
			beforeWrite = () => {};
			editElsewhere({ models: ["Megane IV", "Added Elsewhere"] });
		};

		const response = await patchAppSettings(addModel);

		expect(response.status).toBe(200);
		expect(row.models).toEqual(["Megane IV", "Added Elsewhere", "New Option"]);
		expect(await response.json()).toMatchObject({
			models: row.models,
			repairSystems: row.repair_systems,
			requesters: row.requesters,
		});
	});

	it("fails without writing when other users keep saving first", async () => {
		beforeWrite = () => editElsewhere({ models: ["Added Elsewhere"] });

		const response = await patchAppSettings(addModel);

		expect(response.status).toBe(500);
		expect(row.models).toEqual(["Added Elsewhere"]);
	});

	it("saves a later updated_at even when this server's clock is behind", async () => {
		row.updated_at = "2099-01-01T00:00:00.000999+00:00";

		await patchAppSettings(addModel);

		expect(row.updated_at).toBe("2099-01-01T00:00:00.001+00:00");
	});

	it("refuses to grow the stored list past 200 options", async () => {
		const full = Array.from({ length: 200 }, (_, i) => `Model ${i}`);
		row.models = full;

		const response = await patchAppSettings(addModel);

		expect(response.status).toBe(400);
		expect(row.models).toEqual(full);
	});

	it("refuses a whole list sent by a tab that still runs the previous version", async () => {
		const before = row;

		const response = await patchAppSettings({ models: ["New Option"] });

		expect(response.status).toBe(400);
		expect(row).toBe(before);
	});
});
