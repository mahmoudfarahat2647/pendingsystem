import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { pool } from "@/lib/postgres";

export async function GET(request: NextRequest) {
	const session = await auth.api.getSession({ headers: request.headers });
	if (!session?.user?.id) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	try {
		const { rows } = await pool.query(
			`SELECT id, booking_date AS "bookingDate", customer_name AS "customerName",
			        vin, model, part_number AS "partNumber", description, parts
			 FROM public.deleted_booking_history
			 ORDER BY id`,
		);
		return NextResponse.json(rows, {
			headers: { "Cache-Control": "private, no-store" },
		});
	} catch (error) {
		logger.error("Failed to load deleted booking history", error);
		return NextResponse.json(
			{ error: "Internal server error" },
			{ status: 500 },
		);
	}
}
