# Booking Hooks

## Overview
Client-side React hooks backing the booking calendar and Booking Inquiry modal workflows. This package adapts live and archived order stage queries (and optional deleted booking history) into date-indexed maps, search results, visit-level selection state, and customer booking history without prop-drilling.

## Interface
- `[useBookingCalendar.ts:useBookingCalendar]`: Hook accepting `open`, `initialSearchTerm`, `skipAutoSelect`, `suppressHistoryJump`, and `includeDeletedHistory` options and returning calendar navigation state (`currentMonth`, `setCurrentMonth`, `selectedDate`, `setSelectedDate`, `handleDateSelect`, `isDateInPast`), draft input state (`bookingNote`, `setBookingNote`, `preBookingStatus`, `setPreBookingStatus`), search state (`searchQuery`, `setSearchQuery`, `effectiveSearchQuery`, `searchResults`, `searchMatchDates`, `handleSelectSearchResult`), selection & detail projections (`selectedBookingId`, `setSelectedBookingId`, `selectedVisitKey`, `inquiryVisitStatusByLineId`, `bookingsByDateMap`, `bookingActivityIndex`, `sidebarGroupedBookings`, `activeBookingRep`, `activeCustomerBookings`, `consolidatedNotes`, `activeCustomerHistoryDates`, `deletedCustomerHistoryDates`), and query status/retry controls (`isLoadingBookings`, `hasBookingLoadError`, `isBookingDataComplete`, `retryBookingLoad`).

## Invariants
- Active vs. archived classification is determined solely by which stage query returned a row (`booking` vs. `archive` passed to `buildBookingActivityIndex`), never by `PendingRow.stage` (`[useBookingCalendar.ts:useBookingCalendar]`).
- `isBookingDataComplete` is `true` only when `useOrdersQuery("booking")`, `useOrdersQuery("archive")`, and (when `includeDeletedHistory` is enabled) `useDeletedBookingHistoryQuery` have all succeeded with `!hasBookingLoadError`, preventing partial loads from misclassifying visits as archived (`[useBookingCalendar.ts:useBookingCalendar]`).
- In Inquiry mode (`includeDeletedHistory: true`), `appendInquirySourceRows` (`[useBookingCalendar.ts:appendInquirySourceRows]`) and `allocateUniqueLineId` (`[useBookingCalendar.ts:allocateUniqueLineId]`) expand multi-part rows into distinct line IDs (unless `isAlreadyExpandedDeletedRow` (`[useBookingCalendar.ts:isAlreadyExpandedDeletedRow]`) already holds for `"deleted"` rows) and prevent line ID collisions across `"booking"`, `"archive"`, and `"deleted"` sources.
- In Inquiry mode, `sidebarGroupedBookings` reflects only `bookingsByDateMap[selectedDateKey]` independent of `searchQuery`, and `searchResults` returns `filterBookingVisits` results only when `isBookingDataComplete` and `effectiveSearchQuery` are both truthy (`[useBookingCalendar.ts:useBookingCalendar]`).
- In Scheduling mode (`includeDeletedHistory: false`), `schedulingFilteredBookings` and `bookingsByDateMap` include only bookings with `bookingDate` after `subYears(new Date(), 2)` parsed locally via `parseLocalDate` (`[useBookingCalendar.ts:parseLocalDate]`), and `bookingsByDateMap` retains at most one representative row per `vin` per date (`[useBookingCalendar.ts:useBookingCalendar]`).
- Opening the calendar (`open` becoming `true`) resets `searchQuery` to `initialSearchTerm`, clears `bookingNote`, `preBookingStatus`, `selectedBookingId`, `selectedVisitKey`, and `prevVinRef`, and resets `selectedDate` and `currentMonth` to `new Date()` (`[useBookingCalendar.ts:useBookingCalendar]`).
- When `suppressHistoryJump` is `false`, the calendar jumps `currentMonth` and `selectedDate` to the most recent history date only on genuine `activeBookingRep.vin` transitions, ignoring transient `undefined` renders via `prevVinRef` (`[useBookingCalendar.ts:useBookingCalendar]`).

## Side Effects
- Subscribes to React Query caches via `useOrdersQuery("booking")`, `useOrdersQuery("archive")`, and `useDeletedBookingHistoryQuery(includeDeletedHistory && open)` (`[useBookingCalendar.ts:useBookingCalendar]`).
- Triggers query refetches via `retryBookingLoad` for any underlying booking, archive, or deleted-history query where `isSuccess` is `false` (`[useBookingCalendar.ts:useBookingCalendar]`).
- Updates local React state and `prevVinRef` inside effects and selection/date handlers (`[useBookingCalendar.ts:useBookingCalendar]`); performs no persistent storage or server mutations.

## Verification
- Run: `pnpm test`
