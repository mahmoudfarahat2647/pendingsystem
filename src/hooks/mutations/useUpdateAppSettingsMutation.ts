import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	applyOptionListEdit,
	type OptionListEdit,
} from "@/domain/app-settings/optionList";
import { APP_SETTINGS_QUERY_KEY } from "@/hooks/queries/useAppSettingsQuery";
import {
	type AppSettings,
	appSettingsService,
} from "@/services/appSettingsService";

export function useUpdateAppSettingsMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (edit: OptionListEdit) =>
			appSettingsService.updateAppSettings(edit),
		onMutate: async (edit) => {
			await queryClient.cancelQueries({ queryKey: APP_SETTINGS_QUERY_KEY });
			const previous = queryClient.getQueryData<AppSettings>(
				APP_SETTINGS_QUERY_KEY,
			);
			if (previous) {
				queryClient.setQueryData<AppSettings>(APP_SETTINGS_QUERY_KEY, {
					...previous,
					[edit.list]: applyOptionListEdit(previous[edit.list], edit),
				});
			}
			return { previous };
		},
		onError: (_error, _variables, context) => {
			if (context?.previous) {
				queryClient.setQueryData(APP_SETTINGS_QUERY_KEY, context.previous);
			}
		},
		onSuccess: (data) => {
			queryClient.setQueryData(APP_SETTINGS_QUERY_KEY, data);
		},
		onSettled: () => {
			queryClient.invalidateQueries({ queryKey: APP_SETTINGS_QUERY_KEY });
		},
	});
}
