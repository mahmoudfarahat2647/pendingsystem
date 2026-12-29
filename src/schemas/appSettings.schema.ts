import { z } from "zod";
import {
	OPTION_LIST_KEYS,
	type OptionListEdit,
} from "@/domain/app-settings/optionList";

// Bounds for the dropdown option lists (models, repair systems, requesters)
// stored in `app_settings`. They mirror the convention in
// `mobileOrder.schema.ts` (per-item string caps in the 60-500 range, array caps
// sized to realistic list lengths): 200 entries is far beyond any real-world
// option list, and 100 chars comfortably covers the longest existing labels
// (e.g. multi-word model/repair-system names) while blocking oversized payloads.
// The entry cap is checked in `appSettingsRepository`, against the stored list.
export const MAX_OPTIONS_PER_LIST = 200;

export const AppSettingsEditSchema = z.object({
	list: z.enum(OPTION_LIST_KEYS),
	action: z.enum(["add", "remove"]),
	option: z.string().max(100),
}) satisfies z.ZodType<OptionListEdit>;
