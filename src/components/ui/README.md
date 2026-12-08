# UI Primitives (`src/components/ui`)

## Overview
Reusable, domain-agnostic UI primitives, form controls, overlays, date/time pickers, theme previews, and charting wrappers shared across the application. Components wrap Radix UI, Base UI, `cmdk`, `react-day-picker`, Recharts, `@visx`, and `motion/react` with Tailwind CSS class merging (`@/lib/utils:cn`) and light/dark theme styling. No subdirectories exist under `src/components/ui`.

## Interface
- **Dialogs & Overlays**:
  - `[alert-dialog.tsx:AlertDialog]`, `[alert-dialog.tsx:AlertDialogTrigger]`, `[alert-dialog.tsx:AlertDialogContent]`, `[alert-dialog.tsx:AlertDialogHeader]`, `[alert-dialog.tsx:AlertDialogFooter]`, `[alert-dialog.tsx:AlertDialogTitle]`, `[alert-dialog.tsx:AlertDialogDescription]`, `[alert-dialog.tsx:AlertDialogAction]`, `[alert-dialog.tsx:AlertDialogCancel]`
  - `[dialog.tsx:Dialog]`, `[dialog.tsx:DialogContent]`, `[dialog.tsx:DialogHeader]`, `[dialog.tsx:DialogFooter]`, `[dialog.tsx:DialogTitle]`, `[dialog.tsx:DialogDescription]`
  - `[dropdown-menu.tsx:DropdownMenu]`, `[dropdown-menu.tsx:DropdownMenuTrigger]`, `[dropdown-menu.tsx:DropdownMenuContent]`, `[dropdown-menu.tsx:DropdownMenuItem]`, `[dropdown-menu.tsx:DropdownMenuGroup]`, `[dropdown-menu.tsx:DropdownMenuLabel]`, `[dropdown-menu.tsx:DropdownMenuSeparator]`
  - `[popover.tsx:Popover]`, `[popover.tsx:PopoverTrigger]`, `[popover.tsx:PopoverContent]`
  - `[tooltip.tsx:Tooltip]`, `[tooltip.tsx:TooltipTrigger]`, `[tooltip.tsx:TooltipContent]`, `[tooltip.tsx:TooltipProvider]`
- **Inputs, Selection & Command Palette**:
  - `[button.tsx:Button]`, `[button.tsx:buttonVariants]`
  - `[badge.tsx:Badge]`
  - `[card.tsx:Card]`, `[card.tsx:CardHeader]`, `[card.tsx:CardFooter]`, `[card.tsx:CardTitle]`, `[card.tsx:CardDescription]`, `[card.tsx:CardContent]`
  - `[checkbox.tsx:Checkbox]`, `[switch.tsx:Switch]`, `[input.tsx:Input]`, `[textarea.tsx:Textarea]`, `[label.tsx:Label]`, `[skeleton.tsx:Skeleton]`
  - `[combobox.tsx:ComboboxSize]`, `[combobox.tsx:ComboboxContext]`, `[combobox.tsx:Combobox]`, `[combobox.tsx:ComboboxChipsInput]`, `[combobox.tsx:ComboboxInput]`, `[combobox.tsx:ComboboxTrigger]`, `[combobox.tsx:ComboboxPopup]`, `[combobox.tsx:ComboboxItem]`, `[combobox.tsx:ComboboxSeparator]`, `[combobox.tsx:ComboboxGroup]`, `[combobox.tsx:ComboboxGroupLabel]`, `[combobox.tsx:ComboboxEmpty]`, `[combobox.tsx:ComboboxRow]`, `[combobox.tsx:ComboboxValue]`, `[combobox.tsx:ComboboxList]`, `[combobox.tsx:ComboboxClear]`, `[combobox.tsx:ComboboxStatus]`, `[combobox.tsx:ComboboxCollection]`, `[combobox.tsx:ComboboxChips]`, `[combobox.tsx:ComboboxChip]`, `[combobox.tsx:ComboboxChipRemove]`, `[combobox.tsx:useComboboxFilter]`, `[combobox.tsx:ComboboxPrimitive]`
  - `[command.tsx:Command]`, `[command.tsx:CommandInput]`, `[command.tsx:CommandList]`, `[command.tsx:CommandEmpty]`, `[command.tsx:CommandGroup]`, `[command.tsx:CommandItem]`
  - `[origin-select.tsx:Select]`, `[origin-select.tsx:SelectContent]`, `[origin-select.tsx:SelectItem]`, `[origin-select.tsx:SelectTrigger]`, `[origin-select.tsx:SelectValue]`
  - `[border-beam-search.tsx:BorderBeamSearch]`, `[border-beam-search.tsx:BorderBeamSearchProps]`, `[border-beam-search.tsx:borderBeamSearchVariants]`, `[border-beam-search.tsx:BorderBeam]`, `[border-beam-search.tsx:default]`, `[border-beam-search.tsx:BorderBeamColorVariant]`, `[border-beam-search.tsx:BorderBeamProps]`, `[border-beam-search.tsx:BorderBeamSize]`, `[border-beam-search.tsx:BorderBeamTheme]`
  - `[border-beam-search.demo.tsx:BorderBeamSearchDemo]`, `[border-beam-search.demo.tsx:default]`
