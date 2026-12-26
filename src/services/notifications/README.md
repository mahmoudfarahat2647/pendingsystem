# Notification Candidates Services

## Overview
Provides the server-side candidate query repository and browser-side fetch/mapping service for polling actionable order notifications (due reminders, expiring warranties, booking follow-ups, and Main Sheet CNTR-RDG warnings). Server queries narrow the candidate set while client-side notification logic remains the authoritative filter.

## Interface
- `[notificationCandidatesRepository.ts:createNotificationCandidatesRepository]` — Factory returning `{ getDueNotificationCandidates }` backed by a Supabase service-role client.
- `[notificationCandidatesService.ts:fetchDueNotificationCandidates]` — Fetches `/api/notifications` and maps every returned candidate row into a `PendingRow`.

## Invariants
- `[notificationCandidatesRepository.ts:CANDIDATE_SELECT]` — The embedded `order_reminders (*)` selection MUST remain unfiltered so `mapSupabaseOrder` picks the same first uncompleted reminder and produces the same `managedKey` as stage-fetch queries.
- `[notificationCandidatesRepository.ts:createNotificationCandidatesRepository]` — `fetchReminderRows` performs a two-step lookup (`order_reminders!inner(id)` for qualifying uncompleted reminders due within `+60_000ms` in every stage, including `archive` and `freeze`, followed by a full `CANDIDATE_SELECT` fetch by ID).
- `[notificationCandidatesRepository.ts:createNotificationCandidatesRepository]` — Server-side date/stage filters are intentionally looser supersets of client thresholds (`endWarranty` within `[-2d, +37d]` excluding `archive`/`freeze`, `bookingDate <= +1d` in `booking`, and `repairSystem = "ضمان"` with `created_at <= -9d` in `main`).
- `[notificationCandidatesRepository.ts:dedupeById]` — Results from the four concurrent queries are deduplicated by `row.id` preserving first-seen order; Supabase errors throw via `handleSupabaseError`.
- `[notificationCandidatesService.ts:fetchDueNotificationCandidates]` — Maps all candidate rows with `mapSupabaseOrder` and throws on any mapping failure instead of returning a partial list, preserving prior React Query cache data and preventing premature pruning of dismissed notification keys.

## Side Effects
- `[notificationCandidatesRepository.ts:createNotificationCandidatesRepository]` — Executes concurrent Supabase service-role (`createServiceClient`) `SELECT` queries against `orders` and `order_reminders`.
- `[notificationCandidatesService.ts:fetchDueNotificationCandidates]` — Issues browser `fetch` `GET /api/notifications` requests.

## Verification
- Run: `pnpm test`
