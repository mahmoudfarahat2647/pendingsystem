# Login Page

## Overview
Public Next.js App Router page for the `(auth)` route group that renders the workspace sign-in screen and passes session-expiration state from URL search parameters to the login form.

## Interface
- `[page.tsx:LoginPage]`: Default-exported async Server Component accepting `LoginPageProps` (`{ searchParams: Promise<{ expired?: string }> }`) and rendering `AuthPageShell` (`title="Welcome back"`, `subtitle="Sign in to your workspace."`) around `LoginForm`.

## Invariants
- `[page.tsx:LoginPage]`: Awaits `searchParams` as a `Promise` before accessing `params.expired`, matching Next.js 15 async request APIs.
- `[page.tsx:LoginPage]`: Passes `expired={params.expired === "1"}` to `LoginForm`, treating only the exact `"1"` query value as an expired-session indicator.

## Side Effects
- None directly in `[page.tsx:LoginPage]`.

## Verification
- Run: `pnpm test`
