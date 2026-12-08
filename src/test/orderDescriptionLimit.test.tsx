import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildInitialParts } from "@/components/orders/form/hooks/useOrderForm/orderFormUtils";
import { useOrderSubmit } from "@/components/orders/form/hooks/useOrderForm/useOrderSubmit";
import { useOrderValidation } from "@/components/orders/form/hooks/useOrderForm/useOrderValidation";
import { PartsSection } from "@/components/orders/form/PartsSection";
import type { FormData } from "@/components/orders/form/types";
import { PART_DESCRIPTION_MAX_LENGTH } from "@/domain/order/constants";
import type { PartEntry, PendingRow } from "@/types";

const mocks = vi.hoisted(() => {
	const ordersMainRows: PendingRow[] = [];
	return {
		toastSuccess: vi.fn(),
		toastWarning: vi.fn(),
		toastError: vi.fn(),
		clearCurrentEditVin: vi.fn(),
		updateAppSettingsMutate: vi.fn(),
		ordersMainRows,
	};
});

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

vi.mock("@/hooks/queries/useOrdersQuery", () => ({
	useOrdersQuery: (stage: string) => ({
		data: stage === "main" ? mocks.ordersMainRows : [],
	}),
}));

vi.mock("@/store/useStore", () => ({
	useAppStore: (
		selector: (state: {
			clearCurrentEditVin: typeof mocks.clearCurrentEditVin;
			beastModeTriggers: Record<string, number>;
		}) => unknown,
	) =>
		selector({
			clearCurrentEditVin: mocks.clearCurrentEditVin,
			beastModeTriggers: {},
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

describe("PartsSection description length constraints", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.ordersMainRows = [];
	});

	it("sets maxLength to PART_DESCRIPTION_MAX_LENGTH on the description input", () => {
		renderPartsSection();

		const input = screen.getByPlaceholderText("Description");
		expect(input).toHaveAttribute(
			"maxLength",
			String(PART_DESCRIPTION_MAX_LENGTH),
		);
		expect(input).not.toHaveAttribute("aria-invalid");
	});

	it("shows the counter at PART_DESCRIPTION_MAX_LENGTH - 10 and hides it at PART_DESCRIPTION_MAX_LENGTH - 11", () => {
		const { rerender } = renderPartsSection({
			parts: [
				{
					id: "part-1",
					partNumber: "PN-100",
					description: "D".repeat(PART_DESCRIPTION_MAX_LENGTH - 11),
					quantity: 1,
				},
			],
		});

		expect(
			screen.queryByText(new RegExp(`/${PART_DESCRIPTION_MAX_LENGTH}$`)),
		).not.toBeInTheDocument();

		rerender(
			<PartsSection
				parts={[
					{
						id: "part-1",
						partNumber: "PN-100",
						description: "D".repeat(PART_DESCRIPTION_MAX_LENGTH - 10),
						quantity: 1,
					},
				]}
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
			/>,
		);

		const counter = screen.getByText(
			`${PART_DESCRIPTION_MAX_LENGTH - 10}/${PART_DESCRIPTION_MAX_LENGTH}`,
		);
		expect(counter).toBeInTheDocument();
		expect(counter).toHaveClass("text-slate-500", "dark:text-slate-400");
		expect(counter).not.toHaveClass("text-amber-600");
	});

	it("displays trimmedDescLen and non-amber classes for a whitespace-padded near-limit legacy description", () => {
		const nearLimit = PART_DESCRIPTION_MAX_LENGTH - 1;
		const paddedNearLimit = `   ${"D".repeat(nearLimit)}   `;
		renderPartsSection({
			parts: [
				{
					id: "part-1",
					partNumber: "PN-100",
					description: paddedNearLimit,
					quantity: 1,
				},
			],
		});

		expect(
			screen.queryByText(
				`${paddedNearLimit.length}/${PART_DESCRIPTION_MAX_LENGTH}`,
			),
		).not.toBeInTheDocument();
		const counter = screen.getByText(
			`${nearLimit}/${PART_DESCRIPTION_MAX_LENGTH}`,
		);
		expect(counter).toBeInTheDocument();
		expect(counter).toHaveClass("text-slate-500", "dark:text-slate-400");
		expect(counter).not.toHaveClass("text-amber-600");
		expect(screen.getByPlaceholderText("Description")).not.toHaveAttribute(
			"aria-invalid",
		);
	});

	it("renders inline red error and aria-invalid when trimmed description exceeds PART_DESCRIPTION_MAX_LENGTH", () => {
		const overLimit = PART_DESCRIPTION_MAX_LENGTH + 3;
		renderPartsSection({
			parts: [
				{
					id: "part-1",
					partNumber: "PN-100",
					description: "D".repeat(overLimit),
					quantity: 1,
				},
			],
		});

		const input = screen.getByPlaceholderText("Description");
		expect(input).toHaveAttribute("aria-invalid", "true");
		expect(
			screen.getByText(
				`Description must be ${PART_DESCRIPTION_MAX_LENGTH} characters or fewer`,
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(`${overLimit}/${PART_DESCRIPTION_MAX_LENGTH}`),
		).toBeInTheDocument();
	});

	it("hides Apply existing name when mismatch warning value exceeds PART_DESCRIPTION_MAX_LENGTH and trims when applying valid values", async () => {
		const user = userEvent.setup();
		const onPartChange = vi.fn();
		const overLimitWarning = "X".repeat(PART_DESCRIPTION_MAX_LENGTH + 1);

		const { rerender } = renderPartsSection({
			onPartChange,
			partValidationWarnings: {
				"part-1": { type: "mismatch", value: overLimitWarning },
			},
		});

		expect(
			screen.getByText(`Existing Name: "${overLimitWarning}"`),
		).toBeInTheDocument();
		expect(screen.queryByTitle("Apply existing name")).not.toBeInTheDocument();

		rerender(
			<PartsSection
				parts={[
					{ id: "part-1", partNumber: "PN-100", description: "", quantity: 1 },
				]}
				onAddPart={vi.fn()}
				onRemovePart={vi.fn()}
				onPartChange={onPartChange}
				onQuantityChange={vi.fn()}
				onCheckDuplicate={vi.fn(async () => {})}
				onBulkImport={vi.fn<(parts: PartEntry[]) => void>()}
				partValidationWarnings={{
					"part-1": { type: "mismatch", value: "  Valid Existing Name  " },
				}}
				formData={baseFormData}
				onFieldChange={vi.fn()}
				isEditMode={false}
				validationMode="easy"
				descriptionRefs={{ current: [] }}
			/>,
		);

		const applyButton = screen.getByTitle("Apply existing name");
		expect(applyButton).toBeInTheDocument();
		await user.click(applyButton);

		expect(onPartChange).toHaveBeenCalledWith(
			"part-1",
			"description",
			"Valid Existing Name",
		);
	});

	it("imports <=PART_DESCRIPTION_MAX_LENGTH descriptions via bulk import with toast.success and no toast.warning", async () => {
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
		const exactLimit = "B".repeat(PART_DESCRIPTION_MAX_LENGTH);
		await user.clear(textarea);
		await user.type(textarea, `PN-101\tFront Brake Pad\nPN-102\t${exactLimit}`);

		await user.click(
			screen.getByRole("button", { name: /import parsed data/i }),
		);

		expect(onBulkImport).toHaveBeenCalledTimes(1);
		const imported = onBulkImport.mock.calls[0]?.[0];
		expect(imported).toHaveLength(2);
		expect(imported?.[0]?.description).toBe("Front Brake Pad");
		expect(imported?.[1]?.description).toBe(exactLimit);
		expect(mocks.toastSuccess).toHaveBeenCalledWith("2 parts imported");
		expect(mocks.toastWarning).not.toHaveBeenCalled();
	});

	it("normalizes whitespace and warns on bulk import when any imported description exceeds PART_DESCRIPTION_MAX_LENGTH", async () => {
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
		const overlongText = `${"A".repeat(15)}    ${"B".repeat(15)}`;
		await user.clear(textarea);
		await user.type(textarea, `PN-999\t${overlongText}`);

		await user.click(
			screen.getByRole("button", { name: /import parsed data/i }),
		);

		expect(onBulkImport).toHaveBeenCalledTimes(1);
		const imported = onBulkImport.mock.calls[0]?.[0];
		expect(imported).toHaveLength(1);
		expect(imported?.[0]?.description).toBe(
			`${"A".repeat(15)} ${"B".repeat(15)}`,
		);
		expect(mocks.toastWarning).toHaveBeenCalledWith(
			`1 parts imported. 1 description(s) exceed ${PART_DESCRIPTION_MAX_LENGTH} characters — please shorten before saving.`,
		);
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
	});
});

describe("buildInitialParts description normalization", () => {
	it("trims whitespace around row descriptions when building edit-mode parts", () => {
		const nearLimit = PART_DESCRIPTION_MAX_LENGTH - 1;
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
				description: `   ${"D".repeat(nearLimit)}   `,
				quantity: 2,
				vin: "VF1TESTVIN0000001",
				stage: "orders",
			},
		];

		const parts = buildInitialParts(rows);
		expect(parts).toHaveLength(1);
		expect(parts[0]?.description).toBe("D".repeat(nearLimit));
		expect(parts[0]?.description).toHaveLength(nearLimit);
	});
});

describe("useOrderSubmit description length enforcement", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.ordersMainRows = [];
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

	it("rejects overlong descriptions in Draft (easy) mode without calling onSubmit", async () => {
		const checkHistoricalDuplicate = vi.fn(async () => ({
			isDuplicate: false,
		}));
		const onSubmit = vi.fn<(formData: FormData, parts: PartEntry[]) => void>();
		const { result } = renderHook(() =>
			useOrderSubmit({
				formData: baseFormData,
				parts: [
					{
						id: "p1",
						partNumber: "PN-1",
						description: "D".repeat(PART_DESCRIPTION_MAX_LENGTH + 1),
						quantity: 1,
					},
				],
				validationMode: "easy",
				isEditMode: false,
				selectedRows: [],
				hasValidationErrors: false,
				partValidationWarnings: {},
				checkHistoricalDuplicate,
				setValidationMode: vi.fn(),
				setBeastModeTimer: vi.fn(),
				setBeastModeErrors: vi.fn(),
				setIsCheckingDuplicates: vi.fn(),
				setDuplicateWarning: vi.fn(),
				onSubmit,
			}),
		);

		await result.current.handleLocalSubmit();

		expect(mocks.toastError).toHaveBeenCalledWith(
			`Part description must be ${PART_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
		);
		expect(checkHistoricalDuplicate).not.toHaveBeenCalled();
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("rejects overlong descriptions in Beast mode without calling onSubmit", async () => {
		const { result, onSubmit } = setupSubmitHook("beast", [
			{
				id: "p1",
				partNumber: "PN-1",
				description: "D".repeat(PART_DESCRIPTION_MAX_LENGTH + 1),
				quantity: 1,
			},
		]);

		await result.current.handleLocalSubmit();

		expect(mocks.toastError).toHaveBeenCalledWith(
			`Part description must be ${PART_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
		);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("accepts a description at PART_DESCRIPTION_MAX_LENGTH with surrounding whitespace and trims it before onSubmit", async () => {
		const exactLimit = "D".repeat(PART_DESCRIPTION_MAX_LENGTH);
		const { result, onSubmit } = setupSubmitHook("beast", [
			{
				id: "p1",
				partNumber: "PN-1",
				description: `  ${exactLimit}  `,
				quantity: 2,
			},
		]);

		await result.current.handleLocalSubmit();

		expect(mocks.toastError).not.toHaveBeenCalled();
		expect(onSubmit).toHaveBeenCalledTimes(1);
		const submittedParts = onSubmit.mock.calls[0]?.[1];
		expect(submittedParts?.[0]?.description).toBe(exactLimit);
	});

	it("does not deadlock Beast Mode submission when checkDescriptionConflict ignores a legacy over-limit row", async () => {
		mocks.ordersMainRows = [
			{
				id: "legacy-row-1",
				baseId: "B-LEGACY",
				trackingId: "T-LEGACY",
				customerName: "Legacy Customer",
				mobile: "01000000001",
				parts: [],
				status: "Pending",
				rDate: "2024-01-01",
				requester: "Workshop",
				acceptedBy: "Agent",
				sabNumber: "SAB-001",
				model: "Megane",
				cntrRdg: 10000,
				repairSystem: "ضمان",
				startWarranty: "2024-01-01",
				endWarranty: "",
				remainTime: "",
				partNumber: "PN-LEGACY",
				description: "L".repeat(PART_DESCRIPTION_MAX_LENGTH + 12),
				quantity: 1,
				vin: "VF1OTHERVIN000001",
				stage: "main",
			},
		];

		const onSubmit = vi.fn<(formData: FormData, parts: PartEntry[]) => void>();
		const parts: PartEntry[] = [
			{
				id: "p1",
				partNumber: "PN-LEGACY",
				description: "Short Valid Replacement",
				quantity: 1,
			},
		];
		const checkHistoricalDuplicate = vi.fn(async () => ({
			isDuplicate: false,
		}));

		const { result } = renderHook(() => {
			const validation = useOrderValidation({
				formData: baseFormData,
				parts,
				isEditMode: false,
				selectedRows: [],
				checkHistoricalDuplicate,
			});
			const submit = useOrderSubmit({
				formData: baseFormData,
				parts,
				validationMode: "beast",
				isEditMode: false,
				selectedRows: [],
				hasValidationErrors: validation.hasValidationErrors,
				partValidationWarnings: validation.partValidationWarnings,
				checkHistoricalDuplicate,
				setValidationMode: validation.setValidationMode,
				setBeastModeTimer: validation.setBeastModeTimer,
				setBeastModeErrors: validation.setBeastModeErrors,
				setIsCheckingDuplicates: validation.setIsCheckingDuplicates,
				setDuplicateWarning: validation.setDuplicateWarning,
				onSubmit,
			});
			return { validation, submit };
		});

		expect(result.current.validation.partValidationWarnings).toEqual({});
		expect(result.current.validation.hasValidationErrors).toBe(false);

		await result.current.submit.handleLocalSubmit();

		expect(mocks.toastError).not.toHaveBeenCalled();
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(onSubmit.mock.calls[0]?.[1]?.[0]?.description).toBe(
			"Short Valid Replacement",
		);
	});
});
