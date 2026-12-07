# providers

## Overview
Root and route-level client context providers for React Query state, tooltip context, theme enforcement, and Sonner toast theming.

## Interface
- `[ForceDarkTheme.tsx:ForceDarkTheme]` — Effect-only client component (`returns null`) that forces dark mode while mounted and restores the saved theme on unmount.
- `[QueryProvider.tsx:default]` (`QueryProvider`) — Client provider creating a per-mount `QueryClient`, registering `ordersQueryAdapter`, wrapping children in `QueryClientProvider` and `TooltipProvider`, and loading `ReactQueryDevtools` (`ssr: false`) in development.
- `[ThemedToaster.tsx:ThemedToaster]` — Renders Sonner `<Toaster position="bottom-right" richColors />` with `"light"` or `"dark"` theme synchronized to `useTheme()` and `isAlwaysDarkPath()`.

## Invariants
- `[QueryProvider.tsx:QueryProvider]` — Instantiates one isolated `QueryClient` per mount via a pure `useState(() => createAppQueryClient())` initializer, and pairs `setOrdersQueryAdapter` with `clearOrdersQueryAdapter` inside `useEffect` so StrictMode double-invocations remain balanced.
- `[ForceDarkTheme.tsx:ForceDarkTheme]` — Forces `"dark"` in `useLayoutEffect` before paint and restores `getCurrentTheme()` on cleanup.
- `[ThemedToaster.tsx:ThemedToaster]` — Uses `"dark"` whenever `isAlwaysDarkPath(pathname ?? "")` is true, even if `theme === "white"`.

## Side Effects
- `[ForceDarkTheme.tsx:ForceDarkTheme]` — Mutates DOM theme classes via `applyThemeClass("dark")` on mount and `applyThemeClass(getCurrentTheme())` on unmount.
- `[QueryProvider.tsx:QueryProvider]` — Registers and clears the module-level `ordersQueryAdapter` via `setOrdersQueryAdapter(createReactQueryAdapter(queryClient))` and `clearOrdersQueryAdapter()`.

## Verification
- Run: `pnpm test`
