# Grid Renderers (`src/components/grid/renderers`)

## Overview
Provides custom AG Grid React cell renderer components for order actions, booking dates, counter reading warnings, company logos, mobile numbers, part/order statuses, VIN badges, and warranty status.

## Interface
- `[index.ts]`: Barrel re-exporting `*` from `ActionCellRenderer`, `MobileCellRenderer`, `PartStatusRenderer`, `StatusRenderer`, `VinCellRenderer`, and `WarrantyRenderer`.
- `[ActionCellRenderer.tsx:ActionCellRenderer]`, `[ActionCellRenderer.tsx:ActionCellRendererCustomParams]`: Renders attachment (`Paperclip`), note (`StickyNote`), reminder (`Bell`), and conditional related-VIN (`Link2` with `Tooltip`) action buttons for a `PendingRow`, reading handlers and metadata from `params` or fallback `params.colDef?.cellRendererParams`.
- `[BookingDateRenderer.tsx:BookingDateRenderer]`: Renders `params.valueFormatted ?? params.value` and displays a `"Warranty expired"` tag (`data-testid="warranty-expired-tag"`) when `row?.rebookedFromArchive && isExpiredWarrantyRow(row)`.
- `[CntrRdgAlertIcon.tsx:CntrRdgAlertIcon]`: Renders a 32x32 animated SVG warning triangle taking `{ color: string }`.
- `[CntrRdgCellRenderer.tsx:CntrRdgCellRenderer]`: Formats `data.cntrRdg` with `toLocaleString()` (default `"0"`) and renders `CntrRdgAlertIcon` plus a threshold tooltip (`"high"` vs early warning) when `useAppStore` holds a matching `"cntr_rdg_warning"` notification.
- `[CompanyLogoRenderer.tsx:CompanyLogoRenderer]`: Normalizes `params.value` via `normalizeCompanyName` and renders `<CompanyLogo company={company} height={32} />` for `"Zeekr"` or `"Renault"`, or bold text for other non-empty names.
- `[MobileCellRenderer.tsx:MobileCellRenderer]`: Renders a Lucide `Phone` icon and `params.value` styled with `var(--grid-positive, #22c55e)`.
- `[PartStatusRenderer.tsx:PartStatusRenderer]`: Renders `"No Stats"` (or `no_stats` label from `partStatuses`) when empty/`"No Stats"`, or a colored circular indicator matching `partStatuses` by `label` with `bg-gray-400` fallback.
- `[StatusRenderer.tsx:StatusRenderer]`: Renders `params.value` (default `"Pending"`) using matching `partStatuses` entries (applying `.status-chip` and `--status-color` for `#`/`rgb` colors) or amber styling when `"REORDER"`.
- `[VinCellRenderer.tsx:VinCellRenderer]`: Renders `params.value` inside a pill badge styled via `getVinColor(vin)`.
- `[WarrantyRenderer.tsx:WarrantyRenderer]`: Displays `calculateRemainingTime(data.endWarranty)` (or `"N/A"`) in red when `"Expired"` or empty, with a `title` showing `data.startWarranty` and `data.endWarranty`.

## Invariants
- `[ActionCellRenderer.tsx:ActionCellRenderer]`: Returns `null` when `params.data` is undefined; disables edit buttons (`disabled={isLocked}` and `pointer-events-none`) when `isLocked` is true; renders the related-VIN button only when `onRelatedVinClick`, a non-empty `normalizedVin`, `showLink` from `getRelatedVinPartsForStage`, and a matching `savedRow` (`savedRow.vin === normalizedVin && savedRow.stage === stage`) are present; stops click/mousedown/non-Tab-keydown propagation so grid row interaction is isolated.
- `[CntrRdgCellRenderer.tsx:CntrRdgCellRenderer]`: Uses a selector on `useAppStore` scoped to `n.type === "cntr_rdg_warning" && n.referenceId === data.id`.
- `[StatusRenderer.tsx:StatusRenderer]`: Preserves stored status colors untouched, passing them via the `--status-color` CSS variable for `.status-chip`.
- `[CompanyLogoRenderer.tsx:CompanyLogoRenderer]`, `[MobileCellRenderer.tsx:MobileCellRenderer]`, `[VinCellRenderer.tsx:VinCellRenderer]`, `[WarrantyRenderer.tsx:WarrantyRenderer]`: Return `null` when required cell `value` or `data` is missing.

## Side Effects
- `[ActionCellRenderer.tsx:ActionCellRenderer]`: Attaches and removes native DOM `"mousedown"` and `"click"` listeners on `relatedButtonRef.current` in `useEffect`, and invokes `onAttachClick`, `onNoteClick`, `onReminderClick`, or `onRelatedVinClick` callbacks on user interaction.
- `[CntrRdgCellRenderer.tsx:CntrRdgCellRenderer]`: Subscribes to `useAppStore` (`@/store/useStore`) for active notifications.

## Verification
- Run: `pnpm test`
