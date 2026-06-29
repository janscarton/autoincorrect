import { describe, it, expect } from "vitest";
import { transform } from "./transform.js";
import { reassemble } from "./tokenize.js";

const data = {
	vocab: { i: 50, to: 90, see: 40, the: 100, whole: 9, team: 7, there: 80, want: 30 },
	homophones: {
		i: ["eye"],
		to: ["too", "two"],
		see: ["sea"],
		whole: ["hole"],
		there: ["their", "they're"],
	},
};

describe("transform", () => {
	it("incorrects known homophones and preserves untouched text exactly", () => {
		const { tokens } = transform("I want to see the whole team there", {
			rerollSeed: 1,
			data,
		});
		const output = reassemble(tokens);
		// Spacing and non-homophone words ("want", "team") survive verbatim.
		expect(output).toMatch(/^Eye want (too|two) sea the hole team (their|they're)$/);
	});
	it("reports stats", () => {
		const { stats } = transform("teh whole", {
			data: { vocab: { the: 100, whole: 9 }, homophones: { hole: [], whole: ["hole"] } },
		});
		expect(stats.words).toBe(2);
		expect(stats.typosFixed).toBe(1); // "teh" -> "the"
	});
	it("leaves words with no candidates unchanged", () => {
		const { tokens } = transform("team", { data });
		expect(tokens[0].changed).toBe(false);
		expect(tokens[0].text).toBe("team");
	});
	it("never throws on empty input", () => {
		expect(transform("", { data }).tokens).toEqual([]);
	});
});
