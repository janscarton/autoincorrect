import { describe, it, expect } from "vitest";
import { lookup } from "./lookup.js";

const homophones = {
	to: [
		{ w: "too", t: 0 },
		{ w: "two", t: 0 },
		{ w: "true", t: 3 },
	],
};

describe("lookup", () => {
	it("returns only candidates at or below maxTier", () => {
		expect(lookup("to", 0, homophones)).toEqual([
			{ w: "too", t: 0 },
			{ w: "two", t: 0 },
		]);
	});
	it("includes higher tiers as maxTier rises", () => {
		expect(lookup("to", 3, homophones)).toHaveLength(3);
	});
	it("lowercases the query", () => {
		expect(lookup("TO", 0, homophones)).toHaveLength(2);
	});
	it("returns [] for an unknown word", () => {
		expect(lookup("zzz", 3, homophones)).toEqual([]);
	});
});
