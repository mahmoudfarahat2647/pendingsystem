# company

## Overview
Pure TypeScript domain rules for canonicalizing and validating automotive brand/company names (`src/domain/company`). Centralizes legacy alias mapping (`"renalt"`, `"r"`, `"pendingsystem"` -> `"Renault"`, `"zeekr"` -> `"Zeekr"`) against the allowed company allowlist.

## Interface
- `[company.ts:normalizeCompanyName]` - Trims and maps known company aliases to canonical names (`"Zeekr"`, `"Renault"`), returning `""` for non-string or blank values.
- `[company.ts:normalizeNullableCompanyName]` - Normalizes company names while preserving `null`/`undefined` and collapsing empty results to `null`.
- `[company.ts:isAllowedCompanyName]` - Normalizes the input and checks membership in `[constants.ts:ALLOWED_COMPANIES]`.

## Invariants
- `[company.ts:normalizeCompanyName]`: Non-string or whitespace-only inputs always yield `""`; `"zeekr"` (case-insensitive) yields `"Zeekr"`; `"renault"`, `"renalt"`, `"r"`, and `"pendingsystem"` (case-insensitive) yield `"Renault"`; any other non-empty string is returned trimmed without alteration.
- `[company.ts:normalizeNullableCompanyName]`: `null` and `undefined` inputs pass through unchanged rather than being coerced to `""` or `null`.
- `[company.ts:isAllowedCompanyName]`: Only normalized names present in `[constants.ts:ALLOWED_COMPANIES]` (`"Zeekr"`, `"Renault"`) validate as `true`.

## Side Effects
- None (pure normalization and validation helpers; no network, disk, or external state mutations).

## Verification
- Run: `pnpm test`