- **Date & Time Pickers**:
  - `[calendar.tsx:Calendar]`
  - `[origin-calendar.tsx:Calendar]`
  - `[date-time-picker.tsx:default]` (`DateTimePicker`)
  - `[simple-date-picker.tsx:SimpleDatePicker]`
- **Charts**:
  - `[chart.tsx:ChartConfig]`, `[chart.tsx:ChartContainer]`, `[chart.tsx:ChartTooltip]`, `[chart.tsx:ChartTooltipContent]`, `[chart.tsx:ChartLegend]`, `[chart.tsx:ChartLegendContent]`
  - `[bar-chart.tsx:chartCssVars]`, `[bar-chart.tsx:Margin]`, `[bar-chart.tsx:TooltipData]`, `[bar-chart.tsx:TooltipRow]`, `[bar-chart.tsx:LineConfig]`, `[bar-chart.tsx:BarChartContextValue]`, `[bar-chart.tsx:useChart]`, `[bar-chart.tsx:ChartTooltipProps]`, `[bar-chart.tsx:ChartTooltip]`, `[bar-chart.tsx:GridProps]`, `[bar-chart.tsx:Grid]`, `[bar-chart.tsx:BarXAxisProps]`, `[bar-chart.tsx:BarXAxis]`, `[bar-chart.tsx:BarYAxisProps]`, `[bar-chart.tsx:BarYAxis]`, `[bar-chart.tsx:BarProps]`, `[bar-chart.tsx:Bar]`, `[bar-chart.tsx:LegendProps]`, `[bar-chart.tsx:Legend]`, `[bar-chart.tsx:LegendItemComponent]`, `[bar-chart.tsx:LegendMarker]`, `[bar-chart.tsx:LegendLabel]`, `[bar-chart.tsx:LinearGradient]`, `[bar-chart.tsx:PatternLinesProps]`, `[bar-chart.tsx:PatternLines]`, `[bar-chart.tsx:BarLineIndicatorProps]`, `[bar-chart.tsx:BarLineIndicator]`, `[bar-chart.tsx:BarChartProps]`, `[bar-chart.tsx:BarChart]`, `[bar-chart.tsx:default]`
- **Motion & Theme Widgets**:
  - `[playful-todolist.tsx:PlayfulTodoItem]`, `[playful-todolist.tsx:PlayfulTodolist]`
  - `[shining-text.tsx:ShiningText]`
  - `[theme-previews.tsx:DarkThemePreview]`, `[theme-previews.tsx:WhiteThemePreview]`
  - `[theme-toggle.tsx:ThemeToggleOption]`, `[theme-toggle.tsx:ThemeToggle]`

