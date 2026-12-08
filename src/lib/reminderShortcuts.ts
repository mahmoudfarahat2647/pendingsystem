import { addDays, isSameDay, startOfDay } from "date-fns";

const DEFAULT_REMINDER_HOUR = 12;
const DEFAULT_REMINDER_MINUTE = 0;

function isValidDate(date: Date | undefined): date is Date {
	return date !== undefined && !Number.isNaN(date.getTime());
}

function getShortcutDay(now: Date, offsetDays: number): Date {
	return addDays(startOfDay(now), offsetDays);
}

/**
 * Returns today's calendar date plus `offsetDays` in local time, preserving
 * hours and minutes from `selected` (or defaulting to 12:00 when unset/invalid).
 * Always counts from `now` so repeated clicks never stack.
 */
export function applyReminderDateOffset(
	now: Date,
	selected: Date | undefined,
	offsetDays: number,
): Date {
	const target = getShortcutDay(now, offsetDays);
	const hasValidSelected = isValidDate(selected);
	const hours = hasValidSelected ? selected.getHours() : DEFAULT_REMINDER_HOUR;
	const minutes = hasValidSelected
		? selected.getMinutes()
		: DEFAULT_REMINDER_MINUTE;
	target.setHours(hours, minutes, 0, 0);
	return target;
}

/**
 * True when `selected` falls on the same local calendar day as `now` + `offsetDays`.
 */
export function isReminderOffsetActive(
	now: Date,
	selected: Date | undefined,
	offsetDays: number,
): boolean {
	if (!isValidDate(selected)) {
		return false;
	}
	return isSameDay(selected, getShortcutDay(now, offsetDays));
}
