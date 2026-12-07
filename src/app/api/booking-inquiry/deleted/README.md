# Deleted Booking Inquiry API Route

## Overview
Provides a protected read endpoint returning historical deleted booking records from PostgreSQL for booking inquiry lookups.

## Interface
- `GET(request: NextRequest)`: Authenticated handler querying `public.deleted_booking_history` ordered by `id`, returning JSON rows with `Cache-Control: private, no-store` (`200`), `401`, or `500` (`[route.ts:GET]`).

## Invariants
- Requests must carry a valid Better Auth session with `session.user.id` or receive `401 Unauthorized` (`[route.ts:GET]`).
- Successful responses set `Cache-Control: private, no-store` to prevent caching of private history records (`[route.ts:GET]`).
- Records are queried from `public.deleted_booking_history` ordered by `id` (`[route.ts:GET]`).

## Side Effects
- Executes a read query on `public.deleted_booking_history` via `pool.query` (`[route.ts:GET]`).
- Logs query failures via `logger.error` (`[route.ts:GET]`).

## Verification
- Run: `pnpm test`
