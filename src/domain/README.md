# domain

## Overview
Pure TypeScript business rules and domain policies for the `pendingsystem` logistics platform (`src/domain`). All subpackages under this directory isolate framework-independent domain logic—order workflow guards, warranty and release gates, company normalization, booking visit indexing, call-group projections, lost-sales aggregation, and to-do rules—from React, Next.js, AG Grid, Supabase, and Zustand.

## Subdirectories & Boundaries
- `app-settings`: [./app-settings/README.md](./app-settings/README.md) - Shared option-list edits (`OptionListEdit`, `applyOptionListEdit`) and the protected repair system rule.
- `booking`: [./booking/README.md](./booking/README.md) - Booking Inquiry visit aggregation (`buildBookingVisitIndex`, `filterBookingVisits`, `getVisitHistoryDates`) and active/archived booking vehicle indexing (`buildBookingActivityIndex`, `countBookedVehiclesOnDate`).
- `call-groups`: [./call-groups/README.md](./call-groups/README.md) - Call List customizable customer group rules, stage-transition group preservation, flat/grouped list projections (`projectCallListRows`), drag-drop target resolution, and AG Grid-compatible client-side filter evaluation (`filterRowsByAgFilterModel`).
- `company`: [./company/README.md](./company/README.md) - Canonical company/brand name normalization (`normalizeCompanyName`, `normalizeNullableCompanyName`) and allowlist validation (`isAllowedCompanyName`).
- `order`: [./order/README.md](./order/README.md) - Core order domain constants, stage definitions (`ORDER_STAGE_VALUES`, `OrderStage`), mileage normalization, VIN model detection, workflow guards (note history, freeze blocking, VIN auto-move, duplicate checks, status filters), cross-stage related-VIN counting, low-mileage warranty release gates (`releaseGate`), and warranty expiration/rebook rules.
- `reports`: [./reports/README.md](./reports/README.md) - Lost Sales demand analysis (`computeLostSalesReport`) aggregating part demand, model demand, and KPIs by company and period filter.
- `todo`: [./todo/README.md](./todo/README.md) - Header To-Do list domain rules (`diffTodoEdit`, `isRealCalendarDate`, `sortTodos`, `getTodoTab`, `addDaysToDateKey`, `getNextSundayKey`, and 12h/24h time conversion).
