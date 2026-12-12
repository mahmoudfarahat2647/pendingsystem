# Shared Components

## Overview
Cross-cutting application shell, navigation, global search, grid column configuration, stage/row modals, toolbar controls, and localization wrappers shared across all protected operational stages.

## Interface

### App Shell, Navigation & Session
- `[AppShell.tsx:AppShell]`: Top-level client shell composing `SessionGuard`, `Sidebar`, `Header`, `MainContentWrapper`, and `ClientErrorBoundary`, while enabling `useOrdersRealtimeSync(pathname === "/orders")`.
- `[MainContentWrapper.tsx:MainContentWrapper]`: Wraps children in `ReleaseGateProvider`, runs `useAutoMoveVins()`, and swaps route children for lazy-loaded `SearchResultsView` whenever `searchTerm` is non-empty.
- `[Sidebar.tsx:Sidebar]`: Collapsible navigation sidebar (`Dashboard`, `Orders`, `Main Sheet`, `Call`, `Booking`, `Archive`, `Freeze`, `Reports`), user profile/settings trigger, `SidebarUserMenu`, and unsaved-VIN navigation confirmation dialog.
- `[SidebarUserMenu.tsx:SidebarUserMenu]`: Dropdown menu triggering `authClient.signOut()` and redirecting to `/login`.
- `[SessionGuard.tsx:SessionGuard]`: Headless session watcher driving persistent expiry-warning and auto-signout flows via `useSessionStatus`.
- `[ClientErrorBoundary.tsx:ClientErrorBoundary]`: React error boundary distinguishing `ChunkLoadError` (offering page reload) from component errors (offering state reset).
- `[Header.tsx:Header]`: Memoized top bar providing debounced global search (`Cmd/Ctrl+K`) with recent-search portal, draft undo/redo/save shortcuts (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Y`/`Shift+Z`, `Cmd/Ctrl+S`), throttled notification/maintenance polling, company CSV export, `TodoButton`, `BookingInquiryButton`, and `NotificationsDropdown`.
- `[HeaderIconButton.tsx:headerIconButtonClass]` & `[HeaderIconButton.tsx:HeaderCountBadge]`: Shared round icon-button style builder and top-right count pill (`"9+"` cap).
- `[headerNotificationPolling.ts:NOTIFICATION_CHECK_INTERVAL_MS]`, `[headerNotificationPolling.ts:NOTIFICATION_INITIAL_DELAY_MS]`, & `[headerNotificationPolling.ts:shouldRunNotificationCheck]`: Polling cadence constants (`10_000` ms interval, `3_000` ms initial delay) and 8-second freshness/version gate.
- `[NotificationsDropdown.tsx:NotificationsDropdown]` & `[NotificationsDropdown.tsx:resolveNotificationStage]`: Notification bell popover, `release_followup` snooze-on-dismiss handler, stage/VIN navigation, and draft-aware stage resolution.
- `[Logo.tsx:Logo]`: Inline SVG brand icon for the sidebar header.

### Global Search & Grid Configuration
- `[SearchResultsView.tsx:SearchResultsView]`: Global Search workspace orchestrating `SearchResultsHeader`, `SearchToolbar`, `SearchResultsGrid`, `BookingCalendarModal`, `ArchiveReasonModal`, `ConfirmDialog`, `MoveToMainConfirmDialog`, inline Reorder dialog, and `RowModals`.
- `[GridConfig.tsx:getBaseColumns]`, `[GridConfig.tsx:getOrdersColumns]`, `[GridConfig.tsx:getMainSheetColumns]`, `[GridConfig.tsx:getBookingColumns]`, `[GridConfig.tsx:getCallColumns]`, `[GridConfig.tsx:getFreezeColumns]`, `[GridConfig.tsx:getGlobalSearchWorkspaceColumns]`, & `[GridConfig.tsx:SearchHeaderCheckboxState]`: Shared AG Grid column definition factories across all stages and Global Search.

### Modals & Dialogs
- `[BookingCalendarModal.tsx:BookingCalendarModal]`: Three-column scheduling dialog composing calendar grid, `BookingTasks`, customer list, details, and confirm footer.
- `[BookingInquiryButton.tsx:BookingInquiryButton]`: Header button displaying `useTodayBookingCount()` and mounting `BookingInquiryModal` only while open.
- `[BookingInquiryModal.tsx:BookingInquiryModal]`: Read-only three-column booking schedule inquiry dialog with search, incomplete-data fallback, and history dates.
- `[RowModals.tsx:RowModals]`: Coordinator rendering `EditNoteModal`, `EditReminderModal`, `EditAttachmentModal`, `ArchiveReasonModal`, and optional `FreezeReasonModal` for `currentRow`.
- `[EditNoteModal.tsx:EditNoteModal]`: Appends tagged user notes via `appendTaggedUserNote`, supports AlertDialog-gated history unlock, and scopes quick templates by `stage`.
- `[EditReminderModal.tsx:EditReminderModal]`: Date/time and subject editor with relative quick-date shortcut chips (`+2 Days`, `+1 Week`, `+10 Days` via `applyReminderDateOffset`/`isReminderOffsetActive`), validating new/changed reminders with `ReminderInputSchema`, quick templates, and clear confirmation.
- `[EditAttachmentModal.tsx:EditAttachmentModal]`: Manages up to 5 uploaded storage files (`uploadToStorage`/`deleteFromStorage`) plus sanitized external attachment links (`sanitizeAttachmentLink`).
- `[ArchiveReasonModal.tsx:ArchiveReasonModal]` & `[FreezeReasonModal.tsx:FreezeReasonModal]`: 200-character reason modals backed by `"reason"` quick-template queries/mutations.
- `[ReorderReasonDialog.tsx:ReorderReasonDialog]`: Controlled reason input dialog disabling confirm while `reason.trim()` is empty.
- `[ReleaseConfirmationModal.tsx:ReleaseConfirmationModal]` & `[ReleaseConfirmationModal.tsx:ReleaseConfirmationModalProps]`: Typed `"release"` confirmation dialog showing VIN, formatted mileage, and warranty repair system.
- `[ConfirmDialog.tsx:ConfirmDialog]`: Styled confirmation modal supporting `"default"`, `"destructive"`, and `"success"` variants and optional `requireTypeToConfirm`.
- `[MoveToMainConfirmDialog.tsx:MoveToMainConfirmDialog]`: `ConfirmDialog` wrapper re-verifying `moveToMainPermission` on confirmation.
- `[SettingsModal.tsx:SettingsModal]`: Lockable five-tab settings modal (`part-statuses`, `theme-color`, `backup-reports`, `permission`, `language`).

### Toolbar Controls, Filters, Badges & Visuals
- `[ToolbarBadge.tsx:ToolbarBadge]`, `[PrintLabelBadge.tsx:PrintLabelBadge]`, & `[StageTransferBadge.tsx:StageTransferBadge]`: Shared `role="group"` toolbar pill containers that set `lang` without `dir` to preserve button order across locales.
- `[GridToolsCapsule.tsx:GridToolsCapsule]` & `[GridToolsCapsule.tsx:GridToolsCapsuleProps]`: Shared right-hand `role="group"` toolbar capsule grouping Extract, Toggle filters, and `LayoutSaveButton`.
- `[MoveToMainButton.tsx:MoveToMainButton]`: Icon action button for moving eligible rows to Main Sheet.
- `[CopyForEmailButton.tsx:CopyForEmailButton]`: Copies `EmailTableRow[]` as both `text/html` and `text/plain` via `ClipboardItem` and `buildEmailTableClipboard`.
- `[SelectAllByVinButton.tsx:SelectAllByVinButton]`: Icon button triggering VIN-grouped row selection.
- `[SelectionToolsBadge.tsx:SelectionToolsBadge]`: `ToolbarBadge` pill grouping `CopyForEmailButton` and `SelectAllByVinButton` on stage toolbars.
- `[LayoutSaveButton.tsx:LayoutSaveButton]`: Column layout dropdown (`Save Current Layout` with confirmation popover, `Save as Default`, `Reset to Default`).
- `[RowValueFilter.tsx:RowValueFilter]`: Multi-select chip combobox filter backed by `RowValueFilterOption[]`.
- `[EditableSelect.tsx:EditableSelect]`: Searchable combobox supporting inline option creation and deletion (excluding `protectedOptions`).
- `[ColorPicker.tsx:ColorPicker]`: Preset swatch, hex input, and native color picker popover.
- `[CompanyLogo.tsx:CompanyLogo]`: Inline SVG mark for normalized `"Zeekr"` and `"Renault"` company values.
- `[InfoLabel.tsx:InfoLabel]`: Three-column inspection banner displaying customer, VIN, part, and warranty dates (expanding warranty footer when `repairSystem === "ضمان"`).
- `[CallCustomerCounter.tsx:CallCustomerCounter]`: Displays unique non-empty normalized VIN count (`1 Customer` / `N Customers`).
- `[VINLineCounter.tsx:VINLineCounter]`: Displays total row count followed by the unique non-empty VIN count.
- `[LocalizedScope.tsx:LocalizedScope]`: Wraps leaf translated text in `<span lang="ar" dir="rtl" className="font-arabic">` when `lang !== "en"`.

### Subdirectories
- [release](./release/README.md) — App-wide `ReleaseGateProvider` serialization and follow-up scheduling.
- [search](./search/README.md) — Global Search workspace grid, header, toolbar, and filter/action hooks.
- [settings](./settings/README.md) — Settings modal tabs for part statuses, permissions, theme, and language.
- [todos](./todos/README.md) — Header to-do popover, form dialog, and date/time formatting helpers.

## Invariants
- `[GridConfig.tsx:getBaseColumns]`: The `row-actions` column MUST use its composite `valueGetter` (`id` + note/reminder/attachment presence) and never revert to `field: "id"`, or AG Grid suppresses cell re-renders when metadata changes.
- `[GridConfig.tsx:getGlobalSearchWorkspaceColumns]`: Global Search columns and the pinned `search-checkbox` column MUST NOT be restricted or removed (`THIS IS A COMMAND CENTER`).
- `[NotificationsDropdown.tsx:resolveNotificationStage]`: Active draft overlays coerce unloaded stages to `[]`, so `resolveNotificationStage` tracks `hasIncompleteCoverage` and falls back to `notificationPath` only when the row did not disappear from `baselineByStage`.
- `[NotificationsDropdown.tsx:NotificationsDropdown]`: Dismissing a `release_followup` notification (individually or via Clear All) snoozes it for two calendar months instead of permanently deleting it; failed snoozes restore the notification.
- `[BookingInquiryButton.tsx:BookingInquiryButton]` & `[BookingInquiryModal.tsx:BookingInquiryModal]`: `BookingInquiryModal` must only mount while `isOpen` is true because `useBookingCalendar` issues stage queries unconditionally; `isUnavailable` gates on `!isLoadingBookings && !isBookingDataComplete` so paused/offline queries never render booked days as archived.
- `[RowModals.tsx:RowModals]` & `[EditNoteModal.tsx:EditNoteModal]`: When `currentRow.stage` does not normalize to an `OrderStage`, `resolvedStage` stays `undefined` and quick templates are disabled instead of falling back to another stage's templates.
- `[SettingsModal.tsx:SettingsModal]`: Unlocking requires a configured `NEXT_PUBLIC_SETTINGS_PASSWORD` match (no fallback password); `theme-color` and `language` tabs remain unlocked at all times.
- `[Header.tsx:Header]`: Keyboard shortcuts (`Cmd/Ctrl+K`, `Z`, `Y`, `Shift+Z`, and `S` save trigger) do not fire while focus is inside `INPUT`, `TEXTAREA`, `contentEditable`, or `.ag-cell-edit-wrapper` (`Ctrl/Cmd+S` always calls `preventDefault()`).
- `[EditAttachmentModal.tsx:EditAttachmentModal]`: Enforces max 5 files, `isSupportedAttachmentFile`, and `isValidFileSize`; newly uploaded uncommitted files (`sessionUploads`) are deleted from storage on cancel, while previously saved removed files (`removedPaths`) are deleted only after `onSave` succeeds.
- `[LocalizedScope.tsx:LocalizedScope]`: Must wrap leaf text blocks only (never flex/grid layout containers) so layout direction and icon ordering remain LTR.

## Side Effects
- `[AppShell.tsx:AppShell]` & `[MainContentWrapper.tsx:MainContentWrapper]`: Subscribe to Supabase realtime order sync on `/orders` and run automatic VIN move watchers (`useAutoMoveVins`).
- `[Header.tsx:Header]`: Attaches global `keydown`, `resize`, `mousedown`, and `"check-notifications"` window/document listeners, polls `checkNotifications()`, `runMaintenance()`, and `runReleaseFollowUpMaintenance()`, updates `useAppStore` search state, and exports system CSVs via `queryClient.fetchQuery` + `orderService.fetchMappedOrders`.
- `[Sidebar.tsx:Sidebar]` & `[SidebarUserMenu.tsx:SidebarUserMenu]` & `[SessionGuard.tsx:SessionGuard]`: Read/refresh Better Auth sessions (`authClient`), sign out, clear `currentEditVin`, and navigate via `next/navigation` router.
- `[EditAttachmentModal.tsx:EditAttachmentModal]`: Uploads/deletes files in Supabase Storage (`uploadToStorage`, `deleteFromStorage`), opens public URLs in new tabs, and writes links to `navigator.clipboard`.
- `[CopyForEmailButton.tsx:CopyForEmailButton]` & `[NotificationsDropdown.tsx:NotificationsDropdown]`: Write to `navigator.clipboard` and invoke `toast` / `useUpsertReleaseFollowUpMutation`.
- `[ArchiveReasonModal.tsx:ArchiveReasonModal]`, `[FreezeReasonModal.tsx:FreezeReasonModal]`, `[EditNoteModal.tsx:EditNoteModal]`, & `[EditReminderModal.tsx:EditReminderModal]`: Query and mutate quick templates via React Query (`useQuickTemplatesQuery`, `useAddQuickTemplateMutation`, `useRemoveQuickTemplateMutation`).

## Verification
- Run: `pnpm test`
