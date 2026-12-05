import { z } from "zod";
import {
	CALL_GROUP_COLORS,
	CALL_GROUP_NAME_MAX,
} from "@/domain/call-groups/callGroups";

export const CallGroupColorSchema = z.enum(CALL_GROUP_COLORS);

export const CallGroupNameSchema = z
	.string()
	.trim()
	.min(1, "Group name is required")
	.max(
		CALL_GROUP_NAME_MAX,
		`Group name must be ${CALL_GROUP_NAME_MAX} characters or fewer`,
	);

export const CallGroupIdSchema = z.string().uuid();

export const CallGroupSchema = z.object({
	id: z.string().uuid(),
	name: z.string(),
	color: CallGroupColorSchema,
	sortOrder: z.number().int().min(0),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export const CreateCallGroupSchema = z.object({
	name: CallGroupNameSchema,
	color: CallGroupColorSchema,
});

export const UpdateCallGroupSchema = z
	.object({
		name: CallGroupNameSchema.optional(),
		color: CallGroupColorSchema.optional(),
		direction: z.enum(["up", "down"]).optional(),
	})
	.strict()
	.refine((patch) => Object.keys(patch).length > 0, "Nothing to update")
	.refine(
		(patch) =>
			!(
				patch.direction !== undefined &&
				(patch.name !== undefined || patch.color !== undefined)
			),
		"Cannot combine reorder with name or color edits",
	);

export const UpdateCallGroupResponseSchema = z.object({
	group: CallGroupSchema,
	groups: z.array(CallGroupSchema),
});

export type CreateCallGroupInput = z.input<typeof CreateCallGroupSchema>;
export type CreateCallGroupData = z.output<typeof CreateCallGroupSchema>;
export type UpdateCallGroupInput = z.input<typeof UpdateCallGroupSchema>;
export type UpdateCallGroupData = z.output<typeof UpdateCallGroupSchema>;
export type UpdateCallGroupResponse = z.infer<
	typeof UpdateCallGroupResponseSchema
>;
