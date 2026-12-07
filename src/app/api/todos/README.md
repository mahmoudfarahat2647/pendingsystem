# Todos API Route

## Overview
Provides protected collection endpoints for listing and creating todo items, and groups the item-level route contract under `./[id]/README.md`.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET(req: NextRequest)`: Authenticated handler returning all todos via `createTodoRepository().list()` (`[route.ts:GET]`).
- `POST(req: NextRequest)`: Authenticated handler validating JSON input with `CreateTodoSchema` and creating a todo via `createTodoRepository().create(parse.data)` (`201`) (`[route.ts:POST]`).
- `[id]` ([./[id]/README.md](./[id]/README.md)): Individual todo `PATCH` and `DELETE` endpoints.

## Invariants
- Both `GET` and `POST` require an authenticated Better Auth session with `session.user.id` (`[route.ts:GET]`, `[route.ts:POST]`).
- `POST` payloads must satisfy `CreateTodoSchema`; malformed JSON returns `400` (`[route.ts:POST]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Reads and creates todo records via `createTodoRepository()` (`[route.ts:GET]`, `[route.ts:POST]`).
- Logs database errors via `logger.error` (`[route.ts:GET]`, `[route.ts:POST]`).

## Verification
- Run: `pnpm test`
