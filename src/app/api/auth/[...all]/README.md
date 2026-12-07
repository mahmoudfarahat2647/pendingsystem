# Auth Catch-All API Route

## Overview
Exposes Better Auth's catch-all Next.js HTTP handler for authentication, session management, login, logout, and password flows.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET`: Better Auth catch-all `GET` handler created by `toNextJsHandler(auth)` (`[route.ts:GET]`).
- `POST`: Better Auth catch-all `POST` handler created by `toNextJsHandler(auth)` (`[route.ts:POST]`).

## Invariants
- All requests to `/api/auth/*` are delegated directly to `auth` via `toNextJsHandler(auth)` without custom wrapper logic (`[route.ts:GET]`, `[route.ts:POST]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Delegates database session, user, account, and verification table reads/writes to Better Auth (`[route.ts:GET]`, `[route.ts:POST]`).

## Verification
- Run: `pnpm test`
