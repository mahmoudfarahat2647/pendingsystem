# Source (`src`)

## Overview
Application source root for `pendingsystem`, containing the Edge/Next.js security middleware entrypoint (`src/middleware.ts`) and layered modules for App Router routes, UI components, pure domain logic, React hooks, i18n dictionaries, infrastructure/utilities, Zod schemas, services, Zustand stores, and shared types.

## Interface
- `[middleware.ts:middleware]`: Next.js middleware enforcing optimistic session-cookie gating on non-public paths and attaching security/CSP headers to responses.
- `[middleware.ts:config]`: Route `matcher` excluding `_next/static`, `_next/image`, `favicon.ico`, and static image/font asset extensions.
- App Router: [./app/README.md](./app/README.md) - Next.js 15 App Router layouts, pages, metadata routes, and `/api/*` handlers.
- Components: [./components/README.md](./components/README.md) - Feature toolbars/modals, AG Grid wrappers, `AppShell`, Global Search, and UI primitives.
- Domain: [./domain/README.md](./domain/README.md) - Pure TypeScript domain rules (booking inquiry, call groups, company normalization, order workflow/release gate/warranty, lost sales, todos).
- Hooks: [./hooks/README.md](./hooks/README.md) - React Query hooks, optimistic mutations, draft session orchestration, realtime sync, maintenance sweeps, and UI hooks.
- i18n: [./i18n/README.md](./i18n/README.md) - Static English and Arabic translation dictionaries and compile-time `TranslationKey` contracts.
- Lib: [./lib/README.md](./lib/README.md) - Env validation, Postgres/Supabase/Better Auth/Resend clients, QueryClient helpers, stage transition builders, printing, exports, and report generators.
- Schemas: [./schemas/README.md](./schemas/README.md) - Zod validation and normalization schemas for orders, forms, drafts, mobile intake, call groups, templates, follow-ups, settings, and todos.
- Services: [./services/README.md](./services/README.md) - Supabase/Postgres repositories, mappers, HTTP service clients, GitHub backup dispatch, storage stats, and maintenance services.
- Store: [./store/README.md](./store/README.md) - Persisted `useAppStore`, ephemeral `useLiveGridStore`, slice implementations, and `OrdersQueryAdapter`.
- Types: [./types/README.md](./types/README.md) - Shared TypeScript interfaces and ambient `ldrs` custom-element JSX declarations.
- Utils: [./utils/README.md](./utils/README.md) - Timezone-safe local date parsing and formatting (`parseDateLocal`, `safeFormatDate`).

## Invariants
- `[middleware.ts:middleware]`: Allows unauthenticated access only to `PUBLIC_PATHS` (`/login`, `/forgot-password`, `/reset-password`, `/api/auth`, `/api/health`, `/api/password-reset`, `/mobile-order`, `/api/mobile-order`, `/api/maintenance`) and subpaths; unauthenticated `/api/*` requests receive HTTP `401` JSON while page requests redirect to `/login`.
- `[middleware.ts:middleware]`: Uses an inline cookie presence check (`better-auth.session_token` or `__Secure-better-auth.session_token`) without importing `better-auth/cookies` or executing DB queries in Edge Runtime; authoritative DB session validation occurs in `(app)/layout.tsx` and `(auth)/layout.tsx`.
- `[middleware.ts:middleware]`: Strips `'unsafe-eval'` from `Content-Security-Policy` `script-src` and adds `Strict-Transport-Security` when `process.env.NODE_ENV === "production"`.

## Side Effects
- `[middleware.ts:middleware]`: Reads request cookies, issues Next.js redirects or `401` JSON responses, sets security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`, and production `Strict-Transport-Security`), and deletes `Server` and `X-Powered-By` headers.

## Verification
- Run: `pnpm test`
