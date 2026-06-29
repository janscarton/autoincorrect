import { hash32 } from "./hash.js";
import { score } from "./score.js";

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

	// Rank by funniness, then keep only the funniest few so the random draw
	// stays biased toward good swaps while still offering variety.
	const ranked = [...candidates].sort((a, b) => score(word, b.w) - score(word, a.w));
	const pool = ranked.slice(0, Math.min(topN, ranked.length));

	const index = hash32(`${word}#${occurrenceIndex}#${rerollSeed}`) % pool.length;
	return pool[index].w;
}
