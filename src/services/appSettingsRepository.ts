import {
	applyOptionListEdit,
	type OptionListEdit,
} from "@/domain/app-settings/optionList";
import { createServiceClient } from "@/lib/supabase-admin";
import { mapKeysToCamel } from "@/lib/utils";
import { MAX_OPTIONS_PER_LIST } from "@/schemas/appSettings.schema";
import type { AppSettings } from "@/services/appSettingsService";

const LIST_COLUMNS = {
	models: "models",
	repairSystems: "repair_systems",
	requesters: "requesters",
} as const;

const MAX_ATTEMPTS = 5;

export class OptionListFullError extends Error {
	constructor() {
		super(`This list already has ${MAX_OPTIONS_PER_LIST} options`);
		this.name = "OptionListFullError";
	}
}

/**
 * Applies one option edit to the list as it is stored now, so options added or
 * removed by other users are kept. The write only matches while `updated_at` is
 * unchanged since the read; if someone else saved in between, it is retried
 * against their version.
 */
export async function updateAppSettings(
	edit: OptionListEdit,
): Promise<AppSettings> {
	const supabase = createServiceClient();
	const column = LIST_COLUMNS[edit.list];

	for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
		const { data: current, error: readError } = await supabase
			.from("app_settings")
			.select("models, repair_systems, requesters, updated_at")
			.eq("id", 1)
			.single();
		if (readError) throw new Error(readError.message);

		const options = applyOptionListEdit(current[column] as string[], edit);
		if (edit.action === "add" && options.length > MAX_OPTIONS_PER_LIST)
			throw new OptionListFullError();

		// Always later than the version read, so no two versions share a value
		// even if server clocks disagree.
		const updatedAt = new Date(
			Math.max(Date.now(), Date.parse(current.updated_at) + 1),
		).toISOString();
		const { data: saved, error: writeError } = await supabase
			.from("app_settings")
			.update({ [column]: options, updated_at: updatedAt })
			.eq("id", 1)
			.eq("updated_at", current.updated_at)
			.select("models, repair_systems, requesters")
			.maybeSingle();
		if (writeError) throw new Error(writeError.message);
		if (saved) return mapKeysToCamel<AppSettings>(saved);
	}

	throw new Error(`app_settings kept changing after ${MAX_ATTEMPTS} attempts`);
}
