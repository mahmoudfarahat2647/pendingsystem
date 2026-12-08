# Lib

## Overview
Core application infrastructure, configuration, database/auth clients, React Query helpers, order stage transition builders, export/attachment helpers, and UI/grid utilities shared across `pendingsystem`.

## Interface
- **Environment, Constants & Errors**
  - `[env.ts:env]` — `@t3-oss/env-nextjs` + Zod schema validating client and server environment variables (honors `SKIP_ENV_VALIDATION`).
  - `[constants.ts:ORDER_STAGES]`, `[constants.ts:SEARCH_DEBOUNCE_MS]`, `[constants.ts:AUTO_MOVE_DEBOUNCE_MS]`, `[constants.ts:DRAFT_RECOVERY_MAX_AGE_MS]`, `[constants.ts:DATABASE_CONNECTION_TIMEOUT_MS]`, `[constants.ts:DATABASE_QUERY_TIMEOUT_MS]`, `[constants.ts:DATABASE_IDLE_TIMEOUT_MS]`, `[constants.ts:DATABASE_POOL_MAX]`, `[constants.ts:SUPABASE_REQUEST_TIMEOUT_MS]`, `[constants.ts:ERROR_MESSAGE_TRUNCATE_LENGTH]` — Centralized stage order (`"orders"`, `"main"`, `"call"`, `"booking"`, `"archive"`, `"freeze"`), timing, pool, and truncation constants.
  - `[errors.ts:OrderMappingError]`, `[errors.ts:FreezeReasonRequiredError]` — Custom error classes for mapping failures and freeze-reason enforcement.
  - `[storage-limits.ts:DB_LIMIT_BYTES]`, `[storage-limits.ts:STORAGE_LIMIT_BYTES]`, `[storage-limits.ts:COMBINED_LIMIT_BYTES]`, `[storage-limits.ts:formatBytesToMB]`, `[storage-limits.ts:usagePercent]` — Supabase free-tier quota constants (`500` MB DB, `1` GB storage) and usage formatting helpers.
- **Database, Supabase, Auth & Email Clients**
  - `[postgres.ts:pool]` — Bounded `pg.Pool` configured from `DATABASE_URL` (or `PGHOST`/`PGPORT`/`PGDATABASE`/`PGUSER`/`PGPASSWORD` fallback) with SSL and `constants.ts` timeouts.
  - `[supabase.ts:supabase]` — Shared anon Supabase client delegating to `getSupabaseBrowserClient()` in browser contexts and creating a non-persisted server client otherwise.
  - `[supabase-browser.ts:getSupabaseBrowserClient]` — Browser-only singleton anon Supabase client.
  - `[supabase-admin.ts:createServiceClient]` — Server-only Supabase service-role client factory (bypasses RLS; accepts optional `fetch`).
  - `[auth.ts:auth]` — Better Auth server instance using Kysely + `CamelCasePlugin` + `pool`, `username()` plugin, disabled `/sign-up/email`, and 8-hour sessions across `auth_users`, `auth_sessions`, `auth_accounts`, and `auth_verifications`.
  - `[auth-client.ts:authClient]` — Better Auth React client with `usernameClient()`.
  - `[auth-session.ts:getServerSession]` — Server helper calling `auth.api.getSession({ headers: await headers() })`.
  - `[authTrustedOrigins.ts:buildTrustedOrigins]` — Builds deduplicated `https://` origin URLs from `VERCEL_URL`, `VERCEL_BRANCH_URL`, and `VERCEL_PROJECT_PRODUCTION_URL`.
  - `[resend.ts:getResend]`, `[auth-email.ts:sendResetEmail]` — Lazy `Resend` client singleton and password-reset email sender.
- **API, Logging & Batching**
  - `[apiResponse.ts:ApiSuccessResponse]`, `[apiResponse.ts:ApiErrorResponse]`, `[apiResponse.ts:ApiResponse]`, `[apiResponse.ts:successResponse]`, `[apiResponse.ts:errorResponse]` — Standardized `NextResponse` JSON response helpers.
  - `[getClientIp.ts:getClientIp]` — Extracts client IP from `x-real-ip` or the last hop of `x-forwarded-for` (falls back to `"unknown"`).
  - `[logger.ts:logger]`, `[logger.ts:Logger]`, `[logger.ts:LogLevel]`, `[logger.ts:LogContext]` — Context-bindable logger (`child` / `withContext`) emitting structured JSON in production (`NODE_ENV === "production"`), suppressing `debug` in production, and safely serializing `Error`, `BigInt`, `Date`, `Map`, `Set`, and circular references.
  - `[batchUtils.ts:processBatch]` — Sequential chunked async batch processor.
