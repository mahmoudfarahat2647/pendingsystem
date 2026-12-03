"use client";

import * as React from "react";
import { BorderBeamSearch } from "@/components/ui/border-beam-search";

/**
 * Standalone demo showcasing the shared `BorderBeamSearch` primitive with the
 * same dark pill surface, token styling, and accessibility behavior used in Booking Inquiry.
 */
export function BorderBeamSearchDemo() {
	const [query, setQuery] = React.useState("");

	return (
		<div className="flex flex-col gap-3 p-6">
			<BorderBeamSearch
				value={query}
				onChange={setQuery}
				onClear={() => setQuery("")}
				placeholder="Search"
				aria-label="Search bookings by customer name or VIN"
				helperText="Search across all dates"
				clearLabel="Clear booking search"
			/>
			<p className="px-3 text-xs text-muted-foreground">
				Current query:{" "}
				<span className="font-mono text-foreground">
					{query.trim() ? query : "—"}
				</span>
			</p>
		</div>
	);
}

export default BorderBeamSearchDemo;
