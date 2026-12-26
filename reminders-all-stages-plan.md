# Reminders in Every Stage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A due reminder reaches the notification bell from every stage (Orders, Main Sheet, Call List, Booking, Archive, Freeze), with no other alert changing.

**Architecture:** The bell reads candidates from `GET /api/notifications` (`notificationCandidatesRepository`), then `checkNotifications` decides what is due. The repository's reminder query drops `archive` and `freeze` rows, so those reminders never arrive. We remove that filter. First we add a stage guard to the client's warranty check, because it has none and relies on the server never sending archived or frozen rows.

**Tech Stack:** Next.js 15, TypeScript, Zustand, Supabase (PostgREST), Vitest, Biome, pnpm.

**Spec:** User request (2026-12-26): "Make reminders work everywhere without skipping or turning them off for any stage." It agrees with issue `#191` ("Reminders on frozen rows keep firing on schedule") for Freeze and extends it to Archive.

## Evidence (live data, 2026-12-26)

| Customer | Stage | Reminder due | After the fix |
|---|---|---|---|
| Frozen customer A | freeze | 2026-12-01 | appears |
| Frozen customer B | freeze | 2026-12-17 | appears |
| Archived customer A | archive | 2026-06-01 | appears |
| Archived customer B | archive | 2026-07-13 | appears |
| Archived customer C | archive | 2026-08-09 | appears |

Archived customer A is archived and its warranty ends 2026-12-31. Without Task 1, sending it to the client would also raise a false "Warranty Expiring" alert. **Task 1 must land before Task 2.**

## Global Constraints

- pnpm only. No new dependencies, migrations or data changes.
- Only reminders change. Warranty, booking follow-up, CNTR RDG and release follow-up alerts behave exactly as today, including staying off for frozen and archived rows.
- `CANDIDATE_SELECT`'s `order_reminders (*)` embed stays unfiltered. `managedKey` formats do not change.
- Keep the `is_completed` and `remind_at` filters on the reminder query.
- No UI, layout, text or translation changes.
- Develop on `claude/gifted-turing-cje4y4`. Do not open a pull request unless asked.

## Review Focus

1. An archived or frozen row with a due reminder **and** a warranty ending within 35 days: reminder only, no warranty alert (Task 1).
2. A row frozen from Booking that still has a past `bookingDate`: reminder only, no booking follow-up (Task 1).
3. A frozen reminder: labelled "Freeze" and opens `/freeze` (Task 1).
4. A reminder dismissed in Call List, after which the row is frozen: stays dismissed (Task 1).
5. A completed or future reminder on an archived or frozen row: still not a candidate (Task 2).

---

### Task 1: Limit the warranty alert to active stages

**Files:**
- Modify: `src/store/slices/notificationSlice.ts` (the `// Check Warranty Expiration` block)
- Test: `src/test/notificationSlice.test.ts`

**Interfaces:**
- Consumes: `createMockRow(id, endWarranty?, stage?)` and `createTestStore(rows)` from the test file.
- Produces: `checkNotifications()` is safe to receive `archive` and `freeze` rows. Task 2 relies on this.

- [ ] **Step 1: Write the tests** in a new `describe("Reminders in every stage")`, with the system time set to `2026-03-01T12:00:00Z` and every reminder `{ date: "2026-03-01", time: "09:00", subject: "Follow up" }`

```ts
it.each(["archive", "freeze"] as const)(
	"raises only the reminder for a %s row whose warranty is also about to end",
	(stage) => {
		// createMockRow("1", "2026-03-10", stage) + due reminder
		expect(notifications.map((n) => n.type)).toEqual(["reminder"]);
	},
);

it("raises only the reminder for a row frozen from Booking", () => {
	// createMockRow("1", undefined, "freeze") + bookingDate "2026-02-20" + due reminder
	expect(notifications.map((n) => n.type)).toEqual(["reminder"]);
});

it("routes a frozen reminder to /freeze", () => {
	expect(notifications[0].tabName).toBe("Freeze");
	expect(notifications[0].path).toBe("/freeze");
});

it("keeps a dismissed reminder dismissed after the row is frozen", () => {
	// due reminder on a "call" row -> removeNotification(id)
	// -> set the candidate cache to the same row with stage "freeze" -> checkNotifications()
	expect(store.getState().notifications).toHaveLength(0);
});
```

