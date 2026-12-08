import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildInitialParts } from "@/components/orders/form/hooks/useOrderForm/orderFormUtils";
import { useOrderSubmit } from "@/components/orders/form/hooks/useOrderForm/useOrderSubmit";
import { PartsSection } from "@/components/orders/form/PartsSection";
import type { FormData } from "@/components/orders/form/types";
import type { PartEntry, PendingRow } from "@/types";

const mocks = vi.hoisted(() => ({
	toastSuccess: vi.fn(),
	toastWarning: vi.fn(),
	toastError: vi.fn(),
	clearCurrentEditVin: vi.fn(),
	updateAppSettingsMutate: vi.fn(),
}));

vi.mock("sonner", () => ({
	toast: {
		success: mocks.toastSuccess,
		warning: mocks.toastWarning,
		error: mocks.toastError,
	},
}));

vi.mock("framer-motion", () => ({
	AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
	motion: {
		div: ({
			children,
			initial: _initial,
			animate: _animate,
			exit: _exit,
			transition: _transition,
			layout: _layout,
			...props
		}: HTMLAttributes<HTMLDivElement> & {
			children?: ReactNode;
			initial?: unknown;
			animate?: unknown;
			exit?: unknown;
			transition?: unknown;
			layout?: unknown;
		}) => <div {...props}>{children}</div>,
	},
}));

vi.mock("@/hooks/queries/useAppSettingsQuery", () => ({
	useAppSettingsQuery: () => ({
		data: { requesters: ["Workshop"] },
		isPlaceholderData: false,
	}),
}));

vi.mock("@/hooks/mutations/useUpdateAppSettingsMutation", () => ({
	useUpdateAppSettingsMutation: () => ({
		mutate: mocks.updateAppSettingsMutate,
	}),
}));

vi.mock("@/store/useStore", () => ({
	useAppStore: (
		selector: (state: {
			clearCurrentEditVin: typeof mocks.clearCurrentEditVin;
		}) => unknown,
	) =>
		selector({
			clearCurrentEditVin: mocks.clearCurrentEditVin,
		}),
}));

const baseFormData: FormData = {
	customerName: "Ahmed Ali",
	vin: "VF1TESTVIN0000001",
	mobile: "01000000000",
	cntrRdg: "12000",
	model: "Megane",
	repairSystem: "ضمان",
	startWarranty: "2025-01-01",
	requester: "Workshop",
	sabNumber: "SAB-100",
	acceptedBy: "Agent",
	company: "Renault",
	rDate: "2026-12-07",
};

function renderPartsSection(
	overrides: Partial<React.ComponentProps<typeof PartsSection>> = {},
) {
	const defaultParts: PartEntry[] = [
		{ id: "part-1", partNumber: "PN-100", description: "", quantity: 1 },
	];
	return render(
		<PartsSection
			parts={defaultParts}
			onAddPart={vi.fn()}
			onRemovePart={vi.fn()}
			onPartChange={vi.fn()}
			onQuantityChange={vi.fn()}
			onCheckDuplicate={vi.fn(async () => {})}
			onBulkImport={vi.fn<(parts: PartEntry[]) => void>()}
			partValidationWarnings={{}}
			formData={baseFormData}
			onFieldChange={vi.fn()}
			isEditMode={false}
			validationMode="easy"
			descriptionRefs={{ current: [] }}
			{...overrides}
		/>,
	);
}

