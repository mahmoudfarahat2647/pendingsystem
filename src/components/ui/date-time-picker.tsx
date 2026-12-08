"use client";

import { format } from "date-fns";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import * as React from "react";
import { ar as arDayPickerLocale } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/origin-calendar";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/origin-select";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import type { Language } from "@/i18n/dictionaries/en";
import { FOCUS_CHAMPAGNE } from "@/lib/focusStyles";
import { translate } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";

interface DateTimePickerProps {
	date: Date | undefined;
	setDate: (date: Date | undefined) => void;
	/**
	 * Display language only. Arabic swaps the date format, calendar month /
	 * weekday / navigation labels and AM/PM text; stored values, Western
	 * digits and the LTR layout are unchanged.
	 */
	lang?: Language;
	/**
	 * Called when the user picks an hour, minute or AM/PM, with the resulting
	 * 24-hour time. Lets a parent keep a time chosen while no date is selected.
	 */
	onTimeChange?: (time: { hours: number; minutes: number }) => void;
}

/** Arabic text only — sets lang/dir/font on the text, never the layout. */
const TextScope = ({
	lang,
	children,
}: {
	lang: Language;
	children: React.ReactNode;
}) =>
	lang === "ar" ? (
		<span lang="ar" dir="rtl" className="font-arabic">
			{children}
		</span>
	) : (
		children
	);

