import {
	type QueryClient,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { CallGroup } from "@/domain/call-groups/callGroups";
import { CALL_GROUPS_QUERY_KEY, getOrdersQueryKey } from "@/lib/queryClient";
import type {
	CreateCallGroupInput,
	UpdateCallGroupInput,
} from "@/schemas/callGroup.schema";
import { callGroupService } from "@/services/call-groups/callGroupService";
import type { PendingRow } from "@/types";

export const CALL_GROUPS_MUTATION_KEY = ["call_groups"] as const;

function hasPendingCallGroupMutation(queryClient: QueryClient): boolean {
	return queryClient.isMutating({ mutationKey: CALL_GROUPS_MUTATION_KEY }) > 0;
}

function waitForCallGroupMutationsToSettle(queryClient: QueryClient) {
	return new Promise<void>((resolve) => {
		if (!hasPendingCallGroupMutation(queryClient)) {
			resolve();
			return;
		}
		const unsubscribe = queryClient.getMutationCache().subscribe(() => {
			if (!hasPendingCallGroupMutation(queryClient)) {
				unsubscribe();
				resolve();
			}
		});
	});
}

async function listCallGroupsWhenIdle(
	queryClient: QueryClient,
): Promise<CallGroup[]> {
	for (;;) {
		await waitForCallGroupMutationsToSettle(queryClient);
		const groups = await callGroupService.list();
		if (!hasPendingCallGroupMutation(queryClient)) return groups;
	}
}

export function useCallGroupsQuery() {
	const queryClient = useQueryClient();
	return useQuery({
		queryKey: CALL_GROUPS_QUERY_KEY,
		queryFn: () => listCallGroupsWhenIdle(queryClient),
		refetchOnWindowFocus: true,
	});
}

export function useCreateCallGroupMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: [...CALL_GROUPS_MUTATION_KEY, "create"],
		mutationFn: (input: CreateCallGroupInput) => callGroupService.create(input),
		onSuccess: (created) => {
			queryClient.setQueryData<CallGroup[]>(
				CALL_GROUPS_QUERY_KEY,
				(old = []) => {
					if (old.some((g) => g.id === created.id)) return old;
					return [...old, created];
				},
			);
			void queryClient.invalidateQueries({ queryKey: CALL_GROUPS_QUERY_KEY });
		},
	});
}

export function useUpdateCallGroupMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: [...CALL_GROUPS_MUTATION_KEY, "update"],
		mutationFn: ({ id, patch }: { id: string; patch: UpdateCallGroupInput }) =>
			callGroupService.update(id, patch),
		onMutate: async ({ id, patch }) => {
			await queryClient.cancelQueries({ queryKey: CALL_GROUPS_QUERY_KEY });
			const previous = queryClient.getQueryData<CallGroup[]>(
				CALL_GROUPS_QUERY_KEY,
			);

			if (previous) {
				if (patch.direction) {
					const idx = previous.findIndex((g) => g.id === id);
					const swapIdx = patch.direction === "up" ? idx - 1 : idx + 1;
					if (idx >= 0 && swapIdx >= 0 && swapIdx < previous.length) {
						const next = [...previous];
						const temp = next[idx];
						next[idx] = next[swapIdx];
						next[swapIdx] = temp;
						queryClient.setQueryData<CallGroup[]>(
							CALL_GROUPS_QUERY_KEY,
							next.map((g, i) => ({ ...g, sortOrder: i })),
						);
					}
				} else {
					queryClient.setQueryData<CallGroup[]>(
						CALL_GROUPS_QUERY_KEY,
						previous.map((g) =>
							g.id === id
								? {
										...g,
										...(patch.name !== undefined
											? { name: patch.name.trim() }
											: {}),
										...(patch.color !== undefined
											? { color: patch.color }
											: {}),
									}
								: g,
						),
					);
				}
			}

			return { previous };
		},
		onSuccess: (response) => {
			queryClient.setQueryData<CallGroup[]>(
				CALL_GROUPS_QUERY_KEY,
				response.groups,
			);
		},
		onError: (_error, _vars, context) => {
			if (context?.previous) {
				queryClient.setQueryData<CallGroup[]>(
					CALL_GROUPS_QUERY_KEY,
					context.previous,
				);
			}
		},
		onSettled: () => {
			if (
				queryClient.isMutating({ mutationKey: CALL_GROUPS_MUTATION_KEY }) <= 1
			) {
				void queryClient.invalidateQueries({ queryKey: CALL_GROUPS_QUERY_KEY });
			}
		},
	});
}

export function useDeleteCallGroupMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: [...CALL_GROUPS_MUTATION_KEY, "delete"],
		mutationFn: (id: string) => callGroupService.remove(id),
		onMutate: async (id) => {
			await Promise.all([
				queryClient.cancelQueries({ queryKey: CALL_GROUPS_QUERY_KEY }),
				queryClient.cancelQueries({ queryKey: getOrdersQueryKey("call") }),
				queryClient.cancelQueries({ queryKey: getOrdersQueryKey("freeze") }),
			]);
			const previousGroups = queryClient.getQueryData<CallGroup[]>(
				CALL_GROUPS_QUERY_KEY,
			);
			const previousCallOrders = queryClient.getQueryData<PendingRow[]>(
				getOrdersQueryKey("call"),
			);
			const previousFreezeOrders = queryClient.getQueryData<PendingRow[]>(
				getOrdersQueryKey("freeze"),
			);

			if (previousGroups) {
				queryClient.setQueryData<CallGroup[]>(
					CALL_GROUPS_QUERY_KEY,
					previousGroups.filter((g) => g.id !== id),
				);
			}

			const clearGroupRef = (rows: PendingRow[] | undefined) =>
				rows?.map((row) =>
					row.callGroupId === id ? { ...row, callGroupId: null } : row,
				);

			if (previousCallOrders) {
				queryClient.setQueryData(
					getOrdersQueryKey("call"),
					clearGroupRef(previousCallOrders),
				);
			}
			if (previousFreezeOrders) {
				queryClient.setQueryData(
					getOrdersQueryKey("freeze"),
					clearGroupRef(previousFreezeOrders),
				);
			}

			return { previousGroups, previousCallOrders, previousFreezeOrders };
		},
		onError: (_error, _id, context) => {
			if (context?.previousGroups) {
				queryClient.setQueryData(CALL_GROUPS_QUERY_KEY, context.previousGroups);
			}
			if (context?.previousCallOrders) {
				queryClient.setQueryData(
					getOrdersQueryKey("call"),
					context.previousCallOrders,
				);
			}
			if (context?.previousFreezeOrders) {
				queryClient.setQueryData(
					getOrdersQueryKey("freeze"),
					context.previousFreezeOrders,
				);
			}
		},
		onSettled: () => {
			if (
				queryClient.isMutating({ mutationKey: CALL_GROUPS_MUTATION_KEY }) <= 1
			) {
				void queryClient.invalidateQueries({ queryKey: CALL_GROUPS_QUERY_KEY });
				void queryClient.invalidateQueries({
					queryKey: getOrdersQueryKey("call"),
				});
				void queryClient.invalidateQueries({
					queryKey: getOrdersQueryKey("freeze"),
				});
			}
		},
	});
}
