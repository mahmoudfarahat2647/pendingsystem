# Call Groups API Route

## Overview
Provides protected collection endpoints for listing and creating Call List customer groups, and groups the item-level route contract under `./[id]/README.md`.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET(req: NextRequest)`: Authenticated handler returning all call groups via `createCallGroupRepository().list()` (`[route.ts:GET]`).
- `POST(req: NextRequest)`: Authenticated handler validating JSON input with `CreateCallGroupSchema`, creating a call group via `createCallGroupRepository().create(parse.data)` (`201`), and mapping `CallGroupConflictError` to `409 Conflict` (`[route.ts:POST]`).
- `[id]` ([./[id]/README.md](./[id]/README.md)): Individual call group `PATCH` and `DELETE` endpoints.

## Invariants
- Both `GET` and `POST` require an authenticated Better Auth session with `session.user.id` (`[route.ts:GET]`, `[route.ts:POST]`).
- `POST` payloads must satisfy `CreateCallGroupSchema`; malformed JSON returns `400` (`[route.ts:POST]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Reads and creates call group records via `createCallGroupRepository()` (`[route.ts:GET]`, `[route.ts:POST]`).
- Logs unexpected errors via `logger.error` (`[route.ts:GET]`, `[route.ts:POST]`).

## Verification
- Run: `pnpm test`
