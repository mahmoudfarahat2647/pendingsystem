import { describe, expect, it } from "vitest";
import { countRelatedVinParts } from "@/domain/order/relatedVinParts";

describe("countRelatedVinParts", () => {
	it("counts distinct multipart and legacy entries by normalized VIN and stage", () => {
		const counts = countRelatedVinParts([
			{
				id: "1",
				vin: " abc ",
				stage: "freeze",
				metadata: {
					parts: [{ partNumber: "1" }, { description: "part" }],
					partNumber: "1",
				},
			},
			{
				id: "2",
				vin: "",
				stage: "archive",
				metadata: { vin: "ABC", description: "old" },
			},
			{
				id: "2",
				vin: "ABC",
				stage: "archive",
				metadata: { description: "old" },
			},
			{ id: "3", vin: "ABC", stage: "main", metadata: {} },
		]);
		expect(counts.get("ABC")).toEqual({ freeze: 2, archive: 1 });
	});
});
