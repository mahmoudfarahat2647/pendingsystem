# pendingsystem

## Overview
`pendingsystem` is a private Next.js 15 workflow application for managing pending automotive parts across five operational stages: Orders, Main Sheet, Call List, Booking, and Archive.

The current implementation uses:

- Better Auth for admin-only sign-in
- Supabase for operational data, reminders, attachments, and report settings
- React Query for server-state fetching and optimistic mutations
- Zustand for persisted UI preferences, notifications, layouts, and draft-session recovery
- AG Grid for the main desktop workspaces

## Quick Start
1. Install dependencies.

   ```bash
   pnpm install
   ```

2. Copy the environment template.

   ```bash
   cp .env.example .env.local
   ```

3. Fill in the minimum variables needed to boot the app:

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `DATABASE_URL`
   - `BETTER_AUTH_URL`
   - `BETTER_AUTH_SECRET`
   - `RESEND_API_KEY`
   - `RESEND_FROM_EMAIL`

4. Add optional variables as needed:

   - `NEXT_PUBLIC_SETTINGS_PASSWORD` for the client-side settings lock
   - `NEXT_PUBLIC_SUPABASE_ATTACHMENTS_BUCKET` to override the default `attachments` bucket
   - `SUPABASE_SERVICE_ROLE_KEY` for `/api/storage-stats` and the backup script
   - `GITHUB_PAT`, `GITHUB_OWNER`, `GITHUB_REPO` for the manual backup trigger
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` for backup-report emails
   - `AUTH_ADMIN_*` values if you want to seed the first admin account

5. Start the development server.

   ```bash
   pnpm dev
   ```

6. Optionally seed the first admin user after your Better Auth tables exist.

   ```bash
   pnpm auth:seed-admin
   ```

Then open `http://localhost:3000`. Unauthenticated users are redirected to `/login`, and authenticated users land on `/dashboard`.

## Development Commands
```bash
pnpm dev                     # Next.js dev server
pnpm build                   # Production build
pnpm start                   # Start the production server
pnpm lint                    # Biome check
pnpm lint:fix                # Biome check with writes
pnpm lint:fix:staged         # Fix staged files
pnpm lint:fix:staged:unsafe  # Unsafe Biome fixes for staged files
pnpm type-check              # TypeScript (no emit)
pnpm test                    # Vitest run
pnpm test:watch              # Vitest watch mode
pnpm test:ui                 # Vitest UI
pnpm docs                    # Print the main doc entrypoints
pnpm docs:serve              # Serve docs from the repo root on port 8080
pnpm docs:validate           # Validate top-level docs
pnpm docs:extract            # Extract JSDoc-derived documentation data
pnpm auth:seed-admin         # Create the initial admin user
pnpm commit                  # Run the helper commit script
```

There is currently no `e2e` or Playwright script in `package.json`; the committed automated test surface is Vitest-based.

## Project Structure
```text
src/
  app/                Next.js routes, layouts, metadata routes, and API handlers
  components/         Shared UI plus feature-specific React components
  hooks/              Query hooks and UI hooks
  lib/                Auth, Supabase, printing, exports, and shared helpers
  schemas/            Zod schemas for forms and normalized rows
  services/           Supabase-facing service layer
  store/              Zustand store and slices
  test/               Vitest suites and test helpers
docs/                 Protected feature references and design notes
scripts/              Backup, seed, docs, and helper scripts
supabase/migrations/  Database migrations
public/               Static assets
```

## Workflow Snapshot
1. `orders` - Intake, draft capture, attachments, logistics export, and commit preparation.
2. `main` - Active processing workspace with a local edit lock and reorder/archive actions.
3. `call` - Contact queue for arrived parts and booking handoff.
4. `booking` - Appointment scheduling and rebooking.
5. `archive` - Historical records and reorder recovery.

Booking Inquiry (opened from the header calendar icon) provides a read-only calendar and cross-date visit search across the **Booking** stage, **Archive** stage, and preserved deleted booking history, including visits older than two years. Starting from the first non-whitespace character, search matches customer names (trimmed, lowercased, with Arabic vowel marks/tatweel stripped and `أ`/`إ`/`آ` folded to `ا`, while keeping `ة`/`ه` and `ى`/`ي` distinct) and case-insensitive trimmed VIN substrings. Results render one entry per visit sorted newest-first with its **Active**, **Archived**, or **Deleted** status; selecting a result jumps the calendar and details panel to that exact visit's month, day, and parts (and **Deleted** badges also appear beside deleted-only dates in Booking History). Typing or clearing via `Escape` or the clear button leaves the current date and selection in place while restoring the selected day's customer list, and month arrows, day buttons (including faded non-matching days), and Booking History links remain interactive while a query is active. Search is disabled and partial results are hidden until all three sources succeed, preserving the incomplete-data message and **Retry** button to refetch unsuccessful sources.

Apply `supabase/migrations/20261129_preserve_deleted_booking_history.sql` before deploying deleted-history preservation. It retains visits with a booking date that are deleted after the migration runs.

## Documentation
Files under `docs/` are treated as protected reference material. Update them intentionally and explicitly rather than as part of routine wording cleanup.

## Local Interface & Invariants
- `[next.config.ts:nextConfig]`: Enables `reactStrictMode: true`, strips `node:` URI prefixes and stubs Node built-ins (`fs`, `path`, `os`, `stream`, `zlib`, `buffer`, `util`, `events`) on client webpack builds for `pptxgenjs`, configures `experimental.optimizePackageImports`, and sets `output: "standalone"` outside local Windows non-CI builds.
- `[tailwind.config.ts:config]`: Enables `darkMode: ["class"]` and maps CSS variable semantic tokens (`--border`, `--background`, `--foreground`, `--champagne`, etc.) plus `renault` brand colors across `src/`.
- `[tsconfig.json]`: Enforces `"strict": true`, `"noEmit": true`, and `@/*` -> `./src/*` path mapping, excluding `supabase`, `coverage`, `test-results`, and `vitest.config.ts`.
- `[vitest.config.ts]`: Runs Vitest in `jsdom` with `pool: "vmForks"`, `setupFiles: ["./src/test/setup.ts"]`, mock Supabase/Auth/Resend env vars, `SKIP_ENV_VALIDATION: "true"`, and `@` -> `./src` alias.

