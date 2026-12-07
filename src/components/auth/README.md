# auth

## Overview
Public authentication UI components for login, forgot-password, and password-reset flows, backed by `react-hook-form`, Zod schemas (`@/schemas/auth.schema`), Better Auth (`@/lib/auth-client`), and a shared glassmorphism page shell.

## Interface
- `[AuthPageShell.tsx:AuthPageShell]` — Layout wrapper rendering `/login-background-canyon.webp`, glass card container, optional `title`/`subtitle`, `children`, and client-only `ShiningText` (`ssr: false`).
- `[authStyles.ts:authLabelClass]` — Shared label Tailwind class string for auth forms.
- `[authStyles.ts:authInputWrapClass]` — Shared input wrapper Tailwind class string with focus ring styling.
- `[authStyles.ts:authInputClass]` — Shared input element Tailwind class string including autofill styling.
- `[authStyles.ts:authEyeButtonClass]` — Shared password-visibility toggle button class string.
- `[authStyles.ts:authFieldErrorClass]` — Shared field validation error text class string.
- `[authStyles.ts:authSubmitClass]` — Shared primary submit button class string.
- `[authStyles.ts:authLinkClass]` — Shared secondary navigation link class string.
- `[ForgotPasswordForm.tsx:ForgotPasswordForm]` — Username-based password reset request form validated with `ForgotPasswordFormSchema`.
- `[LoginForm.tsx:LoginForm]` — Username/password sign-in form validated with `LoginFormSchema`, supporting `expired?: boolean` session-expiry alert and password visibility toggle.
- `[ResetPasswordForm.tsx:ResetPasswordForm]` — Password reset completion form validated with `ResetPasswordFormSchema` using the `token` search param.

## Invariants
- `[ForgotPasswordForm.tsx:ForgotPasswordForm]` — Swallows network/fetch failures on `POST /api/password-reset/request` and always displays the generic success confirmation (`submitted = true`) to prevent username enumeration.
- `[ResetPasswordForm.tsx:ResetPasswordForm]` — Renders an invalid/missing token notice instead of the form whenever `searchParams.get("token")` is falsy (`!token`).
- `[LoginForm.tsx:LoginForm]` — Registers the `ldrs` `mirage` custom element only when `"customElements" in window`, and redirects to `"/dashboard"` only when `authClient.signIn.username` succeeds without `result.error`.

## Side Effects
- `[ForgotPasswordForm.tsx:ForgotPasswordForm]` — Sends `POST /api/password-reset/request` with `{ username }` via `fetch`.
- `[LoginForm.tsx:LoginForm]` — Dynamically imports `"ldrs"` and calls `mirage.register()`; reads and writes `localStorage["login-username"]`; calls `authClient.signIn.username(...)`; navigates via `router.replace("/dashboard")`.
- `[ResetPasswordForm.tsx:ResetPasswordForm]` — Reads `token` from `useSearchParams()`; calls `authClient.resetPassword({ newPassword, token })`; schedules `setTimeout(() => router.replace("/login"), 2000)` on success.

## Verification
- Run: `pnpm test`
