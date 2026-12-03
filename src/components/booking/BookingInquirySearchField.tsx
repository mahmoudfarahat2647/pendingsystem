"use client";

import * as React from "react";
import { BorderBeamSearch } from "@/components/ui/border-beam-search";
import { cn } from "@/lib/utils";

export interface BookingInquirySearchFieldProps {
	/** Controlled search query string. */
	value: string;
	/** Called with the updated string on every input change. */
	onChange: (value: string) => void;
	/** Called when the user clears the search via button or Escape. */
	onClear: () => void;
	/** Disables input and clear controls while sources are loading or unavailable. */
	disabled?: boolean;
	/** Optional additional wrapper class names. */
	className?: string;
}

/**
 * Controlled Booking Inquiry search input composing the shared `BorderBeamSearch`
 * pill primitive with Booking Inquiry accessibility labels and Escape-to-clear.
 */
export const BookingInquirySearchField = React.forwardRef<
	HTMLInputElement,
	BookingInquirySearchFieldProps
>(({ value, onChange, onClear, disabled = false, className }, ref) => {
	const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "Escape" && value.length > 0 && !disabled) {
			event.preventDefault();
			event.stopPropagation();
			event.nativeEvent.stopImmediatePropagation();
			onClear();
		}
	};

	return (
		<BorderBeamSearch
			ref={ref}
			value={value}
			onChange={onChange}
			onClear={onClear}
			onKeyDown={handleKeyDown}
			disabled={disabled}
			placeholder="Search"
			aria-label="Search bookings by customer name or VIN"
			helperText="Search across all dates"
			clearLabel="Clear booking search"
			beamSize="line"
			colorVariant="colorful"
			duration={3.1}
			borderRadius={20}
			beamTheme="dark"
			className={cn("shrink-0", className)}
		/>
	);
});

BookingInquirySearchField.displayName = "BookingInquirySearchField";
