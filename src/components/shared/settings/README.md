# Settings Tabs

## Overview
Contains the tab panels rendered inside `SettingsModal` for managing part statuses, appearance theme, editing/move permissions, and UI language.

## Interface
- `[PartStatusTab.tsx:PartStatusTab]`: Lock-gated tab (`{ isLocked: boolean }`) managing `partStatuses` via `StatusManagementSection` with cross-stage usage counts.
- `[StatusManagementSection.tsx:StatusManagementSection]`: Reusable CRUD UI for `PartStatusDef[]` providing add, inline edit, `ColorPicker`, usage count badges, and guarded deletion.
- `[PermissionTab.tsx:PermissionTab]`: Lock-gated tab (`{ isLocked: boolean }`) exposing switches for `gridEditPermission` and `moveToMainPermission`.
- `[ThemeTab.tsx:ThemeTab]`: Theme selector tab toggling between `"white"` and `"dark"` via `ThemeToggle`.
- `[LanguageTab.tsx:LanguageTab]`: Language selector radiogroup (`en`, `ar`) rendering native language names (`English`, `العربية`) with localized descriptions.

## Invariants
- `[LanguageTab.tsx:LanguageTab]` & `[ThemeTab.tsx:ThemeTab]`: Intentionally accept no `isLocked` prop so language and theme remain configurable while Settings is locked.
- `[StatusManagementSection.tsx:StatusManagementSection]`: When `lockColors` is true, built-in IDs in `LOCKED_BUILT_IN_IDS` (`no_stats`, `hold`, `reserve`, `branch`, `arrive`) omit edit/delete actions and hide the color picker while editing; any status with `checkUsage(status.label) > 0` disables deletion.
- `[PartStatusTab.tsx:PartStatusTab]`: Enables `lockColors` and checks `row.status === label` across `main`, `orders`, `call`, `archive`, and `booking` queries.
- `[PermissionTab.tsx:PermissionTab]`: Disables both permission switches whenever `isLocked` is true.

## Side Effects
- `[PartStatusTab.tsx:PartStatusTab]`: Queries `useOrdersQuery` for `main`, `orders`, `call`, `archive`, and `booking`; mutates `addPartStatusDef`, `updatePartStatusDef`, and `removePartStatusDef` in `useAppStore`.
- `[PermissionTab.tsx:PermissionTab]`: Mutates `setGridEditPermission` and `setMoveToMainPermission` in `useAppStore`.
- `[LanguageTab.tsx:LanguageTab]`: Mutates `setLanguage` in `useAppStore`.
- `[ThemeTab.tsx:ThemeTab]`: Updates active theme via `useTheme().setTheme`.

## Verification
- Run: `pnpm test`