- [ ] **Step 2: Run them**

Run: `pnpm exec vitest run src/test/notificationSlice.test.ts`
Expected: the two "warranty is also about to end" cases FAIL with `["reminder", "warranty"]`. The other three PASS and pin behaviour that already works.

- [ ] **Step 3: Add the guard**

The warranty block runs only when `row.stage` is neither `"archive"` nor `"freeze"`. Rows with an undefined `stage` keep today's behaviour. Add a one-line comment: such rows can now arrive because of a due reminder, and warranty alerts stay off for them.

- [ ] **Step 4: Run the file again.** Expected: all PASS.

- [ ] **Step 5: Commit** as `fix(notifications): limit warranty alerts to active stages`

### Task 2: Send reminders from every stage

**Files:**
- Modify: `src/services/notifications/notificationCandidatesRepository.ts` (`fetchReminderRows` and the comment above it)
- Modify: `src/services/notifications/README.md` (the `fetchReminderRows` invariant)
- Modify: `CLAUDE.md` (FREEZE Workflow, Wave 5 entry)
- Test: `src/test/notifications/notificationCandidatesRepository.test.ts`

**Interfaces:**
- Consumes: Task 1's warranty guard.
- Produces: `getDueNotificationCandidates(): Promise<Record<string, unknown>[]>`, signature unchanged.

- [ ] **Step 1: Change the test that locks in the bug**

In `"filters reminder candidacy without completed reminders due far in the future"`, keep the `is_completed` assertion. Replace the two `reminderNeqArgs` assertions and their comment with:

```ts
// Reminders fire in every stage, including Archive and Freeze.
const stageFilters = reminderIdsBuilder.__calls.filter(
	(c: { args: unknown[] }) => c.args[0] === "stage",
);
expect(stageFilters).toEqual([]);

// System time is 2026-05-20T12:00:00Z, plus the 60s allowance.
const lteCall = reminderIdsBuilder.__calls.find(
	(c: { method: string }) => c.method === "lte",
);
expect(lteCall.args).toEqual([
	"order_reminders.remind_at",
	"2026-05-20T12:01:00.000Z",
]);
```

Leave `"excludes both archived and frozen rows from warranty candidacy"` untouched. It proves the warranty query did not change.

- [ ] **Step 2: Run it**

Run: `pnpm exec vitest run src/test/notifications/notificationCandidatesRepository.test.ts`
Expected: FAIL. `stageFilters` contains the `archive` and `freeze` filters.

- [ ] **Step 3: Remove both stage filters from `fetchReminderRows`**

Delete `.neq("stage", "archive")` and `.neq("stage", "freeze")` from the `reminderIdsQuery` chain only. The same two lines in the warranty query stay. Rewrite the comment above the function to say that reminders fire in every stage, and keep its explanation of the two-step fetch.

- [ ] **Step 4: Run the file again.** Expected: all PASS.

- [ ] **Step 5: Correct the docs**

- `README.md`: remove "excluding `archive` and `freeze`" from the `fetchReminderRows` line and state that all stages are included. Keep the warranty wording.
- `CLAUDE.md`: after the Wave 5 entry, add one bullet: reminders fire in every stage including Freeze and Archive; `#199` had silently excluded both from the bell's query, contrary to Wave 5's claim; warranty, booking follow-up and CNTR RDG alerts remain off for frozen rows.

- [ ] **Step 6: Run the quality gates**

Run: `pnpm run lint`, `pnpm run type-check`, then `pnpm run test`
Expected: all pass.

Then run the build with the placeholder variables described in `CLAUDE.md` (Issue delivery workflow, Notes).
Expected: it compiles.

- [ ] **Step 7: Commit and push** as `fix(notifications): fire reminders in every stage including freeze and archive`

- [ ] **Step 8: Check after deployment**

The bell shows the five reminders from the Evidence table and no warranty alert for Archived customer A. Clicking Frozen customer A opens the Freeze tab on that row.

## Out of Scope

- The other alerts and automations that skip frozen rows. They are reported to the user separately and need their own decision.
- Marking a reminder as completed. The bell's `X` keeps hiding it in that browser only, as today.
