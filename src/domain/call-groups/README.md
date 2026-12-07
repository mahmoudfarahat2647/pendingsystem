# call-groups

## Overview
Pure TypeScript domain rules for Call List customizable customer groups and AG Grid-compatible client-side row filtering (`src/domain/call-groups`). Defines group invariants, stage-transition group preservation rules, flat/grouped list projections, drag-drop target resolution, and column filter evaluation with zero React, AG Grid, Supabase, Zustand, or schema imports.

## Interface
- `[callGroups.ts:CallGroupAssignableRow]` - Minimal row contract (`id`, optional `callGroupId`).
- `[callGroups.ts:CALL_GROUP_COLORS]` - Allowed color token tuple (`red`, `orange`, `amber`, `green`, `teal`, `blue`, `indigo`, `purple`, `pink`, `slate`).
- `[callGroups.ts:CallGroupColor]` - Union of allowed group color tokens.
- `[callGroups.ts:CALL_GROUP_NAME_MAX]` - Maximum group name length (`40`).
- `[callGroups.ts:UNGROUPED_GROUP_KEY]` - Synthetic key for ungrouped rows (`"__ungrouped__"`).
- `[callGroups.ts:CALL_GROUP_ROW_ID_PREFIX]` - Row ID prefix (`"group:"`) for projected group headers.
- `[callGroups.ts:CallGroup]` - Call group domain entity shape.
- `[callGroups.ts:CallGroupReorderDirection]` - Reorder direction union (`"up" | "down"`).
- `[callGroups.ts:CallListGroupHeaderItem]` - Projected group header item (`kind: "group"`).
- `[callGroups.ts:CallListCustomerRowItem]` - Projected customer row item (`kind: "row"`).
- `[callGroups.ts:CallListProjectionItem]` - Discriminated union of header and row items.
- `[callGroups.ts:CallListProjectionResult]` - Projection output (`mode: "flat" | "grouped"`, `items`).
- `[callGroups.ts:ProjectCallListRowsParams]` - Parameter object for `projectCallListRows`.
- `[callGroups.ts:DisplayedGroupSlot]` - Visual slot descriptor for drag-and-drop target resolution.
- `[callGroups.ts:isCallGroupColor]` - Type guard for `CallGroupColor`.
- `[callGroups.ts:normalizeCallGroupName]` - Trims and lowercases a group name for comparison.
- `[callGroups.ts:hasDuplicateCallGroupName]` - Case-insensitive duplicate name check with optional `excludeId`.
- `[callGroups.ts:sortCallGroups]` - Non-mutating sort by `sortOrder`, then `createdAt`, then `id`.
- `[callGroups.ts:toCallGroupRowId]` - Formats `"group:<id>"` or `"group:__ungrouped__"`.
- `[callGroups.ts:resolveRowGroupId]` - Maps unknown/missing `callGroupId` to `null`.
- `[callGroups.ts:resolveRowGroupKey]` - Maps row `callGroupId` to valid group ID or `UNGROUPED_GROUP_KEY`.
- `[callGroups.ts:shouldClearCallGroupOnStageChange]` - Determines whether moving stages must clear `callGroupId`.
- `[callGroups.ts:projectCallListRows]` - Projects rows and groups into a flat or grouped ordered display list.
- `[callGroups.ts:countMatchingRowsByGroupKey]` - Aggregates row counts per resolved group key.
- `[callGroups.ts:resolveDropTargetGroupId]` - Resolves drop target group ID (or `null` for Ungrouped) from visual drop index.
- `[callListFilter.ts:filterRowsByAgFilterModel]` - Evaluates AG Grid simple/combined text and number column filter models against row objects.

## Invariants
- `[callGroups.ts]`: Zero imports from React, AG Grid, Supabase, Zustand, or Zod schemas; depends only on `[orderStage.ts:OrderStage]` type.
- `[callGroups.ts:hasDuplicateCallGroupName]`: Group name uniqueness is evaluated case-insensitively after trimming; blank normalized names never report duplicates.
- `[callGroups.ts:resolveRowGroupId]`, `[callGroups.ts:resolveRowGroupKey]`: Rows referencing missing or deleted group IDs (absent from `validGroupIds`) always fall back to `null` / `UNGROUPED_GROUP_KEY`.
- `[callGroups.ts:shouldClearCallGroupOnStageChange]`: `callGroupId` is preserved (`false`) only for same-stage transitions, paired `"call" <-> "freeze"` transitions, or undefined `fromStage` entering `"call"`; all other stage transitions clear it (`true`).
- `[callGroups.ts:projectCallListRows]`: Returns `mode: "flat"` (no headers) when `groups.length === 0`; returns `mode: "grouped"` when >= 1 group exists, keeping all custom groups visible in `sortOrder` even when empty, emitting the Ungrouped header at the bottom (`sortOrder: Number.MAX_SAFE_INTEGER`) only when ungrouped rows exist, and omitting child rows for collapsed groups while preserving header counts.
- `[callGroups.ts:resolveDropTargetGroupId]`: Returns `undefined` when `displayedItems` is empty; negative `overIndex` clamps to the last displayed item and positive indices clamp to `displayedItems.length - 1`.
- `[callListFilter.ts:filterRowsByAgFilterModel]`: Multiple active column filters combine with logical `AND`; within a column, combined `conditions` or `condition1`/`condition2` honor `"AND"`/`"OR"`; number `inRange` checks strict inequality `target < cellNumber < to` when `filterTo` is finite.

## Side Effects
- None (pure domain projections and filtering; no external state mutations or I/O).

## Verification
- Run: `pnpm test`
