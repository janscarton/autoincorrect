// Parsers for the two raw corpora. Kept separate from fetching and from the
// tier-building logic so each piece is independently testable with tiny string
// fixtures (no network, no multi-MB files in the test).

// CMUdict line format: "WORD  P1 P2 P3" with alternate pronunciations marked
// "WORD(2)". Vowel phonemes carry a stress digit (0/1/2) we keep for tier 0 and
// strip later for looser tiers. Comment lines start with ";;;".
export function parseCmudict(text) {
	const map = new Map();
	for (const line of text.split("\n")) {
		if (!line || line.startsWith(";;;")) continue;
		const parts = line.trim().split(/\s+/);
		if (parts.length < 2) continue;
		let word = parts[0].toLowerCase();
		word = word.replace(/\(\d+\)$/, ""); // drop the (2) alternate marker
		// Skip entries that aren't plain words (punctuation tokens, etc.).
		if (!/^[a-z]+(?:'[a-z]+)*$/.test(word)) continue;
		const phonemes = parts.slice(1);
		if (!map.has(word)) map.set(word, []);
		map.get(word).push(phonemes);
	}
	return map;
}

// Frequencies come from counting words in a large English corpus (Norvig's
// big.txt). We only need relative magnitude, so a plain occurrence count is
// enough to break correction ties ("teh" -> "the" not "tea").
export function parseFrequencies(text) {
	const freq = new Map();
	const matches = text.toLowerCase().match(/[a-z]+/g) || [];
	for (const w of matches) freq.set(w, (freq.get(w) || 0) + 1);
	return freq;
}
