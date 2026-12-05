import type { TranslationKey } from "@/i18n/dictionaries/en";

export function resolveCallGroupNameError(
	message: string | undefined,
	t: (key: TranslationKey) => string,
): string {
	if (!message) return "";
	if (message.includes("required")) return t("callGroups.nameRequired");
	if (message.includes("40")) return t("callGroups.nameTooLong");
	return message;
}
