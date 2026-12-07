# booking

## Overview
Pure TypeScript domain rules for Booking Inquiry and vehicle booking activity indexing (`src/domain/booking`). Aggregates active, archived, and deleted booking lines into deterministic vehicle visit records, local calendar-date activity indices, and VIN/customer-name search results without framework, database, or UI dependencies.

## Interface
- `[bookingInquiry.ts:BookingInquirySource]` - Source origin union (`"booking" | "archive" | "deleted"`).
- `[bookingInquiry.ts:BookingVisitStatus]` - Visit status union (`"Active" | "Archived" | "Deleted"`).
- `[bookingInquiry.ts:BookingInquirySourceLine]` - Input line shape normalized from stage queries.
- `[bookingInquiry.ts:BookingVisitNameEntry]` - Per-line original and normalized customer name entry.
- `[bookingInquiry.ts:BookingVisitRecord]` - Aggregated visit record keyed by VIN or record ID + booking date.
- `[bookingInquiry.ts:BookingVisitIndex]` - Pre-built visit lookup index (`visits`, `visitsByKey`, `visitKeyByLineId`, `visitsByDate`).
- `[bookingInquiry.ts:BookingVisitSearchResult]` - Projected search match returned by `filterBookingVisits`.
- `[bookingInquiry.ts:BookingActivityIndex]` - Sets of active booking dates and active booked vehicle keys.
- `[bookingInquiry.ts:EMPTY_BOOKING_VISIT_INDEX]` - Empty `BookingVisitIndex` constant.
- `[bookingInquiry.ts:EMPTY_BOOKING_ACTIVITY_INDEX]` - Empty `BookingActivityIndex` constant.
- `[bookingInquiry.ts:toLocalDateKey]` - Formats a `Date` into local `yyyy-MM-dd` without UTC conversion.
- `[bookingInquiry.ts:parseLocalCalendarDate]` - Parses `yyyy-MM-dd` or legacy ISO date prefix into local midnight `Date`, rejecting invalid calendar dates.
- `[bookingInquiry.ts:normalizeBookingDateKey]` - Normalizes a date string into canonical `yyyy-MM-dd` or `null`.
- `[bookingInquiry.ts:normalizeInquiryCustomerName]` - Normalizes Arabic/Latin customer names for inquiry substring matching.
- `[bookingInquiry.ts:bookedVehicleKey]` - Computes `${normalizedVin || "unknown"}|${normalizedDate}` vehicle key.
- `[bookingInquiry.ts:bookingVisitKey]` - Computes `vin:<VIN>|<day>` or `record:<originalRecordId>|<day>` visit key.
- `[bookingInquiry.ts:buildBookingActivityIndex]` - Builds `BookingActivityIndex` from active `booking`-stage rows.
- `[bookingInquiry.ts:isBookingDateActive]` - Checks if a date key has at least one active booking.
- `[bookingInquiry.ts:isBookedVehicleArchived]` - Checks if a line's booked vehicle is absent from `activeVehicles`.
- `[bookingInquiry.ts:countBookedVehiclesOnDate]` - Counts distinct booked vehicles in `booking` stage on a local date key.
- `[bookingInquiry.ts:buildBookingVisitIndex]` - Groups, prioritizes, and sorts `BookingInquirySourceLine` entries into a `BookingVisitIndex`.
- `[bookingInquiry.ts:filterBookingVisits]` - Searches a `BookingVisitIndex` by normalized customer name or VIN substring.
- `[bookingInquiry.ts:getVisitHistoryDates]` - Resolves sorted visit dates and deleted-only dates sharing a visit's normalized VIN.

## Invariants
- `[bookingInquiry.ts:toLocalDateKey]`, `[bookingInquiry.ts:parseLocalCalendarDate]`: Calendar dates always use local `Date` getters/constructors in `yyyy-MM-dd` format rather than UTC `toISOString()`, and `parseLocalCalendarDate` round-trips year, month, and day to reject impossible dates (e.g., Feb 29 on non-leap years).
- `[bookingInquiry.ts:normalizeInquiryCustomerName]`: Customer name normalization trims, lowercases, folds `أ إ آ` to `ا`, and strips tatweel and Arabic vowel marks (`\u0640`, `\u064B-\u065F`, `\u0670`), while preserving `ة` vs `ه` and `ى` vs `ي`.
- `[bookingInquiry.ts:bookedVehicleKey]`, `[bookingInquiry.ts:bookingVisitKey]`, `[bookingInquiry.ts:countBookedVehiclesOnDate]`: Non-empty VINs normalize via `[orderWorkflow.ts:normalizeVin]`. `bookedVehicleKey` collapses blank VINs to `"unknown"`, whereas `bookingVisitKey` isolates blank-VIN rows by `originalRecordId` and `countBookedVehiclesOnDate` keys blank-VIN `booking`-stage rows by `id:${line.id}` so unrelated walk-ins are never merged.
- `[bookingInquiry.ts:buildBookingActivityIndex]`: Callers must pass lines classified by their `booking` stage query rather than relying on optional `PendingRow.stage`; every line is evaluated rather than deduplicated.
- `[bookingInquiry.ts:buildBookingVisitIndex]`: Lines without a valid parseable `bookingDate` are skipped; members within a visit sort by source priority (`booking` < `archive` < `deleted`), then ASCII `originalRecordId`, then `lineId`, picking `members[0]` as representative; visit status is `"Active"` if any member is from `"booking"`, else `"Archived"` if any is from `"archive"`, else `"Deleted"`; `visits` sort newest `bookingDate` first, then ASCII `visitKey`.
- `[bookingInquiry.ts:filterBookingVisits]`: Returns `[]` immediately when both normalized name and VIN queries are empty.
- `[bookingInquiry.ts:getVisitHistoryDates]`: Blank-VIN visits (`!selectedVisit.normalizedVin`) have no cross-date VIN history and return empty results.

## Side Effects
- None (pure domain calculations; no network calls, disk access, or external state mutations).

## Verification
- Run: `pnpm test`
