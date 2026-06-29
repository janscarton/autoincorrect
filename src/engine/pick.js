import { hash32 } from "./hash.js";

// Murmur3-style 32-bit finalizer. FNV-1a does not avalanche its high bits when
// only trailing bytes of the key change, so varying rerollSeed (the last field)
// barely moves the high bits and rerolls land in the same weight bucket.
// mix32 fully avalanches all bits before the range division, fixing this.
function mix32(h) {
	h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
	h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
	return (h ^ (h >>> 16)) >>> 0;
}

// Choose ONE substitute, deterministically but with variety across the doc.
//
// Why deterministic: pure randomness re-rolls every word on every keystroke
// (visual chaos you can't "lock in"). Why occurrence-indexed: hashing on the
// word alone makes every "to" identical and monotonous. Hashing on
// (word, occurrenceIndex, rerollSeed) gives each occurrence its own stable
// pick, varied across the document, and the whole document reshuffles when the
// reroll button bumps the seed. (Trade-off: inserting a word mid-text shifts
// later occurrence indices, re-rolling some downstream picks — accepted; see
// docs/decisions.md.)
export function pick({ word, candidates, occurrenceIndex, rerollSeed, topN = 5, decay = 0.4 }) {
	if (!candidates || candidates.length === 0) return null;
	const pool = candidates.slice(0, topN);
	// Geometric weights favor better-ranked (earlier) candidates; decay tunes sharpness.
	// Honors the build-time ranking so an obvious winner (I->Eye) dominates while
	// rerolls/occurrences still surface variety. Deterministic via the stable hash.
	const weights = pool.map((_, i) => Math.pow(decay, i));
	const total = weights.reduce((a, b) => a + b, 0);
	const r = (mix32(hash32(`${word}#${occurrenceIndex}#${rerollSeed}`)) / 0x100000000) * total;
	let acc = 0;
	for (let i = 0; i < pool.length; i++) {
		acc += weights[i];
		if (r < acc) return pool[i];
	}
	return pool[pool.length - 1];
}
