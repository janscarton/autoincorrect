import { describe, it, expect } from "vitest";
import { pick } from "./pick.js";

const candidates = ["too", "two"];

describe("pick", () => {
	it("returns null when there are no candidates", () => {
		expect(pick({ word: "to", candidates: [], occurrenceIndex: 0, rerollSeed: 0, topN: 5 })).toBeNull();
	});
	it("is deterministic for the same inputs", () => {
		const a = pick({ word: "to", candidates, occurrenceIndex: 0, rerollSeed: 0, topN: 5 });
		const b = pick({ word: "to", candidates, occurrenceIndex: 0, rerollSeed: 0, topN: 5 });
		expect(a).toBe(b);
	});
	it("can differ across occurrences of the same word", () => {
		const picks = new Set();
		for (let i = 0; i < 20; i++) {
			picks.add(pick({ word: "to", candidates, occurrenceIndex: i, rerollSeed: 0, topN: 5 }));
		}
		expect(picks.size).toBeGreaterThan(1);
	});
	it("always returns one of the candidate strings", () => {
		const p = pick({ word: "to", candidates, occurrenceIndex: 3, rerollSeed: 7, topN: 5 });
		expect(["too", "two"]).toContain(p);
	});
	it("top-ranked candidate wins most often (geometric rank-weighting)", () => {
		// With decay=0.4 and 4 candidates the weights are [1, 0.4, 0.16, 0.064].
		// "eye" (index 0) wins ~61.6% of draws; "ay" (index 3) wins ~3.9%.
		// Over 200 occurrenceIndex values this should be clearly visible.
		const pool = ["eye", "aye", "ai", "ay"];
		const counts = { eye: 0, aye: 0, ai: 0, ay: 0 };
		for (let i = 0; i < 200; i++) {
			const result = pick({ word: "i", candidates: pool, occurrenceIndex: i, rerollSeed: 0, topN: 5 });
			counts[result] = (counts[result] || 0) + 1;
		}
		// "eye" must be the single most frequent result
		expect(counts.eye).toBeGreaterThan(counts.aye);
		expect(counts.eye).toBeGreaterThan(counts.ai);
		expect(counts.eye).toBeGreaterThan(counts.ay);
		// "eye" must dominate clearly — at least 3× more often than "ay"
		expect(counts.eye).toBeGreaterThan(counts.ay * 3);
	});
	it("reroll variety: varying rerollSeed produces multiple distinct picks", () => {
		// Before the mix32 fix, FNV-1a high bits barely changed when only the
		// trailing rerollSeed field changed, so all 30 rerolls landed in the same
		// weight bucket (e.g. "ai" every time). After the fix, at least 2 distinct
		// results must appear across seeds 0..29.
		const pool = ["eye", "ai", "ay", "aye"];
		const picks = new Set();
		for (let seed = 0; seed < 30; seed++) {
			picks.add(pick({ word: "i", candidates: pool, occurrenceIndex: 0, rerollSeed: seed, topN: 5 }));
		}
		expect(picks.size).toBeGreaterThanOrEqual(2);
	});
});
