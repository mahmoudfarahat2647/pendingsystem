import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { create } from "zustand";
import { translate } from "@/lib/i18n/translate";
import {
	NOTIFICATION_CANDIDATES_QUERY_KEY,
	RELEASE_FOLLOW_UPS_QUERY_KEY,
} from "@/lib/queryClient";
import type { OrderStage } from "../domain/order/orderStage";
import { createNotificationSlice } from "../store/slices/notificationSlice";
import type { CombinedStore } from "../store/types";
import type { AppNotification, PendingRow } from "../types";
import { queryClient } from "./testQueryClient";

// Mock orderService
vi.mock("@/services/orderService", () => ({
	orderService: {
		updateOrdersStage: vi.fn(() => Promise.resolve([])),
	},
}));

// Mock row helper
const createMockRow = (
	id: string,
	endWarranty?: string,
	stage: OrderStage = "orders",
): PendingRow => ({
	id,
	baseId: `B${id}`,
	trackingId: `T${id}`,
	customerName: "Test User",
	vin: `VIN${id}`,
	mobile: "123",
	cntrRdg: 1000,
	model: "Test",
	parts: [],
	sabNumber: "S1",
	acceptedBy: "User",
	requester: "User",
	partNumber: "P1",
	description: "Desc",
	quantity: 1,
	status: "Orders",
	rDate: "2024-01-01",
	repairSystem: "None",
	startWarranty: "",
	endWarranty: endWarranty || "",
	remainTime: "",
	stage,
});

const createCntrWarrantyRow = (
	id: string,
	cntrRdg: number,
	createdAt: string,
): PendingRow => ({
	...createMockRow(id, undefined, "main"),
	repairSystem: "ضمان",
	cntrRdg,
	createdAt,
});

