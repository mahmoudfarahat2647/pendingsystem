import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useOrderSubmit } from "@/components/orders/form/hooks/useOrderForm/useOrderSubmit";
import { PartsSection } from "@/components/orders/form/PartsSection";
import type { FormData } from "@/components/orders/form/types";
import { PART_DESCRIPTION_MAX_LENGTH } from "@/domain/order/constants";
import type { PartEntry } from "@/types";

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
			onBulkImport={vi.fn()}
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

	it("shows a near-limit counter starting at 40 characters and hides it below 40", () => {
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
						description: "D".repeat(PART_DESCRIPTION_MAX_LENGTH - 8),
						quantity: 1,
					},
				]}
				onAddPart={vi.fn()}
				onRemovePart={vi.fn()}
				onPartChange={vi.fn()}
				onQuantityChange={vi.fn()}
				onCheckDuplicate={vi.fn(async () => {})}
				onBulkImport={vi.fn()}
				partValidationWarnings={{}}
				formData={baseFormData}
				onFieldChange={vi.fn()}
				isEditMode={false}
				validationMode="easy"
				descriptionRefs={{ current: [] }}
			/>,
		);

		expect(
			screen.getByText(
				`${PART_DESCRIPTION_MAX_LENGTH - 8}/${PART_DESCRIPTION_MAX_LENGTH}`,
			),
		).toBeInTheDocument();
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

	it("normalizes whitespace and warns on bulk import when any imported description exceeds PART_DESCRIPTION_MAX_LENGTH", async () => {
		const user = userEvent.setup();
		const onBulkImport = vi.fn();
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
		const overlongText = `${"A".repeat(30)}    ${"B".repeat(25)}`;
		await user.clear(textarea);
		await user.type(textarea, `PN-999\t${overlongText}`);

		await user.click(
			screen.getByRole("button", { name: /import parsed data/i }),
		);

		expect(onBulkImport).toHaveBeenCalledTimes(1);
		const imported = onBulkImport.mock.calls[0]?.[0] as PartEntry[];
		expect(imported).toHaveLength(1);
		expect(imported[0]?.description).toBe(
			`${"A".repeat(30)} ${"B".repeat(25)}`,
		);
		expect(mocks.toastWarning).toHaveBeenCalledWith(
			`1 parts imported. 1 description(s) exceed ${PART_DESCRIPTION_MAX_LENGTH} characters — please shorten before saving.`,
		);
		expect(mocks.toastSuccess).not.toHaveBeenCalled();
	});
});

describe("useOrderSubmit description length enforcement", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	function setupSubmitHook(
		validationMode: "easy" | "beast",
		parts: PartEntry[],
		onSubmit = vi.fn(),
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
		const onSubmit = vi.fn();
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

	it("accepts a 50-char description with surrounding whitespace and trims it before onSubmit", async () => {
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
		const submittedParts = onSubmit.mock.calls[0]?.[1] as PartEntry[];
		expect(submittedParts[0]?.description).toBe(exactLimit);
	});
});
