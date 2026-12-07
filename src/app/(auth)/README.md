# Auth Route Group `(auth)`

## Overview
Next.js App Router route group for public authentication pages (`/login`, `/forgot-password`, `/reset-password`). Provides a shared server-side layout guard that redirects already-authenticated users to `/dashboard` while allowing unauthenticated requests to render child auth routes.

## Interface
- `[layout.tsx:AuthLayout]`: Default-exported async Server Component accepting `{ children: React.ReactNode }` and returning `<>{children}</>` unless an active session triggers a redirect.
- Subdirectories:
  - `[forgot-password](./forgot-password/README.md)` — Password reset request page (`/forgot-password`)
  - `[login](./login/README.md)` — Workspace sign-in page (`/login`)
  - `[reset-password](./reset-password/README.md)` — New password entry page (`/reset-password`)

## Invariants
- `[layout.tsx:AuthLayout]`: Checks `cookies()` for `"better-auth.session_token"` or `"__Secure-better-auth.session_token"` before calling `getServerSession()`, avoiding unnecessary session lookups when no session cookie is present.
- `[layout.tsx:AuthLayout]`: Redirects unconditionally to `"/dashboard"` whenever `getServerSession()` returns a truthy session.

## Side Effects
- `[layout.tsx:AuthLayout]`: Reads request cookies via `cookies()` (`next/headers`), executes an authoritative session check via `getServerSession()` (`@/lib/auth-session`) when a session cookie exists, and invokes `redirect("/dashboard")` (`next/navigation`) for authenticated users.

## Verification
- Run: `pnpm test`
