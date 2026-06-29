import { tokenize } from "./tokenize.js";
import { normalize } from "./normalize.js";
import { lookup } from "./lookup.js";
import { pick } from "./pick.js";
import { applyCase } from "./case.js";

// The public API. Runs the full pipeline over the text and returns a
// structured result the UI renders directly. The pipeline order matters:
// normalize first (so typos become eligible for swapping), then per-word
// lookup/pick/case. Each word token keeps its FULL history
// (original -> corrected -> substitute) so the UI can show tooltips and the
// input textarea remains the untouched source of truth.
export function transform(text, options) {
	const { chaosLevel, rerollSeed = 0, data, topN = 5 } = options;
	const { homophones, vocab } = data;

	// occurrenceIndex per corrected word drives picker variety across the doc.
	const seen = new Map();
	let incorrected = 0;
	let typosFixed = 0;
	let words = 0;

	const tokens = tokenize(text).map((tok) => {
		if (tok.type !== "word") return tok; // whitespace/punctuation pass through

		words++;
		const original = tok.text;
		const { corrected, wasCorrected } = normalize(original, vocab);
		if (wasCorrected) typosFixed++;

		const occurrenceIndex = seen.get(corrected) ?? 0;
		seen.set(corrected, occurrenceIndex + 1);

		const candidates = lookup(corrected, chaosLevel, homophones);
		const chosen = pick({ word: corrected, candidates, occurrenceIndex, rerollSeed, topN });

		if (chosen === null) {
			// No swap. Still surface the correction if one happened.
			const finalText = wasCorrected ? applyCase(original, corrected) : original;
			return {
				type: "word",
				text: finalText,
				out: finalText,
				original,
				corrected,
				substitute: null,
				tier: null,
				changed: wasCorrected,
			};
		}

		incorrected++;
		const tier = candidates.find((c) => c.w === chosen)?.t ?? null;
		const finalText = applyCase(original, chosen);
		return {
			type: "word",
			text: finalText,
			out: finalText,
			original,
			corrected,
			substitute: chosen,
			tier,
			changed: true,
		};
	});

	return { tokens, stats: { words, incorrected, typosFixed } };
}
