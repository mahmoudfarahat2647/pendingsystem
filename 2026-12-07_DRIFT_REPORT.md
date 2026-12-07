# EGM Drift Report (2026-12-07)

Coverage: 5 of 8 audit batches finished. The rest hit a model quota limit (HTTP 429). I covered part of that gap myself by reading the source directly. Contracts not covered by either route are listed under "Not audited".

## Scope audited by subagents
- `src/app/api/**` (21 contracts): No drift detected.
- `src/app/(app)/**`, `src/schemas`, `src/services/**`, `src/store/**`, `src/types`, `src/utils`, and some `src/components/*`: findings below.

## src/app/(app)/archive, booking, main-sheet
- `useArchivePageActions`, `useBookingPageActions` and `useMainSheetPageActions`: the README says they clear `selectedRows`. In the code, only the confirm, delete and move handlers clear it. `handleUpdateOrder`, `handleSendToArchive`, `handleSendToFreeze` and `handleUpdatePartStatus` do not.
- `archive/page.tsx` adds BOOKING and REQUESTER columns. The README does not mention them.

## src/app/(app)/call-list
- Selection syncs against `filteredEffectiveData`, and the grid is rendered with `disablePagination`. Neither is documented.
- `handleRequestDeleteGroup` skips the confirm dialog when the group has zero rows. This is not documented.

## src/app/(app)/dashboard
- The README says the percentage readout shows "Unavailable". In the code, "Unavailable" appears in the Database and Files detail rows. The percentage readout shows `—`, `N%` or `~N%`.

## src/app/(app)/freeze, main-sheet, orders
- `onCellValueChanged` ignores blank or invalid `rDate` edits and `status` edits. This is undocumented.
- `useOrdersPageHandlers` does not document `handleSetAllRDate`, `handleSaveBulkAttachment` or `handleSendToFreeze`.
- `handleUpdatePartStatus` also gates the auto-move to Call List through the release gate. The README only documents this for `onCellValueChanged`.

## src/services
- The README omits the `logger` calls in `mobileOrderService` and `orderRepository`.
- The README attributes `release_follow_ups` access to `releaseFollowUpService` only, and omits `releaseFollowUpRepository`.
- `services/order` omits that a failed bulk-move rollback throws `BULK_STAGE_MOVE_PARTIAL_FAILURE`.

## src/components (partial batch)
- `components/README.md` and `main-sheet/README.md`: the README says the toolbar has a "5-minute edit lock" and "print" action. The toolbar only takes `isLocked` and `onLockToggle`; the countdown lives in the page. The Print and Share buttons have no handlers.
- `booking/hooks`: the README says `buildBookingActivityIndex` receives both booking and archive rows. The code passes only `bookingRowData`. Booking, archive and deleted rows go to `buildBookingVisitIndex`.
- `call-list`: the README omits that `CallGroupEditDialog` maps an HTTP 409 to the name field and resets form state on open.

## Verified manually (no drift detected)
- `scripts/README.md`: matches `scripts/*`. The 37-column backup header count is correct.
- `supabase/README.md`: matches `config.toml`.
- `src/app/(auth)/**` (4 contracts) and `src/app/mobile-order`.
- `src/domain/booking`, `call-groups`, `company`, `reports`, `todo`.
- `supabase/migrations`: the DDL identifiers I extracted (tables, functions, triggers, indexes, policies) match the names in the README. I did not re-read every migration body.

## Not audited (quota exhausted)
- Root `README.md`, `src/README.md`, `src/app/README.md`.
- `src/components`: `ui`, `grid/*`, `orders/*`, `shared/*`, `archive`, `auth`, `booking`, `dashboard`, `freeze`, `providers`, `reports`.
- `src/domain/order`, `src/hooks/**`, `src/i18n/**`, `src/lib/**`.
- Rerun the drift audit on these after the quota resets in about 2 hours.
