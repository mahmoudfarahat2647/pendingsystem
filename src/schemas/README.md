# Schemas

## Overview
Zod validation, normalization, and type-inference schemas governing operational orders, forms, draft-session recovery payloads, mobile intake, Call List customer groups, quick templates, release follow-ups, settings patches, and to-dos.

## Interface
- `[index.ts:export *]` — Barrel re-exporting `./form.schema`, `./order.schema`, and `./reportSettings.schema`.
- `[appSettings.schema.ts:AppSettingsEditSchema]`, `[appSettings.schema.ts:MAX_OPTIONS_PER_LIST]` — Single-option edit schema (`list`: `models` | `repairSystems` | `requesters`, `action`: `add` | `remove`, `option`: max 100 chars) and the 200-entry list cap.
- `[auth.schema.ts:LoginFormSchema]`, `[auth.schema.ts:LoginFormData]`, `[auth.schema.ts:ForgotPasswordFormSchema]`, `[auth.schema.ts:ForgotPasswordFormData]`, `[auth.schema.ts:ResetPasswordFormSchema]`, `[auth.schema.ts:ResetPasswordFormData]` — Authentication and password-reset form schemas.
- `[callGroup.schema.ts:CallGroupColorSchema]`, `[callGroup.schema.ts:CallGroupNameSchema]`, `[callGroup.schema.ts:CallGroupIdSchema]`, `[callGroup.schema.ts:CallGroupSchema]`, `[callGroup.schema.ts:CreateCallGroupSchema]`, `[callGroup.schema.ts:UpdateCallGroupSchema]`, `[callGroup.schema.ts:UpdateCallGroupResponseSchema]` (plus inferred `CreateCallGroupInput`, `CreateCallGroupData`, `UpdateCallGroupInput`, `UpdateCallGroupData`, `UpdateCallGroupResponse`) — Call List group validation and API response schemas.
- `[draftSession.schema.ts:DraftCommandSchema]`, `[draftSession.schema.ts:DraftRecoverySnapshotSchema]` — Structural validation for persisted local draft-session commands and recovery snapshots.
- `[form.schema.ts:OrderFormSchema]`, `[form.schema.ts:BeastModeSchema]` — Order modal submission schema and strict commit-to-Main-Sheet validation schema.
- `[mobileOrder.schema.ts:MobileQuickOrderSchema]`, `[mobileOrder.schema.ts:MobileQuickOrderPayload]` — Public mobile quick-order intake schema.
- `[order.schema.ts:PartEntrySchema]`, `[order.schema.ts:PendingRowSchema]`, `[order.schema.ts:PersistedOrderRowSchema]`, `[order.schema.ts:ReminderInputSchema]`, `[order.schema.ts:PartEntry]`, `[order.schema.ts:PendingRow]` — Core operational row schemas and future-date reminder form input validator.
- `[quickTemplates.schema.ts:CategorySchema]`, `[quickTemplates.schema.ts:QuickTemplateScopeSchema]`, `[quickTemplates.schema.ts:AddTemplateSchema]` — Quick-template category/stage scope and creation validation.
- `[releaseFollowUp.schema.ts:ReleaseFollowUpSchema]`, `[releaseFollowUp.schema.ts:ReleaseFollowUp]` — Warranty release follow-up record schema.
- `[reportSettings.schema.ts:ReportSettingsPatchSchema]`, `[reportSettings.schema.ts:ReportSettingsPatch]` — Strict client-writable patch schema for backup/report settings.
- `[todo.schema.ts:TODO_TITLE_MAX]`, `[todo.schema.ts:TODO_NOTE_MAX]`, `[todo.schema.ts:TodoSchema]`, `[todo.schema.ts:CreateTodoSchema]`, `[todo.schema.ts:UpdateTodoSchema]`, `[todo.schema.ts:TodoIdSchema]` (plus `CreateTodoInput`, `CreateTodoData`, `UpdateTodoInput`, `UpdateTodoData`) — To-do item schemas and limits.

## Invariants
- `[order.schema.ts:PendingRowSchema]`, `[order.schema.ts:PersistedOrderRowSchema]` Normalize array/number/string DB variants, coerce mileage via `normalizeMileageAsNumber`, normalize `company` via `normalizeNullableCompanyName`, preserve explicit `null` on clearable metadata (`archiveReason`, `archivedAt`, `frozenAt`, `freezeReason`, `previousStage`, `callGroupId`, `rebookedFromArchive`), and auto-sync `partNumber`/`description`/`quantity` from `parts[0]` when present.
- `[order.schema.ts:ReminderInputSchema]` Enforces future `date`/`time` on form submission, while `PendingRowSchema` keeps historical persisted reminders valid without future-date checks.
- `[form.schema.ts:OrderFormSchema]`, `[form.schema.ts:BeastModeSchema]` Reject warranty (`"ضمان"`) vehicles with `cntrRdg >= 100000` and require an allowed normalized company (`isAllowedCompanyName`); `BeastModeSchema` additionally requires all mandatory commit fields (`vin`, `cntrRdg >= 1`, `model`, `repairSystem`, `sabNumber`, `requester`, `acceptedBy`).
- `[mobileOrder.schema.ts:MobileQuickOrderSchema]` Constrains `company` to `ALLOWED_COMPANIES` and strips blank `parts` rows where both `partNumber` and `description` are empty.
- `[quickTemplates.schema.ts:QuickTemplateScopeSchema]` Requires `stage` when `category === "note"` and forbids `stage` for `"reminder"` and `"reason"`.
- `[callGroup.schema.ts:UpdateCallGroupSchema]`, `[todo.schema.ts:UpdateTodoSchema]`, `[reportSettings.schema.ts:ReportSettingsPatchSchema]` Use `.strict()` to reject unknown keys; `UpdateCallGroupSchema` and `UpdateTodoSchema` reject empty patches, and `UpdateCallGroupSchema` forbids combining `direction` with `name` or `color`.
- `[auth.schema.ts:ResetPasswordFormSchema]` Requires `newPassword === confirmPassword`.
- `[draftSession.schema.ts:DraftCommandSchema]`, `[draftSession.schema.ts:DraftRecoverySnapshotSchema]` Validate persisted JSON structure only, keeping row/patch bags lenient so `PendingRowSchema` remains the business-rule boundary.

## Side Effects
- None (`[order.schema.ts:ReminderInputSchema]` reads current time via `new Date()` during validation; no state or I/O side effects).

## Verification
- Run: `pnpm test`
