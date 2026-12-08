# order

## Overview
Core pure TypeScript domain rules for automotive parts orders (`src/domain/order`). Encapsulates operational stage definitions, validation constants, mileage normalization, VIN model detection, workflow note history and freeze/auto-move/duplicate/status-filter guards, cross-stage related-VIN part counting, low-mileage warranty release gates, and warranty expiration/rebook protection rules.

## Interface
- `[constants.ts:ValidationMode]` - Validation mode enum (`DEFAULT = "easy"`, `BEAST = "beast"`).
- `[constants.ts:ALLOWED_COMPANIES]` - Canonical company tuple (`["Zeekr", "Renault"]`).
- `[constants.ts:AllowedCompany]` - Union type derived from `ALLOWED_COMPANIES`.
- `[constants.ts:VIN_MIN_LENGTH]` - Minimum VIN length (`5`).
- `[constants.ts:VIN_STANDARD_LENGTH]` - Standard full VIN length (`17`).
- `[constants.ts:DUPLICATE_CHECK_VIN_MIN_LENGTH]` - Minimum VIN length for duplicate checks (`6`).
- `[constants.ts:PART_DESCRIPTION_MAX_LENGTH]` - Maximum allowed part description length (`25`).
- `[mileage.ts:normalizeMileage]` - Strips commas and whitespace from mileage inputs for form state.
- `[mileage.ts:normalizeMileageAsNumber]` - Parses normalized mileage to non-negative integer (`0` for empty, `NaN` for non-digit strings).
- `[orderStage.ts:ORDER_STAGE_VALUES]` - Tuple of valid stage keys (`"orders"`, `"main"`, `"call"`, `"booking"`, `"archive"`, `"freeze"`).
- `[orderStage.ts:OrderStage]` - Union type of valid order stages.
- `[orderStage.ts:InvalidOrderStageError]` - Error subclass thrown for unrecognized stage values.
- `[orderStage.ts:isOrderStage]` - Runtime type guard for `OrderStage`.
- `[orderWorkflow.ts:NOTE_TIMESTAMP_TIME_ZONE]` - Fixed note timestamp timezone (`"Africa/Cairo"`).
- `[orderWorkflow.ts:BLANK_VIN_BUCKET]` - Display bucket label for blank VINs (`"(blank VIN)"`).
- `[orderWorkflow.ts:isUuid]` - Validates UUID v4 format.
- `[orderWorkflow.ts:formatNoteTimestamp]` - Formats a `Date` as `DD/MM/YYYY HH:mm` in `Africa/Cairo`.
- `[orderWorkflow.ts:appendTaggedUserNote]` - Appends `<note> #<tag> <timestamp>` to existing notes.
- `[orderWorkflow.ts:getEffectiveNoteHistory]` - Returns `row.noteHistory` or backfills and deduplicates legacy note fields.
- `[orderWorkflow.ts:getSelectedIds]` - Extracts valid UUID v4 `id` values from rows.
- `[orderWorkflow.ts:normalizeVin]` - Trims and uppercases a VIN string.
- `[orderWorkflow.ts:isVinComplete]` - Checks if normalized VIN length >= `VIN_STANDARD_LENGTH` (`17`).
- `[orderWorkflow.ts:isVinLongEnoughForDuplicateCheck]` - Checks if normalized VIN length >= `DUPLICATE_CHECK_VIN_MIN_LENGTH` (`6`).
- `[orderWorkflow.ts:hasFrozenSibling]` - Checks if any row shares the normalized VIN in stage `"freeze"`.
- `[orderWorkflow.ts:isVinBlockedByFreeze]` - Checks `stageRows` and `frozenRows` for any frozen line matching the VIN.
- `[orderWorkflow.ts:getVinAutoMoveIds]` - Computes row IDs to auto-move when all stage rows for a VIN reach `"arrived"` and none are frozen.
- `[orderWorkflow.ts:checkVinPartDuplicate]` - Checks existing rows (excluding `currentRowId`) for matching normalized VIN + part number.
- `[orderWorkflow.ts:checkDescriptionConflict]` - Checks existing rows for matching part number with a differing description.
- `[orderWorkflow.ts:findSameOrderDuplicates]` - Returns `PartEntry` items sharing duplicate normalized part numbers within one order.
- `[orderWorkflow.ts:findSameOrderDuplicateIndices]` - Returns indices of duplicate part numbers within one order.
- `[orderWorkflow.ts:shouldSkipDuplicateCheck]` - Skips duplicate check only in `ValidationMode.DEFAULT` when VIN < 6 chars.
- `[orderWorkflow.ts:getVinBucket]` - Returns normalized VIN or `BLANK_VIN_BUCKET`.
- `[orderWorkflow.ts:getNormalizedVinBuckets]` - Groups rows into a `Map` by `getVinBucket`.
- `[orderWorkflow.ts:formatVinForDisplay]` - Formats VIN or `"(blank VIN)"`.
- `[orderWorkflow.ts:hasMixedVinSelection]` - True when selected rows span more than one distinct normalized VIN.
- `[orderWorkflow.ts:getStageDisplayName]` - Maps internal stage key to UI display name.
- `[orderWorkflow.ts:filterReservedRows]` - Filters rows matching the configured `"reserve"` part status label.
- `[orderWorkflow.ts:filterPrintableRows]` - Filters rows matching `"no_stats"`, `"reserve"`, or literal `"reorder"` status.
- `[relatedVinParts.ts:RelatedVinPartCounts]` - `Map` of normalized VIN -> per-stage part counts plus `savedRows` index.
- `[relatedVinParts.ts:RelatedVinLocationCount]` - Stage and count pair for a VIN.
- `[relatedVinParts.ts:RelatedVinStageResult]` - Visibility flag (`showLink`), total count, and stage breakdown.
- `[relatedVinParts.ts:countRelatedVinParts]` - Aggregates eligible parts per VIN and stage across raw row objects.
- `[relatedVinParts.ts:getRelatedVinPartsForStage]` - Computes whether a VIN has eligible parts in any stage other than `currentStage`.
- `[releaseGate.ts:WARRANTY_REPAIR_SYSTEM]` - Arabic warranty label (`"ضمان"`).
- `[releaseGate.ts:RELEASE_MILEAGE_THRESHOLD_KM]` - Mileage cutoff (`5_000`) below which warranty chassis require release.
- `[releaseGate.ts:RELEASE_CONFIRMATION_WORD]` - Required confirmation token (`"release"`).
- `[releaseGate.ts:RELEASE_FOLLOW_UP_MONTHS]` - Follow-up horizon (`2` months).
- `[releaseGate.ts:ReleaseChassis]` - Qualifying chassis descriptor for release confirmation.
- `[releaseGate.ts:hasValidMileage]` - Checks `cntrRdgProvided !== false` and finite non-negative numeric `cntrRdg`.
- `[releaseGate.ts:rowRequiresRelease]` - True when `repairSystem.trim() === "ضمان"` and valid `cntrRdg < 5_000`.
- `[releaseGate.ts:getQualifyingChassis]` - Groups rows by normalized VIN (isolating blank-VIN rows) and returns qualifying `ReleaseChassis` entries.
- `[releaseGate.ts:addCalendarMonths]` - Adds calendar months with month-end clamping (e.g., Jan 31 + 1 month -> Feb 28/29).
- `[releaseGate.ts:computeReleaseFollowUpDueDate]` - Computes follow-up `Date` `2` calendar months from `from`.
- `[releaseGate.ts:computeReleaseFingerprint]` - Builds deterministic fingerprint string from row IDs, VINs, repair systems, mileage, and sorted part numbers.
- `[releaseGate.ts:buildReleaseAuthorization]` - Creates `ReleaseAuthorization` bound to `computeReleaseFingerprint(rows)`.
- `[releaseGate.ts:releaseAuthorizationCoversRows]` - Verifies no qualifying chassis exist or authorization fingerprint and VIN set still match.
- `[vin.ts:detectModelFromVin]` - Maps uppercase 6-character Renault `VF1*` VIN prefixes to model names, or `null`.
- `[warranty.ts:WARRANTY_REPAIR_SYSTEM]` - Arabic warranty label (`"ضمان"`).
- `[warranty.ts:calculateEndWarranty]` - Computes ISO `YYYY-MM-DD` date 3 years after `startDate`.
- `[warranty.ts:calculateRemainingTime]` - Formats remaining duration as `"Y y - M m - D d"` or `"Expired"`.
- `[warranty.ts:isWarrantyExpired]` - Checks if local `YYYY-MM-DD` `endWarranty` is before today's local midnight.
- `[warranty.ts:getEffectiveEndWarranty]` - Returns explicit `endWarranty` or calculates it from `startWarranty`.
- `[warranty.ts:isExpiredWarrantyRow]` - True when `repairSystem === "ضمان"` and effective warranty end date is expired.
- `[warranty.ts:isProtectedRebook]` - True when `stage === "booking"` and `rebookedFromArchive === true`.

