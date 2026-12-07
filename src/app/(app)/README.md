# Protected App Route Group (`src/app/(app)`)

## Overview
Protected Next.js App Router route group `(app)` that enforces authoritative server-side session verification before wrapping all operational stage, dashboard, and reporting routes in `AppShell`.

## Interface
- `[layout.tsx:AppLayout]` — Async Server Component layout that validates the request session via `getServerSession()`, redirects unauthenticated requests to `/login`, and renders `<AppShell>{children}</AppShell>`.
- [archive](./archive/README.md) — Archived orders review, booking, reorder, restore to Main Sheet, and permanent deletion (`metadata`, `ArchiveLayout`, `ArchivePage`, `useArchiveModals`, `useArchivePageActions`).
- [booking](./booking/README.md) — Scheduled customer visits, rebooking, reservation printing, status updates, and stage routing (`metadata`, `BookingLayout`, `BookingPage`, `useBookingModals`, `useBookingPageActions`).
- [call-list](./call-list/README.md) — Customer call queue with customizable call groups, drag-and-drop grouping, repair-system filtering, and downstream booking/freeze/reorder transitions (`metadata`, `CallListLayout`, `CallListPage`, `useCallListModals`, `useCallListPageActions`).
- [dashboard](./dashboard/README.md) — KPI cards, monthly calendar widget, storage capacity pie chart, and stage distribution bar chart (`metadata`, `DashboardLayout`, `DashboardPage`).
- [freeze](./freeze/README.md) — Frozen orders review and origin-aware, release-gated unfreezing back to operational stages (`metadata`, `FreezeLayout`, `FreezePage`, `useFreezePageActions`).
- [main-sheet](./main-sheet/README.md) — Committed inventory grid with 5-minute auto-locking edit guard, status filtering, VIN arrival auto-move, and downstream routing (`metadata`, `MainSheetLayout`, `MainSheetPage`, `useMainSheetModals`, `useMainSheetPageActions`).
- [orders](./orders/README.md) — Orders intake grid, multi-part create/edit modal, bulk attachment, logistics XLSX export, printing, and Beast Mode commit to Main Sheet (`metadata`, `OrdersLayout`, `OrdersPage`, `useOrdersPageHandlers`).
- [reports](./reports/README.md) — Reporting and backup hub entrypoint rendering `ReportsHub` (`ReportsPage`).

## Invariants
- `[layout.tsx:AppLayout]` — Must verify `const session = await getServerSession()` and execute `redirect("/login")` whenever `session` is falsy before rendering `AppShell` or any child route.
- `[orders/README.md]`, `[main-sheet/README.md]`, `[call-list/README.md]`, `[booking/README.md]`, `[freeze/README.md]`, `[archive/README.md]` — Stage pages mutate operational rows through `useDraftSession` `applyCommand` rather than direct `queryClient` or Supabase writes.

## Side Effects
- `[layout.tsx:AppLayout]` — Queries server session state via `getServerSession()` and issues a Next.js server redirect (`redirect("/login")`) when unauthenticated.

## Verification
- Run: `pnpm test`
