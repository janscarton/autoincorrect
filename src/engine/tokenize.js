export function tokenize(text) {
	// A word is letters with optional *internal* apostrophes. The apostrophe class
	// ['’ʼ] covers the straight ASCII apostrophe AND the typographic ones that
	// phones/macOS auto-insert (U+2019 right single quote, U+02BC modifier letter
	// apostrophe) — otherwise "It’s" would split into "It" + "’" + "s" and the
	// stray "s" would get mangled. The trailing (?:…[A-Za-z]+)* clause means a
	// dangling apostrophe (end of quote) stays in the "other" bucket, so
	// round-tripping is exact. We tokenize with a single global regex and emit each
	// match as a word; gaps between matches become "other" tokens. Preserving every
	// character verbatim is what lets the UI keep the input as the untouched source.
	const WORD_RE = /[A-Za-z]+(?:['’ʼ][A-Za-z]+)*/g;

	const tokens = [];
	let last = 0;
	let match;
	while ((match = WORD_RE.exec(text)) !== null) {
		if (match.index > last) {
			tokens.push({ type: "other", text: text.slice(last, match.index) });
		}
		tokens.push({ type: "word", text: match[0] });
		last = match.index + match[0].length;
	}
	if (last < text.length) {
		tokens.push({ type: "other", text: text.slice(last) });
	}
	return tokens;
}

export function reassemble(tokens) {
	let out = "";
	for (const t of tokens) out += t.out ?? t.text;
	return out;
}
