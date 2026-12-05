import { z } from "zod";
import { normalizeNullableCompanyName } from "@/domain/company/company";
import { normalizeMileageAsNumber } from "@/domain/order/mileage";
import { ORDER_STAGE_VALUES } from "@/domain/order/orderStage";

// Status Schema — accepts any string; user-managed statuses (Arrived, Reserve, etc.)
// are now stored here alongside workflow markers (Reorder) and stage defaults (Pending)
const StatusSchema = z.string();

// Part Entry Schema
export const PartEntrySchema = z.object({
	id: z.string(),
	partNumber: z.string(),
	description: z.string(),
	quantity: z.number().int().positive().default(1),
	rowId: z.string().optional(),
});

// Reminder Schema
const ReminderSchema = z
	.object({
		date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
		time: z.string().regex(/^\d{2}:\d{2}$/),
		subject: z.string(),
	})
	.nullable();

// [CRITICAL] Order Schema - Single Source of Truth
// These schemas govern data integrity across the entire application.
// Structural changes require careful impact analysis of Supabase services and UI components.

// Schema for PendingRow based on src/types/index.ts
// We enforce critical constraints for validation while transforming existing data.
const PendingRowBaseObject = z.object({
	id: z.string().min(1), // ID is strictly required
	baseId: z
		.string()
		.nullish()
		.transform((v) => v || ""),
	trackingId: z
		.string()
		.nullish()
		.transform((v) => v || ""),

	// Customer Info
	// Allow empty string — draft orders may have no customer name yet.
	// Strict .min(1) validation is enforced by BeastModeSchema on Commit only.
	customerName: z.preprocess((val) => {
		// Handle both string and string[] formats from database
		if (Array.isArray(val)) {
			return val.length > 0 ? String(val[0]) : "";
		}
		return typeof val === "string" || typeof val === "number"
			? String(val)
			: "";
	}, z.string()),
	company: z.preprocess(normalizeNullableCompanyName, z.string().nullish()),
	// Allow empty string — draft orders may have no VIN yet.
	vin: z.string().default(""),
	// Allow empty string — draft orders may have no mobile yet.
	mobile: z.preprocess((val) => {
		// Handle both string and string[] formats from database
		if (Array.isArray(val)) {
			return val.length > 0 ? String(val[0]) : "";
		}
		return typeof val === "string" || typeof val === "number"
			? String(val)
			: "";
	}, z.string()),
	cntrRdg: z.preprocess(
		(val) =>
			normalizeMileageAsNumber(val as string | number | null | undefined),
		z.number().nonnegative().default(0),
	),
	// `cntrRdg` normalizes blank to 0, so retain original presence separately.
	// Legacy rows without this flag keep the historic behavior: a positive
	// value is present, while an ambiguous stored 0 is treated as blank.
	cntrRdgProvided: z.boolean().optional(),
	model: z.preprocess((val) => {
		// Handle both string and string[] formats from database
		if (Array.isArray(val)) {
			return val.length > 0 ? String(val[0]) : "";
		}
		return typeof val === "string" || typeof val === "number"
			? String(val)
			: "";
	}, z.string()),

	// Logistics
	parts: z.array(PartEntrySchema).default([]),
	sabNumber: z
		.string()
		.nullish()
		.transform((v) => v || ""),
	acceptedBy: z
		.string()
		.nullish()
		.transform((v) => v || ""),
	requester: z
		.string()
		.nullish()
		.transform((v) => v || ""),
	requestedBy: z.string().optional(),

	// Legacy (These will be auto-synced via transform)
	partNumber: z.string().optional(),
	description: z.string().optional(),
	quantity: z.number().int().positive().optional(),

	// Workflow
	status: StatusSchema.default("Pending"),
	rDate: z.string().default(""),

	// Warranty
	repairSystem: z
		.string()
		.nullish()
		.transform((v) => v || ""),
	startWarranty: z
		.string()
		.nullish()
		.transform((v) => v || ""),
	endWarranty: z
		.string()
		.nullish()
		.transform((v) => v || ""),
	remainTime: z
		.string()
		.nullish()
		.transform((v) => v || ""),

	// Meta
	noteHistory: z.string().optional(),
	noteContent: z.string().optional(),
	actionNote: z.string().optional(),
	bookingDate: z.string().optional(),
	bookingNote: z.string().optional(),
	bookingStatus: z.string().optional(),
	hasAttachment: z.boolean().optional(),
	attachmentLink: z.string().optional(),
	attachmentFilePath: z.string().optional(),
	attachmentFilePaths: z.array(z.string()).optional(),
	reminder: ReminderSchema.optional(),
	// Nullable (not just optional) so the Move to Main Sheet transition can
	// clear them by persisting `null` — metadata is merged on write, omitting
	// a key preserves it, and `undefined` does not reliably delete a JSON key.
	archiveReason: z.string().nullable().optional(),
	archivedAt: z.string().nullable().optional(),
	// Freeze metadata. These fields are nullable (not just optional) so that
	// the neutral unfreeze transition can clear them by persisting `null`:
	// metadata is merged on write, omitting a key preserves it and `undefined`
	// does not reliably delete a JSON key, so `null` is the explicit "cleared"
	// representation that survives the saveOrder merge and the mapper below.
	frozenAt: z.string().nullable().optional(),
	freezeReason: z.string().nullable().optional(),
	// Stage the row was frozen from (set by the freeze action, cleared on
	// unfreeze). Named for the persisted metadata field — do not confuse with
	// the `previousStage` rollback-destination parameter of
	// `orderRepository.updateOrdersStage`, which is unrelated.
	previousStage: z.enum(ORDER_STAGE_VALUES).nullable().optional(),
	// Optional Call List group assignment. Nullable (not just optional) so
	// unassigning or leaving Call List clears it by persisting `null` through
	// saveOrder's metadata merge.
	callGroupId: z.string().nullable().optional(),
	// Exempts a row from the warranty auto-archive sweep while it remains in
	// the Booking stage after being rebooked from Archive. Nullable so exit
	// transitions can clear it by persisting `null`.
	rebookedFromArchive: z.boolean().nullable().optional(),
	reserved: z.boolean().optional(),
	reservedAt: z.string().optional(),
	sourceType: z.string().optional(),
	stage: z.enum(ORDER_STAGE_VALUES).optional(),
	createdAt: z.string().optional(),
});

