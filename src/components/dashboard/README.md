# dashboard

## Overview
Recharts-based visualization components for the operational dashboard, rendering stage capacity breakdown and distribution bar metrics with theme-aware styling.

## Interface
- `[CapacityChart.tsx:default]` (`CapacityChart`) — Responsive Recharts donut `PieChart` accepting `data: { name: string; value: number; color: string }[]`.
- `[DistributionChart.tsx:default]` (`DistributionChart`) — Responsive Recharts `BarChart` accepting `data: { name: string; value: number }[]`.

## Invariants
- `[CapacityChart.tsx:CapacityChart]` — Generates a unique SVG `<filter>` ID via `useId()` (`chartDropShadow-${uid}`) and disables the drop-shadow `filter` when `theme === "white"`.
- `[DistributionChart.tsx:DistributionChart]` — Generates a unique SVG `<filter>` ID via `useId()` (`distributionChartDropShadow-${uid}`), disables the drop-shadow `filter` when `theme === "white"`, and renders `<LabelList>` above bars only when `theme === "white"`.

## Side Effects
- `["None"]` — Both components only read theme state via `useTheme()` and render SVG charts without mutations, network calls, or storage writes.

## Verification
- Run: `pnpm test`
