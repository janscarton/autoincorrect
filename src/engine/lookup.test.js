import { describe, it, expect } from "vitest";
import { lookup } from "./lookup.js";

const homophones = {
	to: ["too", "two"],
};

describe("lookup", () => {
	it("returns the candidate array for a known word", () => {
		expect(lookup("to", homophones)).toEqual(["too", "two"]);
	});
	it("lowercases the query", () => {
		expect(lookup("TO", homophones)).toEqual(["too", "two"]);
	});
	it("returns [] for an unknown word", () => {
		expect(lookup("zzz", homophones)).toEqual([]);
	});
});
