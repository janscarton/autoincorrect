// Turns the parsed corpora into the two compact JSON files the browser loads.
// All the expensive grouping happens HERE, once, so the runtime engine only
// ever does map reads. buildHomophones is exported pure (no fs) so it can be
// unit-tested with tiny fixtures; the file also runs as a CLI that reads the
// cached sources and writes public/data/*.json.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseCmudict, parseFrequencies } from "./parse-sources.js";
import { levenshtein } from "../src/engine/levenshtein.js";

const MAX_PER_WORD = 24; // cap list size so tier-2/3 groups don't bloat the JSON
const COMMON_WORD_LIMIT = 30000; // only run fuzzy tiers between the top-N freq words

const stripStress = (phonemes) => phonemes.map((p) => p.replace(/\d/g, ""));
const isBadCandidate = (word) => word.length === 1 || /^\d+$/.test(word);

export function buildHomophones(pronunciations, freq, overrides) {
	const words = [...pronunciations.keys()];

	// --- vocabulary: every known word with a frequency (0 if unseen) ---
	const vocabulary = {};
	for (const w of words) vocabulary[w] = freq.get(w) || 0;

	// --- common-word set: top N CMUdict words by frequency, used to gate fuzzy
	// tiers 2/3. Sourced from `words` (CMUdict) so corpus-only tokens (proper
	// nouns, misspellings) don't take slots. Deterministic tie-break (frequency
	// desc, then word asc) so the build is reproducible. freq 0 = never common.
	const commonWords = new Set(
		words
			.filter((w) => (freq.get(w) || 0) > 0)
			.sort((a, b) => (freq.get(b) - freq.get(a)) || (a < b ? -1 : a > b ? 1 : 0))
			.slice(0, COMMON_WORD_LIMIT),
	);

	// --- index by exact key (stress kept) and loose key (stress stripped) ---
	const exact = new Map(); // key -> Set(words)
	const loose = new Map(); // key -> Set(words)
	const looseSeqs = new Map(); // word -> Array<loose phoneme array>
	for (const w of words) {
		const seqs = [];
		for (const phonemes of pronunciations.get(w)) {
			const ek = phonemes.join(" ");
			if (!exact.has(ek)) exact.set(ek, new Set());
			exact.get(ek).add(w);

			const loosePhon = stripStress(phonemes);
			const lk = loosePhon.join(" ");
			if (!loose.has(lk)) loose.set(lk, new Set());
			loose.get(lk).add(w);
			seqs.push(loosePhon);
		}
		looseSeqs.set(w, seqs);
	}

	// candidateMap: word -> Map(candidateWord -> lowest tier seen)
	const candidateMap = new Map();
	const add = (word, cand, tier) => {
		if (word === cand) return;
		if (isBadCandidate(cand)) return;
		if (!candidateMap.has(word)) candidateMap.set(word, new Map());
		const m = candidateMap.get(word);
		if (!m.has(cand) || tier < m.get(cand)) m.set(cand, tier);
	};

	// Tier 0 + Tier 1 straight from the group indexes.
	for (const set of exact.values()) {
		for (const a of set) for (const b of set) add(a, b, 0);
	}
	for (const set of loose.values()) {
		for (const a of set) for (const b of set) add(a, b, 1);
	}

	// Tier 2/3: near matches via a SymSpell-style delete index on loose
	// sequences. Two sequences within edit distance D share a deletion variant;
	// we gather candidates from shared variants then confirm with real
	// Levenshtein distance (==1 -> tier 2, ==2 -> tier 3). Building deletes once
	// avoids the O(n^2) all-pairs comparison over ~134k words.
	// The delete index is built only for commonWords to keep memory and time down.
	const deleteIndex = new Map(); // variant string -> Set(words)
	const deletesUpTo2 = (seq) => {
		const out = new Set([seq.join(" ")]);
		for (let i = 0; i < seq.length; i++) {
			const d1 = seq.slice(0, i).concat(seq.slice(i + 1));
			out.add(d1.join(" "));
			for (let j = 0; j < d1.length; j++) {
				out.add(d1.slice(0, j).concat(d1.slice(j + 1)).join(" "));
			}
		}
		return out;
	};
	for (const w of words) {
		if (!commonWords.has(w)) continue; // gate: only index common words
		for (const seq of looseSeqs.get(w)) {
			for (const v of deletesUpTo2(seq)) {
				if (!deleteIndex.has(v)) deleteIndex.set(v, new Set());
				deleteIndex.get(v).add(w);
			}
		}
	}
	for (const w of words) {
		if (!commonWords.has(w)) continue; // gate: skip uncommon source words
		const neighbors = new Set();
		for (const seq of looseSeqs.get(w)) {
			for (const v of deletesUpTo2(seq)) {
				const bucket = deleteIndex.get(v);
				if (bucket) for (const other of bucket) neighbors.add(other);
			}
		}
		for (const other of neighbors) {
			if (other === w) continue;
			if (!commonWords.has(other)) continue; // gate: skip uncommon candidates
			// best (smallest) distance across pronunciation pairs
			let best = Infinity;
			for (const a of looseSeqs.get(w)) {
				for (const b of looseSeqs.get(other)) {
					best = Math.min(best, levenshtein(a, b));
				}
			}
			if (best === 1) add(w, other, 2);
			else if (best === 2) add(w, other, 3);
		}
	}

	// --- apply overrides ---
	for (const [word, subs] of Object.entries(overrides.force || {})) {
		for (const s of subs) add(word, s, 0);
	}
	const blacklist = new Set(overrides.blacklist || []);

	// --- materialize: sort by tier asc then frequency desc, cap, blacklist ---
	const homophones = {};
	for (const [word, m] of candidateMap) {
		if (blacklist.has(word)) {
			homophones[word] = [];
			continue;
		}
		const list = [...m.entries()]
			.map(([w, t]) => ({ w, t }))
			.sort((a, b) => a.t - b.t || (freq.get(b.w) || 0) - (freq.get(a.w) || 0))
			.slice(0, MAX_PER_WORD);
		homophones[word] = list;
	}
	for (const word of blacklist) homophones[word] = [];

	return { homophones, vocabulary };
}

// --- CLI: read cache, build, write public/data ---
async function main() {
	const cmudict = await readFile(join(".cache", "cmudict.dict"), "utf8");
	const big = await readFile(join(".cache", "big.txt"), "utf8");
	const overrides = JSON.parse(await readFile(join("data", "overrides.json"), "utf8"));

	const pronunciations = parseCmudict(cmudict);
	const freq = parseFrequencies(big);
	const { homophones, vocabulary } = buildHomophones(pronunciations, freq, overrides);

	await mkdir(join("public", "data"), { recursive: true });
	await writeFile(join("public", "data", "homophones.json"), JSON.stringify(homophones));
	await writeFile(join("public", "data", "vocabulary.json"), JSON.stringify(vocabulary));

	const withCands = Object.values(homophones).filter((l) => l.length > 0).length;
	console.log(`words: ${Object.keys(vocabulary).length}, with candidates: ${withCands}`);
}

// Only run the CLI when executed directly, not when imported by the test.
if (process.argv[1] && process.argv[1].endsWith("build-dictionary.js")) {
	main().catch((err) => {
		console.error(err);
		process.exit(1);
	});
}
