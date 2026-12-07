# Mobile Order API Route

## Overview
Provides the public mobile quick-order intake endpoint with IP-based Supabase RPC rate limiting and schema validation.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `POST(req: NextRequest)`: Public intake handler that resolves client IP via `getClientIp`, enforces `isRateLimited`, validates JSON against `MobileQuickOrderSchema`, and inserts orders via `mobileOrderService.createOrders`, returning `200`, `400`, `429`, or `500` (`[route.ts:POST]`).
- `RATE_LIMIT_MAX` (`30`): Maximum requests allowed per IP rate-limit window (`[rateLimiter.ts:RATE_LIMIT_MAX]`).
- `isRateLimited(supabase: SupabaseClient, ip: string): Promise<boolean>`: Checks and updates IP rate limits via Supabase RPC `check_rate_limit` with probabilistic pruning (`[rateLimiter.ts:isRateLimited]`).

## Invariants
- Requests exceeding `RATE_LIMIT_MAX` (`30`) receive `429 Too many requests. Try again later.` (`[rateLimiter.ts:RATE_LIMIT_MAX]`, `[route.ts:POST]`).
- `isRateLimited` fails open (`false`) if `check_rate_limit` returns an error so database errors do not block legitimate intake (`[rateLimiter.ts:isRateLimited]`).
- Payloads must be valid JSON satisfying `MobileQuickOrderSchema` before order creation (`[route.ts:POST]`).
- Returns `500` only when `errors.length > 0 && inserted === 0` (`[route.ts:POST]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Calls Supabase RPC `check_rate_limit` and probabilistically (`Math.random() < 0.01`) triggers `prune_rate_limits` (`[rateLimiter.ts:isRateLimited]`).
- Inserts mobile orders via `mobileOrderService.createOrders` using a service-role Supabase client (`[route.ts:POST]`).
- Logs rate-limit RPC failures via `logger.error` (`[rateLimiter.ts:isRateLimited]`).

## Verification
- Run: `pnpm test`
