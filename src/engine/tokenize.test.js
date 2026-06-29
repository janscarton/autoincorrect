import { describe, it, expect } from "vitest";
import { tokenize, reassemble } from "./tokenize.js";

describe("tokenize", () => {
	it("round-trips arbitrary text exactly", () => {
		const text = "I want to see  the whole team there!\nReally?";
		expect(reassemble(tokenize(text))).toBe(text);
	});
	it("separates words from non-words", () => {
		const tokens = tokenize("hi, there");
		expect(tokens).toEqual([
			{ type: "word", text: "hi" },
			{ type: "other", text: ", " },
			{ type: "word", text: "there" },
		]);
	});
	it("keeps internal apostrophes inside words", () => {
		const tokens = tokenize("don't");
		expect(tokens).toEqual([{ type: "word", text: "don't" }]);
	});
	it("handles empty string", () => {
		expect(tokenize("")).toEqual([]);
	});
	it("reassemble prefers out over text", () => {
		expect(reassemble([{ text: "a", out: "b" }, { text: "!" }])).toBe("b!");
	});
	it("keeps a dangling apostrophe in an other token and round-trips", () => {
		const text = "the 'best'";
		expect(reassemble(tokenize(text))).toBe(text);
		const tokens = tokenize("best'");
		expect(tokens).toEqual([{ type: "word", text: "best" }, { type: "other", text: "'" }]);
	});
});