- **Order Stage Transitions & Payload Builders**
  - `[orderStage.ts:STAGE_ALIASES]`, `[orderStage.ts:ORDER_STAGE_TAB_INFO]`, `[orderStage.ts:normalizeOrderStage]`, `[orderStage.ts:resolveOrderStage]` — Stage alias normalization, UI tab/path metadata, and strict resolution throwing `InvalidOrderStageError`.
  - `[archivePayloadBuilder.ts:buildArchivePayload]` — Canonical archive update builder setting `stage: "archive"`, `status: "Archived"`, `archiveReason`, `archivedAt`, tagged `noteHistory`, and clearing `rebookedFromArchive` and `callGroupId`.
  - `[freezePayloadBuilder.ts:assertFreezeReason]`, `[freezePayloadBuilder.ts:buildFreezePayload]` — Guard throwing `FreezeReasonRequiredError` on empty/whitespace reasons and canonical freeze update builder preserving `status`.
  - `[orderStageTransitions.ts:buildSendToArchiveCommands]`, `[orderStageTransitions.ts:buildSendToFreezeCommands]`, `[orderStageTransitions.ts:buildReorderUpdates]`, `[orderStageTransitions.ts:buildReorderCommands]`, `[orderStageTransitions.ts:buildBookingCommands]`, `[orderStageTransitions.ts:buildUnfreezeCommands]`, `[orderStageTransitions.ts:MOVE_TO_MAIN_SOURCE_STAGES]`, `[orderStageTransitions.ts:getMoveToMainSourceStage]`, `[orderStageTransitions.ts:buildMoveToMainUpdates]`, `[orderStageTransitions.ts:buildMoveToMainCommands]`, `[orderStageTransitions.ts:buildRebookingCommands]` — `PatchRowCommand` and update-payload builders for archive, freeze, reorder, booking, unfreeze, move-to-main, and rebooking workflows.
- **React Query, Attachments & Exports**
  - `[queryClient.ts:createAppQueryClient]`, `[queryClient.ts:getOrdersQueryKey]`, `[queryClient.ts:RELATED_VIN_PARTS_QUERY_KEY]`, `[queryClient.ts:DASHBOARD_STATS_QUERY_KEY]`, `[queryClient.ts:NOTIFICATION_CANDIDATES_QUERY_KEY]`, `[queryClient.ts:RELEASE_FOLLOW_UPS_QUERY_KEY]`, `[queryClient.ts:TODOS_QUERY_KEY]`, `[queryClient.ts:CALL_GROUPS_QUERY_KEY]`, `[queryClient.ts:DELETED_BOOKING_HISTORY_QUERY_KEY]` — Query key constants/factories and per-provider `QueryClient` factory (`staleTime` 5 min, `gcTime` 10 min, `retry: 1`).
  - `[queryCacheHelpers.ts:OrdersCacheSnapshot]`, `[queryCacheHelpers.ts:BulkStageContext]`, `[queryCacheHelpers.ts:DeleteContext]`, `[queryCacheHelpers.ts:getErrorMessage]`, `[queryCacheHelpers.ts:getMovedRowsById]`, `[queryCacheHelpers.ts:restoreOrdersCache]` — Optimistic stage-move cache helpers, cache snapshot restoration, and truncated error extraction.
  - `[attachment.ts:isSupportedAttachmentFile]`, `[attachment.ts:isValidFileSize]`, `[attachment.ts:detectAttachmentKind]`, `[attachment.ts:sanitizeAttachmentLink]`, `[attachment.ts:buildStorageObjectPath]`, `[attachment.ts:getAttachmentsBucket]`, `[attachment.ts:hasAttachment]`, `[attachment.ts:isAtAttachmentLimit]` — Attachment validation (JPEG/PNG/PDF, 5 MB limit, max 5 files), link sanitization, and `orders/<orderId>/<sanitizedName>` path builder.
  - `[attachment-browser.ts:getPublicUrl]`, `[attachment-browser.ts:deleteFromStorage]`, `[attachment-browser.ts:uploadToStorage]` — Browser Supabase Storage upload, removal, and public URL resolution.
  - `[exportUtils.ts:fetchAllRowsForExport]`, `[exportUtils.ts:exportToLogisticsXLSX]`, `[exportUtils.ts:sanitizeCsvField]`, `[exportUtils.ts:exportAllSystemDataCSV]` — Multi-stage loader, logistics XLSX exporter, OWASP CSV formula-injection sanitizer, and company-filtered CSV export.