## Invariants
- `[orderStage.ts:ORDER_STAGE_VALUES]`: Operational stage keys are strictly `"orders" | "main" | "call" | "booking" | "archive" | "freeze"`.
- `[mileage.ts:normalizeMileageAsNumber]`: Empty/null/undefined inputs normalize to `0`; strings containing any non-digit character after comma/whitespace removal return `NaN`.
- `[orderWorkflow.ts:appendTaggedUserNote]`, `[orderWorkflow.ts:getEffectiveNoteHistory]`: Note timestamps always use `Africa/Cairo` `h23` (`DD/MM/YYYY HH:mm`); `getEffectiveNoteHistory` returns `row.noteHistory` verbatim when present and deduplicates legacy `bookingNote` / `archiveReason` against `actionNote` lines otherwise.
- `[orderWorkflow.ts:getVinAutoMoveIds]`: Auto-move triggers only in `"orders"` or `"main"` when `nextStatus` is `"arrived"`, every row for that normalized VIN in the stage is `"arrived"`, and NO sibling row of that VIN exists in `"freeze"`.
- `[orderWorkflow.ts:checkVinPartDuplicate]`, `[orderWorkflow.ts:shouldSkipDuplicateCheck]`: Cross-row duplicate checks require VIN length >= `6` and non-blank `partNumber`; `ValidationMode.BEAST` never skips duplicate checks.
- `[relatedVinParts.ts:countRelatedVinParts]`, `[relatedVinParts.ts:getRelatedVinPartsForStage]`: Deduplicates rows by `id`, skips rows with invalid stage or blank VIN, counts parts with non-blank `partNumber` or `description`, and sets `showLink: true` only when at least one stage other than `currentStage` has eligible parts.
- `[releaseGate.ts:rowRequiresRelease]`, `[releaseGate.ts:getQualifyingChassis]`, `[releaseGate.ts:releaseAuthorizationCoversRows]`: Genuine numeric `0` mileage triggers release when `cntrRdgProvided !== false`; blank-VIN rows never share a chassis group; stale `ReleaseAuthorization` objects whose `fingerprint` no longer matches `computeReleaseFingerprint(rows)` are rejected.
- `[warranty.ts:isExpiredWarrantyRow]`, `[warranty.ts:isProtectedRebook]`: Expiration applies only to `repairSystem === "ضمان"`, and rebooked rows in `"booking"` with `rebookedFromArchive === true` are protected from warranty auto-archive sweeps.

## Side Effects
- None (pure domain helpers; time-sensitive helpers `[orderWorkflow.ts:appendTaggedUserNote]`, `[releaseGate.ts:computeReleaseFollowUpDueDate]`, `[releaseGate.ts:buildReleaseAuthorization]`, `[warranty.ts:calculateRemainingTime]`, and `[warranty.ts:isWarrantyExpired]` only read the current clock via `Date` / `Date.now()` with no external I/O or state mutations).

## Verification
- Run: `pnpm test`
