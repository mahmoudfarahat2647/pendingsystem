# call-list

## Overview
UI components, AG Grid adapters, and theme tokens for the Call List stage (`src/app/(app)/call-list`), supporting customizable customer groups, inline collapsible group headers, row-to-group drag-and-drop and dropdown moves, repair-system filtering, and Call List stage transfers.

## Interface
- `[AddGroupPopover.tsx:AddGroupPopover]` — Popover form (`CreateCallGroupSchema`) to create a customer group with name and color selection.
- `[CallGroupColorPicker.tsx:CallGroupColorPicker]` — Accessible radio-group swatch selector over `CALL_GROUP_COLORS`.
- `[CallGroupEditDialog.tsx:CallGroupEditMode]` — Dialog mode union (`"rename" | "color"`).
- `[CallGroupEditDialog.tsx:CallGroupEditDialog]` — Modal dialog (`CreateCallGroupSchema`) to rename or recolor an existing `CallGroup`.
- `[callGroupFormUtils.ts:resolveCallGroupNameError]` — Maps form error messages (`"required"`, `"40"`) to localized `TranslationKey` strings.
- `[callGroupGridAdapter.ts:CALL_GROUP_HEADER_FILTER_SENTINEL]` — Sentinel string used by `filterValueGetter` and `textMatcher` to keep group headers visible through column text filters.
- `[callGroupGridAdapter.ts:CallGroupHeaderGridRow]` — Discriminated AG Grid row representation (`__callGroupHeader: true`) for group headers.
- `[callGroupGridAdapter.ts:CallListGridRow]` — Union of `PendingRow | CallGroupHeaderGridRow`.
- `[callGroupGridAdapter.ts:isCallGroupHeaderRow]` — Type guard checking `__callGroupHeader === true`.
- `[callGroupGridAdapter.ts:toCallListGridRows]` — Converts `CallListProjectionResult<PendingRow>` into flat `CallListGridRow[]`.
- `[callGroupGridAdapter.ts:createCallListPostSortRows]` — Returns an AG Grid `postSortRows` callback pinning headers above their sorted customer rows.
- `[callGroupGridAdapter.ts:EnhanceCallListColumnsOptions]` — Options interface for `enhanceCallListColumnsForGroups`.
- `[callGroupGridAdapter.ts:enhanceCallListColumnsForGroups]` — Wraps `ColDef<PendingRow>[]` to pass group headers through text/number filters and configure `rowDrag` on `customerName`.
- `[callGroupGridAdapter.ts:resolveGridDropTargetGroupId]` — Resolves the target `groupId` (`string | null | undefined`) for a grid drop index or `overData` row.
- `[callGroupGridAdapter.ts:exportCallListCsvWithoutGroups]` — Exports AG Grid CSV while omitting group header rows.
- `[CallGroupHeaderRenderer.tsx:CallGroupHeaderRendererExtraParams]` — Extra AG Grid cell renderer callback/state params.
- `[CallGroupHeaderRenderer.tsx:CallGroupHeaderContextValue]` — Context shape for group header callbacks, drag-over key, and lock flag.
- `[CallGroupHeaderRenderer.tsx:CallGroupHeaderProvider]` — React context provider for `CallGroupHeaderRenderer`.
- `[CallGroupHeaderRenderer.tsx:CallGroupHeaderRendererParams]` — Combined `ICellRendererParams<CallListGridRow> & CallGroupHeaderRendererExtraParams`.
- `[CallGroupHeaderRenderer.tsx:CallGroupHeaderRenderer]` — Memoized AG Grid cell renderer for collapsible group headers and group action menus.
- `[callGroupTheme.ts:CallGroupColorStyle]` — Tailwind token bundle interface for a group color.
- `[callGroupTheme.ts:CALL_GROUP_COLOR_STYLES]` — Complete static Tailwind class map for each `CallGroupColor`.
- `[callGroupTheme.ts:getCallGroupColorStyle]` — Lookup helper falling back to `CALL_GROUP_COLOR_STYLES.slate`.
- `[CallListToolbar.tsx:CallListToolbarProps]` — Props interface for `CallListToolbar`.
- `[CallListToolbar.tsx:CallListToolbar]` — Call List stage toolbar combining group actions, repair-system filter, stage transfers, status updates, VIN selection, and layout controls.
- `[MoveToGroupDropdown.tsx:MoveToGroupDropdown]` — Dropdown menu to move selected rows to a sorted custom group or Ungrouped (`null`).

## Invariants
- `[AddGroupPopover.tsx:AddGroupPopover]` — Blocks duplicate names client-side via `hasDuplicateCallGroupName(existingGroups, values.name)`, maps HTTP 409 `CallGroupApiError` to the `"name"` field error, and resets to `{ name: "", color: CALL_GROUP_COLORS[5] }` when closed.
- `[CallGroupEditDialog.tsx:CallGroupEditDialog]` — Excludes `group.id` from duplicate checks and skips `onSaveGroup` when neither trimmed `name` nor `color` changed (`Object.keys(patch).length === 0`).
- `[callGroupGridAdapter.ts:createCallListPostSortRows]` — Preserves AG Grid's sorted order of customer rows within each group while keeping headers pinned above their rows in `sortCallGroups` order with `UNGROUPED_GROUP_KEY` last.
- `[callGroupGridAdapter.ts:enhanceCallListColumnsForGroups]` — Keeps header rows visible through text filters (via `CALL_GROUP_HEADER_FILTER_SENTINEL`) and `agNumberColumnFilter` blank/non-blank predicates, and restricts `rowDrag` to non-header `customerName` cells when `hasCustomGroups && canDragRows`.
- `[callGroupGridAdapter.ts:exportCallListCsvWithoutGroups]` — Excludes every row where `isCallGroupHeaderRow(params.node?.data)` is true.
- `[CallGroupHeaderRenderer.tsx:CallGroupHeaderRenderer]` — Returns `null` if `params.data` is missing or not a group header row, and hides the actions menu when `headerData.isUngrouped` is true or `groupId` is null.
- `[MoveToGroupDropdown.tsx:MoveToGroupDropdown]` — Disables the dropdown trigger when `selectedCount === 0 || !canEditRows || sortedGroups.length === 0`.
- `[CallListToolbar.tsx:CallListToolbar]` — Tracks column layout under `"call-list"` (`useColumnLayoutTracker("call-list")`) and disables row-level actions when `selectedRows.length === 0`.

## Side Effects
- `[AddGroupPopover.tsx:AddGroupPopover]` — Calls async `onCreateGroup(values)` and triggers `sonner` `toast.success` / `toast.error` notifications.
- `[CallGroupEditDialog.tsx:CallGroupEditDialog]` — Calls async `onSaveGroup(group.id, patch)` and triggers `sonner` `toast.success` / `toast.error` notifications.
- `[callGroupGridAdapter.ts:createCallListPostSortRows]` — Mutates `params.nodes` in place via `params.nodes.splice(...)`.
- `[callGroupGridAdapter.ts:exportCallListCsvWithoutGroups]` — Invokes `gridApi.exportDataAsCsv(...)` to trigger a CSV download.
- `[CallGroupHeaderRenderer.tsx:CallGroupHeaderRenderer]` — Stops event propagation on header/menu clicks and invokes collapse, rename, recolor, reorder, or delete callbacks.
- `[CallListToolbar.tsx:CallListToolbar]` — Invokes caller action/filter/group callbacks and layout persistence handlers from `useColumnLayoutTracker("call-list")`.

## Verification
- Run: `pnpm test`
