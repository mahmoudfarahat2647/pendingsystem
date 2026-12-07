import {
	DUPLICATE_CHECK_VIN_MIN_LENGTH,
	PART_DESCRIPTION_MAX_LENGTH,
	ValidationMode,
	VIN_MIN_LENGTH,
	VIN_STANDARD_LENGTH,
} from "@/domain/order/constants";
import type { PartEntry, PendingRow } from "@/types";

/**
 * Validates if a string is a valid UUID v4.
 * @param id - The string to validate
 * @returns True if valid UUID
 */
export const isUuid = (id: string): boolean =>
	/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
		id,
	);

/**
 * Fixed business time zone for note timestamps, so notes written in the
 * browser and by server jobs (e.g. the nightly warranty archive) agree.
 */
export const NOTE_TIMESTAMP_TIME_ZONE = "Africa/Cairo";

const noteTimestampFormatter = new Intl.DateTimeFormat("en-GB", {
	timeZone: NOTE_TIMESTAMP_TIME_ZONE,
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

/**
 * Formats a note timestamp as `DD/MM/YYYY HH:mm` in Africa/Cairo time.
 */
export const formatNoteTimestamp = (date: Date): string => {
	const parts: Record<string, string> = {};
	for (const part of noteTimestampFormatter.formatToParts(date)) {
		parts[part.type] = part.value;
	}
	return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
};

/**
 * Appends a tagged note to an existing action note string, stamped with its
 * creation time: `<note> #<tag> DD/MM/YYYY HH:mm` (Africa/Cairo).
 * @param existing - The current note string
 * @param note - The new note to append
 * @param tag - The tag to append (e.g. 'archive')
 * @param at - The note's creation time (defaults to now)
 * @returns The new combined note string
 */
export const appendTaggedUserNote = (
	existing: string | undefined,
	note: string,
	tag: string,
	at: Date = new Date(),
): string => {
	const trimmedNote = note.trim();
	if (!trimmedNote) {
		return existing || "";
	}

	const taggedNote = `${trimmedNote} #${tag} ${formatNoteTimestamp(at)}`;
	return existing ? `${existing}\n${taggedNote}` : taggedNote;
};

/**
 * Returns the effective note history for a row.
 * If noteHistory exists, it returns it.
 * Otherwise, it backfills from existing human note fields.
 */
export const getEffectiveNoteHistory = (row: PendingRow): string => {
	if ("noteHistory" in row && row.noteHistory !== undefined) {
		return row.noteHistory;
	}

	// Backfill legacy fields
	const parts: string[] = [];
	if (row.noteContent?.trim()) {
		parts.push(row.noteContent.trim());
	}

	const normalizedActionNoteLines = (row.actionNote || "")
		.split(/\r?\n/)
		.map((line) => line.trim().toLowerCase());

	if (row.actionNote?.trim()) {
		parts.push(row.actionNote.trim());
	}

	// Deduplicate bookingNote against actionNote
	if (row.bookingNote?.trim()) {
		const taggedBooking = `${row.bookingNote.trim().toLowerCase()} #booking`;
		const alreadyInAction = normalizedActionNoteLines.some(
			(line) => line === taggedBooking,
		);
		if (!alreadyInAction) {
			parts.push(row.bookingNote.trim());
		}
	}

	// Deduplicate archiveReason against actionNote
	if (row.archiveReason?.trim()) {
		const taggedArchive = `${row.archiveReason.trim().toLowerCase()} #archive`;
		const alreadyInAction = normalizedActionNoteLines.some(
			(line) => line === taggedArchive,
		);
		if (!alreadyInAction) {
			parts.push(`${row.archiveReason.trim()} #archive`);
		}
	}

	return parts.join("\n").trim();
};

/**
 * Extracts valid UUIDs from an array of order rows.
 * @param rows - The order rows to extract IDs from
 * @returns Array of valid UUID strings
 */
export const getSelectedIds = (rows: PendingRow[]): string[] =>
	rows.map((row) => row.id).filter(isUuid);

interface DuplicateCheckResult {
	isDuplicate: boolean;
	existingRow?: PendingRow;
	location?: string;
}

interface DescriptionConflictResult {
	hasConflict: boolean;
	existingDescription?: string;
	existingRow?: PendingRow;
}

export function normalizeVin(vin: string): string {
	return vin.trim().toUpperCase();
}

function normalizeStageKey(stage?: string | null): string {
	const normalized = (stage || "").trim().toLowerCase();
	if (normalized === "main sheet") return "main";
	if (normalized === "call list") return "call";
	return normalized;
}

function normalizeStatus(status?: string | null): string {
	return (status || "").trim().toLowerCase();
}

export function isVinComplete(vin: string): boolean {
	const normalized = normalizeVin(vin);
	return normalized.length >= VIN_STANDARD_LENGTH;
}

export function isVinLongEnoughForDuplicateCheck(vin: string): boolean {
	const normalized = normalizeVin(vin);
	return normalized.length >= DUPLICATE_CHECK_VIN_MIN_LENGTH;
}

export function hasFrozenSibling(
	vin: string | null | undefined,
	rows: PendingRow[],
): boolean {
	const normalizedVin = normalizeVin(vin || "");
	if (!normalizedVin) return false;
	return rows.some(
		(row) =>
			normalizeVin(row.vin || "") === normalizedVin &&
			normalizeStageKey(row.stage) === "freeze",
	);
}

export function isVinBlockedByFreeze({
	vin,
	stageRows,
	frozenRows,
}: {
	vin: string | null | undefined;
	stageRows?: PendingRow[];
	frozenRows?: PendingRow[];
}): boolean {
	const normalizedVin = normalizeVin(vin || "");
	if (!normalizedVin) return false;

	if (stageRows && hasFrozenSibling(normalizedVin, stageRows)) {
		return true;
	}

	if (
		frozenRows?.some(
			(r) =>
				normalizeVin(r.vin || "") === normalizedVin &&
				(r.stage ? normalizeStageKey(r.stage) === "freeze" : true),
		)
	) {
		return true;
	}

	return false;
}

export function getVinAutoMoveIds({
	stage,
	stageRows,
	editedRowId,
	editedVin,
	nextStatus,
	frozenRows,
}: {
	stage?: string | null;
	stageRows: PendingRow[];
	editedRowId: string;
	editedVin?: string | null;
	nextStatus?: string | null;
	frozenRows?: PendingRow[];
}): string[] {
	const normalizedStage = normalizeStageKey(stage);
	if (normalizedStage !== "main" && normalizedStage !== "orders") {
		return [];
	}

	const normalizedVin = normalizeVin(editedVin || "");
	if (!normalizedVin) {
		return [];
	}

	if (normalizeStatus(nextStatus) !== "arrived") {
		return [];
	}

	// Hard block: suppress auto-move if ANY line of this VIN is currently frozen
	if (isVinBlockedByFreeze({ vin: normalizedVin, stageRows, frozenRows })) {
		return [];
	}

	const vinRows = stageRows.filter(
		(row) =>
			normalizeStageKey(row.stage) === normalizedStage &&
			normalizeVin(row.vin || "") === normalizedVin,
	);

	if (!vinRows.some((row) => row.id === editedRowId)) {
		return [];
	}

	const allArrived = vinRows.every(
		(row) =>
			row.id === editedRowId || normalizeStatus(row.status) === "arrived",
	);

	return allArrived ? vinRows.map((row) => row.id) : [];
}

function _isVinTooShortForDefaultMode(vin: string): boolean {
	const normalized = normalizeVin(vin);
	return normalized.length > 0 && normalized.length < VIN_MIN_LENGTH;
}

export function checkVinPartDuplicate(
	vin: string,
	partNumber: string,
	existingRows: PendingRow[],
	currentRowId?: string,
): DuplicateCheckResult {
	const normalizedVin = normalizeVin(vin);
	const normalizedPart = partNumber.trim().toUpperCase();

	if (!isVinLongEnoughForDuplicateCheck(normalizedVin) || !normalizedPart) {
		return { isDuplicate: false };
	}

	for (const row of existingRows) {
		if (currentRowId && row.id === currentRowId) continue;

		const rowVin = normalizeVin(row.vin || "");
		const rowPart = (row.partNumber || "").trim().toUpperCase();

		if (rowVin === normalizedVin && rowPart === normalizedPart) {
			return {
				isDuplicate: true,
				existingRow: row,
				location: row.stage || "unknown",
			};
		}
	}

	return { isDuplicate: false };
}

export function checkDescriptionConflict(
	partNumber: string,
	currentDescription: string,
	existingRows: PendingRow[],
	currentRowId?: string,
): DescriptionConflictResult {
	const normalizedPart = partNumber.trim().toUpperCase();

	if (!normalizedPart || !currentDescription.trim()) {
		return { hasConflict: false };
	}

	for (const row of existingRows) {
		if (currentRowId && row.id === currentRowId) continue;

		const rowDescriptionTrimmed = (row.description || "").trim();
		if (rowDescriptionTrimmed.length > PART_DESCRIPTION_MAX_LENGTH) continue;

		const rowPart = (row.partNumber || "").trim().toUpperCase();
		const rowDescription = rowDescriptionTrimmed.toLowerCase();
		const currentDescTrimmed = currentDescription.trim().toLowerCase();

		if (rowPart === normalizedPart && rowDescription !== currentDescTrimmed) {
			return {
				hasConflict: true,
				existingDescription: row.description,
				existingRow: row,
			};
		}
	}

	return { hasConflict: false };
}

export function findSameOrderDuplicates(parts: PartEntry[]): PartEntry[] {
	const seen = new Map<string, PartEntry>();
	const duplicates = new Set<PartEntry>();

	for (const part of parts) {
		const key = part.partNumber.trim().toUpperCase();
		if (!key) continue;

		if (seen.has(key)) {
			const existingPart = seen.get(key);
			if (existingPart) {
				duplicates.add(existingPart);
			}
			duplicates.add(part);
		} else {
			seen.set(key, part);
		}
	}

	return Array.from(duplicates);
}

export function findSameOrderDuplicateIndices(parts: PartEntry[]): number[] {
	const seen = new Map<string, number>();
	const duplicateIndices = new Set<number>();

	for (let i = 0; i < parts.length; i++) {
		const part = parts[i];
		const key = part.partNumber.trim().toUpperCase();
		if (!key) continue;

		if (seen.has(key)) {
			const firstIndex = seen.get(key);
			if (firstIndex !== undefined) {
				duplicateIndices.add(firstIndex);
			}
			duplicateIndices.add(i);
		} else {
			seen.set(key, i);
		}
	}

	return Array.from(duplicateIndices);
}

export function shouldSkipDuplicateCheck(
	vin: string,
	mode: ValidationMode,
): boolean {
	if (mode === ValidationMode.DEFAULT) {
		return !isVinLongEnoughForDuplicateCheck(vin);
	}
	return false;
}

function _getValidationModeFromString(mode: "easy" | "beast"): ValidationMode {
	return mode === "beast" ? ValidationMode.BEAST : ValidationMode.DEFAULT;
}

export const BLANK_VIN_BUCKET = "(blank VIN)";

export function getVinBucket(vin: string | null | undefined): string {
	if (!vin) return BLANK_VIN_BUCKET;
	const normalized = normalizeVin(vin);
	return normalized || BLANK_VIN_BUCKET;
}

export function getNormalizedVinBuckets(
	rows: PendingRow[],
): Map<string, PendingRow[]> {
	const buckets = new Map<string, PendingRow[]>();
	for (const row of rows) {
		const bucket = getVinBucket(row.vin);
		if (!buckets.has(bucket)) {
			buckets.set(bucket, []);
		}
		buckets.get(bucket)?.push(row);
	}
	return buckets;
}

export function formatVinForDisplay(vin: string | null | undefined): string {
	if (!vin) return "(blank VIN)";
	const normalized = normalizeVin(vin);
	return normalized || "(blank VIN)";
}

export function hasMixedVinSelection(rows: PendingRow[]): boolean {
	if (rows.length <= 1) return false;
	const firstVin = normalizeVin(rows[0].vin || "");
	return rows.some((row) => normalizeVin(row.vin || "") !== firstVin);
}

/**
 * Maps an internal stage key to a user-friendly display name.
 * @param stage - The internal stage string (e.g. "main", "booking")
 * @returns The professional display name for the UI
 */
export function getStageDisplayName(stage: string | undefined): string {
	if (!stage) return "Unknown Stage";

	const stageMap: Record<string, string> = {
		orders: "Orders",
		main: "Main Sheet",
		booking: "Booking",
		call: "Call List",
		archive: "Archive",
		freeze: "Freeze",
	};

	const lowerStage = stage.toLowerCase();
	if (stageMap[lowerStage]) {
		return stageMap[lowerStage];
	}

	// Fallback to capitalized string
	return stage.charAt(0).toUpperCase() + stage.slice(1);
}

/**
 * Filters a selection of rows to only those whose `status` matches the
 * configured reserve status label (the entry with `id === "reserve"` in
 * `partStatuses`). Comparison is trim + case-insensitive so label renames
 * are handled transparently.
 *
 * @param rows - The selected rows to filter
 * @param partStatuses - The app's part-status definitions from the store
 * @returns Only the rows whose `status` matches the reserve label
 */
export function filterReservedRows(
	rows: PendingRow[],
	partStatuses: { id: string; label: string }[],
): PendingRow[] {
	const reserveLabel = partStatuses.find((s) => s.id === "reserve")?.label;
	if (!reserveLabel) return [];
	const normalized = reserveLabel.trim().toLowerCase();
	return rows.filter(
		(r) => (r.status ?? "").trim().toLowerCase() === normalized,
	);
}

/**
 * Filters a selection of rows to only those whose `status` matches the
 * configured "Pending" (`id === "no_stats"`) or "Reserve" (`id === "reserve"`)
 * part-status labels, or the literal "Reorder" workflow marker. Only these
 * statuses are printable via the Print action — any other status (Hold,
 * Arrived, custom statuses, etc.) is excluded. Comparison is trim and
 * case-insensitive so label renames are handled transparently.
 */
export function filterPrintableRows(
	rows: PendingRow[],
	partStatuses: { id: string; label: string }[],
): PendingRow[] {
	const printableLabels = partStatuses
		.filter((s) => s.id === "no_stats" || s.id === "reserve")
		.map((s) => s.label.trim().toLowerCase());
	return rows.filter((r) => {
		const status = (r.status ?? "").trim().toLowerCase();
		return status === "reorder" || printableLabels.includes(status);
	});
}
