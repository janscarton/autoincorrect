// Pure-ish DOM builders: tokens -> nodes, stats -> string. Kept out of main.js
// so they can be unit-tested under jsdom without wiring up events. Building a
// DocumentFragment (rather than an HTML string) avoids any escaping pitfalls —
// user text becomes text nodes, never parsed as markup.
export function renderTokens(tokens) {
	const frag = document.createDocumentFragment();
	for (const tok of tokens) {
		if (tok.type === "word" && tok.changed) {
			const span = document.createElement("span");
			span.className = "swap";
			span.textContent = tok.text;
			span.dataset.original = tok.original;
			span.dataset.corrected = tok.corrected;
			// Tooltip shows the full history: original -> (corrected) -> substitute.
			const chain = [tok.original];
			if (tok.corrected && tok.corrected !== tok.original.toLowerCase()) chain.push(tok.corrected);
			if (tok.substitute) chain.push(tok.substitute);
			span.title = chain.join(" → ");
			frag.appendChild(span);
		} else {
			frag.appendChild(document.createTextNode(tok.text));
		}
	}
	return frag;
}

const plural = (n, s) => `${n} ${s}${n === 1 ? "" : "s"}`;

export function formatStats(stats) {
	return `${plural(stats.words, "word")} · ${stats.incorrected} incorrected · ${plural(stats.typosFixed, "typo")} fixed`;
}
