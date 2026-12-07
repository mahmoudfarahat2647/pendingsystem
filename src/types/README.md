# Types

## Overview
Shared TypeScript domain and application contracts (`index.ts`) plus ambient JSX intrinsic element declarations for the `l-mirage` loader custom element (`ldrs.d.ts`).

## Interface
- `[index.ts:PartEntry]`, `[index.ts:PendingRow]` — Re-exported from `@/schemas/order.schema`.
- `[index.ts:ReleaseAuthorization]` — Warranty release-gate authorization (`vins`, `fingerprint`, `grantedAt`) attached to `*` → `call` draft commands.
- `[index.ts:OrderStage]` — Union of operational stage keys (`"orders" | "main" | "call" | "booking" | "archive" | "freeze"`).
- `[index.ts:DuplicateCheckResult]`, `[index.ts:DescriptionConflictResult]` — Validation lookup result shapes for duplicate VIN/part and description conflicts.
- `[index.ts:OrderStageCounts]` — Per-stage row counts plus `callUniqueVehicles`.
- `[index.ts:AppNotification]` — Notification record supporting static text and i18n `TranslationKey`/`TranslationParams`, `managedKey` deduplication, and optional `cntrRdgLevel`.
- `[index.ts:StickyNote]`, `[index.ts:PartStatusDef]`, `[index.ts:BookingStatus]`, `[index.ts:PartStatus]` — Sticky-note and status definition types.
- `[index.ts:StorageStatsResponse]`, `[index.ts:ReportSettings]` — API response and report-settings shapes.
- `[index.ts:PatchRowCommand]` — Draft-session command interface for single-row edits/stage moves.
- `[ldrs.d.ts:l-mirage]` — Module augmentations for `"react"`, `"react/jsx-runtime"`, and `"react/jsx-dev-runtime"` declaring `<l-mirage>` JSX intrinsic element props.

## Invariants
- `[index.ts:ReleaseAuthorization]` Defined in `src/types/index.ts` rather than `domain/order/releaseGate.ts` so `domain/` maintains a one-way dependency on `types/`.
- `[index.ts:AppNotification]` Constrains `titleKey` and `descriptionKey` to `TranslationKey` and `params` to `TranslationParams` from `@/i18n/dictionaries/en`.
- `[ldrs.d.ts:l-mirage]` Declares `"l-mirage"` consistently across classic and automatic React JSX runtimes.

## Side Effects
- None.

## Verification
- Run: `pnpm test`
