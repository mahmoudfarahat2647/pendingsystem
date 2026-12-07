# i18n

## Overview
Pure dictionary-backed translation helper providing dot-path key lookup and `{param}` interpolation without React or client-store dependencies.

## Interface
- `[translate.ts:translate]` — Resolves a dot-delimited translation key for the given `Language` (`en` or `ar`), falling back to `dictionaries.en` and then to the raw `key`, and interpolates `{param}` tokens.
- `[translate.ts:Language]`, `[translate.ts:TranslationKey]`, `[translate.ts:TranslationParams]` — Re-exported localization types from `@/i18n/dictionaries/en`.

## Invariants
- `[translate.ts:translate]` traverses nested dictionary objects segment-by-segment on `"."`, accepts only `string` leaf entries, falls back to English (`dictionaries.en`) and then the literal `key` when missing, and leaves `{name}` placeholders unchanged if `params[name]` is `undefined`.
- `[translate.ts:translate]` has no React or store dependencies, keeping it safe for both server and client execution.

## Side Effects
- None.

## Verification
- Run: `pnpm test`
