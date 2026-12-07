# Todo Item API Route

## Overview
Provides protected update and delete endpoints for an individual todo record identified by `id`.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `PATCH(req: NextRequest, { params }: RouteContext)`: Authenticated handler validating `params.id` (`TodoIdSchema`) and JSON body (`UpdateTodoSchema`), updating via `createTodoRepository().update`, and mapping `TodoNotFoundError` to `404` (`[route.ts:PATCH]`).
- `DELETE(req: NextRequest, { params }: RouteContext)`: Authenticated handler validating `params.id` (`TodoIdSchema`), deleting via `createTodoRepository().remove`, and returning `204` or `404` (`[route.ts:DELETE]`).

## Invariants
- Both `PATCH` and `DELETE` require an authenticated Better Auth session with `session.user.id` (`[route.ts:PATCH]`, `[route.ts:DELETE]`).
- Route parameter `id` must satisfy `TodoIdSchema` (`[route.ts:PATCH]`, `[route.ts:DELETE]`).
- `PATCH` payloads must satisfy `UpdateTodoSchema`; invalid JSON returns `400` (`[route.ts:PATCH]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Updates or deletes todo records via `createTodoRepository()` (`[route.ts:PATCH]`, `[route.ts:DELETE]`).
- Logs unexpected errors via `logger.error` (`[route.ts:PATCH]`, `[route.ts:DELETE]`).

## Verification
- Run: `pnpm test`
