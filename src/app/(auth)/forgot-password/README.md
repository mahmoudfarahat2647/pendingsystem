# Forgot Password Page

## Overview
Public Next.js App Router page for the `(auth)` route group that renders the password reset request screen for unauthenticated users.

## Interface
- `[page.tsx:ForgotPasswordPage]`: Default-exported React component rendering `AuthPageShell` (`title="Reset password"`, `subtitle="Enter your username to receive a reset link"`) around `ForgotPasswordForm`.

## Invariants
- `[page.tsx:ForgotPasswordPage]`: Remains a thin composition wrapper delegating form state, validation, and submission to `ForgotPasswordForm` (`@/components/auth/ForgotPasswordForm`) inside `AuthPageShell` (`@/components/auth/AuthPageShell`).

## Side Effects
- None directly in `[page.tsx:ForgotPasswordPage]`.

## Verification
- Run: `pnpm test`
