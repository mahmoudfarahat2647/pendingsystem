# Header To-Do List

## Overview
Implements the system-wide header to-do trigger, popover task list, add/edit task dialog, and local date/time formatting helpers.

## Interface
- `[TodoButton.tsx:TodoButton]`: Header button with a blue count badge for tasks due today or overdue, a Radix `Popover` hosting `TodoPanel`, and a controlled `TodoFormDialog`.
- `[TodoPanel.tsx:TodoPanel]`: Popover task list with `due` (`Today & overdue`), `upcoming`, and `done` tabs, loading/error/empty states, completion checkboxes, and inline delete confirmation.
- `[TodoFormDialog.tsx:TodoFormDialog]`: Add/edit modal with calendar date selection, quick-date buttons (`Today`, `Tomorrow`, `Next Sunday`), optional 12-hour time picker, and `CreateTodoSchema` validation.
- `[todoFormat.ts:dateKeyToLocalDate]`: Parses `YYYY-MM-DD` into a local midnight `Date` without UTC offset shifts.
- `[todoFormat.ts:formatTodoDue]`: Formats `dueDate` and nullable `dueTime` as `"EEE d MMM"` or `"EEE d MMM · h:mm AM/PM"`.

## Invariants
- `[TodoButton.tsx:TodoButton]`: `formState` lives in `TodoButton` rather than `TodoPanel` so `TodoFormDialog` stays open after the popover closes; `openingDialogRef` suppresses popover `onCloseAutoFocus` during dialog handoff, and closing the dialog returns focus to `triggerRef`.
- `[TodoButton.tsx:TodoButton]`: Edit submissions compute minimal diffs via `diffTodoEdit(formState.todo, values)` and return `true` immediately when no fields changed.
- `[TodoFormDialog.tsx:TodoFormDialog]`: Due dates are selectable only via the calendar or quick-date chips (no free-text date input) and validated with `CreateTodoSchema`; if `onSubmit` returns `false` (task busy), the dialog remains open with an error alert; stored minutes outside 5-minute steps are appended to `minuteOptions`.
- `[TodoPanel.tsx:TodoPanel]`: Displays `"Loading tasks…"` while `isLoading || todayKey === null` to avoid hydration mismatches, and buckets rows sorted by `sortTodos` using `getTodoTab(todo, todayKey)`.

## Side Effects
- `[TodoButton.tsx:TodoButton]`: Subscribes to `useTodosQuery()`, `useTodayKey()`, and `useTodoActions()` (`createTodo`, `toggleTodo`, `editTodo`, `deleteTodo`, `isTodoBusy`).

## Verification
- Run: `pnpm test`
