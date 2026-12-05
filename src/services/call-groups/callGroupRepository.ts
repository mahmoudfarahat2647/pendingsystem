import type { CallGroup } from "@/domain/call-groups/callGroups";
import { createServiceClient } from "@/lib/supabase-admin";
import { mapKeysToCamel } from "@/lib/utils";
import {
	CallGroupSchema,
	type CreateCallGroupData,
	type UpdateCallGroupData,
	type UpdateCallGroupResponse,
} from "@/schemas/callGroup.schema";

/** Server-only access to `public.call_groups` through the service role (issue #364). */

const CALL_GROUP_SELECT = "id, name, color, sort_order, created_at, updated_at";

type ServiceClient = ReturnType<typeof createServiceClient>;

export class CallGroupNotFoundError extends Error {
	constructor(id: string) {
		super(`Call group ${id} not found`);
		this.name = "CallGroupNotFoundError";
	}
}

export class CallGroupConflictError extends Error {
	constructor(message = "A group with this name already exists") {
		super(message);
		this.name = "CallGroupConflictError";
	}
}

function mapCallGroupRow(row: unknown): CallGroup {
	if (!row || typeof row !== "object") {
		throw new Error("Invalid call group row");
	}
	return CallGroupSchema.parse(mapKeysToCamel(row as Record<string, unknown>));
}

function isUniqueViolation(error: {
	code?: string;
	message?: string;
}): boolean {
	return (
		error.code === "23505" ||
		Boolean(error.message?.includes("call_groups_name_lower_uidx")) ||
		Boolean(error.message?.toLowerCase().includes("duplicate key value"))
	);
}

export function createCallGroupRepository(
	getClient: () => ServiceClient = createServiceClient,
) {
	return {
		async list(): Promise<CallGroup[]> {
			const { data, error } = await getClient()
				.from("call_groups")
				.select(CALL_GROUP_SELECT)
				.order("sort_order", { ascending: true })
				.order("created_at", { ascending: true })
				.order("id", { ascending: true });
			if (error) throw new Error(error.message);
			return (data ?? []).map(mapCallGroupRow);
		},

		async create(input: CreateCallGroupData): Promise<CallGroup> {
			const { data, error } = await getClient().rpc("create_call_group", {
				p_name: input.name,
				p_color: input.color,
			});
			if (error) {
				if (isUniqueViolation(error)) {
					throw new CallGroupConflictError();
				}
				throw new Error(error.message);
			}
			return mapCallGroupRow(data);
		},

		async update(
			id: string,
			patch: UpdateCallGroupData,
		): Promise<UpdateCallGroupResponse> {
			const db = getClient();
			let updatedGroup: CallGroup | undefined;

			if (patch.name !== undefined || patch.color !== undefined) {
				const updatePayload: Record<string, unknown> = {
					updated_at: new Date().toISOString(),
				};
				if (patch.name !== undefined) updatePayload.name = patch.name;
				if (patch.color !== undefined) updatePayload.color = patch.color;

				const { data, error } = await db
					.from("call_groups")
					.update(updatePayload)
					.eq("id", id)
					.select(CALL_GROUP_SELECT)
					.maybeSingle();
				if (error) {
					if (isUniqueViolation(error)) {
						throw new CallGroupConflictError();
					}
					throw new Error(error.message);
				}
				if (!data) throw new CallGroupNotFoundError(id);
				updatedGroup = mapCallGroupRow(data);
			}

			if (patch.direction !== undefined) {
				const { data: reorderedRows, error } = await db.rpc(
					"reorder_call_group",
					{
						p_id: id,
						p_direction: patch.direction,
					},
				);
				if (error) throw new Error(error.message);
				const groups = ((reorderedRows as unknown[]) ?? []).map(
					mapCallGroupRow,
				);
				const found = groups.find((group) => group.id === id);
				if (!found) throw new CallGroupNotFoundError(id);
				return { group: found, groups };
			}

			const { data: allRows, error: listError } = await db
				.from("call_groups")
				.select(CALL_GROUP_SELECT)
				.order("sort_order", { ascending: true })
				.order("created_at", { ascending: true })
				.order("id", { ascending: true });
			if (listError) throw new Error(listError.message);
			const groups = (allRows ?? []).map(mapCallGroupRow);
			const resolvedGroup =
				updatedGroup ?? groups.find((group) => group.id === id);
			if (!resolvedGroup) throw new CallGroupNotFoundError(id);
			return { group: resolvedGroup, groups };
		},

		/**
		 * Atomically clears persisted `callGroupId` across all stages (`call` +
		 * `freeze`) and deletes the group without deleting any order rows.
		 */
		async remove(id: string): Promise<void> {
			const { error } = await getClient().rpc("delete_call_group", {
				p_id: id,
			});
			if (error) throw new Error(error.message);
		},
	};
}

export type CallGroupRepository = ReturnType<typeof createCallGroupRepository>;
