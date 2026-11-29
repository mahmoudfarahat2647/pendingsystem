import { describe, expect, it } from "vitest";
import {
	countRelatedVinParts,
	getRelatedVinPartsForStage,
} from "@/domain/order/relatedVinParts";

describe("countRelatedVinParts & getRelatedVinPartsForStage", () => {
	it("counts distinct multipart and legacy entries by normalized VIN and stage", () => {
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
		expect(summary.get("ABC")).toEqual({ freeze: 2, archive: 1 });
		expect(getRelatedVinPartsForStage(summary, "abc", "freeze")).toEqual({
			showLink: true,
			total: 3,
			locations: [
				{ stage: "archive", count: 1 },
				{ stage: "freeze", count: 2 },
			],
		});
		expect(getRelatedVinPartsForStage(summary, "ABC", "main")).toEqual({
			showLink: true,
			total: 3,
			locations: [
				{ stage: "archive", count: 1 },
				{ stage: "freeze", count: 2 },
			],
		});
	});

	it("shows the link when another tab has parts and includes all tabs including the current row in the tooltip counts", () => {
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
			getRelatedVinPartsForStage(summary, "vf1rfb00xpf849317", "main"),
		).toEqual({
			showLink: true,
			total: 4,
			locations: [
				{ stage: "main", count: 3 },
				{ stage: "booking", count: 1 },
			],
		});
	});

	it("hides the link when the VIN only appears in the current tab (even across multiple rows) or when VIN is blank", () => {
		const summary = countRelatedVinParts([
			{
				id: "m1",
				vin: "SAMETAB123",
				stage: "main",
				metadata: { partNumber: "P1", description: "D1" },
			},
			{
				id: "m2",
				vin: "SAMETAB123",
				stage: "main",
				metadata: {
					parts: [
						{ partNumber: "P2", description: "D2" },
						{ partNumber: "P3", description: "D3" },
					],
				},
			},
		]);

		expect(getRelatedVinPartsForStage(summary, "SAMETAB123", "main")).toEqual({
			showLink: false,
			total: 0,
			locations: [],
		});
		// From another tab (e.g. an unsaved/empty row in orders), main is a different tab so link shows
		expect(getRelatedVinPartsForStage(summary, "SAMETAB123", "orders")).toEqual(
			{
				showLink: true,
				total: 3,
				locations: [{ stage: "main", count: 3 }],
			},
		);
		expect(getRelatedVinPartsForStage(summary, "   ", "main")).toEqual({
			showLink: false,
			total: 0,
			locations: [],
		});
		expect(getRelatedVinPartsForStage(undefined, "SAMETAB123", "main")).toEqual(
			{
				showLink: false,
				total: 0,
				locations: [],
			},
		);
	});
});
