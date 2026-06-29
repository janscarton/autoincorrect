import { hash32 } from "./hash.js";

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
export function pick({ word, candidates, occurrenceIndex, rerollSeed, topN = 5 }) {
	if (!candidates || candidates.length === 0) return null;

	// Candidates arrive best-first from the data; take the top slice so the
	// random draw stays biased toward good swaps while still offering variety.
	const pool = candidates.slice(0, topN);

	const index = hash32(`${word}#${occurrenceIndex}#${rerollSeed}`) % pool.length;
	return pool[index];
}
