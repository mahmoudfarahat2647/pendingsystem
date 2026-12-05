import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => {
	class NextResponse {
		body: unknown;
		status: number;
		constructor(body: unknown, init?: { status?: number }) {
			this.body = body;
			this.status = init?.status ?? 200;
		}
		static json(body: unknown, init?: { status?: number }) {
			return new NextResponse(body, init);
		}
	}
	return { NextResponse };
});

vi.mock("@/lib/auth", () => ({
	auth: { api: { getSession: vi.fn() } },
}));

vi.mock("@/lib/logger", () => ({
	logger: { debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const repo = vi.hoisted(() => ({
	list: vi.fn(),
	create: vi.fn(),
	update: vi.fn(),
	remove: vi.fn(),
}));

vi.mock(
	"@/services/call-groups/callGroupRepository",
	async (importOriginal) => {
		const actual =
			await importOriginal<
				typeof import("@/services/call-groups/callGroupRepository")
			>();
		return { ...actual, createCallGroupRepository: () => repo };
	},
);

import { DELETE, PATCH } from "@/app/api/call-groups/[id]/route";
import { GET, POST } from "@/app/api/call-groups/route";
import { auth } from "@/lib/auth";
import {
	CallGroupConflictError,
	CallGroupNotFoundError,
} from "@/services/call-groups/callGroupRepository";

const ID = "00000000-0000-4000-8000-00000000000a";

function req(body?: unknown) {
	return {
		headers: new Headers(),
		json: () =>
			body === undefined
				? Promise.reject(new Error("no body"))
				: Promise.resolve(body),
	} as unknown as import("next/server").NextRequest;
}

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

function signIn(signedIn: boolean) {
	vi.mocked(auth.api.getSession).mockResolvedValue(
		(signedIn ? { user: { id: "u1" } } : null) as never,
	);
}

describe("/api/call-groups", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		signIn(true);
	});

	it("returns 401 without a session on every handler", async () => {
		signIn(false);
		expect((await GET(req())).status).toBe(401);
		expect((await POST(req({ name: "A", color: "red" }))).status).toBe(401);
		expect((await PATCH(req({ name: "B" }), ctx(ID))).status).toBe(401);
		expect((await DELETE(req(), ctx(ID))).status).toBe(401);
		expect(repo.list).not.toHaveBeenCalled();
	});

	it("validates payloads, maps 409 conflicts and 404 not-found, and handles CRUD", async () => {
		repo.list.mockResolvedValue([{ id: ID, name: "Urgent", color: "red" }]);
		const listRes = (await GET(req())) as unknown as {
			status: number;
			body: unknown;
		};
		expect(listRes.status).toBe(200);

		const badPost = (await POST(
			req({ name: "  ", color: "blue" }),
		)) as unknown as { status: number };
		expect(badPost.status).toBe(400);

		repo.create.mockRejectedValueOnce(new CallGroupConflictError());
		const dupPost = (await POST(
			req({ name: "Urgent", color: "red" }),
		)) as unknown as { status: number };
		expect(dupPost.status).toBe(409);

		repo.create.mockResolvedValueOnce({
			id: ID,
			name: "Urgent",
			color: "red",
			sortOrder: 0,
		});
		const okPost = (await POST(
			req({ name: " Urgent ", color: "red" }),
		)) as unknown as { status: number };
		expect(okPost.status).toBe(201);
		expect(repo.create).toHaveBeenLastCalledWith({
			name: "Urgent",
			color: "red",
		});

		const badPatchId = (await PATCH(
			req({ name: "X" }),
			ctx("not-a-uuid"),
		)) as unknown as { status: number };
		expect(badPatchId.status).toBe(400);

		repo.update.mockRejectedValueOnce(new CallGroupNotFoundError(ID));
		const missingPatch = (await PATCH(
			req({ direction: "up" }),
			ctx(ID),
		)) as unknown as { status: number };
		expect(missingPatch.status).toBe(404);

		repo.remove.mockResolvedValueOnce(undefined);
		const delRes = (await DELETE(req(), ctx(ID))) as unknown as {
			status: number;
		};
		expect(delRes.status).toBe(204);
		expect(repo.remove).toHaveBeenCalledWith(ID);
	});
});
