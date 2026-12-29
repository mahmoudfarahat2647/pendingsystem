# Normalize Order Metadata Casing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each of the four case-duplicated values in `orders.metadata` has one spelling, and typing a different casing of a listed option no longer creates a new duplicate.

**Architecture:** One data-only SQL migration rewrites four exact values. One small pure helper, `matchExistingOption`, makes the two free-text inputs reuse an option that already exists in `app_settings`. The live data change is a separate, approval-gated task.

**Tech Stack:** Postgres 17 (Supabase), Next.js 15, TypeScript, Vitest, Biome, pnpm.

**Spec:** GitHub issue `#406`.

## Evidence (live data, read-only, 2026-12-29)

| Field | Old | Rows | Canonical | Rows | Stages holding the old value |
|---|---|---:|---|---:|---|
| `model` | `Duster III` | 13 | `DUSTER III` | 14 | main |
| `repairSystem` | `Cash` | 7 | `cash` | 18 | main 4, archive 3 |
| `status` | `PENDING` | 2 | `Pending` | 126 | archive |
| `requester` | `N/A` | 7 | `n/a` | 30 | main 4, archive 3 |

- These are the only case/whitespace duplicates in the four fields. They cover **28 rows** (one row has both `Cash` and `N/A`).
- Every old value was created between 2026-04-09 and 2026-04-16, around when the shared `app_settings` lists arrived (2026-04-14). None since, and none from mobile intake.
- `app_settings` needs no change: `models` has `DUSTER III`, `repair_systems` has `cash`, and `requesters` has neither `n/a` nor `N/A`.
- Bulk-updating is safe: `orders_updated_at` only bumps `updated_at`, and `tr_log_order_activity_v5` swallows its own errors. Only the Orders form writes back whole rows, and no old value is in Orders, so a stale tab or draft cannot restore one.

## Global Constraints

- pnpm only. No new dependencies, schema changes, or UI/text changes.
- The migration touches only the four exact old values in the table above, in every stage. It never touches `orders.status` (the column), `metadata.partStatus` or `app_settings`.
- Never write to the live database without the user's explicit go-ahead (Task 3).
- Develop on `claude/sleepy-ritchie-wuzo33`. Do not open a pull request unless asked.

## Out of Scope

- **Inline grid edits** of Model / Repair System / Requester also accept free text, on Main Sheet, Call List, Booking, Archive and Freeze. They are off by default (Settings → Permissions → Allow Grid Editing).
- **Arabic spelling variants**, which are not case or whitespace duplicates: `حفظ حق اورينت` (9) vs `حفظ حق أورينت` (6), and `حفظ حق اروب` (1) vs `حفظ حق أروب` (2). They split filters the same way and need their own decision.
- `scripts/import-sheet.mjs`, a manual one-off importer.
- **`status` labels.** Settings → Part Statuses accepts any new label, untrimmed and without a duplicate check, so a browser could add `PENDING` again. Task 2 does not cover it.
- **`n/a` as a requester.** Task 2 only matches options listed in `app_settings`, and `requesters` has neither spelling. Typing `N/A` would add it as a new option and split the `n/a` rows again. Whether to add `n/a` to the list is the user's decision.
- **Mobile form before settings load.** Until then the page matches against built-in defaults, which lack `DUSTER III` and `cash`. The API does not normalize either: a test pins that it never reads `app_settings`. There are no mobile rows today.

## Review Focus

1. A row with two old values (`Cash` + `N/A`): both fixed, every other key kept (Task 1, row 2).
2. Look-alikes: `Duster II`, `ضمان`, a requester that is literally `cash`, JSON `null`, `{}` and `NULL` metadata: unchanged (Task 1, rows 3–7).
3. A genuinely new option such as `BOREAL`: still added exactly as typed (Task 2).
4. A list that already holds both casings: the casing the user typed wins (Task 2).
5. A whitespace-only entry: adds and selects nothing, even if the list holds a blank option (Task 2).

---

### Task 1: Data migration

**Files:**
- Create: `supabase/migrations/20261229_normalize_order_metadata_casing.sql`
- Modify: `supabase/migrations/README.md` (the "Historical data backfills & cleanup" bullet)

**Interfaces:**
- Produces: the migration file that Task 3 applies unchanged.

- [ ] **Step 1: Create the fixture** as `seed.sql` in a scratch folder the `postgres` user can read (not in the repo)

