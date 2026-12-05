import type { CallGroup } from "@/domain/call-groups/callGroups";
import type {
	CreateCallGroupInput,
	UpdateCallGroupInput,
	UpdateCallGroupResponse,
} from "@/schemas/callGroup.schema";

/** Browser-side client for authenticated `/api/call-groups` routes (issue #364). */

export class CallGroupApiError extends Error {
	constructor(
		message: string,
		public readonly status: number,
	) {
		super(message);
		this.name = "CallGroupApiError";
	}
}

async function readError(response: Response): Promise<CallGroupApiError> {
	const err = (await response.json().catch(() => ({}))) as { error?: string };
	return new CallGroupApiError(
		err.error ?? `Server error: ${response.status}`,
		response.status,
	);
}

export const callGroupService = {
	async list(): Promise<CallGroup[]> {
		const response = await fetch("/api/call-groups");
		if (!response.ok) throw await readError(response);
		return (await response.json()) as CallGroup[];
	},

	async create(input: CreateCallGroupInput): Promise<CallGroup> {
		const response = await fetch("/api/call-groups", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(input),
		});
		if (!response.ok) throw await readError(response);
		return (await response.json()) as CallGroup;
	},

	async update(
		id: string,
		patch: UpdateCallGroupInput,
	): Promise<UpdateCallGroupResponse> {
		const response = await fetch(`/api/call-groups/${encodeURIComponent(id)}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(patch),
		});
		if (!response.ok) throw await readError(response);
		return (await response.json()) as UpdateCallGroupResponse;
	},

	async remove(id: string): Promise<void> {
		const response = await fetch(`/api/call-groups/${encodeURIComponent(id)}`, {
			method: "DELETE",
		});
		if (!response.ok) throw await readError(response);
	},
};
