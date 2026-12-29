import { describe, expect, it } from "vitest";
import { matchExistingOption } from "@/lib/matchExistingOption";

describe("matchExistingOption", () => {
	it.each([
		["Duster III", ["Duster II", "DUSTER III"], "DUSTER III"],
		["  duster   iii ", ["DUSTER III"], "DUSTER III"],
		["Cash", ["ضمان", "cash"], "cash"],
		["Cash", ["cash", "Cash"], "Cash"],
		[" BOREAL ", ["DUSTER III"], "BOREAL"],
		["   ", ["cash"], ""],
		["   ", [" ", "cash"], ""],
	])("resolves %j against %j to %j", (typed, options, expected) => {
		expect(matchExistingOption(typed, options)).toBe(expected);
	});
});
