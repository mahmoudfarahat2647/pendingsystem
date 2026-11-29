import { describe, expect, it } from "vitest";
import {
	countRelatedVinParts,
	getRelatedVinPartsForRow,
} from "@/domain/order/relatedVinParts";

describe("countRelatedVinParts & getRelatedVinPartsForRow", () => {
	it("counts distinct multipart and legacy entries by normalized VIN and stage while preserving row identity", () => {
		const summary = countRelatedVinParts([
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
		expect(summary.get("ABC")?.stageCounts).toEqual({ freeze: 2, archive: 1 });
		expect(getRelatedVinPartsForRow(summary, "abc", "1")).toEqual({
			total: 1,
			locations: [{ stage: "archive", count: 1 }],
		});
		expect(getRelatedVinPartsForRow(summary, "ABC", "3")).toEqual({
			total: 3,
			locations: [
				{ stage: "archive", count: 1 },
				{ stage: "freeze", count: 2 },
			],
		});
	});

	it("supports same-tab matches while excluding the clicked row", () => {
		const summary = countRelatedVinParts([
			{
				id: "row-1",
				vin: "VF1RFB00XPF849317",
				stage: "main",
				metadata: { partNumber: "P1", description: "D1" },
			},
			{
				id: "row-2",
				vin: "VF1RFB00XPF849317",
				stage: "main",
				metadata: {
					parts: [
						{ partNumber: "P2", description: "D2" },
						{ partNumber: "P3", description: "D3" },
					],
				},
			},
			{
				id: "row-3",
				vin: "VF1RFB00XPF849317",
				stage: "booking",
				metadata: { partNumber: "P4", description: "D4" },
			},
		]);

		expect(
			getRelatedVinPartsForRow(summary, "vf1rfb00xpf849317", "row-1"),
		).toEqual({
			total: 3,
			locations: [
				{ stage: "main", count: 2 },
				{ stage: "booking", count: 1 },
			],
		});
	});

	it("returns zero when only the clicked row has parts (even multipart) or when VIN is blank", () => {
		const summary = countRelatedVinParts([
			{
				id: "solo",
				vin: "SOLO123",
				stage: "orders",
				metadata: {
					parts: [
						{ partNumber: "P1", description: "D1" },
						{ partNumber: "P2", description: "D2" },
					],
				},
			},
		]);

		expect(getRelatedVinPartsForRow(summary, "SOLO123", "solo")).toEqual({
			total: 0,
			locations: [],
		});
		expect(getRelatedVinPartsForRow(summary, "   ", "solo")).toEqual({
			total: 0,
			locations: [],
		});
		expect(getRelatedVinPartsForRow(undefined, "SOLO123", "solo")).toEqual({
			total: 0,
			locations: [],
		});
	});
});