describe("notificationSlice", () => {
	const createTestStore = (rows: PendingRow[]) => {
		queryClient.setQueryData(NOTIFICATION_CANDIDATES_QUERY_KEY, rows);
		// Release-follow-up loaded state also gates dismissed-key pruning
		// (see notificationSlice's `allCachesLoaded`) — seed it empty so these
		// pre-existing tests, which don't exercise release follow-ups, behave
		// as if that cache has loaded with nothing due.
		queryClient.setQueryData(RELEASE_FOLLOW_UPS_QUERY_KEY, []);

		return create<CombinedStore>(
			(...a) =>
				({
					// biome-ignore lint/suspicious/noExplicitAny: Bypass middleware checks for testing
					...createNotificationSlice(a[0], a[1], a[2] as any),
					// Mock other slices/state required by checkNotifications
					notifications: [],
					// biome-ignore lint/suspicious/noExplicitAny: Test mock setup
				}) as unknown as any,
		);
	};

	const createMainSheetStore = (mainRows: PendingRow[]) =>
		createTestStore(mainRows);

	beforeEach(() => {
		vi.clearAllMocks();
		vi.useFakeTimers();
	});

	afterEach(() => {
		queryClient.clear();
		vi.useRealTimers();
	});

	it("should not create warranty notification for fully expired warranties", () => {
		// Set "now" to 2026-01-01
		const now = new Date("2026-01-01T12:00:00Z");
		vi.setSystemTime(now);

		// Expired row: 2025-12-31 (yesterday) — daysRemaining < 0, fails >= 0 check
		const expiredRow = createMockRow("1", "2025-12-31");
		// Valid row: 2026-01-05 (future, within 35-day threshold)
		const validRow = createMockRow("2", "2026-01-05");

		const store = createTestStore([expiredRow, validRow]);

		store.getState().checkNotifications();

		// Only the valid row should generate a warranty notification
		const notifications = store.getState().notifications;
		expect(notifications).toHaveLength(1);
		expect(notifications[0].type).toBe("warranty");
		expect(notifications[0].referenceId).toBe("2");
	});

	it("should create warranty notification for warranty expiring today", () => {
		// Set "now" to 2026-01-01 T10:00
		const now = new Date("2026-01-01T10:00:00Z");
		vi.setSystemTime(now);

		// Expires today: "2026-01-01" parses to T00:00. diffTime is negative (-10h),
		// but Math.ceil(negative / ms_per_day) = 0, which passes >= 0 && <= 35 check.
		const expiringRow = createMockRow("1", "2026-01-01");
		const store = createTestStore([expiringRow]);

		store.getState().checkNotifications();

		const notifications = store.getState().notifications;
		expect(notifications).toHaveLength(1);
		expect(notifications[0].type).toBe("warranty");
		expect(notifications[0].description).toContain("0 days");
	});

	it("should create warranty notification for near-future warranty", () => {
		const now = new Date("2026-01-01T10:00:00Z");
		vi.setSystemTime(now);

		// Tomorrow — within 35-day threshold
		const futureRow = createMockRow("1", "2026-01-02");
		const store = createTestStore([futureRow]);

		store.getState().checkNotifications();

		expect(store.getState().notifications).toHaveLength(1);
		expect(store.getState().notifications[0].type).toBe("warranty");
	});

	it("should create warranty notification at exactly 35 days remaining (upper boundary)", () => {
		const now = new Date("2026-01-01T10:00:00Z");
		vi.setSystemTime(now);

		// 2026-02-05 midnight: diffTime = 34d 14h → Math.ceil = 35 → passes <= 35 check
		const boundaryRow = createMockRow("1", "2026-02-05");
		const store = createTestStore([boundaryRow]);

		store.getState().checkNotifications();

		expect(store.getState().notifications).toHaveLength(1);
		expect(store.getState().notifications[0].type).toBe("warranty");
	});

	it("should NOT create warranty notification at 36 days remaining (outside threshold)", () => {
		const now = new Date("2026-01-01T10:00:00Z");
		vi.setSystemTime(now);

		// 2026-02-06 midnight: diffTime = 35d 14h → Math.ceil = 36 → fails <= 35 check
		const outsideRow = createMockRow("1", "2026-02-06");
		const store = createTestStore([outsideRow]);

		store.getState().checkNotifications();

		expect(store.getState().notifications).toHaveLength(0);
	});

	describe("Routing metadata refresh on existing managed notifications", () => {
		it("refreshes path and tabName when the same managed key moves stage, preserving identity fields", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const row = createMockRow("1", undefined, "main");
			row.reminder = {
				date: "2026-03-01",
				time: "10:00",
				subject: "Follow up",
			};

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			const original = store.getState().notifications[0];
			expect(original.path).toBe("/main-sheet");
			expect(original.tabName).toBe("Main Sheet");

			const movedRow = { ...row, stage: "call" as OrderStage };
			queryClient.setQueryData(NOTIFICATION_CANDIDATES_QUERY_KEY, [movedRow]);
			store.getState().checkNotifications();

			const updated = store.getState().notifications[0];
			expect(updated.path).toBe("/call-list");
			expect(updated.tabName).toBe("Call List");
			expect(updated.id).toBe(original.id);
			expect(updated.timestamp).toBe(original.timestamp);
			expect(updated.isRead).toBe(original.isRead);
			expect(updated.description).toBe(original.description);
		});
	});

	describe("Server-authoritative candidate source (MAH-39)", () => {
		it("surfaces a reminder from a stage whose page has never been opened in this session", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			// Simulate: no per-stage query key was ever seeded (user never visited
			// any stage page) — only the server-fetched candidate set exists.
			const row = createMockRow("1", undefined, "call");
			row.reminder = {
				date: "2026-03-01",
				time: "10:00",
				subject: "Follow up",
			};

			const store = createTestStore([row]);

			store.getState().checkNotifications();

			const notifications = store.getState().notifications;
			expect(notifications).toHaveLength(1);
			expect(notifications[0].type).toBe("reminder");
			expect(notifications[0].tabName).toBe("Call List");
			expect(notifications[0].path).toBe("/call-list");
		});

		it("routes archive-stage reminders to /archive (not /orders fallback)", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const row = createMockRow("arch-1", undefined, "archive");
			row.reminder = {
				date: "2026-03-01",
				time: "09:00",
				subject: "Archive follow-up",
			};

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			const notifications = store.getState().notifications;
			expect(notifications).toHaveLength(1);
			expect(notifications[0].tabName).toBe("Archive");
			expect(notifications[0].path).toBe("/archive");
		});

		it("preserves dismissed keys and resurfaces the item once the candidate cache is refetched after eviction", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const row = createMockRow("1");
			row.reminder = { date: "2026-03-01", time: "10:00", subject: "Call" };

			const store = createTestStore([row]);
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(1);

			store.getState().removeNotification(store.getState().notifications[0].id);
			expect(store.getState().notifications).toHaveLength(0);
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(1);

			// Candidate cache is garbage-collected (simulates React Query GC).
			queryClient.removeQueries({
				queryKey: NOTIFICATION_CANDIDATES_QUERY_KEY,
			});
			store.getState().checkNotifications();

			// isDueCandidatesLoaded() is now false — dismissed keys must be preserved,
			// not pruned, exactly like the old per-stage "unloaded" guard.
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(1);
			expect(store.getState().notifications).toHaveLength(0);

			// Candidate cache refetches (data reappears) — the still-due item must
			// stay suppressed since it was dismissed and never actually became
			// not-due.
			queryClient.setQueryData(NOTIFICATION_CANDIDATES_QUERY_KEY, [row]);
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);

			// Now simulate the reminder actually being cleared — on next fetch with
			// all data present, the dismissed key should finally be pruned.
			const clearedRow = { ...row, reminder: null };
			queryClient.setQueryData(NOTIFICATION_CANDIDATES_QUERY_KEY, [clearedRow]);
			store.getState().checkNotifications();
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(0);
		});
	});

	describe("Reminders in every stage", () => {
		const dueReminder = {
			date: "2026-03-01",
			time: "09:00",
			subject: "Follow up",
		};

		beforeEach(() => {
			vi.setSystemTime(new Date("2026-03-01T12:00:00Z"));
		});

		it.each([
			"archive",
			"freeze",
		] as const)("raises only the reminder for a %s row whose warranty is also about to end", (stage) => {
			const row = createMockRow("1", "2026-03-10", stage);
			row.reminder = dueReminder;

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			expect(store.getState().notifications.map((n) => n.type)).toEqual([
				"reminder",
			]);
		});

		it("raises only the reminder for a row frozen from Booking", () => {
			const row = createMockRow("1", undefined, "freeze");
			row.bookingDate = "2026-02-20";
			row.reminder = dueReminder;

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			expect(store.getState().notifications.map((n) => n.type)).toEqual([
				"reminder",
			]);
		});

		it("routes a frozen reminder to /freeze", () => {
			const row = createMockRow("1", undefined, "freeze");
			row.reminder = dueReminder;

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			const { notifications } = store.getState();
			expect(notifications).toHaveLength(1);
			expect(notifications[0].tabName).toBe("Freeze");
			expect(notifications[0].path).toBe("/freeze");
		});

		it("keeps a dismissed reminder dismissed after the row is frozen", () => {
			const row = createMockRow("1", undefined, "call");
			row.reminder = dueReminder;

			const store = createTestStore([row]);
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(1);
			store.getState().removeNotification(store.getState().notifications[0].id);

			queryClient.setQueryData(NOTIFICATION_CANDIDATES_QUERY_KEY, [
				{ ...row, stage: "freeze" as OrderStage },
			]);
			store.getState().checkNotifications();

			expect(store.getState().notifications).toHaveLength(0);
		});
	});

	describe("Reminder Dismissal Logic", () => {
		it("should not respawn a dismissed notification on next sync", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const dueReminderRow = createMockRow("1");
			dueReminderRow.reminder = {
				date: "2026-03-01",
				time: "10:00",
				subject: "Call customer",
			};

			const store = createTestStore([dueReminderRow]);

			// 1. First sync - notification appears
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(1);
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(0);

			const notificationId = store.getState().notifications[0].id;
			const managedKey = store.getState().notifications[0].managedKey;

			// 2. User dismisses it via "X"
			store.getState().removeNotification(notificationId);
			expect(store.getState().notifications).toHaveLength(0);
			expect(
				// biome-ignore lint/style/noNonNullAssertion: managedKey is set just above
				store.getState().dismissedManagedNotificationKeys[managedKey!],
			).toBe(true);

			// 3. Second sync - should NOT respawn
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);
		});

		it("should clear all and record their managed keys to prevent respawn", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const r1 = createMockRow("1");
			r1.reminder = { date: "2026-03-01", time: "10:00", subject: "A" };
			const r2 = createMockRow("2");
			r2.reminder = { date: "2026-03-01", time: "11:00", subject: "B" };

			const store = createTestStore([r1, r2]);

			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(2);

			// User clicks "Clear All"
			store.getState().clearNotifications();
			expect(store.getState().notifications).toHaveLength(0);
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(2);

			// Next sync should not resurrect them
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);
		});

		it("should respawn if the subject changes (different managed key)", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const r1 = createMockRow("1");
			r1.reminder = { date: "2026-03-01", time: "10:00", subject: "Initial" };

			const store = createTestStore([r1]);

			// First sync & dismiss
			store.getState().checkNotifications();
			store.getState().removeNotification(store.getState().notifications[0].id);
			expect(store.getState().notifications).toHaveLength(0);

			// Admin edits the reminder subject
			r1.reminder.subject = "Updated";
			queryClient.setQueryData(NOTIFICATION_CANDIDATES_QUERY_KEY, [r1]);

			// Next sync should spawn a NEW notification
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(1);
			expect(store.getState().notifications[0].description).toContain(
				"Updated",
			);
		});

		it("should clean up dismissed keys strictly when items are no longer due", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const r1 = createMockRow("1");
			r1.reminder = { date: "2026-03-01", time: "10:00", subject: "A" };

			const store = createTestStore([r1]);

			// Sync and dismiss
			store.getState().checkNotifications();
			store.getState().removeNotification(store.getState().notifications[0].id);
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(1);

			// Simulating the user fulfilled the reminder by deleting it from the row
			const clearedRow = { ...r1, reminder: null };
			queryClient.setQueryData(NOTIFICATION_CANDIDATES_QUERY_KEY, [clearedRow]);

			// Next sync
			store.getState().checkNotifications();
			// The dismissed keys should be pruned since "A" is no longer due globally
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(0);
		});

		it("should NOT prune dismissed keys if the candidate cache is unloaded", () => {
			const now = new Date("2026-03-01T12:00:00Z");
			vi.setSystemTime(now);

			const r1 = createMockRow("1");
			r1.reminder = { date: "2026-03-01", time: "10:00", subject: "A" };

			const store = createTestStore([r1]);

			// 1. Sync and dismiss
			store.getState().checkNotifications();
			store.getState().removeNotification(store.getState().notifications[0].id);
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(1);

			// 2. Simulate the candidate cache being garbage-collected before the
			// reminder was actually cleared (isDueCandidatesLoaded() -> false).
			queryClient.removeQueries({
				queryKey: NOTIFICATION_CANDIDATES_QUERY_KEY,
			});

			// 3. Next sync - candidate set is unloaded
			store.getState().checkNotifications();

			// The dismissed keys should be PRESERVED, not pruned.
			expect(
				Object.keys(store.getState().dismissedManagedNotificationKeys),
			).toHaveLength(1);
		});
	});

	describe("Booking Follow-up", () => {
		it("does not fire before the next-day 10:00 local follow-up time", () => {
			const now = new Date(2026, 2, 2, 9, 59, 0); // local: 2026-03-02 09:59
			vi.setSystemTime(now);

			const row = createMockRow("1", undefined, "booking");
			row.bookingDate = "2026-03-01";

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			expect(store.getState().notifications).toHaveLength(0);
		});

		it("fires at/after the next-day 10:00 local follow-up time", () => {
			const now = new Date(2026, 2, 2, 10, 0, 0); // local: 2026-03-02 10:00
			vi.setSystemTime(now);

			const row = createMockRow("1", undefined, "booking");
			row.bookingDate = "2026-03-01";

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			const notifications = store.getState().notifications;
			expect(notifications).toHaveLength(1);
			expect(notifications[0].type).toBe("booking_followup");
			expect(notifications[0].managedKey).toBe(
				`booking_followup:${row.vin}:2026-03-01`,
			);
		});

		it("dedupes multiple rows sharing the same vin + bookingDate and keeps a stable referenceId", () => {
			const now = new Date(2026, 2, 2, 10, 0, 0);
			vi.setSystemTime(now);

			const rowA = createMockRow("1", undefined, "booking");
			rowA.vin = "SHARED_VIN";
			rowA.bookingDate = "2026-03-01";
			const rowB = createMockRow("2", undefined, "booking");
			rowB.vin = "SHARED_VIN";
			rowB.bookingDate = "2026-03-01";

			const store = createTestStore([rowA, rowB]);
			store.getState().checkNotifications();

			const notifications = store
				.getState()
				.notifications.filter((n) => n.type === "booking_followup");
			expect(notifications).toHaveLength(1);
			const firstReferenceId = notifications[0].referenceId;

			// Recompute again with the same underlying data — referenceId must not
			// flap between rowA/rowB across polls.
			store.getState().checkNotifications();
			const secondPass = store
				.getState()
				.notifications.filter((n) => n.type === "booking_followup");
			expect(secondPass).toHaveLength(1);
			expect(secondPass[0].referenceId).toBe(firstReferenceId);
		});

		it("ignores booking follow-up logic for non-booking stage rows", () => {
			const now = new Date(2026, 2, 2, 10, 0, 0);
			vi.setSystemTime(now);

			const row = createMockRow("1", undefined, "main");
			row.bookingDate = "2026-03-01";

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			expect(
				store
					.getState()
					.notifications.filter((n) => n.type === "booking_followup"),
			).toHaveLength(0);
		});
	});

	describe("CNTR RDG Warning", () => {
		it("generates a high-risk warning for warranty row with cntrRdg >= 85000 after 10 days", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			// Created 11 days ago — past the 10-day threshold
			const createdAt = new Date(
				now.getTime() - 11 * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-1", 90_000, createdAt),
			]);

			store.getState().checkNotifications();

			const notifications = store.getState().notifications;
			expect(notifications).toHaveLength(1);
			expect(notifications[0].type).toBe("cntr_rdg_warning");
			expect(notifications[0].cntrRdgLevel).toBe("high");
			expect(notifications[0].referenceId).toBe("row-1");
			expect(notifications[0].managedKey).toBe("cntr_rdg_warning:row-1:high");
		});

		it("generates an early-warning for warranty row with cntrRdg >= 70000 after 14 days", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			const createdAt = new Date(
				now.getTime() - 15 * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-2", 75_000, createdAt),
			]);

			store.getState().checkNotifications();

			const notifications = store.getState().notifications;
			expect(notifications).toHaveLength(1);
			expect(notifications[0].type).toBe("cntr_rdg_warning");
			expect(notifications[0].cntrRdgLevel).toBe("early");
			expect(notifications[0].managedKey).toBe("cntr_rdg_warning:row-2:early");
		});

		it("generates only high-risk when row qualifies for both thresholds", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			const createdAt = new Date(
				now.getTime() - 15 * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-3", 90_000, createdAt),
			]);

			store.getState().checkNotifications();

			const notifications = store.getState().notifications;
			expect(notifications).toHaveLength(1);
			expect(notifications[0].cntrRdgLevel).toBe("high");
		});

		it("does not alert when cntrRdg is below both thresholds", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			const createdAt = new Date(
				now.getTime() - 20 * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-4", 60_000, createdAt),
			]);

			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);
		});

		it("does not alert for non-warranty orders regardless of cntrRdg", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			const createdAt = new Date(
				now.getTime() - 15 * 24 * 60 * 60 * 1000,
			).toISOString();

			const nonWarrantyRow: PendingRow = {
				...createMockRow("row-5", undefined, "main"),
				repairSystem: "Other",
				cntrRdg: 90_000,
				createdAt,
			};

			const store = createMainSheetStore([nonWarrantyRow]);
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);
		});

		it("does not alert for high-risk row before the 10-day threshold", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			// Only 8 days ago — before the 10-day threshold
			const createdAt = new Date(
				now.getTime() - 8 * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-6", 90_000, createdAt),
			]);

			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);
		});

		it("does not alert for early-warning row before the 14-day threshold", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			// 12 days ago — past 10-day threshold but cntrRdg only qualifies for early
			const createdAt = new Date(
				now.getTime() - 12 * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-7", 75_000, createdAt),
			]);

			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);
		});

		it("dismissed cntr_rdg_warning does not respawn on next sync", () => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			const createdAt = new Date(
				now.getTime() - 11 * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-8", 90_000, createdAt),
			]);

			// First sync — warning appears
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(1);

			// User dismisses it
			const notifId = store.getState().notifications[0].id;
			store.getState().removeNotification(notifId);
			expect(store.getState().notifications).toHaveLength(0);

			// Second sync — must NOT respawn
			store.getState().checkNotifications();
			expect(store.getState().notifications).toHaveLength(0);
		});
	});
	describe("Localization keys (i18n wave 3)", () => {
		// The dropdown renders `titleKey`/`descriptionKey` + `params` and only
		// falls back to `title`/`description` when a key is missing. Rendering
		// the emitted keys through the English dictionary must reproduce the
		// slice's own English strings, so a renamed key or placeholder fails
		// here instead of silently leaking `{customer}` into the Arabic UI.
		const expectKeysRenderEnglish = (n: AppNotification) => {
			expect(n.titleKey).toBeDefined();
			expect(n.descriptionKey).toBeDefined();
			expect(translate("en", n.titleKey as string, n.params)).toBe(n.title);
			expect(translate("en", n.descriptionKey as string, n.params)).toBe(
				n.description,
			);
		};

		it("emits reminder keys and params", () => {
			vi.setSystemTime(new Date("2026-03-01T12:00:00Z"));
			const row = createMockRow("1");
			row.reminder = { date: "2026-03-01", time: "10:00", subject: "Call" };

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			const [n] = store.getState().notifications;
			expect(n.titleKey).toBe("notifications.reminderTitle");
			expect(n.descriptionKey).toBe("notifications.reminderDescription");
			expect(n.params).toEqual({
				date: "2026-03-01",
				time: "10:00",
				customer: "Test User",
				subject: "Call",
			});
			expectKeysRenderEnglish(n);
		});

		it("emits warranty keys and params", () => {
			vi.setSystemTime(new Date("2026-03-01T12:00:00Z"));
			const store = createTestStore([createMockRow("1", "2026-03-11")]);
			store.getState().checkNotifications();

			const [n] = store.getState().notifications;
			expect(n.titleKey).toBe("notifications.warrantyTitle");
			expect(n.descriptionKey).toBe("notifications.warrantyDescription");
			expect(n.params).toEqual({ days: 10, date: "2026-03-11" });
			expectKeysRenderEnglish(n);
		});

		it("emits booking follow-up keys and params", () => {
			vi.setSystemTime(new Date(2026, 2, 2, 10, 0, 0));
			const row = createMockRow("1", undefined, "booking");
			row.bookingDate = "2026-03-01";

			const store = createTestStore([row]);
			store.getState().checkNotifications();

			const [n] = store.getState().notifications;
			expect(n.titleKey).toBe("notifications.bookingFollowUpTitle");
			expect(n.descriptionKey).toBe("notifications.bookingFollowUpDescription");
			expect(n.params).toEqual({ customer: "Test User", vin: "VIN1" });
			expectKeysRenderEnglish(n);
		});

		it.each([
			["high", 90_000, 11, "notifications.cntrWarningHighTitle"],
			["early", 75_000, 15, "notifications.cntrWarningEarlyTitle"],
		] as const)("emits %s CNTR RDG warning keys and params", (level, km, daysAgo, titleKey) => {
			const now = new Date("2026-05-20T12:00:00Z");
			vi.setSystemTime(now);
			const createdAt = new Date(
				now.getTime() - daysAgo * 24 * 60 * 60 * 1000,
			).toISOString();

			const store = createMainSheetStore([
				createCntrWarrantyRow("row-1", km, createdAt),
			]);
			store.getState().checkNotifications();

			const [n] = store.getState().notifications;
			expect(n.cntrRdgLevel).toBe(level);
			expect(n.titleKey).toBe(titleKey);
			expect(n.descriptionKey).toBe("notifications.cntrWarningDescription");
			expect(n.params).toEqual({
				customer: "Test User",
				km: km.toLocaleString(),
				vin: "VINrow-1",
			});
			expectKeysRenderEnglish(n);
		});
	});
});
