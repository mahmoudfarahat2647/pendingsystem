# Release Gate Provider

## Overview
Provides the app-wide release gate context and confirmation modal for chassis requiring manual mileage/warranty release confirmation before moving to the Call List.

## Interface
- `[ReleaseGateProvider.tsx:ReleaseGateProvider]`: Client provider component accepting `{ children: ReactNode }`. Supplies `ReleaseGateApi` (`requestCallRelease`, `clearFollowUpsForVins`) through `ReleaseGateContext.Provider` and mounts `<ReleaseConfirmationModal>`.

## Invariants
- `[ReleaseGateProvider.tsx:ReleaseGateProvider]`: Concurrent `requestCallRelease` calls are serialized through `queueRef` so exactly one qualifying chassis is confirmed through `<ReleaseConfirmationModal>` at a time; multiple qualifying VINs in one request are prompted sequentially.
- `[ReleaseGateProvider.tsx:ReleaseGateProvider]`: When `req.automatic` is `true`, normalized VINs present in `openVinsWithFollowUp` are skipped (`skippedVins`) without prompting until a manual move attempt occurs or the follow-up clears.
- `[ReleaseGateProvider.tsx:ReleaseGateProvider]`: Non-qualifying rows in `req.rows` are included directly in `approvedRows`; only qualifying chassis rows require confirmation.
- `[ReleaseGateProvider.tsx:ReleaseGateProvider]`: On cancel (`handleCancel`), if `prompt.chassis.vin` is blank, `upsertFollowUp.mutateAsync` is skipped rather than throwing because `release_follow_ups.vin` rejects empty VINs.

## Side Effects
- `[ReleaseGateProvider.tsx:ReleaseGateProvider]`: Subscribes to `useReleaseFollowUpsQuery`, schedules two-month follow-ups via `useUpsertReleaseFollowUpMutation`, clears follow-ups via `useClearReleaseFollowUpsMutation`, logs failures with `logger.warn`, and shows `toast.error` while resetting the confirmation input (`inputResetKey`) if scheduling fails.

## Verification
- Run: `pnpm test`
