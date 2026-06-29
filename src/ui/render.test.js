import { describe, it, expect } from "vitest";
import { renderTokens, formatStats } from "./render.js";

describe("renderTokens", () => {
	it("wraps changed words in a swap span carrying history", () => {
		const frag = renderTokens([
			{ type: "word", text: "Hole", changed: true, original: "whole", corrected: "whole", substitute: "hole" },
			{ type: "other", text: " " },
			{ type: "word", text: "team", changed: false },
		]);
		const host = document.createElement("div");
		host.appendChild(frag);
		const span = host.querySelector(".swap");
		expect(span.textContent).toBe("Hole");
		expect(span.dataset.original).toBe("whole");
		expect(host.textContent).toBe("Hole team");
	});
});

describe("formatStats", () => {
	it("formats word and incorrected counts", () => {
		expect(formatStats({ words: 37, incorrected: 21 })).toBe("37 words · 21 incorrected");
	});
	it("pluralizes a single word", () => {
		expect(formatStats({ words: 1, incorrected: 1 })).toBe("1 word · 1 incorrected");
	});
});
