# App Router (`src/app`)

## Overview
Next.js 15 App Router root housing global layout/metadata/styling, error boundary, session-aware root redirect, crawler metadata routes, and route-group partitions for authenticated workspaces, public auth pages, public mobile intake, and API handlers.

## Interface
- `[layout.tsx:metadata]`: Global Next.js `Metadata` (`metadataBase` from `NEXT_PUBLIC_SITE_URL` with `http://localhost:3000` fallback, title, description, canonical `/`, `/favicon.svg`).
- `[layout.tsx:RootLayout]`: Default-exported root layout rendering `<html lang="en" className="dark">` with pre-paint `THEME_INIT_SCRIPT`, bundled local `ibm-plex-sans-arabic` `--font-arabic` CSS variable, `QueryProvider`, and `ThemedToaster`.
- `[page.tsx:RootPage]`: Default-exported async Server Component querying `getServerSession()` and redirecting to `/dashboard` or `/login`.
- `[global-error.tsx:GlobalError]`: Client global error boundary rendering chunk-update refresh vs. generic error reload/retry UI.
- `[robots.ts:robots]`: MetadataRoute crawler policy allowing `/login`, `/forgot-password`, `/reset-password` and disallowing protected routes, `/api/`, and `/mobile-order`.
- `[sitemap.ts:sitemap]`: MetadataRoute sitemap emitting `${BETTER_AUTH_URL ?? "http://localhost:3000"}/login`.
- Protected App Routes: [./(app)/README.md](./(app)/README.md) - Authenticated stage workspaces (`orders`, `main-sheet`, `call-list`, `booking`, `freeze`, `archive`), `dashboard`, and `reports`.
- Auth Routes: [./(auth)/README.md](./(auth)/README.md) - Public `/login`, `/forgot-password`, and `/reset-password` pages with authenticated redirect guard.
- API Routes: [./api/README.md](./api/README.md) - All 14 Next.js App Router `/api/*` endpoint subsystems.
- Mobile Order Route: [./mobile-order/README.md](./mobile-order/README.md) - Public dark-themed quick-order intake route.

## Invariants
- `[layout.tsx:RootLayout]`: Keeps `<html lang="en">` without global `dir="rtl"` so overall layout remains LTR while translated Arabic leaves opt into RTL via `LocalizedScope`.
- `[layout.tsx:RootLayout]`: Injects static `THEME_INIT_SCRIPT` in `<head>` before paint and marks `<html>` / `<body>` with `suppressHydrationWarning`.
- `[page.tsx:RootPage]`: Performs server-side `getServerSession()` check and unconditionally terminates with `redirect("/dashboard")` or `redirect("/login")`.
- `[global-error.tsx:GlobalError]`: Treats `ChunkLoadError` or `"Loading chunk"` errors as update-available states hiding the `Try Again` reset button.
- `[robots.ts:robots]`: Disallows crawling of `/dashboard`, `/orders`, `/main-sheet`, `/call-list`, `/booking`, `/archive`, `/freeze`, `/api/`, and `/mobile-order`.

## Side Effects
- `[layout.tsx:RootLayout]`: Executes inline `THEME_INIT_SCRIPT` before first paint in the browser and mounts global `QueryProvider` and `ThemedToaster`.
- `[page.tsx:RootPage]`: Calls `getServerSession()` (Postgres session lookup) and triggers Next.js server `redirect()`.
- `[global-error.tsx:GlobalError]`: Logs caught errors via `logger.error("Global Error:", error)` and triggers `window.location.reload()` or `reset()` on user action.

## Verification
- Run: `pnpm test`
