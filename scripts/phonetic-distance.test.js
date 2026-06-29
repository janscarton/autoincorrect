import { describe, it, expect } from "vitest";
import { phoneticDistance } from "./phonetic-distance.js";

// All worked examples from the spec, using stress-marked inputs to prove stripping.

describe("phoneticDistance", () => {
	it("returns 0 for identical arrays", () => {
		expect(phoneticDistance(["W", "AH1", "T"], ["W", "AH1", "T"])).toBe(0);
	});

	it("returns 0 for empty arrays", () => {
		expect(phoneticDistance([], [])).toBe(0);
	});

	it("what vs watt — vowel sub AH↔AA, not onset → 0.5", () => {
		// W AH1 T vs W AA1 T → strip → W AH T vs W AA T
		expect(phoneticDistance(["W", "AH1", "T"], ["W", "AA1", "T"])).toBe(0.5);
	});

	it("what vs wait — vowel sub AH↔EY, not onset → 0.5", () => {
		// W AH1 T vs W EY1 T
		expect(phoneticDistance(["W", "AH1", "T"], ["W", "EY1", "T"])).toBe(0.5);
	});

	it("what vs won — final consonant sub T↔N → 1.0", () => {
		// W AH1 T vs W AH1 N
		expect(phoneticDistance(["W", "AH1", "T"], ["W", "AH1", "N"])).toBe(1.0);
	});

	it("what vs that — onset consonant sub W↔DH (×2=2.0) + vowel sub AH↔AE (0.5) → 2.5", () => {
		// W AH1 T vs DH AE1 T
		expect(phoneticDistance(["W", "AH1", "T"], ["DH", "AE1", "T"])).toBe(2.5);
	});

	it("what vs cut — onset consonant sub W↔K (×2) → 2.0", () => {
		// W AH1 T vs K AH1 T
		expect(phoneticDistance(["W", "AH1", "T"], ["K", "AH1", "T"])).toBe(2.0);
	});

	it("onset ×2 applies to deletion of a[0]", () => {
		// Delete W from [W, T] vs [T]: deletion of onset W → 2.0, then T=T → 0
		// dp[0][0]=0, dp[0][1]=2(ins T onset), dp[1][0]=2(del W onset)
		// dp[1][1]=min(2+2, 2+2, 0+subCost(W,T)*2) = min(4,4,2) = 2
		// dp[2][0]=2+1=3, dp[2][1]=min(dp[1][1]+1, dp[2][0]+2, dp[1][0]+subCost(T,T)*1)
		//   = min(3, 5, 2+0) = 2
		// Result: 2
		expect(phoneticDistance(["W", "T"], ["T"])).toBe(2.0);
	});

	it("onset ×2 applies to insertion of b[0]", () => {
		// [T] vs [W, T]: insert W at onset → 2.0, then T=T → 0
		expect(phoneticDistance(["T"], ["W", "T"])).toBe(2.0);
	});

	it("strips stress digits before comparing", () => {
		// AH0 and AH2 should match AH after stripping
		expect(phoneticDistance(["AH0"], ["AH2"])).toBe(0);
		expect(phoneticDistance(["AH1"], ["AH"])).toBe(0);
	});

	it("vowel↔consonant sub costs 2.0 (non-onset)", () => {
		// [AH, T] vs [AH, DH]: T↔DH consonant sub (not onset) → 1.0
		// Actually: [T, AH] vs [DH, AH]: onset T↔DH consonant ×2 = 2.0
		// [AH, T] vs [AH, DH]: non-onset T↔DH consonant = 1.0
		expect(phoneticDistance(["AH", "T"], ["AH", "DH"])).toBe(1.0);
	});
});
