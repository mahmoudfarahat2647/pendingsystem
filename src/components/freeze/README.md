# freeze

## Overview
UI components for the Freeze stage (`src/app/(app)/freeze`), providing the stage grid toolbar and the confirmation dialog used to unfreeze selected rows back to an active `OrderStage`.

## Interface
- `[FreezeToolbar.tsx:FreezeToolbarProps]` — Props interface for `FreezeToolbar` (`selectedRows`, `rowData`, `onExtract`, `onFilterToggle`, `onSelectAllByVin`, `isSelectAllByVinDisabled`, `onMoveTo`, `onDelete`, `gridApi`).
- `[FreezeToolbar.tsx:FreezeToolbar]` — Client toolbar component wired to `useColumnLayoutTracker("freeze")` and `useCopyForEmailRows`.
- `[UnfreezeMoveDialog.tsx:UNFREEZE_DESTINATIONS]` — Filtered `OrderStage[]` list excluding `"freeze"` (`ORDER_STAGE_VALUES.filter((stage) => stage !== "freeze")`).
- `[UnfreezeMoveDialog.tsx:UnfreezeOrigin]` — Discriminated union (`"single" | "mixed" | "partial" | "none"`) describing selected rows' pre-freeze origin stages.
- `[UnfreezeMoveDialog.tsx:UnfreezeMoveDialogProps]` — Props interface for `UnfreezeMoveDialog`.
- `[UnfreezeMoveDialog.tsx:UnfreezeMoveDialog]` — Localized modal dialog allowing the user to confirm or change the destination `OrderStage` when unfreezing rows.

## Invariants
- `[FreezeToolbar.tsx:FreezeToolbar]` — Tracks column layout under `"freeze"` (`useColumnLayoutTracker("freeze")`) and disables the `Move to… (unfreeze)` action when `selectedRows.length === 0 || !onMoveTo`; `Delete` is disabled when `selectedRows.length === 0`.
- `[UnfreezeMoveDialog.tsx:UNFREEZE_DESTINATIONS]` — Guarantees `"freeze"` is never offered as an unfreeze target stage.
- `[UnfreezeMoveDialog.tsx:UnfreezeMoveDialog]` — Resets local `destination` state to `initialStage` whenever `open` becomes `true` or `initialStage` changes while `open` is `true`.

## Side Effects
- `[FreezeToolbar.tsx:FreezeToolbar]` — Invokes caller action callbacks (`onExtract`, `onFilterToggle`, `onSelectAllByVin`, `onMoveTo`, `onDelete`) and layout persistence handlers (`saveLayout`, `saveAsDefault`, `resetLayout`).
- `[UnfreezeMoveDialog.tsx:UnfreezeMoveDialog]` — Invokes `onOpenChange`, `onCancel`, and `onConfirm(destination)` callbacks on user interaction.

## Verification
- Run: `pnpm test`
