# app-settings

## Overview
Pure rules for the shared option lists in `app_settings` (models, repair systems, requesters).

## Interface
- `[optionList.ts:OPTION_LIST_KEYS]`, `[optionList.ts:OptionListKey]` - The editable lists.
- `[optionList.ts:OptionListEdit]` - One edit: which `list`, whether to `add` or `remove`, and the single `option`.
- `[optionList.ts:applyOptionListEdit]` - Applies an edit to a list without mutating it.

## Invariants
- `[optionList.ts:OptionListEdit]`: Carries the intent, never the resulting list, so an out-of-date browser cannot undo other users' edits.
- `[optionList.ts:applyOptionListEdit]`: Adding an existing option or removing a missing one changes nothing. `"ضمان"` is always present in `repairSystems`.

## Side Effects
- None.

## Verification
- Run: `pnpm test`
