import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { CreateCallGroupSchema } from "@/schemas/callGroup.schema";
import {
	CallGroupConflictError,
	createCallGroupRepository,
} from "@/services/call-groups/callGroupRepository";

export const runtime = "nodejs";

function errorResponse(scope: string, error: unknown) {
	if (error instanceof CallGroupConflictError) {
		return NextResponse.json({ error: error.message }, { status: 409 });
	}
	const message = error instanceof Error ? error.message : "Database error";
	logger.error(`[call-groups ${scope}]`, message);
	return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(req: NextRequest) {
	const session = await auth.api.getSession({ headers: req.headers });
	if (!session?.user?.id) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	try {
		return NextResponse.json(await createCallGroupRepository().list());
	} catch (error: unknown) {
		return errorResponse("GET", error);
	}
}

export async function POST(req: NextRequest) {
	const session = await auth.api.getSession({ headers: req.headers });
	if (!session?.user?.id) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const parse = CreateCallGroupSchema.safeParse(
		await req.json().catch(() => null),
	);
	if (!parse.success) {
		return NextResponse.json(
			{ error: parse.error.issues[0]?.message ?? "Invalid body" },
			{ status: 400 },
		);
	}

	try {
		const group = await createCallGroupRepository().create(parse.data);
		return NextResponse.json(group, { status: 201 });
	} catch (error: unknown) {
		return errorResponse("POST", error);
	}
}