## Invariants
- `[bar-chart.tsx:useChart]` throws if called outside `<BarChart>` (`BarChartProvider`); `[chart.tsx:useChart]` throws if called outside `<ChartContainer />`.
- `[bar-chart.tsx:BarChartInner]` suppresses rendering when measured container `width < 10 || height < 10`, enables pointer interaction (`handleMouseMove`/`handleMouseLeave`) only after `isLoaded` becomes `true`, and `[bar-chart.tsx:extractBarConfigs]` discovers `<Bar>` series by scanning direct `children` of `BarChart`.
- `[bar-chart.tsx:BarLineIndicator]` renders `null` when fewer than 2 points are present.
- `[border-beam-search.tsx:BorderBeamSearch]` keeps `focus-within` ring styles on an outer non-`overflow-hidden` wrapper outside the `rounded-[64px]` `overflow-hidden` beam container so keyboard focus outlines are not clipped, and pauses the beam animation when `disabled` or `prefersReducedMotion` is active.
- `[combobox.tsx:Combobox]` shares `chipsRef` via `[combobox.tsx:ComboboxContext]` so `[combobox.tsx:ComboboxPopup]` anchors to `[combobox.tsx:ComboboxChips]` unless an explicit `anchor` prop overrides it.
- `[date-time-picker.tsx:DateTimePicker]` preserves LTR layout, Western numerals (`numerals="latn"`), and Sunday-first grids (`weekStartsOn={0}`) regardless of `lang`, restricts minute selection to `00`/`15`/`30`/`45`, and zeroes seconds and milliseconds on emitted `Date` instances. Optional `onTimeChange` reports each user hour/minute/AM-PM pick as a 24-hour time, including while no date is selected.
- `[simple-date-picker.tsx:SimpleDatePicker]` normalizes valid typed/selected dates to `yyyy-MM-dd` strings, emits `""` when cleared, and bounds calendar dropdown navigation between `2015-01` and `2040-12`.
- `[button.tsx:Button]` applies `suppressHydrationWarning` on its root element (`Slot` or `button`).
- `[dialog.tsx:DialogContent]` renders a screen-reader-accessible close button (`closeLabel = "Close"`) unless `hideClose` is `true`.

## Side Effects
- **DOM Portals**: `[alert-dialog.tsx:AlertDialogContent]`, `[dialog.tsx:DialogContent]`, `[dropdown-menu.tsx:DropdownMenuContent]`, `[origin-select.tsx:SelectContent]`, `[popover.tsx:PopoverContent]`, `[tooltip.tsx:TooltipContent]`, and `[combobox.tsx:ComboboxPopup]` portal overlay elements into `document.body`; `[bar-chart.tsx:ChartTooltip]`, `[bar-chart.tsx:BarXAxis]`, and `[bar-chart.tsx:BarYAxis]` portal overlays into `containerRef.current`.
- **Dynamic Stylesheet Injection**: `[chart.tsx:ChartStyle]` injects a `<style>` element via `dangerouslySetInnerHTML` to define scoped `--color-*` CSS variables under `[data-chart=<id>]` and `.dark [data-chart=<id>]`.
- **Browser APIs & Timers**: `[border-beam-search.tsx:usePrefersReducedMotion]` subscribes to `window.matchMedia("(prefers-reduced-motion: reduce)")` change events; `[border-beam-search.tsx:BorderBeamSearch]` calls `inputRef.current?.focus()` on clear; `[bar-chart.tsx:BarChartInner]` uses `setTimeout` (`animationDuration`) for entry completion; `[bar-chart.tsx:TooltipContent]` uses `requestAnimationFrame` for measured height transitions.
- **No Persistence/Network**: Components only mutate local React state or invoke caller-provided callbacks (`onChange`, `setDate`, `onCheckedChange`).

## Verification
- Run: `pnpm test`