// AUTO-SYNC transform: partNumber/description/quantity always reflect parts[0] if available
const pendingRowTransform = (data: z.infer<typeof PendingRowBaseObject>) => {
	const firstPart = data.parts?.[0];
	return {
		...data,
		partNumber: firstPart?.partNumber || data.partNumber || "",
		description: firstPart?.description || data.description || "",
		quantity: firstPart?.quantity ?? data.quantity ?? 1,
	};
};

export const PendingRowSchema =
	PendingRowBaseObject.transform(pendingRowTransform);

// ReminderInputSchema — used for form submission only (not for mapSupabaseOrder).
// Adds future-date validation on top of the base ReminderSchema shape.
// Keep ReminderSchema unchanged inside PendingRowSchema to avoid rejecting
// historical reminders with past dates already stored in the database.
export const ReminderInputSchema = z
	.object({
		date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
		time: z.string().regex(/^\d{2}:\d{2}$/),
		subject: z.string(),
	})
	.nullable()
	.superRefine((val, ctx) => {
		if (val === null) return;
		const reminderDateTime = new Date(`${val.date}T${val.time}`);
		if (reminderDateTime <= new Date()) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				message: "Reminder date/time must be in the future",
			});
		}
	});

export type PartEntry = z.infer<typeof PartEntrySchema>;
export type PendingRow = z.infer<typeof PendingRowSchema>;

// Applies the same transform as PendingRowSchema but as a distinct schema for
// the Supabase boundary. Use this schema only in orderMapper.ts.
const PersistedOrderRowBaseObject = PendingRowBaseObject.extend({});
export const PersistedOrderRowSchema =
	PersistedOrderRowBaseObject.transform(pendingRowTransform);