export default function DateTimePicker({
	date,
	setDate,
	lang = "en",
	onTimeChange,
}: DateTimePickerProps) {
	const dayPickerLocale = lang === "ar" ? arDayPickerLocale : undefined;
	const [time, setTime] = React.useState({ h: "12", m: "00", ampm: "AM" });

	// Sync internal time state with controlled date prop when it changes
	React.useEffect(() => {
		if (date) {
			let h = date.getHours();
			const m = date.getMinutes();
			const ampm = h >= 12 ? "PM" : "AM";

			if (h > 12) h -= 12;
			if (h === 0) h = 12;

			const newH = h.toString().padStart(2, "0");
			const newM = m.toString().padStart(2, "0");

			setTime((prev) => {
				if (prev.h === newH && prev.m === newM && prev.ampm === ampm)
					return prev;
				return { h: newH, m: newM, ampm };
			});
		}
	}, [date]);

	const toHours24 = (timeParts: typeof time) => {
		let h = parseInt(timeParts.h, 10);
		if (timeParts.ampm === "PM" && h < 12) h += 12;
		if (timeParts.ampm === "AM" && h === 12) h = 0;
		return h;
	};

	const updateDate = (newDay: Date | undefined, timeParts: typeof time) => {
		if (!newDay) {
			if (date) setDate(undefined);
			return;
		}

		const d = new Date(newDay);
		d.setHours(toHours24(timeParts), parseInt(timeParts.m, 10), 0, 0);

		// Only update if different
		if (date?.getTime() !== d.getTime()) {
			setDate(d);
		}
	};

	const handleDaySelect = (newDay: Date | undefined) => {
		// Determine the base day.
		// If newDay is selected, we apply the CURRENT time state to it.
		// If newDay is undefined, we clear the date.
		updateDate(newDay, time);
	};

	const handleTimeChange = (part: keyof typeof time, val: string) => {
		const newTime = { ...time, [part]: val };
		setTime(newTime);
		onTimeChange?.({
			hours: toHours24(newTime),
			minutes: parseInt(newTime.m, 10),
		});

		// If we have a date selected, update it immediately with the new time
		if (date) {
			updateDate(date, newTime);
		}
		// If no date is selected, we just keep the time state for when a date IS selected.
	};

	return (
		<div className="flex flex-col gap-4">
			{/* Date Picker */}
			<Popover>
				<PopoverTrigger asChild>
					<Button
						variant="outline"
						className={cn(
							"w-full justify-start text-left font-normal border-black/10 dark:border-white/10 bg-gray-100 dark:bg-[#2c2c2e] text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-[#3c3c3e] hover:text-gray-900 dark:hover:text-gray-100",
							!date && "text-muted-foreground",
						)}
					>
						<CalendarIcon className="mr-2 h-4 w-4" />
						{date ? (
							<TextScope lang={lang}>
								{format(date, "PPP", { locale: dayPickerLocale })}
							</TextScope>
						) : (
							<span>
								<TextScope lang={lang}>
									{translate(lang, "modals.reminder.pickDate")}
								</TextScope>
							</span>
						)}
					</Button>
				</PopoverTrigger>
				<PopoverContent className="p-0 w-fit border-black/10 dark:border-white/10 bg-white dark:bg-[#1c1c1e] text-black dark:text-white">
					<Calendar
						mode="single"
						selected={date}
						onSelect={handleDaySelect}
						initialFocus
						locale={dayPickerLocale}
						numerals="latn"
						// Keep the English Sunday-first grid in every language.
						weekStartsOn={0}
					/>
				</PopoverContent>
			</Popover>

			{/* Time Picker */}
			<div className="flex items-center gap-2">
				<Clock className="h-4 w-4 text-muted-foreground" />
				<Select value={time.h} onValueChange={(v) => handleTimeChange("h", v)}>
					<SelectTrigger
						className={cn(
							FOCUS_CHAMPAGNE,
							"w-[62px] border-black/10 dark:border-white/10 bg-gray-100 dark:bg-[#2c2c2e] text-gray-800 dark:text-gray-200",
						)}
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent className="bg-white dark:bg-[#1c1c1e] border-black/10 dark:border-white/10 text-gray-800 dark:text-gray-200">
						{Array.from({ length: 12 }, (_, i) => {
							const h = i + 1;
							return (
								<SelectItem
									key={h}
									value={h.toString().padStart(2, "0")}
									className="focus:bg-gray-100 dark:focus:bg-[#2c2c2e] focus:text-black dark:focus:text-white"
								>
									{h.toString().padStart(2, "0")}
								</SelectItem>
							);
						})}
					</SelectContent>
				</Select>

				<span className="text-gray-600 dark:text-gray-400">:</span>

				<Select value={time.m} onValueChange={(v) => handleTimeChange("m", v)}>
					<SelectTrigger
						className={cn(
							FOCUS_CHAMPAGNE,
							"w-[70px] border-black/10 dark:border-white/10 bg-gray-100 dark:bg-[#2c2c2e] text-gray-800 dark:text-gray-200",
						)}
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent className="bg-white dark:bg-[#1c1c1e] border-black/10 dark:border-white/10 text-gray-800 dark:text-gray-200">
						{["00", "15", "30", "45"].map((m) => (
							<SelectItem
								key={m}
								value={m}
								className="focus:bg-gray-100 dark:focus:bg-[#2c2c2e] focus:text-black dark:focus:text-white"
							>
								{m}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<Select
					value={time.ampm}
					onValueChange={(v) => handleTimeChange("ampm", v)}
				>
					<SelectTrigger
						className={cn(
							FOCUS_CHAMPAGNE,
							"w-[70px] border-black/10 dark:border-white/10 bg-gray-100 dark:bg-[#2c2c2e] text-gray-800 dark:text-gray-200",
						)}
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent className="bg-white dark:bg-[#1c1c1e] border-black/10 dark:border-white/10 text-gray-800 dark:text-gray-200">
						<SelectItem
							value="AM"
							className="focus:bg-gray-100 dark:focus:bg-[#2c2c2e] focus:text-black dark:focus:text-white"
						>
							<TextScope lang={lang}>
								{translate(lang, "modals.reminder.am")}
							</TextScope>
						</SelectItem>
						<SelectItem
							value="PM"
							className="focus:bg-gray-100 dark:focus:bg-[#2c2c2e] focus:text-black dark:focus:text-white"
						>
							<TextScope lang={lang}>
								{translate(lang, "modals.reminder.pm")}
							</TextScope>
						</SelectItem>
					</SelectContent>
				</Select>
			</div>
		</div>
	);
}
