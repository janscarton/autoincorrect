import { describe, it, expect } from "vitest";
import { levenshtein } from "./levenshtein.js";

describe("levenshtein", () => {
	it("is zero for equal sequences", () => {
		expect(levenshtein("abc", "abc")).toBe(0);
	});
	it("counts single edits", () => {
		expect(levenshtein("cat", "cap")).toBe(1); // substitution
		expect(levenshtein("cat", "cats")).toBe(1); // insertion
		expect(levenshtein("cats", "cat")).toBe(1); // deletion
	});
	it("works on arrays (phoneme sequences)", () => {
		expect(levenshtein(["AH", "B"], ["AH", "P"])).toBe(1);
	});
});
