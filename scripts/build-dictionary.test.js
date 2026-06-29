import { describe, it, expect } from "vitest";
import { buildHomophones } from "./build-dictionary.js";

const pron = new Map([
	["see", [["S", "IY1"]]],
	["sea", [["S", "IY1"]]],
	["c", [["S", "IY1"]]], // single letter -> must be filtered as a candidate
	["pin", [["P", "IH1", "N"]]],
	["pen", [["P", "EH1", "N"]]], // near (one phoneme differs) -> tier 2 vs pin
]);
const freq = new Map([["see", 40], ["sea", 20], ["pin", 5], ["pen", 6]]);

describe("buildHomophones", () => {
	it("groups exact homophones at tier 0 and excludes the word itself", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.see).toContainEqual({ w: "sea", t: 0 });
		expect(homophones.see.find((c) => c.w === "see")).toBeUndefined();
	});
	it("filters single-letter candidates", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.see.find((c) => c.w === "c")).toBeUndefined();
	});
	it("assigns near-homophones to tier 2", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.pin).toContainEqual({ w: "pen", t: 2 });
	});
	it("includes every word in vocabulary with a frequency", () => {
		const { vocabulary } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(vocabulary.see).toBe(40);
		expect(vocabulary.pin).toBe(5);
		expect("c" in vocabulary).toBe(true); // still a known word for the corrector
	});
	it("honors blacklist and forced overrides", () => {
		const { homophones } = buildHomophones(pron, freq, {
			force: { pin: ["needle"] },
			blacklist: ["see"],
		});
		expect(homophones.see).toEqual([]);
		expect(homophones.pin).toContainEqual({ w: "needle", t: 0 });
	});
});
