# reports

## Overview
Pure TypeScript domain aggregation for Lost Sales demand reporting (`src/domain/reports`). Filters operational rows by company and recency window, computes top demanded part numbers and vehicle model demand breakdowns, and summarizes report KPIs.

## Interface
- `[lostSalesAnalysis.ts:PartDemand]` - Aggregated demand entry per part number (`partNumber`, `description`, `orderCount`, `totalQuantity`, `models`).
- `[lostSalesAnalysis.ts:ModelDemand]` - Aggregated demand entry per `(model, company)` pair (`model`, `company`, `orderCount`, `totalQuantity`).
- `[lostSalesAnalysis.ts:LostSalesKpis]` - Top-level KPI summary (`totalOrders`, `distinctParts`, `totalQuantity`, `distinctModels`).
- `[lostSalesAnalysis.ts:LostSalesReport]` - Complete report payload (`kpis`, `topParts`, `modelDemand`).
- `[lostSalesAnalysis.ts:LostSalesCompanyFilter]` - Nullable company filter (`string | null`).
- `[lostSalesAnalysis.ts:LostSalesPeriodFilter]` - Period filter union (`"all" | "last30" | "last90"`).
- `[lostSalesAnalysis.ts:LostSalesFilters]` - Filter input object (`company`, `period`).
- `[lostSalesAnalysis.ts:computeLostSalesReport]` - Filters rows and aggregates `LostSalesReport` KPIs, `topParts`, and `modelDemand`.

## Invariants
- `[lostSalesAnalysis.ts:computeLostSalesReport]`: Any row whose `model` matches `/^ZEEKR\b/i` normalizes its effective company to `"Zeekr"` for both company filtering and `modelDemand` grouping.
- `[lostSalesAnalysis.ts:computeLostSalesReport]`: Effective parts are read from `row.parts` when non-empty; top-level `partNumber`, `description`, and `quantity` (default `1`) are used only when `row.parts` is empty and `partNumber` is non-empty. Entries with blank `partNumber` are excluded from `topParts`.
- `[lostSalesAnalysis.ts:computeLostSalesReport]`: `PartDemand.orderCount` counts distinct `row.id`s rather than duplicate part entries on the same row; `topParts` sorts descending by `orderCount`, then `totalQuantity`; `modelDemand` skips rows with empty `model` and sorts descending by `orderCount`.
- `[lostSalesAnalysis.ts:computeLostSalesReport]`: `kpis.totalOrders` equals the count of filtered rows, while `kpis.totalQuantity` equals the sum of `totalQuantity` across `topParts`.
- `[lostSalesAnalysis.ts:computeLostSalesReport]`: Period filters (`"last30"`, `"last90"`) compare `row.createdAt` parsed timestamps against `Date.now() - days * 24 * 60 * 60 * 1000`, excluding rows with missing or unparseable `createdAt`.

## Side Effects
- None (pure aggregation; reads `Date.now()` for `"last30"` and `"last90"` window cutoffs with no external I/O or mutations).

## Verification
- Run: `pnpm test`
