# Todo Services

## Overview
Provides the server-side repository and browser-side HTTP client for managing shared operational todo items (`public.todos`). Isolates service-role Supabase persistence and timestamp rules from client API calls.

## Interface
- `[todoRepository.ts:TodoNotFoundError]` — Error thrown when updating a todo `id` that does not exist.
- `[todoRepository.ts:buildTodoUpdatePatch]` — Pure helper constructing the snake_case update payload and `done_at` lifecycle fields for a todo patch.
- `[todoRepository.ts:createTodoRepository]` — Factory returning `{ list, create, update, remove }` backed by a Supabase service-role client.
- `[todoRepository.ts:TodoRepository]` — Inferred return type of `createTodoRepository`.
- `[todoService.ts:todoService]` — Browser client object `{ list, create, update, remove }` targeting `/api/todos` and `/api/todos/[id]`.

## Invariants
- `[todoRepository.ts:buildTodoUpdatePatch]` — Every update sets `updated_at`; `done_at` is changed only when `patch.isDone !== undefined` (set to `now.toISOString()` when `true`, `null` when `false`), preserving prior completion time during text or date edits.
- `[todoRepository.ts:createTodoRepository]` — `list()` orders by `due_date ASC, created_at ASC`, maps rows via `mapKeysToCamel` + `TodoSchema.parse`, `update()` throws `TodoNotFoundError` when no row matches, and `remove()` is idempotent when the target row is already absent.
- `[todoService.ts:todoService]` — Encodes `id` via `encodeURIComponent` in `update`/`remove` paths and throws `Error` on non-OK HTTP responses.

## Side Effects
- `[todoRepository.ts:createTodoRepository]` — Uses `createServiceClient()` to select, insert, update, and delete rows in `todos`.
- `[todoService.ts:todoService]` — Issues browser `fetch` calls (`GET`, `POST`, `PATCH`, `DELETE`) to `/api/todos` endpoints.

## Verification
- Run: `pnpm test`
