# Dashboard Route (`src/app/(app)/dashboard`)

## Overview
Authenticated App Router route displaying operational KPI cards (`TOTAL PENDING`, `ACTIVE ORDERS`, `CALL QUEUE`), a current-month calendar widget, a Supabase DB/file storage capacity pie chart, and a five-stage distribution bar chart.

## Interface
- `[layout.tsx:metadata]` — Next.js `Metadata` defining title `"Dashboard | Pending.Sys"`, description, and canonical `/dashboard`.
- `[layout.tsx:DashboardLayout]` — Pass-through route layout component rendering `{children}`.
- `[page.tsx:DashboardPage]` — Client page rendering KPI summary cards, an inline monthly calendar widget, and client-only dynamically imported `CapacityChart` and `DistributionChart` wrapped in `ClientErrorBoundary` and `Suspense`.

## Invariants
- `[page.tsx:DashboardPage]` — `CapacityChart` and `DistributionChart` are loaded via `next/dynamic` with `{ ssr: false }`.
- `[page.tsx:DashboardPage]` — Storage usage percentage is computed via `usagePercent((storageStats.dbUsedBytes ?? 0) + storageStats.storageUsedBytes, storageStats.combinedLimitBytes)`, rendering `"Unavailable"` when `dbAvailable` or `storageAvailable` is false and prefixing `"~"` when `!storageStats.dataComplete`.
- `[page.tsx:DashboardPage]` — `calendarData` is computed directly from `new Date()` on render without memoization so the highlighted current day stays accurate if the view stays open.

## Side Effects
- `[page.tsx:DashboardPage]` — Subscribes to `useDashboardStatsQuery()`, `useStorageStats()`, and `useTheme()` (read-only queries and theme state; performs no mutations).

## Verification
- Run: `pnpm test`
