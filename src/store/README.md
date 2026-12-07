# Store

## Overview
Client state management layer built on Zustand: the persisted `useAppStore` (`useStore.ts`) composing slice modules from `./slices`, the ephemeral `useLiveGridStore` (`useLiveGridStore.ts`) for high-frequency grid drag snapshots, shared store TypeScript contracts (`types.ts`), and the `OrdersQueryAdapter` port (`ordersQueryAdapter.ts`) decoupling store logic from React Query.

## Interface
- `[useStore.ts:useAppStore]` — Persisted Zustand store combining notification, UI, draft-session, and grid slices under storage key `"pending-sys-storage-v1.1"`.
- `[useLiveGridStore.ts:useLiveGridStore]` — Non-persisted Zustand store holding `liveGridStates` with `setLiveGridState`, `getLiveGridState`, `clearLiveGridState`, and `clearAllLiveGridStates`.
- `[ordersQueryAdapter.ts:OrdersQueryAdapter]`, `[ordersQueryAdapter.ts:setOrdersQueryAdapter]`, `[ordersQueryAdapter.ts:clearOrdersQueryAdapter]`, `[ordersQueryAdapter.ts:getOrdersQueryAdapter]`, `[ordersQueryAdapter.ts:createReactQueryAdapter]` — Port interface, registration/teardown functions, and React Query adapter factory.
- `[types.ts:CombinedStore]`, `[types.ts:StoreState]`, `[types.ts:StoreActions]`, `[types.ts:NotificationState]`, `[types.ts:NotificationActions]`, `[types.ts:SearchMode]`, `[types.ts:UIState]`, `[types.ts:UIActions]`, `[types.ts:DraftSessionState]`, `[types.ts:DraftSessionActions]`, `[types.ts:DraftSession]`, `[types.ts:ReportSettings]` — Store slice contracts and re-exported types.
- `slices`: [./slices/README.md](./slices/README.md) — Individual Zustand slices (`draftSessionSlice`, `gridSlice`, `notificationSlice`, `uiSlice`, `reportSettingsSlice`) and draft command types.

## Invariants
- `[ordersQueryAdapter.ts:OrdersQueryAdapter]` Store modules must read and invalidate React Query caches exclusively through `OrdersQueryAdapter`, never importing `@tanstack/react-query` or `@/lib/queryClient` directly inside slices.
- `[ordersQueryAdapter.ts:setOrdersQueryAdapter]`, `[ordersQueryAdapter.ts:clearOrdersQueryAdapter]` Adapter registration and cleanup maintain a balanced `registrationCount` across mount/unmount (including React StrictMode double-invocation) and fall back to a no-op adapter before registration or during SSR.
- `[useStore.ts:useAppStore]` Persistence uses `version: 1` with a `v0 -> v1` migration resetting `partStatuses` to `defaultPartStatuses`, and `partialize` persists only `language`, `partStatuses`, `bookingStatuses`, `isLocked`, `gridEditPermission`, `moveToMainPermission`, `notes`, `gridStates`, `defaultLayouts`, and `dismissedManagedNotificationKeys` (excluding `draftSession`, `notifications`, and ephemeral UI fields).
- `[useLiveGridStore.ts:useLiveGridStore]` Kept separate from `useAppStore` so high-frequency column resize/move snapshots never trigger `localStorage` serialization.

## Side Effects
- `[useStore.ts:useAppStore]` Reads and writes `window.localStorage` under `"pending-sys-storage-v1.1"` (using a no-op storage shim when `window` is `undefined`).
- `[ordersQueryAdapter.ts:setOrdersQueryAdapter]`, `[ordersQueryAdapter.ts:clearOrdersQueryAdapter]`, `[ordersQueryAdapter.ts:createReactQueryAdapter]` Mutate module-level `registered` / `registrationCount`, log warnings via `logger.warn` in non-production on duplicate concurrent registrations, and read/invalidate `QueryClient` caches.
- `[useLiveGridStore.ts:useLiveGridStore]` Mutates in-memory Zustand state.

## Verification
- Run: `pnpm test`
