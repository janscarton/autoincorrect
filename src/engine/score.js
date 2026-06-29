import { levenshtein } from "./levenshtein.js";

// v1 funniness = how visually different the swap looks from the original,
// normalized by the longer word so length doesn't dominate. Rationale: a swap
// that *looks* the same ("to"->"too") barely reads as a mistake, while
// "aural"->"oral" is instantly funny. The picker only needs a rough ranking
// (it samples the top-N), so a single signal is enough for v1. A
// frequency/absurdity signal is deferred until this proves too weak — see
// docs/decisions.md.
export function score(original, candidate) {
	const a = original.toLowerCase();
	const b = candidate.toLowerCase();
	const longest = Math.max(a.length, b.length);
	if (longest === 0) return 0;
	return levenshtein(a, b) / longest;
}
