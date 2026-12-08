# Printing

## Overview
Print-isolated HTML document and label generators that open dedicated browser windows to render A4 Arabic/RTL spare-parts order forms and warehouse reservation labels without application CSS bleeding.

## Interface
- `[index.ts:printOrderDocument]` — Re-exports `[orderDocument.ts:printOrderDocument]`.
- `[index.ts:printReservationLabels]` — Re-exports `[reservationLabels.ts:printReservationLabels]`.
- `[orderDocument.ts:printOrderDocument]` — Groups `PendingRow[]` by `vin` and generates an A4 RTL spare-parts order request form (`نموذج طلب قطع غيار غير متوفرة`) per vehicle.
- `[reservationLabels.ts:printReservationLabels]` — Generates a 2-column A4 grid of RTL reserved-part warehouse labels (`قطعة غيار محجوزة`) with company-specific branding via `normalizeCompanyName`.

## Invariants
- `[orderDocument.ts:printOrderDocument]` and `[reservationLabels.ts:printReservationLabels]` show a browser alert and return early when `selected.length === 0`, and return without throwing if `window.open("", "_blank")` returns `null`.
- Both generators HTML-escape (`&`, `<`, `>`, `"`, `'`) all interpolated row fields through `escapeHtml` before writing HTML to the popup document.
- `[orderDocument.ts:printOrderDocument]` groups rows by `row.vin || "Unknown"` (one or more `.page` elements per VIN), resolves each VIN group's header date from `rDate` via `resolveOrderPrintDate` / `parseOrderRequestDate` (supporting `YYYY-MM-DD`, ISO timestamps with local conversion for explicit offsets, and regional `DD/MM/YYYY` from mobile intake, with Arabic-Indic digit normalization and local-noon construction to avoid timezone/DST shifts, logging via `logger.warn` on non-empty unparseable values and falling back to the current date when unavailable), limits display to 18 items per page across 2 columns of 9 rows filled vertically (`ROWS_PER_ORDER_COLUMN = 9`, `PARTS_PER_ORDER_PAGE = 18`) with continuation pages for >18 items, truncates printed part descriptions to `PRINT_DESCRIPTION_MAX_LENGTH = 25` characters with a trailing `…` via `formatPrintableDescription` (without mutating stored rows), and highlights in-stock statuses matching `["arrived", "reserve", "labeled", "available"]` (case-insensitive).
- `[reservationLabels.ts:printReservationLabels]` maps normalized company names (`"Zeekr"` -> `ZEEKR_LOGO_SVG`, `"Renault"` -> `RENAULT_LOGO_SVG`, default -> `PENDINGSYSTEM_LOGO_SVG`) and formats the reservation date using `toLocaleDateString("en-GB")`.

## Side Effects
- Browser Popups & Print Dialogs: `[orderDocument.ts:printOrderDocument]` and `[reservationLabels.ts:printReservationLabels]` call `window.alert`, `window.open("", "_blank")`, `printWindow.document.write` / `close`, `printWindow.focus()`, `printWindow.print()`, and `printWindow.close()` after a `1000` ms `setTimeout`.
- External Font Requests: Generated print documents include `<link>` tags loading `Cairo` (and `Inter` in `orderDocument.ts`) from `https://fonts.googleapis.com`.

## Verification
- Run: `pnpm test`
