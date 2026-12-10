# Booking Components

## Overview
UI components for the Booking stage grid toolbar, booking scheduling calendar, Booking Inquiry search/results views, and the booking sidebar (header, customer list, customer/vehicle details, required checks checklist, and confirmation footer). All booking-calendar state orchestration is delegated to the child hooks package.

## Interface
- `[BookingCalendarGrid.tsx:BookingCalendarGrid]`: Monthly calendar grid rendering month navigation, search-match highlights, active customer date rings, and per-day vehicle count badges (with opt-in Inquiry mode accessibility labels and archived-only dashed badge styling when `activityIndex` is provided).
- `[BookingInquirySearchField.tsx:BookingInquirySearchField]` and `[BookingInquirySearchField.tsx:BookingInquirySearchFieldProps]`: ForwardRef controlled search pill wrapping `BorderBeamSearch` with Booking Inquiry ARIA labels and `Escape`-to-clear handling.
- `[BookingInquirySearchResults.tsx:BookingInquirySearchResults]` and `[BookingInquirySearchResults.tsx:BookingInquirySearchResultsProps]`: Middle-column global visit search results list rendering `Active`/`Archived`/`Deleted` badges, VIN, formatted date, and an `aria-live="polite"` empty state.
- `[BookingSidebarCustomerList.tsx:BookingSidebarCustomerList]`: Sidebar list of day customers or search results with opt-in Inquiry mode `<bdi>` customer-name isolation and `Archived`/`Deleted` badges.
- `[BookingSidebarDetails.tsx:BookingSidebarDetails]`: Sidebar details panel showing either the selected booking (`Details` with consolidated notes popover, VIN/model, parts list, and clickable `Booking History` date pills) or `Preview New Booking` for grid-selected rows.
- `[BookingSidebarFooter.tsx:BookingSidebarFooter]`: Sidebar footer button that formats `selectedDate` as `"yyyy-MM-dd"` and invokes `onConfirm`, `onNoteReset`, and `onStatusReset`.
- `[BookingSidebarHeader.tsx:BookingSidebarHeader]`: Sidebar header rendering the close button and, when `selectedRows.length > 0`, the `New Booking` summary, customer `mobile` number, and controlled `bookingNote` input.
- `[BookingTasks.tsx:BookingTasks]`: Static three-item checklist (`warranty`, `km`, `early`) rendered with `PlayfulTodolist`.
- `[BookingToolbar.tsx:BookingToolbar]`: Stage toolbar for the `"booking"` grid integrating `GridToolsCapsule`, `CopyForEmailButton`, `SelectAllByVinButton`, `VINLineCounter`, `MoveToMainButton`, status dropdown, and stage-transfer/action buttons.
- [hooks](./hooks/README.md): Booking calendar state, Inquiry visit indexing, search filtering, and history navigation hook (`useBookingCalendar`).

## Invariants
- `BookingCalendarGrid` enables accessible Inquiry day labels, `aria-current="date"`, clickable faded days, and dashed archived-only day badges only when `activityIndex` is supplied; otherwise scheduling mode behavior and markup remain unchanged (`[BookingCalendarGrid.tsx:BookingCalendarGrid]`).
- `BookingInquirySearchField` intercepts `Escape` only when `value.length > 0 && !disabled`, calling `preventDefault()`, `stopPropagation()`, and `nativeEvent.stopImmediatePropagation()` before `onClear()` so outer modal escape handlers do not close prematurely (`[BookingInquirySearchField.tsx:BookingInquirySearchField]`).
- `BookingSidebarCustomerList` enters Inquiry mode when either `activityIndex` or `visitStatusByLineId` is provided, preferring `visitStatusByLineId` for `Archived`/`Deleted` status and falling back to `isBookedVehicleArchived` only when `visitStatusByLineId` is `undefined` (`[BookingSidebarCustomerList.tsx:BookingSidebarCustomerList]`).
- `BookingSidebarFooter` disables confirmation whenever `Boolean(searchQuery)`, `selectedRowsLength === 0`, or `isDateInPast` is true, and passes `preBookingStatus.trim() ? preBookingStatus : undefined` to `onConfirm` (`[BookingSidebarFooter.tsx:BookingSidebarFooter]`).
- `BookingSidebarHeader` accepts `preBookingStatus`, `setPreBookingStatus`, and `bookingStatuses` in its props contract without rendering a status control (`[BookingSidebarHeader.tsx:BookingSidebarHeader]`).
- `BookingTasks` holds checked item state strictly in memory via `PlayfulTodolist` with no persistence (`[BookingTasks.tsx:BookingTasks]`).
- `BookingToolbar` gates `Reserve/Print Label`, `Update Status`, `Delete`, and `MoveToMainButton` on `selectedRows.length > 0`; gates `Archive`, `Freeze`, and `Reorder` on `selectedRows.length > 0 && !hasMixedVins`; and additionally gates `Reschedule Booking` on `!draftDirty` (`[BookingToolbar.tsx:BookingToolbar]`).

## Side Effects
- `BookingToolbar` subscribes to `"booking"` column layout tracking via `useColumnLayoutTracker("booking")` (wired to `GridToolsCapsule` save/save-as-default/reset callbacks) and reads grid selection formatting via `useCopyForEmailRows(selectedRows, gridApi)` (`[BookingToolbar.tsx:BookingToolbar]`).
- `BookingInquirySearchField`, `BookingInquirySearchResults`, `BookingSidebarCustomerList`, `BookingSidebarDetails`, `BookingSidebarFooter`, `BookingSidebarHeader`, and `BookingCalendarGrid` emit user actions strictly through caller-supplied callbacks (`onChange`, `onClear`, `onSelectResult`, `setSelectedBookingId`, `onHistoryDateClick`, `onConfirm`, `onNoteReset`, `onStatusReset`, `setBookingNote`, `onClose`, `onMonthChange`, `onDateSelect`) without direct network or storage writes.

## Verification
- Run: `pnpm test`
