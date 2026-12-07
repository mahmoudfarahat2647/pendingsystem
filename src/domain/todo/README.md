# todo

## Overview
Pure TypeScript domain rules for the header To-Do list (`src/domain/todo`). Models timezone-neutral `YYYY-MM-DD` due dates and optional 24-hour `HH:mm` times, edit diffing, optimistic ID detection, calendar validation, due/overdue tab classification, deterministic sorting, date arithmetic, and 12-hour/24-hour time formatting without React, Supabase, or browser APIs.

## Interface
- `[todo.ts:Todo]` - To-Do entity shape (`id`, `title`, `note`, `dueDate`, `dueTime`, `isDone`, `doneAt`, `createdAt`, `updatedAt`).
- `[todo.ts:TodoEditableFields]` - Editable subset (`"title" | "note" | "dueDate" | "dueTime"`).
- `[todo.ts:TEMPORARY_TODO_ID_PREFIX]` - Prefix for optimistic client IDs (`"temp-"`).
- `[todo.ts:TodoTab]` - Panel tab union (`"due" | "upcoming" | "done"`).
- `[todo.ts:Meridiem]` - 12-hour period union (`"AM" | "PM"`).
- `[todo.ts:TwelveHourTime]` - Parsed 12-hour parts (`h`, `m`, `ampm`).
- `[todo.ts:diffTodoEdit]` - Computes minimal `Partial<TodoEditableFields>` patch of changed fields.
- `[todo.ts:isTemporaryTodoId]` - True when `id` starts with `"temp-"`.
- `[todo.ts:isRealCalendarDate]` - Validates `YYYY-MM-DD` format and real calendar existence via UTC round-trip.
- `[todo.ts:isTodoDueOrOverdue]` - True for open tasks with `dueDate <= todayKey`.
- `[todo.ts:isTodoOverdue]` - True for open tasks with `dueDate < todayKey`.
- `[todo.ts:countDueTodos]` - Counts open tasks due today or overdue.
- `[todo.ts:sortTodos]` - Non-mutating sort: open tasks before done; done by `doneAt` desc; open by `dueDate` asc, all-day before timed, `dueTime` asc, then `createdAt` asc.
- `[todo.ts:getTodoTab]` - Maps a `Todo` to `"done"`, `"due"`, or `"upcoming"`.
- `[todo.ts:addDaysToDateKey]` - Adds whole calendar days to a `YYYY-MM-DD` key in UTC.
- `[todo.ts:getNextSundayKey]` - Computes the next Sunday strictly after `key`.
- `[todo.ts:toTwelveHour]` - Converts 24-hour `HH:mm` into `TwelveHourTime`.
- `[todo.ts:fromTwelveHour]` - Converts `TwelveHourTime` into 24-hour `HH:mm`.
- `[todo.ts:formatTwelveHour]` - Formats 24-hour `HH:mm` as display text (e.g., `"2:30 PM"`).

## Invariants
- `[todo.ts:Todo]`, `[todo.ts:isRealCalendarDate]`: `dueDate` is stored as a local `YYYY-MM-DD` calendar key rather than an instant timestamp so tasks never shift across timezones; `isRealCalendarDate` rejects non-existent dates (e.g., `2026-02-30`).
- `[todo.ts:diffTodoEdit]`: Emits only fields that strictly differ (`!==`) between `original` and `next` so saving an edit does not overwrite concurrent edits by other admins.
- `[todo.ts:isTodoDueOrOverdue]`, `[todo.ts:isTodoOverdue]`, `[todo.ts:getTodoTab]`: Completed tasks (`isDone === true`) never count as due or overdue and always resolve to `"done"`.
- `[todo.ts:sortTodos]`: On the same `dueDate`, all-day tasks (`dueTime === null`) always sort before timed tasks.
- `[todo.ts:getNextSundayKey]`: Always returns a Sunday strictly after `key` (`+7` days when `key` is already Sunday).
- `[todo.ts:toTwelveHour]`, `[todo.ts:fromTwelveHour]`: `12 AM` maps to hour `00` and `12 PM` maps to hour `12`.

## Side Effects
- None (pure TypeScript functions with no React, Supabase, or browser API dependencies).

## Verification
- Run: `pnpm test`
