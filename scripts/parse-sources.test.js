import { describe, it, expect } from "vitest";
import { parseCmudict, parseFrequencies } from "./parse-sources.js";

describe("parseCmudict", () => {
	it("parses words into phoneme arrays and lowercases", () => {
		const map = parseCmudict("ABANDON AH0 B AE1 N D AH0 N\n");
		expect(map.get("abandon")).toEqual([["AH0", "B", "AE1", "N", "D", "AH0", "N"]]);
	});
	it("collapses (2) variants into multiple pronunciations of one word", () => {
		const map = parseCmudict("READ R IY1 D\nREAD(2) R EH1 D\n");
		expect(map.get("read")).toEqual([["R", "IY1", "D"], ["R", "EH1", "D"]]);
	});
	it("ignores comment lines", () => {
		const map = parseCmudict(";;; comment\nA AH0\n");
		expect(map.has("a")).toBe(true);
		expect(map.size).toBe(1);
	});
});

describe("parseFrequencies", () => {
	it("counts lowercased word occurrences", () => {
		const freq = parseFrequencies("The the THE cat.");
		expect(freq.get("the")).toBe(3);
		expect(freq.get("cat")).toBe(1);
	});
});
