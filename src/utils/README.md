# Utils

## Overview
Shared pure utility helpers, currently providing timezone-safe local date parsing and fallback-guarded date formatting via `date-fns`.

## Interface
- `[safeFormatDate.ts:parseDateLocal]` — Parses a `Date` or date string, interpreting `"yyyy-MM-dd"` strings as local midnight (`new Date(year, month - 1, day)`).
- `[safeFormatDate.ts:safeFormatDate]` — Formats `string | Date | undefined | null` using `date-fns` `format`, returning `fallback` (default `"—"`) when falsy or invalid.

## Invariants
- `[safeFormatDate.ts:parseDateLocal]` Date-only `"yyyy-MM-dd"` strings must parse as local calendar dates rather than UTC midnight to avoid off-by-one-day shifts west of UTC.
- `[safeFormatDate.ts:safeFormatDate]` Never throws on nullish or invalid date inputs; returns `fallback` when `!dateInput` or `!isValid(parsed)`.

## Side Effects
- None.

## Verification
- Run: `pnpm test`
