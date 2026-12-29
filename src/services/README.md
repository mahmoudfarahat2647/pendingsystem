# Services

## Overview
Provides the application's data-access and integration layer for orders, settings, mobile intake, warranty maintenance, storage metrics, backups, password resets, quick templates, release follow-ups, call groups, notifications, reports, and todos. Separates browser-facing service wrappers from server-only repositories and Supabase/external-API adapters.

## Interface
- `[appSettingsRepository.ts:updateAppSettings]` — Applies one `OptionListEdit` to singleton row `id = 1` in `app_settings` via `createServiceClient()`.
- `[appSettingsRepository.ts:OptionListFullError]` — Thrown when an addition would exceed `MAX_OPTIONS_PER_LIST`.
- `[appSettingsService.ts:AppSettings]` — Interface `{ models, repairSystems, requesters }`.
- `[appSettingsService.ts:appSettingsService]` — Browser service `{ fetchAppSettings, updateAppSettings }` reading `app_settings` and patching `/api/app-settings`.
- `[backupService.ts:triggerGithubBackup]` — Dispatches the `backup-reports.yml` GitHub Actions workflow on `main`.
- `[mobileOrderService.ts:CreateOrdersResult]` — Result shape `{ inserted, errors }`.
- `[mobileOrderService.ts:mobileOrderService]` — Service `{ createOrders }` submitting bulk mobile order rows via `insert_orders_bulk`.
- `[orderMapper.ts:mapSupabaseOrder]` — Maps and Zod-validates a raw Supabase `orders` row into `PendingRow`.
- `[orderRepository.ts:createOrderRepository]` — Factory composing stage transitions, save repository, UUID-guarded `deleteOrder`/`deleteOrders`, and `mapSupabaseOrder`.
- `[orderRepositorySelects.ts:ORDERS_SELECT_BASE]` — Base `orders` select projection with `order_reminders (*)`.
- `[orderRepositorySelects.ts:ORDERS_SELECT_WITH_ATTACHMENTS]` — Extended `orders` select projection including `attachment_link`, `attachment_file_path`, and `attachment_file_paths`.
- `[orderService.ts:orderService]` — Default singleton combining `createOrderRepository(supabaseDefault)` and `createOrderQueryRepository(supabaseDefault)` (plus re-exports `createOrderQueryRepository`, `mapSupabaseOrder`, `createOrderRepository`, `handleSupabaseError`, `isMissingAttachmentColumnError`, `ServiceError`).
- `[orderServiceErrors.ts:ServiceError]` — Typed service error carrying `code`, `message`, and optional `details`.
- `[orderServiceErrors.ts:isMissingAttachmentColumnError]` — Detects PostgREST schema-cache errors for `attachment_link` or `attachment_file_path`.
- `[orderServiceErrors.ts:handleSupabaseError]` — Throws a `ServiceError` from a `PostgrestError`.
- `[passwordResetService.ts:checkAndApplyRateLimit]` — Checks IP rate limits via RPC `check_rate_limit` (`p_max_requests: 3`).
- `[passwordResetService.ts:sendPasswordResetIfUserExists]` — Looks up `auth_users` by username and triggers Better Auth password-reset email dispatch.
- `[quickTemplatesRepository.ts:TemplateCategory]` — Union `"note" | "reminder" | "reason"`.
- `[quickTemplatesRepository.ts:getTemplates]` — Lists `quick_templates` filtered by `category` and optional `stage`.
- `[quickTemplatesRepository.ts:addTemplate]` — Inserts a `quick_templates` row via `createServiceClient()`.
- `[quickTemplatesRepository.ts:deleteTemplate]` — Deletes a `quick_templates` row scoped by `id`, `category`, and `stage`.
- `[quickTemplatesService.ts:TemplateCategory]` — Union `"note" | "reminder" | "reason"`.
- `[quickTemplatesService.ts:QuickTemplate]` — Camel-cased template record interface.
- `[quickTemplatesService.ts:quickTemplatesService]` — Browser client `{ list, add, remove }` for `/api/quick-templates`.
- `[releaseFollowUpRepository.ts:createReleaseFollowUpRepository]` — Factory returning `{ list, upsert, clear }` for `release_follow_ups`.
- `[releaseFollowUpRepository.ts:releaseFollowUpRepository]` — Default `createReleaseFollowUpRepository()` instance.
- `[releaseFollowUpService.ts:releaseFollowUpService]` — Default `createReleaseFollowUpRepository(supabaseDefault)` instance (re-exporting `ReleaseFollowUp` and `createReleaseFollowUpRepository`).
- `[storageStatsService.ts:getStorageStats]` — Queries DB and storage usage RPCs with timeouts and returns `StorageStatsResponse`.
- `[warrantyMaintenanceService.ts:findExpiredWarrantyRows]` — Filters `PendingRow[]` for expired warranties excluding protected rebooks.
- `[warrantyMaintenanceService.ts:warrantyMaintenanceService]` — Service `{ archiveExpiredWarranties }` archiving expired warranty rows across active stages.
- Subdirectories:
  - [call-groups](./call-groups/README.md) — Server repository and browser client for Call List customer groups.
  - [notifications](./notifications/README.md) — Server candidate query repository and browser fetch/mapping service for due notifications.
  - [order](./order/README.md) — Order query, save, stage-transition, freeze-guard, and write-conflict sub-repositories.
  - [reports](./reports/README.md) — Server repository and browser client for backup report settings and manual backup triggers.
  - [todos](./todos/README.md) — Server repository and browser client for operational todo items.

