// Peter Norvig's spell-corrector (https://norvig.com/spell-correct.html),
// adapted. Its ONLY job here is to turn a typo into *a* real word so the
// incorrector downstream has something to mangle — correctness barely matters
// because we are about to ruin the word anyway. That low bar is exactly why a
// hand-rolled 20-line corrector beats shipping a second Hunspell dictionary
// (see docs/decisions.md).
const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

// All strings one edit away: deletes, transposes, replaces, inserts.
function edits1(word) {
	const splits = [];
	for (let i = 0; i <= word.length; i++) {
		splits.push([word.slice(0, i), word.slice(i)]);
	}
	const result = new Set();
	for (const [L, R] of splits) {
		if (R) result.add(L + R.slice(1)); // delete
		if (R.length > 1) result.add(L + R[1] + R[0] + R.slice(2)); // transpose
		for (const c of LETTERS) {
			if (R) result.add(L + c + R.slice(1)); // replace
			result.add(L + c + R); // insert
		}
	}
	return result;
}

// Keep only candidates that are real words in the vocabulary.
function known(words, vocab) {
	const out = [];
	for (const w of words) if (w in vocab) out.push(w);
	return out;
}

export function normalize(word, vocab) {
	const lower = word.toLowerCase();
	if (lower in vocab) return { corrected: lower, wasCorrected: false };

	// Try edit distance 1 first; only pay for distance 2 if nothing closer hits.
	let candidates = known(edits1(lower), vocab);
	if (candidates.length === 0) {
		const far = new Set();
		for (const e1 of edits1(lower)) for (const e2 of edits1(e1)) far.add(e2);
		candidates = known(far, vocab);
	}
	if (candidates.length === 0) return { corrected: lower, wasCorrected: false };

	// Pick the most frequent real word; frequency is what makes "teh"->"the".
	let best = candidates[0];
	for (const c of candidates) if (vocab[c] > vocab[best]) best = c;
	return { corrected: best, wasCorrected: true };
}
