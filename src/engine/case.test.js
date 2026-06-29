import { describe, it, expect } from "vitest";
import { applyCase } from "./case.js";

describe("applyCase", () => {
	it("preserves all-caps", () => {
		expect(applyCase("THERE", "their")).toBe("THEIR");
	});
	it("preserves leading capital", () => {
		expect(applyCase("Whole", "hole")).toBe("Hole");
	});
	it("leaves lowercase lowercase", () => {
		expect(applyCase("whole", "hole")).toBe("hole");
	});
	it("treats single uppercase letter as capitalized", () => {
		expect(applyCase("I", "eye")).toBe("Eye");
	});
});
