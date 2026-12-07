# hooks

## Overview
Form hook layer providing core order form state initialization, derived flags, VIN-based model auto-detection, and the public `useOrderForm` entrypoint for the order form modal.

## Interface
- `[useOrderForm.ts:useOrderForm]` — Public facade re-exporting `useOrderForm` from `./useOrderForm/index`.
- `[useOrderFormState.ts:useOrderFormState]` — Manages `formData` (`FormData` initialized via `buildEmptyFormData()`), `setFormData`, `isMultiSelection`, and `isHighMileage`.
- Subdirectories:
  - [useOrderForm](./useOrderForm/README.md) — Modular sub-hooks and utilities (`useOrderForm`, `useOrderParts`, `useOrderValidation`, `useOrderSubmit`, `orderFormUtils`).

## Invariants
- `[useOrderFormState.ts:useOrderFormState]` defines `isMultiSelection` strictly as `selectedRows.length > 1` and `isHighMileage` as `normalizeMileageAsNumber(formData.cntrRdg) >= 100000`.
- `[useOrderFormState.ts:useOrderFormState]` only auto-fills `formData.model` from `detectModelFromVin(formData.vin)` when `formData.vin.length >= 6` and `formData.model` is currently empty (never overwrites an existing model value).

## Side Effects
- `[useOrderFormState.ts:useOrderFormState]` runs a React `useEffect` whenever `formData.vin` or `formData.model` changes to update `formData.model` upon VIN detection.
- Delegates store, React Query, timer, toast, and async duplicate-check side effects to [useOrderForm](./useOrderForm/README.md).

## Verification
- Run: `pnpm test`
