# Clipboard

## Overview
Pure formatting utilities that construct styled HTML table markup and tab-delimited plain-text payloads for copying selected order/part rows into email clients and spreadsheets.

## Interface
- `[emailTable.ts:EmailTableRow]` — Interface defining the five exported columns (`customerName`, `vin`, `model`, `partNumber`, `description`).
- `[emailTable.ts:EMAIL_TABLE_COLUMNS]` — Readonly column configuration defining header text, `EmailTableRow` keys, and per-column text direction (`"ltr"` | `"auto"`).
- `[emailTable.ts:EMAIL_TABLE_HEADERS]` — Ordered array of column header strings derived from `EMAIL_TABLE_COLUMNS`.
- `[emailTable.ts:buildEmailTableHtml]` — Builds an inline-styled `<table dir="ltr">` string with escaped cell content and `<br>` line breaks.
- `[emailTable.ts:buildEmailTableText]` — Builds a tab-separated (`\t`), newline-delimited (`\n`) plain-text table string.
- `[emailTable.ts:buildEmailTableClipboard]` — Combines `buildEmailTableHtml` and `buildEmailTableText` into `{ html, text }`.

## Invariants
- `[emailTable.ts:buildEmailTableHtml]` escapes `&`, `<`, `>`, `"`, and `'` via `escapeHtml` and converts `\r\n`, `\r`, and `\n` to `<br>` before rendering cell values; table and `<th>` headers always enforce `dir="ltr"`, while `<td>` cells use each column's configured `direction` (`"ltr"` for `vin` and `partNumber`, `"auto"` otherwise).
- `[emailTable.ts:EMAIL_TABLE_COLUMNS]` guarantees identical column order and fallback to `""` (`?? ""`) across both HTML and plain-text outputs.

## Side Effects
- None.

## Verification
- Run: `pnpm test`
