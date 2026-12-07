# Storage Stats API Route

## Overview
Provides a protected endpoint returning real-time Supabase database and file storage usage metrics with request timeout protection.

## Interface
- `StorageStatsResponse`: Re-exported response type from `@/types` (`[route.ts:StorageStatsResponse]`).
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET(req: NextRequest)`: Authenticated handler creating a service-role Supabase client with `SUPABASE_REQUEST_TIMEOUT_MS` timeout fetch and returning `getStorageStats(supabase)` (`[route.ts:GET]`).

## Invariants
- Requests must carry a valid Better Auth session with `session.user.id` or receive `401 Unauthorized` (`[route.ts:GET]`).
- Outbound Supabase HTTP requests are bounded by `SUPABASE_REQUEST_TIMEOUT_MS` via `createTimeoutFetch` (`[route.ts:GET]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Queries Supabase database and storage usage via a service-role Supabase client and `getStorageStats` (`[route.ts:GET]`).
- Logs failures via `logger.error` (`[route.ts:GET]`).

## Verification
- Run: `pnpm test`
