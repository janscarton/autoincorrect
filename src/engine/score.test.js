import { describe, it, expect } from "vitest";
import { score } from "./score.js";

describe("score", () => {
	it("rates a more divergent spelling higher", () => {
		// "aural"->"oral" diverges more than "to"->"too".
		expect(score("aural", "oral")).toBeGreaterThan(score("to", "too"));
	});
	it("returns a value within [0,1]", () => {
		const s = score("see", "sea");
		expect(s).toBeGreaterThanOrEqual(0);
		expect(s).toBeLessThanOrEqual(1);
	});
	it("is case-insensitive", () => {
		expect(score("See", "SEA")).toBe(score("see", "sea"));
	});
});
