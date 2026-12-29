import { describe, expect, it } from "vitest";
import { AppSettingsEditSchema } from "@/schemas/appSettings.schema";

const accepts = (value: unknown) =>
	AppSettingsEditSchema.safeParse(value).success;

describe("AppSettingsEditSchema", () => {
	it.each([
		"models",
		"repairSystems",
		"requesters",
	])("accepts adding to and removing from %s", (list) => {
		expect(accepts({ list, action: "add", option: "A" })).toBe(true);
		expect(accepts({ list, action: "remove", option: "A" })).toBe(true);
	});

	it("rejects an unknown list", () => {
		expect(accepts({ list: "id", action: "add", option: "A" })).toBe(false);
	});

	it("rejects an unknown action", () => {
		expect(accepts({ list: "models", action: "replace", option: "A" })).toBe(
			false,
		);
	});

	it("rejects an option that is not a single string", () => {
		expect(accepts({ list: "models", action: "add", option: ["A"] })).toBe(
			false,
		);
	});

	it("rejects an oversized option (over 100 chars)", () => {
		expect(
			accepts({ list: "models", action: "add", option: "a".repeat(101) }),
		).toBe(false);
	});

	it("accepts an option at the max bound (100 chars)", () => {
		expect(
			accepts({ list: "models", action: "add", option: "a".repeat(100) }),
		).toBe(true);
	});

	it("rejects a whole-list patch", () => {
		expect(accepts({ models: ["Megane", "Duster"] })).toBe(false);
	});
});
