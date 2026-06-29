import { describe, it, expect } from "vitest";
import { buildHomophones } from "./build-dictionary.js";

// Small fixture with explicit phoneme arrays and frequencies.
// pin vs pen: phoneticDistance ≈ 0.5 (vowel swap, non-onset) → within 1.25 cutoff.
// pun: freq 0 → not in commonWords → no sound-alikes, not a candidate for others.
// c: single letter → filtered as candidate.
// baz/bazz: share pronunciation; bazz has freq 0 → not a candidate even at d=0.
const pron = new Map([
	["see", [["S", "IY1"]]],
	["sea", [["S", "IY1"]]],
	["c", [["S", "IY1"]]], // single letter — must be filtered as a candidate
	["pin", [["P", "IH1", "N"]]],
	["pen", [["P", "EH1", "N"]]], // phoneticDistance ≈ 0.5 from pin → sound-alike
	["pun", [["P", "AH1", "N"]]], // freq 0 → NOT common → no fuzzy candidates
	["baz", [["B", "AE1", "Z"]]],
	["bazz", [["B", "AE1", "Z"]]], // same pronunciation as baz; freq 0 → not common
]);
const freq = new Map([["see", 40], ["sea", 20], ["pin", 5], ["pen", 6], ["baz", 30]]);

describe("buildHomophones", () => {
	it("output is plain string arrays, not tier objects", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		for (const list of Object.values(homophones)) {
			for (const item of list) {
				expect(typeof item).toBe("string");
			}
		}
	});

	it("groups true homophones (d==0) and excludes the word itself", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.see).toContain("sea");
		expect(homophones.see).not.toContain("see");
	});

	it("filters single-letter candidates", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.see).not.toContain("c");
	});

	it("excludes sound-alike pair when MAX_PHONETIC_DISTANCE == 0 (exact homophones only)", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		// pin vs pen: vowel swap IH↔EH (non-onset) → distance ≈ 0.5 — excluded because cutoff is 0
		expect(homophones.pin || []).not.toContain("pen");
	});

	it("does not give sound-alike candidates to an uncommon (freq 0) word", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		// pun has freq 0 → not in commonWords → no sound-alikes from the delete index
		const punCands = homophones.pun || [];
		expect(punCands.length).toBe(0);
		// pun must not appear as a sound-alike candidate for common words either
		expect((homophones.pin || []).includes("pun")).toBe(false);
	});

	it("excludes uncommon words as candidates even at distance 0 (true homophones)", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		// bazz has freq 0 → not in commonWords → must not appear as a candidate for baz
		expect((homophones.baz || []).includes("bazz")).toBe(false);
		// baz IS common → bazz (uncommon source) can still list baz as its candidate
		expect((homophones.bazz || []).includes("baz")).toBe(true);
	});

	it("includes every word in vocabulary with a frequency", () => {
		const { vocabulary } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(vocabulary.see).toBe(40);
		expect(vocabulary.pin).toBe(5);
		expect("c" in vocabulary).toBe(true); // still a known word for the typo corrector
	});

	it("honors blacklist (→ []) and forced overrides (appear in list)", () => {
		const { homophones } = buildHomophones(pron, freq, {
			force: { pin: ["needle"] },
			blacklist: ["see"],
		});
		expect(homophones.see).toEqual([]);
		expect(homophones.pin).toContain("needle");
	});

	it("orders candidates best-first: distance asc, then frequency desc", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		// see has one true homophone: sea. It should be first (and only) candidate.
		expect(homophones.see[0]).toBe("sea");
		// pin has no true homophones in the fixture; sound-alikes are disabled
		expect(homophones.pin || []).toHaveLength(0);
	});
});
