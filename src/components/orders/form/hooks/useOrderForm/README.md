# useOrderForm

## Overview
Modular hook suite that manages form state, part rows, synchronous and asynchronous validation, Beast Mode countdowns, duplicate detection, and submission orchestration for the order form modal.

## Interface
- `[index.ts:useOrderForm]` — Public barrel re-export of `[useOrderForm.ts:useOrderForm]`.
- `[useOrderForm.ts:useOrderForm]` — Orchestrator hook accepting `{ open, isEditMode, selectedRows, onSubmit }` and returning form state, validation state, parts state, duplicate warning state, derived flags, and event handlers.
- `[orderFormUtils.ts:buildInitialFormData]` — Maps the first selected `PendingRow` to `FormData`, normalizing company names and defaulting `startWarranty` (when `repairSystem === "ضمان"`) and `rDate` to today's ISO date.
- `[orderFormUtils.ts:buildEmptyFormData]` — Creates blank `FormData` with `rDate` initialized to today's ISO date.
- `[orderFormUtils.ts:buildInitialParts]` — Converts `selectedRows` into `PartEntry[]` with generated IDs, `quantity` defaulting to `1`, and `rowId` preserved.
- `[useOrderParts.ts:useOrderParts]` — Manages `parts` state, `descriptionRefs`, and part handlers (`handleAddPartRow`, `handleRemovePartRow`, `handlePartChange`, `handlePartQuantityChange`, `handleBulkImportParts`).
- `[useOrderValidation.ts:useOrderValidation]` — Manages `errors`, `validationMode` (`"easy" | "beast"`), `beastModeTimer`, `beastModeErrors`, `duplicateWarning`, `isCheckingDuplicates`, `partValidationWarnings`, `hasValidationErrors`, `checkBeastModeTimer`, `resetValidation`, `checkDuplicateForPart`, `getFieldError`, and `validateForm`.
- `[useOrderSubmit.ts:useOrderSubmit]` — Exposes `handleLocalSubmit` to enforce Beast Mode or Draft Mode validation and invoke `onSubmit`.

## Invariants
- `[useOrderParts.ts:handlePartQuantityChange]` enforces integer quantities `>= 1` (`Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1`).
- `[useOrderParts.ts:handleBulkImportParts]` replaces the single placeholder row when `parts.length === 1` and both `partNumber` and `description` are empty; otherwise it appends imported parts.
- `[useOrderValidation.ts:partValidationWarnings]` evaluates per-part warnings against all five live React Query stage caches (`orders`, `main`, `call`, `booking`, `archive`) in strict precedence: `same-order-duplicate` -> `duplicate` (unless skipped by `shouldSkipDuplicateCheck`) -> `mismatch` (`checkDescriptionConflict`) -> fallback `asyncDuplicateWarnings`.
- `[useOrderValidation.ts:checkDuplicateForPart]` skips remote lookup and clears `asyncDuplicateWarnings[partId]` when `vin` is missing, `partNumber` is missing, or `vin.length < 6`.
- `[useOrderSubmit.ts:handleLocalSubmit]` blocks submission in `"beast"` mode unless `BeastModeSchema` passes, `hasValidationErrors` is false, and at least one part has both non-empty trimmed `partNumber` and `description`; in `"easy"` mode, it blocks on `same-order-duplicate`, fails closed if `checkHistoricalDuplicate` throws, and blocks on any detected cross-tab or historical VIN+part duplicate.
- `[useOrderSubmit.ts:handleLocalSubmit]` normalizes `formData.company` via `normalizeCompanyName` before calling `onSubmit`.

## Side Effects
- `[useOrderForm.ts:useOrderForm]` subscribes to and mutates Zustand store `currentEditVin` (`setCurrentEditVin` on edit open when `first.vin` is truthy; `clearCurrentEditVin` on close, unmount, and after `[useOrderSubmit.ts:handleLocalSubmit]` succeeds).
- `[useOrderValidation.ts:useOrderValidation]` subscribes to React Query caches via `useOrdersQuery` for `"orders"`, `"main"`, `"call"`, `"booking"`, and `"archive"`, reads Zustand `beastModeTriggers`, runs an 800ms debounced async duplicate check via `checkHistoricalDuplicate` when `formData.vin.length >= 6`, runs a 1-second `setInterval` countdown while `validationMode === "beast"`, and logs duplicate-check errors via `logger.error`.
- `[useOrderSubmit.ts:useOrderSubmit]` triggers `toast.error` notifications on validation/duplicate failures and executes async `checkHistoricalDuplicate` queries in draft mode.

## Verification
- Run: `pnpm test`
