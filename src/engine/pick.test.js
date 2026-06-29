import { describe, it, expect } from "vitest";
import { pick } from "./pick.js";

const candidates = [
	{ w: "too", t: 0 },
	{ w: "two", t: 0 },
];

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
		for (let i = 0; i < 8; i++) {
			picks.add(pick({ word: "to", candidates, occurrenceIndex: i, rerollSeed: 0, topN: 5 }));
		}
		expect(picks.size).toBeGreaterThan(1);
	});
	it("always returns one of the candidate words", () => {
		const p = pick({ word: "to", candidates, occurrenceIndex: 3, rerollSeed: 7, topN: 5 });
		expect(["too", "two"]).toContain(p);
	});
});
