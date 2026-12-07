# Password Reset Request API Route

## Overview
Provides the public password reset request endpoint with IP rate limiting, constant-minimum timing, and generic non-enumerating responses.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `POST(request: NextRequest)`: Public handler checking `checkAndApplyRateLimit(ip)`, normalizing `body.username`, invoking `sendPasswordResetIfUserExists(username)`, and always returning `200` with `GENERIC_RESPONSE` (`[route.ts:POST]`).

## Invariants
- All response paths enforce a minimum `500` ms duration (`ensureMinDelay`) and return HTTP `200` with the same `GENERIC_RESPONSE` payload (`{ success: true, message: "If that username exists, a reset link has been sent." }`) regardless of rate limit, malformed JSON, missing username, or lookup errors (`[route.ts:POST]`).
- Input `username` is normalized via `.toLowerCase().trim()` before lookup (`[route.ts:POST]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Checks and records IP rate limits via `checkAndApplyRateLimit(ip)` (`[route.ts:POST]`).
- Looks up the user and dispatches a password reset email when applicable via `sendPasswordResetIfUserExists(username)` (`[route.ts:POST]`).

## Verification
- Run: `pnpm test`
