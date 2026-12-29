import { describe, expect, it } from "vitest";
import {
	applyOptionListEdit,
	type OptionListEdit,
} from "@/domain/app-settings/optionList";

const edit = (
	action: OptionListEdit["action"],
	option: string,
	list: OptionListEdit["list"] = "models",
): OptionListEdit => ({ list, action, option });

describe("applyOptionListEdit", () => {
	it("appends an added option", () => {
		expect(applyOptionListEdit(["Megane"], edit("add", "Duster"))).toEqual([
			"Megane",
			"Duster",
		]);
	});

	it("does not duplicate an option that is already in the list", () => {
		expect(
			applyOptionListEdit(["Megane", "Duster"], edit("add", "Megane")),
		).toEqual(["Megane", "Duster"]);
	});

	it("removes only the given option", () => {
		expect(
			applyOptionListEdit(["Megane", "Duster"], edit("remove", "Megane")),
		).toEqual(["Duster"]);
	});

	it("changes nothing when removing an option that is already gone", () => {
		expect(applyOptionListEdit(["Megane"], edit("remove", "Duster"))).toEqual([
			"Megane",
		]);
	});

	it("never removes a protected repair system", () => {
		expect(
			applyOptionListEdit(
				["Mechanical", "ضمان"],
				edit("remove", "ضمان", "repairSystems"),
			),
		).toEqual(["Mechanical", "ضمان"]);
	});

	it("restores a missing protected repair system on any repair system edit", () => {
		expect(
			applyOptionListEdit(
				["Mechanical"],
				edit("add", "Electrical", "repairSystems"),
			),
		).toEqual(["Mechanical", "Electrical", "ضمان"]);
	});

	it("does not add protected repair systems to the other lists", () => {
		expect(
			applyOptionListEdit(["Sales"], edit("add", "Warranty", "requesters")),
		).toEqual(["Sales", "Warranty"]);
	});
});
