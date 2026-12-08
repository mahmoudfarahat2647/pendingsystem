import { addDays, isSameDay, startOfDay } from "date-fns";

const DEFAULT_REMINDER_HOUR = 12;
const DEFAULT_REMINDER_MINUTE = 0;

/** A local wall-clock time of day (24-hour `hours`). */
export interface ReminderTimeOfDay {
	hours: number;
	minutes: number;
}

function isValidDate(date: Date | undefined): date is Date {
	return date !== undefined && !Number.isNaN(date.getTime());
}

function getShortcutDay(now: Date, offsetDays: number): Date {
	return addDays(startOfDay(now), offsetDays);
}

/**
 * Returns today's calendar date plus `offsetDays` in local time, preserving
 * hours and minutes from `selected`. When `selected` is unset/invalid it uses
 * `fallbackTime` (the time the user already picked with no date selected),
 * else 12:00. Always counts from `now` so repeated clicks never stack.
 */
export function applyReminderDateOffset(
	now: Date,
	selected: Date | undefined,
	offsetDays: number,
	fallbackTime?: ReminderTimeOfDay | null,
): Date {
	const target = getShortcutDay(now, offsetDays);
	if (isValidDate(selected)) {
		target.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
	} else if (fallbackTime) {
		target.setHours(fallbackTime.hours, fallbackTime.minutes, 0, 0);
	} else {
		target.setHours(DEFAULT_REMINDER_HOUR, DEFAULT_REMINDER_MINUTE, 0, 0);
	}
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
