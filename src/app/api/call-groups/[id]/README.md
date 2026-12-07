# Call Group Item API Route

## Overview
Provides protected update and delete endpoints for an individual Call List customer group identified by `id`.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `PATCH(req: NextRequest, { params }: RouteContext)`: Authenticated handler validating `params.id` (`CallGroupIdSchema`) and JSON body (`UpdateCallGroupSchema`), updating the record via `createCallGroupRepository().update`, and mapping `CallGroupNotFoundError` (`404`) and `CallGroupConflictError` (`409`) (`[route.ts:PATCH]`).
- `DELETE(req: NextRequest, { params }: RouteContext)`: Authenticated handler validating `params.id` (`CallGroupIdSchema`), deleting the record via `createCallGroupRepository().remove`, and returning `204` or mapped errors (`[route.ts:DELETE]`).

## Invariants
- Both `PATCH` and `DELETE` require an authenticated Better Auth session with `session.user.id` (`[route.ts:PATCH]`, `[route.ts:DELETE]`).
- Route parameter `id` must satisfy `CallGroupIdSchema` before repository calls (`[route.ts:PATCH]`, `[route.ts:DELETE]`).
- `PATCH` request bodies must satisfy `UpdateCallGroupSchema`; malformed JSON yields `400` (`[route.ts:PATCH]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Updates or deletes call group rows via `createCallGroupRepository()` (`[route.ts:PATCH]`, `[route.ts:DELETE]`).
- Logs unexpected errors via `logger.error` (`[route.ts:PATCH]`, `[route.ts:DELETE]`).

## Verification
- Run: `pnpm test`
