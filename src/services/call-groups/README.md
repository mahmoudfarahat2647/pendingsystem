# Call Groups Services

## Overview
Provides the server-side repository and browser-side HTTP client for managing customizable Call List customer groups (`public.call_groups`). Separates privileged Supabase service-role persistence from authenticated client API calls.

## Interface
- `[callGroupRepository.ts:createCallGroupRepository]` — Factory returning `{ list, create, update, remove }` backed by a Supabase service-role client.
- `[callGroupRepository.ts:CallGroupRepository]` — Inferred return type of `createCallGroupRepository`.
- `[callGroupRepository.ts:CallGroupNotFoundError]` — Error thrown when an updated or reordered group `id` does not exist.
- `[callGroupRepository.ts:CallGroupConflictError]` — Error thrown when creating or renaming a group violates case-insensitive name uniqueness.
- `[callGroupService.ts:callGroupService]` — Browser client object `{ list, create, update, remove }` targeting `/api/call-groups` and `/api/call-groups/[id]`.
- `[callGroupService.ts:CallGroupApiError]` — Error class carrying the parsed API error message and HTTP `status`.

## Invariants
- `[callGroupRepository.ts:mapCallGroupRow]` — Every persisted database row is converted from snake_case via `mapKeysToCamel` and validated with `CallGroupSchema.parse`.
- `[callGroupRepository.ts:createCallGroupRepository]` — `list()` and non-reorder `update()` responses always order groups by `sort_order ASC, created_at ASC, id ASC`.
- `[callGroupRepository.ts:isUniqueViolation]` — Postgres unique-key conflicts (`23505` / `call_groups_name_lower_uidx`) on `create` or `update` map to `CallGroupConflictError`; missing group IDs on `update` throw `CallGroupNotFoundError`.
- `[callGroupRepository.ts:createCallGroupRepository]` — `remove(id)` delegates to RPC `delete_call_group` to atomically clear `callGroupId` across `call` and `freeze` stages without deleting order rows.
- `[callGroupService.ts:callGroupService]` — Client responses are validated with `CallGroupSchema` (`list`, `create`) and `UpdateCallGroupResponseSchema` (`update`), and non-OK responses throw `CallGroupApiError`.

## Side Effects
- `[callGroupRepository.ts:createCallGroupRepository]` — Uses `createServiceClient()` to query/update `call_groups` and invoke Supabase RPCs `create_call_group`, `reorder_call_group`, and `delete_call_group`.
- `[callGroupService.ts:callGroupService]` — Issues browser `fetch` requests (`GET`, `POST`, `PATCH`, `DELETE`) against `/api/call-groups` endpoints.

## Verification
- Run: `pnpm test`
