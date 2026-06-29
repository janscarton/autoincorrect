// Pull the candidate list for a word from the pre-ranked homophones map.
// The generated data is already ordered best-first (closest-sounding then most
// recognizable) and excludes the word itself and any single-letter or numeric
// candidates (filtering happens once at build time).
export function lookup(word, homophones) {
	return homophones[word.toLowerCase()] || [];
}
