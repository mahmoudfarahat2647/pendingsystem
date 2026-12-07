# Reports Route (`src/app/(app)/reports`)

## Overview
Authenticated App Router route serving as the entrypoint for the operational reports and backup hub.

## Interface
- `[page.tsx:ReportsPage]` — Route page component rendering `<ReportsHub />` from `@/components/reports/ReportsHub`.

## Invariants
- `[page.tsx:ReportsPage]` — Holds no local state, data queries, or layout overrides; all reporting UI and behavior are delegated to `ReportsHub`.

## Side Effects
- `None` (reporting queries, exports, and backup actions are encapsulated within `@/components/reports/ReportsHub`).

## Verification
- Run: `pnpm test`