## Subdirectories & System Boundaries
- Source (`src/`): [./src/README.md](./src/README.md) - Edge/Next.js `middleware.ts`, App Router pages and `/api/*` handlers (`./src/app/README.md`), UI components (`./src/components/README.md`), pure domain rules (`./src/domain/README.md`), React Query & workflow hooks (`./src/hooks/README.md`), i18n dictionaries (`./src/i18n/README.md`), clients/exports/printing (`./src/lib/README.md`), Zod schemas (`./src/schemas/README.md`), Supabase/Postgres services (`./src/services/README.md`), Zustand store & draft overlay (`./src/store/README.md`), shared types (`./src/types/README.md`), and date helpers (`./src/utils/README.md`).
- Scripts (`scripts/`): [./scripts/README.md](./scripts/README.md) - Standalone CLI scripts for CSV backup generation/sanitization, PostgreSQL/env verification (`verify-db.mjs`), Better Auth admin seeding, legacy CSV import, JSDoc extraction, doc validation, LLM-assisted docs sync, and git commits.
- Supabase (`supabase/`): [./supabase/README.md](./supabase/README.md) - Supabase configuration and 42 chronological SQL migrations (`./supabase/migrations/README.md`) defining operational tables, Better Auth tables, RLS policies, RPCs, triggers, indexes, realtime publication, and the `attachments` bucket.

## Global Invariants
- **Authentication & Route Protection**: `src/middleware.ts` enforces optimistic cookie presence checks (`better-auth.session_token` / `__Secure-better-auth.session_token`) for non-public paths (returning `401` on `/api/*` and redirecting page requests to `/login`), while `src/app/(app)/layout.tsx` and `src/app/(auth)/layout.tsx` perform authoritative PostgreSQL session validation via `getServerSession()`. Public signup is disabled; admin accounts are seeded via `scripts/seed-admin-user.mjs`.
- **State & Mutation Boundaries**: React Query is the source of truth for live server state; stage pages mutate operational rows through `useDraftSession(stage)` commands (`applyCommand` -> `saveDraft`) and optimistic cache snapshots with rollback on error, while `useOrdersRealtimeSync` defers cache invalidations while a draft session is active.
- **Stage & Guard Invariants**: Committing rows from `orders` to `main` requires `BeastModeSchema`, `partNumber`, `description`, and `hasAttachment`; entering `freeze` requires a non-whitespace `freezeReason`; moving qualifying low-mileage (`< 5000` km) `"ضمان"` chassis to `call` requires `ReleaseAuthorization` fingerprint approval (enforced across UI, `draftSessionSlice`, and PostgreSQL `auto_move_orders_to_stage_if_unfrozen`).
- **Database & Schema Integrity**: `orders` enforces `REPLICA IDENTITY FULL`, non-unique `order_number`, unique `idempotency_key`, and triggers `preserve_deleted_booking_history` and `orders_clear_call_group_on_stage_change`; `app_settings` and `report_settings` are singletons enforced at DB and repository layers.
- **Localization & Theme Direction**: `<html lang="en">` stays LTR globally; Arabic text uses scoped `LocalizedScope` (`lang="ar" dir="rtl"`) with bundled local `ibm-plex-sans-arabic` fonts, while `/mobile-order` enforces `ForceDarkTheme`.

## Global Side Effects
- **PostgreSQL & Better Auth**: `src/lib/postgres.ts` (`pg.Pool`) and `src/lib/auth.ts` (`Kysely` + `CamelCasePlugin`) read/write `auth_users`, `auth_sessions`, `auth_accounts`, `auth_verifications`, and `public.deleted_booking_history`.
- **Supabase Database, Realtime & Storage**: `src/services/*` and `/api/*` read/write `orders`, `order_reminders`, `call_groups`, `app_settings`, `report_settings`, `quick_templates`, `release_follow_ups`, `todos`, `rate_limits`, and the `attachments` Storage bucket, while `orders` emits changes over `supabase_realtime`.
- **Browser Persistence & External Integrations**: Client state persists to `localStorage` (`pending-sys-storage-v1.1`, `pending-sys-draft-v1`, `pending-sys-workspace-id`, `pending-sys-theme`, `pending-sys-call-groups-collapsed-v1`, `pending-sys-recent-searches`, `login-username`); emails dispatch via Resend (`src/lib/auth-email.ts`) and SMTP/Nodemailer (`scripts/generate-backup.mjs`); backup workflows dispatch to GitHub Actions via `src/services/backupService.ts`.

## System Verification
- Run: `pnpm test`
- Additional gates: `pnpm lint`, `pnpm type-check`, `pnpm docs:validate`, `pnpm build`

## Contributing
- Keep [`README.md`](README.md) aligned with the code whenever behavior changes.
- Run the normal quality gates before opening a PR:

  ```bash
  pnpm lint
  pnpm type-check
  pnpm test
  pnpm build
  pnpm docs:validate
  ```

Husky is configured so `git commit` runs Biome against staged files and retries with `--unsafe` if the safe pass still fails.

The IBM Plex Sans Arabic font used by translated text is bundled in `src/assets/fonts`, so production builds do not need a Google Fonts connection.
