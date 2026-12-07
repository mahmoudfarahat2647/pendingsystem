# API Route Handlers (`src/app/api`)

## Overview
Groups all Next.js App Router HTTP route handlers under `/api/*`, covering Better Auth endpoints, protected application data/settings APIs, public intake/reset/health probes, and cron-authenticated maintenance jobs.

## Subdirectories & Boundaries
- `app-settings`: [./app-settings/README.md](./app-settings/README.md) - Protected `PATCH` endpoint for updating singleton application settings (`AppSettingsPatchSchema`).
- `auth`: [./auth/README.md](./auth/README.md) - Better Auth Next.js catch-all `GET` and `POST` handlers under `/api/auth/*`.
- `booking-inquiry`: [./booking-inquiry/README.md](./booking-inquiry/README.md) - Protected `GET` endpoint for deleted booking history records.
- `call-groups`: [./call-groups/README.md](./call-groups/README.md) - Protected CRUD endpoints (`GET`, `POST`, and `[id]` `PATCH`, `DELETE`) for Call List customer groups.
- `health`: [./health/README.md](./health/README.md) - Public `GET` readiness/database check (`200`/`503`) and `HEAD` liveness probe (`200`).
- `maintenance`: [./maintenance/README.md](./maintenance/README.md) - Cron-authenticated `GET` endpoint (`CRON_SECRET`) for archiving expired warranties.
- `mobile-order`: [./mobile-order/README.md](./mobile-order/README.md) - Public `POST` mobile order intake endpoint with Supabase RPC IP rate limiting (`RATE_LIMIT_MAX = 30`).
- `notifications`: [./notifications/README.md](./notifications/README.md) - Protected `GET` endpoint returning due reminder notification candidates.
- `password-reset`: [./password-reset/README.md](./password-reset/README.md) - Public `POST` password reset request endpoint with IP rate limiting, 500 ms minimum timing, and generic `200` responses.
- `quick-templates`: [./quick-templates/README.md](./quick-templates/README.md) - Protected `GET`, `POST`, and `DELETE` endpoints for category/stage-scoped quick templates.
- `report-settings`: [./report-settings/README.md](./report-settings/README.md) - Protected `GET` and `PATCH` endpoints for singleton backup/report settings.
- `storage-stats`: [./storage-stats/README.md](./storage-stats/README.md) - Protected `GET` endpoint fetching Supabase database and storage usage with timeout protection.
- `todos`: [./todos/README.md](./todos/README.md) - Protected CRUD endpoints (`GET`, `POST`, and `[id]` `PATCH`, `DELETE`) for todo items.
- `trigger-backup`: [./trigger-backup/README.md](./trigger-backup/README.md) - Protected `POST` endpoint that dispatches the GitHub Actions backup workflow.
