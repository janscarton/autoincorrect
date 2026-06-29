import { describe, it, expect } from "vitest";
import { hash32 } from "./hash.js";

describe("hash32", () => {
	it("is deterministic", () => {
		expect(hash32("to#0#0")).toBe(hash32("to#0#0"));
	});
	it("differs for different inputs", () => {
		expect(hash32("to#0#0")).not.toBe(hash32("to#1#0"));
	});
	it("returns an unsigned 32-bit integer", () => {
		const h = hash32("anything");
		expect(Number.isInteger(h)).toBe(true);
		expect(h).toBeGreaterThanOrEqual(0);
		expect(h).toBeLessThanOrEqual(0xffffffff);
	});
});
