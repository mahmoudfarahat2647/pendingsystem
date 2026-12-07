# Components

## Overview
UI component packages for `pendingsystem`, separating domain-agnostic primitives, AG Grid infrastructure, cross-cutting shell/modals, providers, and stage-specific toolbars and workflows.

## Subdirectories & Boundaries
- Archive: [./archive/README.md](./archive/README.md) - Archive stage grid toolbar (`ArchiveToolbar`) for extraction, filtering, column layout persistence, status updates, reorder, booking reschedule, optional move-to-main, VIN selection, email copy, and deletion.
- Auth: [./auth/README.md](./auth/README.md) - Public authentication UI shell, shared glassmorphism styles, and username/password login, forgot-password, and token-based reset forms.
- Booking: [./booking/README.md](./booking/README.md) - Booking stage toolbar, scheduling/inquiry calendar grid, inquiry search controls, and booking sidebar panels.
- Call List: [./call-list/README.md](./call-list/README.md) - Call List toolbar, customizable customer group dialogs/dropdowns, group header renderer, and AG Grid grouping/filtering/drag-and-drop adapters.
- Dashboard: [./dashboard/README.md](./dashboard/README.md) - Theme-aware Recharts storage capacity (`CapacityChart`) and stage distribution (`DistributionChart`) visualizations.
- Freeze: [./freeze/README.md](./freeze/README.md) - Freeze stage toolbar (`FreezeToolbar`) and destination-aware `UnfreezeMoveDialog`.
- Grid: [./grid/README.md](./grid/README.md) - SSR-safe `DynamicDataGrid`, AG Grid wrapper (`DataGrid`), default grid/column options, lifecycle/performance hooks, and custom cell renderers.
- Main Sheet: [./main-sheet/README.md](./main-sheet/README.md) - Main Sheet toolbar (`MainSheetToolbar`) with 5-minute edit lock gating, quick filters, reserve/print actions, and stage transfers.
- Orders: [./orders/README.md](./orders/README.md) - Orders toolbar, duplicate-order warning modal, form error boundary, and multi-part `OrderFormModal` subsystem.
- Providers: [./providers/README.md](./providers/README.md) - Client providers for React Query + tooltips (`QueryProvider`), dark-route enforcement (`ForceDarkTheme`), and route-aware Sonner toast theming (`ThemedToaster`).
- Reports: [./reports/README.md](./reports/README.md) - Lost Sales analytics views, filters, multi-format export menu, and backup scheduling/recipient/trigger cards.
- Shared: [./shared/README.md](./shared/README.md) - Cross-cutting `AppShell`, `Sidebar`, `Header`, Global Search workspace, shared `GridConfig` column factories, row/settings/booking modals, release gate provider, and to-do popover.
- UI: [./ui/README.md](./ui/README.md) - Domain-agnostic UI primitives, form controls, overlays, date/time pickers, theme previews, and charting wrappers.