```sql
CREATE TABLE public.orders (id int PRIMARY KEY, metadata jsonb);
INSERT INTO public.orders VALUES
  (1, '{"model":"Duster III","vin":"V1","parts":[{"id":"p1"}]}'),
  (2, '{"model":"Megane IV","repairSystem":"Cash","requester":"N/A"}'),
  (3, '{"model":"Duster II","repairSystem":"Cash","requester":"cash"}'),
  (4, '{"repairSystem":"ضمان","status":"PENDING","requester":"n/a"}'),
  (5, '{"model":"DUSTER III","repairSystem":"cash","status":"Pending","requester":null}'),
  (6, '{}'),
  (7, NULL);
```

- [ ] **Step 2: Write the migration.** Start with a comment naming `#406` and saying it is data-only and safe to re-run. Then one statement per table row, in this form, for `model`, `repairSystem`, `status`, `requester`:

```sql
UPDATE public.orders
SET metadata = jsonb_set(metadata, '{model}', '"DUSTER III"')
WHERE metadata->>'model' = 'Duster III';
```

- [ ] **Step 3: Run it twice on a throwaway local database**

Run: `pg_ctlcluster 16 main start`, then as `postgres`: `createdb i406`, `psql -v ON_ERROR_STOP=1 -d i406 -f` for the seed, the migration, and the migration again.
Expected: first run `UPDATE 1`, `UPDATE 2`, `UPDATE 1`, `UPDATE 1`. Second run `UPDATE 0` four times.

- [ ] **Step 4: Check the rows**

Run: `psql -At -d i406 -c 'SELECT id, metadata FROM public.orders ORDER BY id'`
Expected:

```
1|{"vin": "V1", "model": "DUSTER III", "parts": [{"id": "p1"}]}
2|{"model": "Megane IV", "requester": "n/a", "repairSystem": "cash"}
3|{"model": "Duster II", "requester": "cash", "repairSystem": "cash"}
4|{"status": "Pending", "requester": "n/a", "repairSystem": "ضمان"}
5|{"model": "DUSTER III", "status": "Pending", "requester": null, "repairSystem": "cash"}
6|{}
7|
```

Then `dropdb i406` and `pg_ctlcluster 16 main stop`.

- [ ] **Step 5: Add the migration to the README bullet**, in the same style as its neighbours: normalizes case-duplicate `model`, `repairSystem`, `status` and `requester` values. Then run `pnpm run docs:validate`. Expected: 0 errors, and the one existing warning about `./scripts/README.md`.

- [ ] **Step 6: Commit** both files: `fix(data): normalize case-duplicate order metadata values (#406)`

---

### Task 2: Reuse an existing option when only casing or spacing differs

This is the issue's optional item 3. It can be dropped without affecting Tasks 1 and 3.

**Files:**
- Create: `src/lib/matchExistingOption.ts`
- Modify: `src/components/shared/EditableSelect.tsx` (`handleAdd`), `src/app/mobile-order/page.tsx` (`resolvedModel`, `resolvedRepair`)
- Modify: `src/lib/README.md`, `src/components/shared/README.md`, `src/app/mobile-order/README.md` (the line for each touched symbol)
- Test: `src/test/lib/matchExistingOption.test.ts`, `src/test/EditableSelect.test.tsx`, `src/test/MobileOrderPage.customOptions.test.tsx`

**Interfaces:**
- Produces: `matchExistingOption(value: string, options: readonly string[]): string`. Trims `value` and returns `""` straight away if nothing is left. Otherwise returns the trimmed value if `options` contains it exactly, else the first option equal after trimming, collapsing inner whitespace and lowercasing, else the trimmed value.

- [ ] **Step 1: Write the helper test**

```ts
it.each([
	["Duster III", ["Duster II", "DUSTER III"], "DUSTER III"],
	["  duster   iii ", ["DUSTER III"], "DUSTER III"],
	["Cash", ["ضمان", "cash"], "cash"],
	["Cash", ["cash", "Cash"], "Cash"],
	[" BOREAL ", ["DUSTER III"], "BOREAL"],
	["   ", ["cash"], ""],
	["   ", [" ", "cash"], ""],
])("resolves %j against %j to %j", (typed, options, expected) => {
	expect(matchExistingOption(typed, options)).toBe(expected);
});
```

- [ ] **Step 2: Write the `EditableSelect` test.** Helper `addOption(typed)`: render with `options={["Duster II", "DUSTER III"]}`, `value=""` and `vi.fn()` handlers; click the `combobox`; type into the `Add new...` input; press Enter. Stub `ResizeObserver` and `Element.prototype.scrollIntoView` in `beforeAll`, since jsdom has neither.

