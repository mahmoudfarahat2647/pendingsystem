# form

## Overview
Presentation and orchestration package for the Order Create/Edit modal (`OrderFormModal`), pairing identity/warranty fields with multi-part entry, bulk paste helpers, Beast Mode validation feedback, and duplicate-order warnings.

## Interface
- `[index.ts:OrderFormModal]` / `[index.ts:FormData]` — Public barrel exports for the modal component and `FormData` interface.
- `[types.ts:FormData]`, `[types.ts:OrderFormModalProps]`, `[types.ts:PartWarning]` — Form payload, modal prop contract, and per-part warning union (`"mismatch" | "duplicate" | "same-order-duplicate"`).
- `[OrderFormModal.tsx:OrderFormModal]` — Thin modal orchestrator wiring `useOrderForm` to `Dialog`, `FormHeader`, `IdentityFields`, `PartsSection`, `FormFooter`, and `DuplicateOrderWarningModal`.
- `[FormHeader.tsx:FormHeader]` — Renders create/edit/batch title, mode styling, and the `"Commit Window"` Beast Mode countdown badge.
- `[IdentityFields.tsx:IdentityFields]` — Renders `rDate`, Smart Paste identity bulk import, customer/company/VIN/mileage/mobile/agent/SAB inputs, `model` and `repairSystem` `EditableSelect` controls, and conditional warranty `startWarranty` (`ICM Date`) picker.
- `[PartsSection.tsx:PartsSection]` — Renders part rows (quantity, uppercased `partNumber`, `description`), line-based bulk parts importer, per-part validation/mismatch banners, and `requester` `EditableSelect`.
- `[FormFooter.tsx:FormFooter]` — Renders Cancel button, live warranty/high-mileage status badges, validation error indicator, and `Publish` / `Confirm` / `Confirm Batch` submit action.
- Subdirectories:
  - [hooks](./hooks/README.md) — Form state, parts management, validation, and submission hooks.

## Invariants
- `[IdentityFields.tsx:IdentityFields]` uppercases `vin` input and normalizes `cntrRdg` via `normalizeMileage`; protects `"ضمان"` from deletion in `repairSystem` `EditableSelect` (`protectedOptions={["ضمان"]}`), initializes `startWarranty` to today's ISO date when switching to `"ضمان"` if empty, and clears `startWarranty` when switching away from `"ضمان"`.
- `[IdentityFields.tsx:handlePersonalBulkImport]` splits a single line on tabs or 4+ spaces (`/\t|\s{4,}/`) in positional order `Name | VIN | Mobile | KM | SAB | Agent`, preserving existing field values for missing tokens.
- `[PartsSection.tsx:PartsSection]` uppercases `partNumber` on change, triggers `onCheckDuplicate` on `partNumber` blur, adds a new row and focuses the next `descriptionRefs` input on `Enter` in description, and clamps quantity inputs to integers `>= 1`.
- `[PartsSection.tsx:handleBulkImport]` parses non-empty lines split by `/\t|\s{4,}/`, uppercasing the first token as `partNumber`, joining remaining tokens as `description`, and defaulting `quantity` to `1`.
- `[FormFooter.tsx:FormFooter]` displays the warranty remaining-time / `HIGH MILEAGE` and `Ineligible` (`>= 100,000 KM`) indicators strictly when `formData.repairSystem === "ضمان"`.

## Side Effects
- `[IdentityFields.tsx:IdentityFields]` and `[PartsSection.tsx:PartsSection]` read `appSettings` via `useAppSettingsQuery` and persist additions/removals to `models`, `repairSystems`, and `requesters` as single-option edits via `useUpdateAppSettingsMutation` (guarded by `settingsLoaded`).
- `[IdentityFields.tsx:handlePersonalBulkImport]` and `[PartsSection.tsx:handleBulkImport]` emit `toast.success` notifications upon importing fields/parts.
- `[PartsSection.tsx:PartsSection]` triggers async duplicate checks via `onCheckDuplicate` on part number blur and schedules `setTimeout(..., 0)` to focus newly added description inputs.

## Verification
- Run: `pnpm test`
