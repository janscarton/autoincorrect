import { describe, it, expect } from "vitest";
import { transform } from "./transform.js";
import { reassemble } from "./tokenize.js";

const data = {
	vocab: { i: 50, to: 90, see: 40, the: 100, whole: 9, team: 7, there: 80, want: 30 },
	homophones: {
		i: [{ w: "eye", t: 0 }],
		to: [{ w: "too", t: 0 }, { w: "two", t: 0 }],
		see: [{ w: "sea", t: 0 }],
		whole: [{ w: "hole", t: 0 }],
		there: [{ w: "their", t: 0 }, { w: "they're", t: 0 }],
	},
};

describe("transform", () => {
	it("incorrects known homophones and preserves untouched text exactly", () => {
		const { tokens } = transform("I want to see the whole team there", {
			chaosLevel: 0,
			rerollSeed: 1,
			data,
		});
		const output = reassemble(tokens);
		// Spacing and non-homophone words ("want", "team") survive verbatim.
		expect(output).toMatch(/^Eye want (too|two) sea the hole team (their|they're)$/);
	});
	it("reports stats", () => {
		const { stats } = transform("teh whole", {
			chaosLevel: 0,
			data: { vocab: { the: 100, whole: 9 }, homophones: { hole: [], whole: [{ w: "hole", t: 0 }] } },
		});
		expect(stats.words).toBe(2);
		expect(stats.typosFixed).toBe(1); // "teh" -> "the"
	});
	it("leaves words with no candidates unchanged", () => {
		const { tokens } = transform("team", { chaosLevel: 3, data });
		expect(tokens[0].changed).toBe(false);
		expect(tokens[0].text).toBe("team");
	});
	it("never throws on empty input", () => {
		expect(transform("", { chaosLevel: 0, data }).tokens).toEqual([]);
	});
});