describe("PartsSection unrestricted in-app descriptions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("does not set maxLength on the description input and renders long descriptions without errors", () => {
		const longDescription = "ماكينة زجاج باب امامى يمين أصلية مع الموتور";
		renderPartsSection({
			parts: [
				{
					id: "part-1",
					partNumber: "PN-100",
					description: longDescription,
					quantity: 1,
				},
			],
		});

		const input = screen.getByPlaceholderText("Description");
		expect(input).not.toHaveAttribute("maxLength");
		expect(input).not.toHaveAttribute("aria-invalid");
		expect(input).toHaveValue(longDescription);
	});

	it("allows applying long existing descriptions on mismatch warnings and trims whitespace", async () => {
		const user = userEvent.setup();
		const onPartChange = vi.fn();
		const longExisting = "  ماكينة زجاج باب امامى يمين أصلية كاملة  ";

		renderPartsSection({
			onPartChange,
			partValidationWarnings: {
				"part-1": { type: "mismatch", value: longExisting },
			},
		});

		const applyButton = screen.getByTitle("Apply existing name");
		await user.click(applyButton);

		expect(onPartChange).toHaveBeenCalledWith(
			"part-1",
			"description",
			longExisting.trim(),
		);
	});

	it("normalizes whitespace on bulk import and accepts long descriptions with toast.success", async () => {
		const user = userEvent.setup();
		const onBulkImport = vi.fn<(parts: PartEntry[]) => void>();
		const { container } = renderPartsSection({ onBulkImport });

		const bulkToggleButton = container
			.querySelector("svg.lucide-file-spreadsheet")
			?.closest("button");
		expect(bulkToggleButton).toBeInstanceOf(HTMLButtonElement);
		if (!bulkToggleButton) {
			throw new Error("Bulk import toggle button not found");
		}
		await user.click(bulkToggleButton);

		const textarea = screen.getByPlaceholderText(
			"Paste your part list here...",
		);
		const longDescription = `${"A".repeat(20)}    ${"B".repeat(20)}`;
		await user.clear(textarea);
		await user.type(textarea, `PN-999\t${longDescription}`);

		await user.click(
			screen.getByRole("button", { name: /import parsed data/i }),
		);

		expect(onBulkImport).toHaveBeenCalledTimes(1);
		const imported = onBulkImport.mock.calls[0]?.[0];
		expect(imported).toHaveLength(1);
		expect(imported?.[0]?.description).toBe(
			`${"A".repeat(20)} ${"B".repeat(20)}`,
		);
		expect(mocks.toastSuccess).toHaveBeenCalledWith("1 parts imported");
		expect(mocks.toastWarning).not.toHaveBeenCalled();
	});
});

describe("buildInitialParts description normalization", () => {
	it("trims whitespace around long row descriptions without truncating them", () => {
		const longDescription = "ماكينة زجاج باب امامى يمين أصلية كاملة";
		const rows: PendingRow[] = [
			{
				id: "row-1",
				baseId: "B1",
				trackingId: "T1",
				customerName: "Ahmed Ali",
				mobile: "01000000000",
				parts: [],
				status: "Orders",
				rDate: "2026-12-07",
				requester: "Workshop",
				acceptedBy: "Agent",
				sabNumber: "SAB-100",
				model: "Megane",
				cntrRdg: 12000,
				repairSystem: "ضمان",
				startWarranty: "2025-01-01",
				endWarranty: "",
				remainTime: "",
				partNumber: "PN-100",
				description: `   ${longDescription}   `,
				quantity: 2,
				vin: "VF1TESTVIN0000001",
				stage: "orders",
			},
		];

		const parts = buildInitialParts(rows);
		expect(parts).toHaveLength(1);
		expect(parts[0]?.description).toBe(longDescription);
	});
});

describe("useOrderSubmit unrestricted descriptions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	function setupSubmitHook(
		validationMode: "easy" | "beast",
		parts: PartEntry[],
		onSubmit = vi.fn<(formData: FormData, parts: PartEntry[]) => void>(),
	) {
		return {
			onSubmit,
			...renderHook(() =>
				useOrderSubmit({
					formData: baseFormData,
					parts,
					validationMode,
					isEditMode: false,
					selectedRows: [],
					hasValidationErrors: false,
					partValidationWarnings: {},
					checkHistoricalDuplicate: vi.fn(async () => ({ isDuplicate: false })),
					setValidationMode: vi.fn(),
					setBeastModeTimer: vi.fn(),
					setBeastModeErrors: vi.fn(),
					setIsCheckingDuplicates: vi.fn(),
					setDuplicateWarning: vi.fn(),
					onSubmit,
				}),
			),
		};
	}

	it("accepts descriptions longer than 25 characters in Draft mode and trims them on submit", async () => {
		const longDescription = "D".repeat(80);
		const { result, onSubmit } = setupSubmitHook("easy", [
			{
				id: "p1",
				partNumber: "PN-1",
				description: `  ${longDescription}  `,
				quantity: 1,
			},
		]);

		await result.current.handleLocalSubmit();

		expect(mocks.toastError).not.toHaveBeenCalled();
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(onSubmit.mock.calls[0]?.[1]?.[0]?.description).toBe(longDescription);
	});

	it("accepts descriptions longer than 25 characters in Beast mode and trims them on submit", async () => {
		const longDescription = "ماكينة زجاج باب امامى يمين أصلية مع الموتور";
		const { result, onSubmit } = setupSubmitHook("beast", [
			{
				id: "p1",
				partNumber: "PN-1",
				description: `  ${longDescription}  `,
				quantity: 2,
			},
		]);

		await result.current.handleLocalSubmit();

		expect(mocks.toastError).not.toHaveBeenCalled();
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(onSubmit.mock.calls[0]?.[1]?.[0]?.description).toBe(longDescription);
	});
});