- **Grid, Filtering, Theme & General Utilities**
  - `[ag-grid-setup.ts:gridThemeDark]`, `[ag-grid-setup.ts:gridThemeWhite]`, `[ag-grid-setup.ts:getGridTheme]` — AG Grid Quartz dark/light themes and prop-driven selector.
  - `[ag-grid-helpers.ts:ensurePagedRowVisible]`, `[ag-grid-helpers.ts:tryJumpToRow]`, `[ag-grid-helpers.ts:trySelectRowsByVin]` — Safe AG Grid pagination scroll, row jump, VIN multi-selection, and cell flash helpers.
  - `[rowValueFilter.ts:RowValueFilterOption]`, `[rowValueFilter.ts:RowValueAccessor]`, `[rowValueFilter.ts:getRepairSystemValue]`, `[rowValueFilter.ts:getModelValue]`, `[rowValueFilter.ts:getCompanyValue]`, `[rowValueFilter.ts:getRowValueFilterOptions]`, `[rowValueFilter.ts:filterRowsByValues]` — Memo-stable accessors, deduplicated option builders, and reference-preserving row filters.
  - `[theme.ts:Theme]`, `[theme.ts:THEME_KEY]`, `[theme.ts:DEFAULT_THEME]`, `[theme.ts:ALWAYS_DARK_PATH_PREFIXES]`, `[theme.ts:isTheme]`, `[theme.ts:isAlwaysDarkPath]`, `[theme.ts:readTheme]`, `[theme.ts:writeTheme]`, `[theme.ts:applyThemeClass]`, `[theme.ts:THEME_INIT_SCRIPT]` — Dark/white theme persistence (`localStorage`), DOM class toggling, and inline pre-paint script.
  - `[focusStyles.ts:FOCUS_CHAMPAGNE_VISIBLE]`, `[focusStyles.ts:FOCUS_CHAMPAGNE]` — Tailwind focus-style class constants.
  - `[reminderShortcuts.ts:applyReminderDateOffset]`, `[reminderShortcuts.ts:isReminderOffsetActive]` — Pure local-calendar reminder shortcut helpers preserving selected time (or a caller-supplied fallback time when no date is selected, else 12:00) and matching active day offsets.
  - `[utils.ts:cn]`, `[utils.ts:getVinColor]`, `[utils.ts:generateId]`, `[utils.ts:mapKeysToCamel]` (plus re-exports `normalizeMileage`, `detectModelFromVin`, `calculateEndWarranty`, `calculateRemainingTime`, `getEffectiveEndWarranty`, `isWarrantyExpired` from `@/domain/order/*`) — Class merging, deterministic VIN tonal badge colors, client row IDs, and shallow snake-to-camel object mapping.
- **Subdirectories**
  - [Clipboard](./clipboard/README.md) — HTML and tab-delimited clipboard table builders.
  - [i18n](./i18n/README.md) — Pure dictionary localization and `{param}` interpolation.
  - [Printing](./printing/README.md) — Print-isolated order request forms and reservation labels.
  - [Reports](./reports/README.md) — Lost Sales report formatters and exporters (Excel, HTML, Print, LaTeX, PPTX).

## Invariants
- `[queryClient.ts:createAppQueryClient]` creates a new `QueryClient` per provider mount instead of a module-level singleton so server requests never share cache state across users.
- `[supabase-browser.ts:getSupabaseBrowserClient]` throws if called outside a browser (`typeof window === "undefined"`), while `[supabase-admin.ts:createServiceClient]` requires `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` and must remain server-only.
- `[getClientIp.ts:getClientIp]` prefers `x-real-ip` or the trailing segment of `x-forwarded-for` (never the client-spoofable leading segment).
- `[freezePayloadBuilder.ts:buildFreezePayload]` enforces a non-empty freeze reason via `assertFreezeReason` and leaves `row.status` untouched; `[orderStageTransitions.ts:buildUnfreezeCommands]` clears `previousStage`, `freezeReason`, and `frozenAt` with explicit `null` values because metadata persistence merges keys.
- `[orderStageTransitions.ts:buildReorderUpdates]` preserves any existing `attachmentLink` in `noteHistory` before clearing it from the row; `[orderStageTransitions.ts:buildMoveToMainUpdates]` resets `status` to `"Pending"` and clears `archiveReason`/`archivedAt` as `null` only when `sourceStage === "archive"`.
- `[exportUtils.ts:sanitizeCsvField]` prefixes leading `=`, `+`, `-`, or `@` characters with `'` to neutralize CSV formula injection; `[rowValueFilter.ts:filterRowsByValues]` returns the original `rows` reference when no filter values are active.
- `[theme.ts:isAlwaysDarkPath]` forces dark mode on `/mobile-order` routes regardless of saved `localStorage` preference.

## Side Effects
- Database & Auth Connections: `[postgres.ts:pool]` opens a PostgreSQL connection pool; `[auth.ts:auth]` queries and mutates `auth_users`, `auth_sessions`, `auth_accounts`, and `auth_verifications`.
- Email & Storage Network I/O: `[auth-email.ts:sendResetEmail]` sends transactional emails via `Resend`; `[attachment-browser.ts:uploadToStorage]` and `[attachment-browser.ts:deleteFromStorage]` mutate objects in the Supabase Storage attachments bucket; `[supabase-admin.ts:createServiceClient]` and `[supabase.ts:supabase]` issue Supabase HTTP requests.
- Browser DOM, Storage & File Downloads: `[theme.ts:readTheme]`, `[theme.ts:writeTheme]`, and `[theme.ts:applyThemeClass]` read/write `window.localStorage["pending-sys-theme"]` and toggle `document.documentElement.classList`; `[exportUtils.ts:exportAllSystemDataCSV]` and `[exportUtils.ts:exportToLogisticsXLSX]` trigger browser file downloads; `[ag-grid-helpers.ts:tryJumpToRow]` and `[ag-grid-helpers.ts:trySelectRowsByVin]` mutate AG Grid selection, pagination, scroll position, and cell flash animations.
- Logging: `[logger.ts:logger]` writes to `console.debug`, `console.warn`, and `console.error`.

## Verification
- Run: `pnpm test`