## Invariants
- `[appSettingsRepository.ts:updateAppSettings]` — Applies the edit to the currently stored list, never to a client-supplied one, and writes with compare-and-set on `updated_at` (up to 5 attempts), so concurrent edits by other users are kept.
- `[backupService.ts:triggerGithubBackup]` — Throws a 500 `SERVER_ERROR` if `GITHUB_PAT` is missing and maps GitHub 404/403/other error statuses to typed errors (`NOT_FOUND`, `FORBIDDEN`, `EXTERNAL_SERVICE_ERROR`).
- `[mobileOrderService.ts:mobileOrderService]` — Inserts at least one row (a blank part when `parts` is empty) in stage `"orders"` with `sourceType: "mobile"`, `requester: "mobile"`, and `status: "Pending"`, treating missing `insert_orders_bulk` result rows as errors.
- `[orderMapper.ts:mapSupabaseOrder]` — Selects the first uncompleted reminder in `order_reminders` (reconstructing local `date`/`time`), auto-migrates legacy `attachment_file_path` into `attachmentFilePaths`, derives `cntrRdgProvided` for ambiguous zeros, and throws `OrderMappingError` if `PersistedOrderRowSchema.safeParse` fails.
- `[orderRepository.ts:createOrderRepository]` — `deleteOrder` and `deleteOrders` ignore non-UUID identifiers (`isUuid`) instead of issuing invalid UUID queries.
- `[passwordResetService.ts:sendPasswordResetIfUserExists]` — Silently returns when no `auth_users` row matches `username` and catches email dispatch failures to avoid leaking account existence.
- `[quickTemplatesRepository.ts:getTemplates]`, `[quickTemplatesRepository.ts:addTemplate]`, `[quickTemplatesRepository.ts:deleteTemplate]` — Scope queries strictly by `(category, stage)` (matching `stage IS NULL` when `stage` is omitted) and tag duplicate `23505` inserts on `addTemplate`.
- `[releaseFollowUpRepository.ts:createReleaseFollowUpRepository]` — `list()` validates every row via `ReleaseFollowUpSchema.safeParse` (`RELEASE_FOLLOW_UP_INVALID`), `upsert()` rejects blank normalized VINs (`RELEASE_FOLLOW_UP_BLANK_VIN`) and coerces non-UUID `referenceRowId` values to `null`, and `clear()` skips empty VIN lists.
- `[storageStatsService.ts:getStorageStats]` — Wraps both RPCs in `SUPABASE_REQUEST_TIMEOUT_MS` timeouts via `Promise.allSettled`, setting `combinedUsedBytes` and `dataComplete` only when both DB and storage metrics succeed.
- `[warrantyMaintenanceService.ts:warrantyMaintenanceService]` — Queries only `ACTIVE_STAGES` (`orders`, `main`, `call`, `booking`) for `WARRANTY_REPAIR_SYSTEM`, skips `archive`, `freeze`, and protected rebooks before saving, and archives via `orderService.saveOrder` with `expectedCurrentStage` CAS guards and reason `"انتهاء فترة الضمان"`.

## Side Effects
- `[appSettingsRepository.ts:updateAppSettings]`, `[quickTemplatesRepository.ts:getTemplates]`, `[quickTemplatesRepository.ts:addTemplate]`, `[quickTemplatesRepository.ts:deleteTemplate]`, `[passwordResetService.ts:checkAndApplyRateLimit]` — Use `createServiceClient()` to read/write `app_settings`, `quick_templates`, and RPCs `check_rate_limit` / `prune_rate_limits` (1% lazy cleanup probability).
- `[appSettingsService.ts:appSettingsService]`, `[orderService.ts:orderService]`, `[releaseFollowUpService.ts:releaseFollowUpService]` — Read/write Supabase tables (`app_settings`, `orders`, `order_reminders`, `release_follow_ups`) via the standard Supabase client and issue browser `fetch` calls (`/api/app-settings`).
- `[quickTemplatesService.ts:quickTemplatesService]` — Issues browser `fetch` requests to `/api/quick-templates`.
- `[backupService.ts:triggerGithubBackup]` — Sends HTTP `POST` to `api.github.com` workflow dispatch endpoint and logs configuration/API warnings and errors via `logger`.
- `[mobileOrderService.ts:mobileOrderService]` — Invokes Supabase RPC `insert_orders_bulk` and generates UUIDs with `crypto.randomUUID()`.
- `[passwordResetService.ts:sendPasswordResetIfUserExists]` — Queries `auth_users` via `pool.query`, calls `auth.api.requestPasswordReset`, and logs dispatch errors via `logger.error`.
- `[storageStatsService.ts:getStorageStats]` — Invokes Supabase RPCs `get_database_size_bytes` and `get_storage_size_bytes` and logs failures via `logger.error`.
- `[warrantyMaintenanceService.ts:warrantyMaintenanceService]` — Persists archive transitions through `orderService.saveOrder` and logs counts/warnings via `logger`.

## Verification
- Run: `pnpm test`