```ts
it("selects the existing option when only the casing differs", () => {
	const { onAdd, onChange } = addOption("Duster III");
	expect(onChange).toHaveBeenCalledWith("DUSTER III");
	expect(onAdd).not.toHaveBeenCalled();
});

it("still adds a genuinely new option as typed", () => {
	const { onAdd, onChange } = addOption(" BOREAL ");
	expect(onAdd).toHaveBeenCalledWith("BOREAL");
	expect(onChange).toHaveBeenCalledWith("BOREAL");
});

it("ignores a whitespace-only entry", () => {
	const { onAdd, onChange } = addOption("   ");
	expect(onAdd).not.toHaveBeenCalled();
	expect(onChange).not.toHaveBeenCalled();
});
```

- [ ] **Step 3: Write the mobile page test.** Mock `useAppSettingsQuery` to return `{ data: { models: ["DUSTER III"], repairSystems: ["cash"], requesters: [] } }`. Stub `fetch` to resolve `{ ok: true }`, and call `vi.unstubAllGlobals()` in `afterEach`. Pick company `Renault`, set both selects to `__custom__`, type `Duster III` and `Cash`, submit the form.

```ts
await waitFor(() => expect(fetchMock).toHaveBeenCalled());
const body = JSON.parse(fetchMock.mock.calls[0][1].body);
expect(body).toMatchObject({ model: "DUSTER III", repairSystem: "cash" });
```

- [ ] **Step 4: Run the tests to see them fail**

Run: `pnpm exec vitest run src/test/lib/matchExistingOption.test.ts src/test/EditableSelect.test.tsx src/test/MobileOrderPage.customOptions.test.tsx`
Expected: FAIL. The helper module is missing, and the "only the casing differs" tests receive `Duster III` / `Cash`.

- [ ] **Step 5: Implement the helper and use it in both places**
  - `EditableSelect.handleAdd`: resolve `newItem` against `options`. If the result is empty, do nothing. Call `onAdd` only when the result is not already in `options`; always call `onChange` with it. The three callers (Model, Repair System, Requester) need no change.
  - `mobile-order/page.tsx`: replace `customModel.trim()` and `customRepair.trim()` with the helper, against `models` and `repairSystems`.

- [ ] **Step 6: Run the tests again** with the Step 4 command. Expected: 3 files, 11 tests, all PASS.

- [ ] **Step 7: Update the three README lines, then run the gates**

Run: `pnpm run lint && pnpm run type-check && pnpm run test && pnpm run docs:validate`
Expected: all clean, apart from the existing `docs:validate` warning noted in Task 1.

- [ ] **Step 8: Commit** the Task 2 files: `fix(orders): reuse existing options that differ only by case or spacing (#406)`

---

### Task 3: Apply to the live database and verify

**Stop before Step 3 and get the user's explicit go-ahead.** Use the Supabase connector on the `pendingsystem` project, or the dashboard SQL editor.

**Interfaces:**
- Consumes: the migration file from Task 1, unchanged.

- [ ] **Step 1: Run the duplicate check**

```sql
WITH variants AS (
  SELECT f.field, o.metadata->>f.field AS value, count(*) AS rows
  FROM public.orders o
  CROSS JOIN (VALUES ('model'), ('repairSystem'), ('status'), ('requester')) AS f(field)
  WHERE btrim(coalesce(o.metadata->>f.field, '')) <> ''
  GROUP BY 1, 2
)
SELECT field,
       lower(regexp_replace(btrim(value), '\s+', ' ', 'g')) AS normalized,
       jsonb_object_agg(value, rows) AS variants
FROM variants
GROUP BY 1, 2
HAVING count(*) > 1
ORDER BY 1, 2;
```

Expected: the four groups in the Evidence table, with the canonical value still the majority in each. Counts may have drifted slightly. If a fifth group appears or a majority has flipped, stop and ask the user.

- [ ] **Step 2: Save the old values.** Afterwards nothing shows which rows changed, so this is the only way back. Keep the result in the scratchpad, never in the repo.

```sql
SELECT id, metadata->>'model' AS model, metadata->>'repairSystem' AS repair_system,
       metadata->>'status' AS status, metadata->>'requester' AS requester
FROM public.orders
WHERE metadata->>'model' = 'Duster III' OR metadata->>'repairSystem' = 'Cash'
   OR metadata->>'status' = 'PENDING' OR metadata->>'requester' = 'N/A';
```

Expected: 28 rows.

- [ ] **Step 3: Apply the migration** (after the go-ahead) as `normalize_order_metadata_casing`.

- [ ] **Step 4: Verify.** Re-run the Step 1 query: expect **0 rows**. Re-run the Step 2 query: expect **0 rows**.

- [ ] **Step 5: Report** the before/after counts to the user, with the Arabic spelling variants from Out of Scope as a separate decision.
