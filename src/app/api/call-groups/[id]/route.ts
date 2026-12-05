import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import {
	CallGroupIdSchema,
	UpdateCallGroupSchema,
} from "@/schemas/callGroup.schema";
import {
	CallGroupConflictError,
	CallGroupNotFoundError,
	createCallGroupRepository,
} from "@/services/call-groups/callGroupRepository";

export const runtime = "nodejs";

interface RouteContext {
	params: Promise<{ id: string }>;
}

function errorResponse(scope: string, error: unknown) {
	if (error instanceof CallGroupNotFoundError) {
		return NextResponse.json({ error: "Not found" }, { status: 404 });
	}
	if (error instanceof CallGroupConflictError) {
		return NextResponse.json({ error: error.message }, { status: 409 });
	}
	const message = error instanceof Error ? error.message : "Database error";
	logger.error(`[call-groups ${scope}]`, message);
	return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
	const session = await auth.api.getSession({ headers: req.headers });
	if (!session?.user?.id) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const id = CallGroupIdSchema.safeParse((await params).id);
	if (!id.success) {
		return NextResponse.json({ error: "Invalid id" }, { status: 400 });
	}

	const parse = UpdateCallGroupSchema.safeParse(
		await req.json().catch(() => null),
	);
	if (!parse.success) {
		return NextResponse.json(
			{ error: parse.error.issues[0]?.message ?? "Invalid body" },
			{ status: 400 },
		);
	}

	try {
		const updated = await createCallGroupRepository().update(
			id.data,
			parse.data,
		);
		return NextResponse.json(updated);
	} catch (error: unknown) {
		return errorResponse("PATCH", error);
	}
}

export async function DELETE(req: NextRequest, { params }: RouteContext) {
	const session = await auth.api.getSession({ headers: req.headers });
	if (!session?.user?.id) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const id = CallGroupIdSchema.safeParse((await params).id);
	if (!id.success) {
		return NextResponse.json({ error: "Invalid id" }, { status: 400 });
	}

	try {
		await createCallGroupRepository().remove(id.data);
		return new NextResponse(null, { status: 204 });
	} catch (error: unknown) {
		return errorResponse("DELETE", error);
	}
}
