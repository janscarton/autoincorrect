// Pull the candidate list for a word and clamp it to the current chaos tier.
// The generated data already excludes the word itself and any single-letter or
// numeric candidates (that filtering happens once, at build time, so the
// runtime path stays a cheap map read + filter on every keystroke).
export function lookup(word, maxTier, homophones) {
	const entries = homophones[word.toLowerCase()];
	if (!entries) return [];
	return entries.filter((c) => c.t <= maxTier);
}
