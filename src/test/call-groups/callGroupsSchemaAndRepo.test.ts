import { describe, expect, it, vi } from "vitest";
import {
	CreateCallGroupSchema,
	UpdateCallGroupSchema,
} from "@/schemas/callGroup.schema";
import {
	CallGroupConflictError,
	CallGroupNotFoundError,
	createCallGroupRepository,
} from "@/services/call-groups/callGroupRepository";

const ID = "00000000-0000-4000-8000-00000000000a";
const ID_2 = "00000000-0000-4000-8000-00000000000b";

const dbRow = {
	id: ID,
	name: "Urgent",
	color: "red",
	sort_order: 0,
	created_at: "2026-12-01T10:00:00.000Z",
	updated_at: "2026-12-01T10:00:00.000Z",
};

describe("callGroup schemas", () => {
	it("rejects blank names, names over 40 chars, invalid colors, and empty patches", () => {
		expect(
			CreateCallGroupSchema.safeParse({ name: "   ", color: "blue" }).success,
		).toBe(false);
		expect(
			CreateCallGroupSchema.safeParse({
				name: "x".repeat(41),
				color: "blue",
			}).success,
		).toBe(false);
		expect(
			CreateCallGroupSchema.safeParse({
				name: "Valid",
				color: "neon-purple",
			}).success,
		).toBe(false);
		expect(UpdateCallGroupSchema.safeParse({}).success).toBe(false);
		expect(
			UpdateCallGroupSchema.safeParse({ direction: "up", name: "Renamed" })
				.success,
		).toBe(false);
		expect(
			CreateCallGroupSchema.parse({ name: "  Priority  ", color: "amber" }),
		).toEqual({ name: "Priority", color: "amber" });
	});
});

describe("createCallGroupRepository (unit)", () => {
	it("maps rows to camelCase, creates via RPC, maps unique violations to CallGroupConflictError, and deletes via atomic RPC", async () => {
		const order3 = vi.fn().mockResolvedValue({ data: [dbRow], error: null });
		const order2 = vi.fn(() => ({ order: order3 }));
		const order1 = vi.fn(() => ({ order: order2 }));
		const select = vi.fn(() => ({ order: order1 }));
		const from = vi.fn(() => ({ select }));
		const rpc = vi
			.fn()
			.mockResolvedValueOnce({ data: dbRow, error: null })
			.mockResolvedValueOnce({
				data: null,
				error: { code: "23505", message: "duplicate key" },
			})
			.mockResolvedValueOnce({ data: true, error: null });

		const repository = createCallGroupRepository(
			() => ({ from, rpc }) as never,
		);

		const list = await repository.list();
		expect(list[0]).toMatchObject({
			id: ID,
			name: "Urgent",
			color: "red",
			sortOrder: 0,
		});

		const created = await repository.create({ name: "Urgent", color: "red" });
		expect(rpc).toHaveBeenCalledWith("create_call_group", {
			p_name: "Urgent",
			p_color: "red",
		});
		expect(created.sortOrder).toBe(0);

		await expect(
			repository.create({ name: "Urgent", color: "red" }),
		).rejects.toBeInstanceOf(CallGroupConflictError);

		await repository.remove(ID);
		expect(rpc).toHaveBeenLastCalledWith("delete_call_group", { p_id: ID });
	});

	it("executes atomic reorder via reorder_call_group RPC and throws CallGroupNotFoundError when missing", async () => {
		const rpc = vi
			.fn()
			.mockResolvedValueOnce({
				data: [
					{ ...dbRow, id: ID_2, sort_order: 0 },
					{ ...dbRow, id: ID, sort_order: 1 },
				],
				error: null,
			})
			.mockResolvedValueOnce({ data: [], error: null });

		const repository = createCallGroupRepository(
			() => ({ rpc, from: vi.fn() }) as never,
		);

		const reordered = await repository.update(ID, { direction: "down" });
		expect(rpc).toHaveBeenCalledWith("reorder_call_group", {
			p_id: ID,
			p_direction: "down",
		});
		expect(reordered.group.id).toBe(ID);
		expect(reordered.groups.map((g) => g.id)).toEqual([ID_2, ID]);

		await expect(
			repository.update(ID, { direction: "up" }),
		).rejects.toBeInstanceOf(CallGroupNotFoundError);
	});
});
