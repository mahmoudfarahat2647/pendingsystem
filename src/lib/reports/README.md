# Reports

## Overview
Lost Sales report formatters and multi-format exporters (`LostSalesReport` and `LostSalesFilters`) supporting Excel (`.xlsx`), standalone HTML, print-to-PDF popups, LaTeX (`.tex`), and PowerPoint (`.pptx`).

## Interface
- `[reportFormatUtils.ts:periodLabel]` — Converts `LostSalesFilters["period"]` (`"last30"`, `"last90"`, or other) into `"Last 30 days"`, `"Last 90 days"`, or `"All time"`.
- `[reportExcel.ts:exportLostSalesExcel]` — Dynamically imports `xlsx` and writes a 3-sheet workbook (`Summary`, `Top Parts`, `Model Demand`) to `LostSales_Report_<YYYY-MM-DD>.xlsx`.
- `[reportHtml.ts:generateLostSalesHtml]` — Builds a complete dark-themed HTML5 report document containing KPI cards, CSS bar charts (top 15 parts, top 10 models), and detail tables.
- `[reportPrint.ts:printLostSalesReport]` — Opens a blank browser window, writes `generateLostSalesHtml(report, filters)`, and triggers `printWindow.print()` on `onload`.
- `[reportLatex.ts:exportLostSalesLatex]` — Builds a LaTeX `article` document using `booktabs` and `longtable` and triggers download of `LostSales_Report_<YYYY-MM-DD>.tex`.
- `[reportPptx.ts:exportLostSalesPptx]` — Dynamically imports `pptxgenjs` and writes a 4-slide 16:9 presentation (title/KPIs, top 15 parts bar chart, top 10 models bar chart, top 20 parts table) to `LostSales_Report_<YYYY-MM-DD>.pptx`.

## Invariants
- `[reportHtml.ts:generateLostSalesHtml]` HTML-escapes all dynamic values via `esc` (`&`, `<`, `>`, `"`, `'`) and renders `<p class="no-data">No data available</p>` when `topParts` or `modelDemand` is empty.
- `[reportLatex.ts:exportLostSalesLatex]` escapes LaTeX special characters (`\`, `&`, `%`, `$`, `#`, `_`, `{`, `}`, `~`, `^`) via `escapeTex` for all interpolated metadata and table rows.
- `[reportPrint.ts:printLostSalesReport]` throws `Error("Popup blocked. Please allow popups for this site to use Print to PDF.")` when `window.open("", "_blank")` returns `null`.
- `[reportExcel.ts:exportLostSalesExcel]` and `[reportPptx.ts:exportLostSalesPptx]` lazy-load `xlsx` and `pptxgenjs` via dynamic `import()` to keep heavy export libraries off the critical path.

## Side Effects
- File Downloads: `[reportExcel.ts:exportLostSalesExcel]` calls `XLSX.writeFile`, `[reportPptx.ts:exportLostSalesPptx]` calls `pptx.writeFile`, and `[reportLatex.ts:exportLostSalesLatex]` creates a `Blob` object URL, attaches and clicks a hidden `<a>` in `document.body`, and revokes the URL.
- Browser Popup & Print Dialog: `[reportPrint.ts:printLostSalesReport]` opens a popup window via `window.open`, writes HTML to its document, and invokes `printWindow.focus()` and `printWindow.print()`.
- External Font Requests: `[reportHtml.ts:generateLostSalesHtml]` embeds `<link>` tags referencing `https://fonts.googleapis.com` and `https://fonts.gstatic.com`.

## Verification
- Run: `pnpm test`
