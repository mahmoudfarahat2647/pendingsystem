# Order Sub-Repositories & Guards

## Overview
Decomposes order persistence into focused modules for paginated stage/duplicate queries, optimistic-concurrency row saves with reminder synchronization, compare-and-set stage transitions, freeze-reason guards, and zero-row conflict resolution.

## Interface
- `[orderFreezeGuards.ts:freezeReasonOf]` — Extracts a string `freezeReason` or returns `""`.
- `[orderFreezeGuards.ts:throwFreezeReasonRequired]` — Throws `ServiceError("FREEZE_REASON_REQUIRED", ...)`.
- `[orderFreezeGuards.ts:assertFreezeTransitionAllowed]` — Validates early (without DB reads) that declared transitions into `freeze` carry a non-empty `freezeReason`.
- `[orderQueryRepository.ts:createOrderQueryRepository]` — Factory returning `{ getRelatedVinParts, getOrders, fetchMappedOrders, fetchMappedOrdersByRepairSystem, getDashboardStats, checkHistoricalVinPartDuplicate, checkHistoricalDescriptionConflict }`.
- `[orderSaveRepository.ts:createOrderSaveRepository]` — Factory returning `{ saveOrder }`.
- `[orderStageTransitionRepository.ts:createOrderStageTransitionRepository]` — Factory returning `{ updateOrderStage, updateOrdersStage }`.
- `[orderWriteConflicts.ts:handleZeroRowMatch]` — Resolves 0-row conditional `UPDATE` results into `"return-null"`, `"throw"`, or `"retry"`.

## Invariants
- `[orderFreezeGuards.ts:assertFreezeTransitionAllowed]` — Any transition into `freeze` from another stage (or direct insert into `freeze` in `[orderSaveRepository.ts:createOrderSaveRepository]`) requires a non-whitespace `freezeReason`; both `[orderStageTransitionRepository.ts:createOrderStageTransitionRepository]` methods unconditionally reject `stage === "freeze"`.
- `[orderQueryRepository.ts:createOrderQueryRepository]` — Full-table/stage reads paginate in `SUPABASE_MAX_ROWS = 1000` windows ordered with a secondary `.order("id", { ascending: true })` tiebreak, fall back from `ORDERS_SELECT_WITH_ATTACHMENTS` to `ORDERS_SELECT_BASE` on missing attachment columns, and map rows via `mapSupabaseOrder` (`OrderMappingError` on failure).
- `[orderQueryRepository.ts:createOrderQueryRepository]` — `checkHistoricalVinPartDuplicate` returns `{ isDuplicate: false }` when `vin` is shorter than 6 trimmed characters or `partNumber` is empty, escapes LIKE metacharacters (`escapeLikePattern`), and rechecks exact uppercase equality client-side while ignoring `excludeIds`; `checkHistoricalDescriptionConflict` likewise rechecks uppercase part match and lowercase description mismatch while ignoring `currentRowId`.
- `[orderSaveRepository.ts:createOrderSaveRepository]` — `buildPayload` strips `id`, `stage`, `reminder`, `hasAttachment`, and attachment columns from `metadata` (retaining them in fallback metadata only when attachment columns are absent), clears `callGroupId` when leaving `call` (`shouldClearCallGroupOnStageChange`) or inserting outside `call`, syncs `metadata.parts[0]` when part fields change, and removes legacy `actionNote`/`noteContent` when `noteHistory` is explicitly provided.
- `[orderSaveRepository.ts:createOrderSaveRepository]` — Updates on existing UUID rows enforce optimistic concurrency via `updated_at` (and optional `expectedCurrentStage`) with up to `MAX_ATTEMPTS = 3` retries resolved by `[orderWriteConflicts.ts:handleZeroRowMatch]`; inserts with `idempotencyKey` upsert on `idempotency_key` (`ignoreDuplicates: true`) and re-query if conflict returns no row.
- `[orderSaveRepository.ts:createOrderSaveRepository]` — When `reminder !== undefined`, `remind_at` is built from local date/time parts before `.toISOString()`, the new reminder is inserted before deleting stale uncompleted reminders (`neq("id", newReminderId)`), and the saved order is re-fetched with `order_reminders`.
- `[orderStageTransitionRepository.ts:createOrderStageTransitionRepository]` — When `options.guardFrozenVins` is set, `updateOrdersStage` delegates to RPC `auto_move_orders_to_stage_if_unfrozen` and throws `ServiceError("AUTO_MOVE_FROZEN_VIN_BLOCKED")` on `blocked_vins`; bulk moves over `BATCH_SIZE = 50` chunk via `processBatch`, attempt CAS-guarded rollback (`.eq("stage", stage)`) to `previousStage` on error, and throw `ServiceError("BULK_STAGE_MOVE_CONFLICT")` on unmatched IDs.
- `[orderWriteConflicts.ts:handleZeroRowMatch]` — Deleted rows and non-freeze stage drifts return `{ action: "return-null" }`; drifts into or out of `freeze` throw `ROW_FROZEN_ELSEWHERE` or `STAGE_CHANGED_ELSEWHERE`; exhausted retry budgets throw `WRITE_CONFLICT`.

## Side Effects
- `[orderQueryRepository.ts:createOrderQueryRepository]` — Executes Supabase `SELECT` queries on `orders` (with `order_reminders`) and invokes RPC `get_order_stage_counts`.
- `[orderSaveRepository.ts:createOrderSaveRepository]` — Reads, inserts/upserts, and updates `orders`; inserts and deletes rows in `order_reminders`; calls `crypto.randomUUID()` when seeding `parts[0]`.
- `[orderStageTransitionRepository.ts:createOrderStageTransitionRepository]` — Updates `orders.stage`, invokes RPC `auto_move_orders_to_stage_if_unfrozen`, and logs warnings/errors via `logger`.
- `[orderWriteConflicts.ts:handleZeroRowMatch]` — Queries `orders` for current `(stage, metadata, updated_at)` and logs diagnostics via `logger`.

## Verification
- Run: `pnpm test`
