# reports

## Overview
UI components for Lost Sales analytics reporting (filters, KPI strip, Recharts/custom charts, demand table, and multi-format export) as well as backup report configuration cards (scheduling, recipients, and manual backup trigger) embedded in Settings.

## Interface
- `[BackupReportsTab.tsx:default]` (`BackupReportsTab`) — Tab container composing `SchedulingCard`, `RecipientsCard`, and `ManualActionCard`.
- `[FrequencyPicker.tsx:default]` (`FrequencyPicker`) — Animated (`motion/react`) schedule frequency picker for `"Daily"`, `"Weekly-<dayIndex>"`, `"Monthly"`, and `"Yearly"`.
- `[LostSalesReportView.tsx:LostSalesReportView]` — Renders KPI cards, Top In-Demand Parts bar chart, By Car Model pie chart, Parts Demand table, `LoadingSkeleton`, or empty state for `LostSalesReport`.
- `[ManualActionCard.tsx:ManualActionCard]` — Card showing `last_sent_at` and triggering manual backup dispatch via `useTriggerManualBackupMutation`.
- `[RecipientsCard.tsx:RecipientsCard]` — Card managing backup email recipients via `useAddEmailRecipientMutation` and `useRemoveEmailRecipientMutation`.
- `[ReportExportMenu.tsx:ReportExportMenu]` — Export button group supporting PDF/print, Excel, HTML, PowerPoint, and LaTeX report generation.
- `[ReportFilters.tsx:ReportFilters]` — Company and period (`"all" | "last30" | "last90"`) filter controls for `LostSalesFilters`.
- `[ReportsHub.tsx:ReportsHub]` — Top-level Lost Sales report view owning `filters` state (`{ company: null, period: "all" }`) and `useLostSalesReport(filters)` data loading.
- `[SchedulingCard.tsx:SchedulingCard]` — Card toggling automatic backups (`is_enabled`) and persisting schedule `frequency` via `useUpdateReportSettingsMutation`.

## Invariants
- `[FrequencyPicker.tsx:FrequencyPicker]` — Serializes weekly selections as `"Weekly-${day}"` (defaulting bare `"Weekly"` to Monday / index `1`) and renders a static disabled display when `disabled` is true.
- `[ManualActionCard.tsx:ManualActionCard]`, `[RecipientsCard.tsx:RecipientsCard]`, `[SchedulingCard.tsx:SchedulingCard]` — Disable mutations when `!reportSettings` (`isLoading`) or `isLocked` is true; `SchedulingCard` also disables `FrequencyPicker` when `!reportSettings?.is_enabled`.
- `[RecipientsCard.tsx:RecipientsCard]` — Validates email strings against `EMAIL_RE` (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) before invoking `addEmailRecipientMutation.mutate`.
- `[ReportExportMenu.tsx:ReportExportMenu]` — Prevents concurrent Excel/PowerPoint exports using `excelLoading` and `pptxLoading` state guards.
- `[LostSalesReportView.tsx:LostSalesReportView]` — Caps displayed chart/table items to `slice(0, 10)` and returns `null` when `!report && !isLoading`.

## Side Effects
- `[ManualActionCard.tsx:ManualActionCard]` — Reads `useReportSettingsQuery()`, triggers `triggerManualBackupMutation.mutateAsync()`, and displays `sonner` success/error toasts.
- `[RecipientsCard.tsx:RecipientsCard]` — Reads `useReportSettingsQuery()`, calls `addEmailRecipientMutation.mutate` / `removeEmailRecipientMutation.mutate`, and calls `toast.error` on invalid email input.
- `[SchedulingCard.tsx:SchedulingCard]` — Reads `useReportSettingsQuery()` and persists changes via `updateReportSettingsMutation.mutate`.
- `[ReportsHub.tsx:ReportsHub]` — Queries Lost Sales report data via `useLostSalesReport(filters)`.
- `[ReportExportMenu.tsx:ReportExportMenu]` — Executes `printLostSalesReport`, `exportLostSalesExcel`, `exportLostSalesPptx`, `exportLostSalesLatex`, and DOM blob download (`URL.createObjectURL` / `URL.revokeObjectURL` / `document.body`) in `downloadHtml`; logs errors via `logger.error` and shows `toast.error` on failure.

## Verification
- Run: `pnpm test`
