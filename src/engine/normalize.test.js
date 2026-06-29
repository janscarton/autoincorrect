import { describe, it, expect } from "vitest";
import { normalize } from "./normalize.js";

const vocab = { the: 100, tea: 5, see: 40, sea: 20, hole: 8, whole: 9 };

describe("normalize", () => {
	it("leaves a known word unchanged", () => {
		expect(normalize("see", vocab)).toEqual({ corrected: "see", wasCorrected: false });
	});
	it("lowercases before checking membership", () => {
		expect(normalize("The", vocab)).toEqual({ corrected: "the", wasCorrected: false });
	});
	it("corrects an edit-distance-1 typo to the most frequent real word", () => {
		// "teh" -> {the, tea} are both reachable; "the" wins on frequency.
		expect(normalize("teh", vocab)).toEqual({ corrected: "the", wasCorrected: true });
	});
	it("passes through when no real-word candidate exists", () => {
		expect(normalize("xqzptv", vocab)).toEqual({ corrected: "xqzptv", wasCorrected: false });
	});
});
