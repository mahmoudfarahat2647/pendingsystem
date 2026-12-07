# Reset Password Page

## Overview
Public Next.js App Router page for the `(auth)` route group that renders the password-update form inside a React `Suspense` boundary.

## Interface
- `[page.tsx:ResetPasswordPage]`: Default-exported React component rendering `AuthPageShell` (`title="Set new password"`, `subtitle="Enter and confirm your new password"`) with a `<Suspense>`-wrapped `ResetPasswordForm` and a `"Loading..."` fallback element.

## Invariants
- `[page.tsx:ResetPasswordPage]`: Wraps `ResetPasswordForm` (`@/components/auth/ResetPasswordForm`) in `<Suspense>` with a non-null fallback so client-side token/search-param reads suspend cleanly during App Router rendering.

## Side Effects
- None directly in `[page.tsx:ResetPasswordPage]`.

## Verification
- Run: `pnpm test`
