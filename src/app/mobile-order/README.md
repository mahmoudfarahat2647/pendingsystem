# Mobile Order Route

## Overview
Public `/mobile-order` intake route providing a dark-themed quick-order submission page (`page.tsx`) and non-indexed layout wrapper (`layout.tsx`).

## Interface
- `[layout.tsx:metadata]` — Next.js metadata setting `title: "Quick Order"` and `robots: { index: false, follow: false }`.
- `[layout.tsx:MobileOrderLayout]` — Default layout component wrapping children with `ForceDarkTheme`.
- `[page.tsx:MobileOrderPage]` — Default client page component rendering the quick-order intake form (`company`, `customerName`, `mobile`, `vin`, `sabNumber`, `model`, `repairSystem`, and dynamic `parts` rows).

## Invariants
- `[layout.tsx:metadata]`, `[layout.tsx:MobileOrderLayout]` Route is excluded from search indexing and always wrapped in `ForceDarkTheme`.
- `[page.tsx:MobileOrderPage]` Requires selecting a `company` from `ALLOWED_COMPANIES` before submitting, resolves `"__custom__"` model/repair-system values from custom inputs (reusing a listed option that differs only by casing or spacing, via `matchExistingOption`), keeps at least one part row (`parts.length === 1` disables removal), and resets form state only after an `ok` response from `/api/mobile-order`.

## Side Effects
- `[page.tsx:MobileOrderPage]` Queries `app_settings` (`models`, `repairSystems`) via `useAppSettingsQuery`, posts JSON payloads to `/api/mobile-order` via `fetch`, generates part row IDs with `crypto.randomUUID()`, and triggers `sonner` toast notifications.
- `[layout.tsx:MobileOrderLayout]` Mounts `ForceDarkTheme`, mutating document theme state for the route.

## Verification
- Run: `pnpm test`
