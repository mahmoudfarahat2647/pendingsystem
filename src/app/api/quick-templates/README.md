# Quick Templates API Route

## Overview
Provides protected CRUD endpoints for listing, creating, and deleting quick templates scoped by category and optional stage.

## Interface
- `runtime` (`"nodejs"`): Forces Node.js runtime execution (`[route.ts:runtime]`).
- `GET(req: NextRequest)`: Authenticated handler validating `category`/`stage` query parameters with `QuickTemplateScopeSchema` and returning `getTemplates(category, stage)` (`[route.ts:GET]`).
- `POST(req: NextRequest)`: Authenticated handler validating JSON input with `AddTemplateSchema`, inserting via `addTemplate(category, text, stage)` (`201`), and mapping SQLSTATE `"23505"` to `409 Conflict` (`[route.ts:POST]`).
- `DELETE(req: NextRequest)`: Authenticated handler validating query `id` (`/^[0-9a-f-]{36}$/`) and `QuickTemplateScopeSchema`, deleting via `deleteTemplate(id, category, stage)`, and returning `204` or `404` (`[route.ts:DELETE]`).

## Invariants
- All handlers (`GET`, `POST`, `DELETE`) require an authenticated session with `session.user.id` (`[route.ts:GET]`, `[route.ts:POST]`, `[route.ts:DELETE]`).
- `GET` and `DELETE` require valid `category` and optional `stage` per `QuickTemplateScopeSchema` (`[route.ts:GET]`, `[route.ts:DELETE]`).
- `DELETE` requires a lowercase-hex/hyphen 36-character UUID `id` matching `/^[0-9a-f-]{36}$/` (`[route.ts:DELETE]`).
- `POST` validates payloads with `AddTemplateSchema` and translates PostgreSQL unique violation code `"23505"` into HTTP `409` (`[route.ts:POST]`).
- Route executes exclusively in the Node.js runtime (`[route.ts:runtime]`).

## Side Effects
- Reads, inserts, and deletes templates via `getTemplates`, `addTemplate`, and `deleteTemplate` (`[route.ts:GET]`, `[route.ts:POST]`, `[route.ts:DELETE]`).
- Logs database errors via `logger.error` (`[route.ts:GET]`, `[route.ts:POST]`, `[route.ts:DELETE]`).

## Verification
- Run: `pnpm test`
