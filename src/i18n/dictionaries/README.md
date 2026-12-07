# I18n Dictionaries

## Overview
Static English and Arabic translation dictionaries plus compile-time TypeScript types enforcing structural parity across every UI translation namespace (`common`, `sidebar`, `notifications`, `settings`, `modals`, `callGroups`).

## Interface
- `[en.ts:en]` — Const English dictionary acting as the structural source of truth for all UI copy.
- `[en.ts:Language]` — Supported language union (`"en" | "ar"`).
- `[en.ts:DeepStrings]` — Recursive mapped type converting every leaf string literal in a dictionary object to `string`.
- `[en.ts:Dictionary]` — `DeepStrings<typeof en>` contract that localized dictionaries must satisfy.
- `[en.ts:TranslationKey]` — Union of all valid dot-joined leaf translation paths derived from `en`.
- `[en.ts:TranslationParams]` — Interpolation parameter map (`Record<string, string | number>`) for `{placeholder}` substitution.
- `[ar.ts:ar]` — Arabic dictionary typed as `Dictionary`.

## Invariants
- `[en.ts:Dictionary]`, `[ar.ts:ar]` `ar` must define the exact nested key structure of `en`; any missing or extra key fails `pnpm run type-check`.
- `[en.ts:TranslationKey]` Every translation key is constrained to an existing leaf string path in `en`.
- `[ar.ts:ar]` Localized strings preserve `{placeholder}` tokens, Western digits (`0–9`), existing date/time formats, and English stage names in modal/permission copy.

## Side Effects
- None.

## Verification
- Run: `pnpm test`
