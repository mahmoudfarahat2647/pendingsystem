import { beforeEach, describe, expect, it, vi } from "vitest";

const routeMocks = vi.hoisted(() => ({
	getSession: vi.fn(),
	query: vi.fn(),
}));

vi.mock("next/server", () => ({
	NextResponse: {
		json: (
			body: unknown,
			init?: { status?: number; headers?: Record<string, string> },
		) => ({
			body,
			status: init?.status ?? 200,
			headers: new Map(Object.entries(init?.headers ?? {})),
		}),
	},
}));

vi.mock("@/lib/auth", () => ({
	auth: {
		api: {
			getSession: routeMocks.getSession,
		},
	},
}));

vi.mock("@/lib/postgres", () => ({
	pool: {
		query: routeMocks.query,
	},
}));

vi.mock("@/lib/logger", () => ({
	logger: {
		error: vi.fn(),
	},
}));

describe("GET /api/booking-inquiry/deleted", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	async function callGET() {
		const { GET } = await import("@/app/api/booking-inquiry/deleted/route");
		const request = new Request("http://localhost/api/booking-inquiry/deleted");
		return GET(request as unknown as import("next/server").NextRequest);
	}

	it("returns 401 before querying the database when session is missing", async () => {
		routeMocks.getSession.mockResolvedValue(null);

		const response = await callGET();

		expect(response.status).toBe(401);
		expect(response.body).toEqual({ error: "Unauthorized" });
		expect(routeMocks.query).not.toHaveBeenCalled();
	});

	it("returns 401 before querying the database when session user id is missing", async () => {
		routeMocks.getSession.mockResolvedValue({ user: {} });

		const response = await callGET();

		expect(response.status).toBe(401);
		expect(response.body).toEqual({ error: "Unauthorized" });
		expect(routeMocks.query).not.toHaveBeenCalled();
	});

	it("returns 200 with private no-store headers when authenticated", async () => {
		const mockRows = [
			{
				id: "snap-1",
				bookingDate: "2023-11-16",
				customerName: "Walk-in Nadia",
				vin: "",
				model: "Duster",
				partNumber: "PN-1",
				description: "Brake pad",
				parts: [],
			},
		];
		routeMocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
		routeMocks.query.mockResolvedValue({ rows: mockRows });

		const response = await callGET();

		expect(response.status).toBe(200);
		expect(response.body).toEqual(mockRows);
		expect(response.headers.get("Cache-Control")).toBe("private, no-store");
		expect(routeMocks.query).toHaveBeenCalledTimes(1);
	});

	it("returns 500 when the database query fails for an authenticated request", async () => {
		routeMocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
		routeMocks.query.mockRejectedValue(new Error("db connection failed"));

		const response = await callGET();

		expect(response.status).toBe(500);
		expect(response.body).toEqual({ error: "Internal server error" });
	});
});
