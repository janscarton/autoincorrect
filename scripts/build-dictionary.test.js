import { describe, it, expect } from "vitest";
import { buildHomophones } from "./build-dictionary.js";

// Small fixture with explicit phoneme arrays and frequencies.
// pin vs pen: phoneticDistance ≈ 0.5 (vowel swap, non-onset) → within 1.25 cutoff.
// pun: freq 0 → not in commonWords → no sound-alikes.
// c: single letter → filtered as candidate.
const pron = new Map([
	["see", [["S", "IY1"]]],
	["sea", [["S", "IY1"]]],
	["c", [["S", "IY1"]]], // single letter — must be filtered as a candidate
	["pin", [["P", "IH1", "N"]]],
	["pen", [["P", "EH1", "N"]]], // phoneticDistance ≈ 0.5 from pin → sound-alike
	["pun", [["P", "AH1", "N"]]], // freq 0 → NOT common → no fuzzy candidates
]);
const freq = new Map([["see", 40], ["sea", 20], ["pin", 5], ["pen", 6]]);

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

	it("includes sound-alike pair within phonetic distance cutoff", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		// pin vs pen: vowel swap IH↔EH (non-onset) → distance ≈ 0.5 < 1.25
		expect(homophones.pin).toContain("pen");
	});

	it("does not give sound-alike candidates to an uncommon (freq 0) word", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		// pun has freq 0 → not in commonWords → no sound-alikes from the delete index
		const punCands = homophones.pun || [];
		expect(punCands.length).toBe(0);
		// pun must not appear as a sound-alike candidate for common words either
		expect((homophones.pin || []).includes("pun")).toBe(false);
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
		// pin→pen and pen→pin should each appear
		expect(homophones.pin[0]).toBe("pen");
	});
});
