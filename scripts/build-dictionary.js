// Turns the parsed corpora into the two compact JSON files the browser loads.
// All the expensive grouping happens HERE, once, so the runtime engine only
// ever does map reads. buildHomophones is exported pure (no fs) so it can be
// unit-tested with tiny fixtures; the file also runs as a CLI that reads the
// cached sources and writes public/data/*.json.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";
import { parseCmudict, parseFrequencies } from "./parse-sources.js";
import { phoneticDistance } from "./phonetic-distance.js";

// Build-time dev-dependency: ~275k lowercase English words.
// Used to gate candidates (only real dictionary words are substituted in).
// Never imported by src/ runtime — build-time only.
const _require = createRequire(import.meta.url);
const defaultEnglishWords = new Set(_require("an-array-of-english-words"));

const MAX_PER_WORD = 24;
const COMMON_WORD_LIMIT = 30000;
// Set to 0 for exact homophones only; raise (e.g. to 1.0) to re-enable sound-alikes.
const MAX_PHONETIC_DISTANCE = 0;

const stripStress = (phonemes) => phonemes.map((p) => p.replace(/\d/g, ""));
const isBadCandidate = (word) => word.length === 1 || /^\d+$/.test(word);

export function buildHomophones(pronunciations, freq, overrides, englishWords = defaultEnglishWords) {
	const words = [...pronunciations.keys()];

	// --- vocabulary: every known word with a frequency (0 if unseen) ---
	const vocabulary = {};
	for (const w of words) vocabulary[w] = freq.get(w) || 0;

	// --- common-word set: top N CMUdict words by frequency, used to gate
	// sound-alike scoring. Deterministic tie-break. freq 0 = never common. ---
	const commonWords = new Set(
		words
			.filter((w) => (freq.get(w) || 0) > 0)
			.sort((a, b) => (freq.get(b) - freq.get(a)) || (a < b ? -1 : a > b ? 1 : 0))
			.slice(0, COMMON_WORD_LIMIT),
	);

	// --- index by loose key (stress stripped) and collect loose seqs per word ---
	const loose = new Map(); // stripped key -> Set(words)
	const looseSeqs = new Map(); // word -> Array<stripped phoneme array>
	for (const w of words) {
		const seqs = [];
		for (const phonemes of pronunciations.get(w)) {
			const loosePhon = stripStress(phonemes);
			const lk = loosePhon.join(" ");
			if (!loose.has(lk)) loose.set(lk, new Set());
			loose.get(lk).add(w);
			seqs.push(loosePhon);
		}
		looseSeqs.set(w, seqs);
	}

	// candidateMap: word -> Map(candidateWord -> lowest phonetic distance seen)
	const candidateMap = new Map();
	const add = (word, cand, d, force = false) => {
		if (word === cand) return;
		if (isBadCandidate(cand)) return;
		if (!force && !englishWords.has(cand)) return;
		if (!candidateMap.has(word)) candidateMap.set(word, new Map());
		const m = candidateMap.get(word);
		if (!m.has(cand) || d < m.get(cand)) m.set(cand, d);
	};

	// True homophones (d == 0): words sharing an identical stress-stripped
	// pronunciation. Source word is unrestricted; candidate must be in commonWords.
	for (const set of loose.values()) {
		for (const a of set) {
			for (const b of set) {
				if (a !== b) add(a, b, 0);
			}
		}
	}

	// Sound-alikes (0 < d <= MAX_PHONETIC_DISTANCE): only between common words.
	// A SymSpell-style delete index cheaply seeds candidate pairs; phoneticDistance
	// then scores and filters them. Building deletes over commonWords only keeps
	// memory and build time manageable.
	// Skipped entirely when MAX_PHONETIC_DISTANCE == 0 (exact homophones only mode).
	if (MAX_PHONETIC_DISTANCE > 0) {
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
			if (!commonWords.has(w)) continue;
			for (const seq of looseSeqs.get(w)) {
				for (const v of deletesUpTo2(seq)) {
					if (!deleteIndex.has(v)) deleteIndex.set(v, new Set());
					deleteIndex.get(v).add(w);
				}
			}
		}

		for (const w of words) {
			if (!commonWords.has(w)) continue;
			const neighbors = new Set();
			for (const seq of looseSeqs.get(w)) {
				for (const v of deletesUpTo2(seq)) {
					const bucket = deleteIndex.get(v);
					if (bucket) for (const other of bucket) neighbors.add(other);
				}
			}
			for (const other of neighbors) {
				if (other === w) continue;
				if (!commonWords.has(other)) continue;
				// Compute the minimum phoneticDistance across all pronunciation-pair combos.
				let best = Infinity;
				for (const a of looseSeqs.get(w)) {
					for (const b of looseSeqs.get(other)) {
						const d = phoneticDistance(a, b);
						if (d < best) best = d;
					}
				}
				// True homophones (d == 0) are already covered by the loose-group loop
				// above. Add only sound-alikes here.
				if (best > 0 && best <= MAX_PHONETIC_DISTANCE) add(w, other, best);
			}
		}
	}

	// --- apply overrides ---
	// Forced words are added at distance 0 so they sort before sound-alikes.
	for (const [word, subs] of Object.entries(overrides.force || {})) {
		for (const s of subs) add(word, s, 0, true);
	}
	const blacklist = new Set(overrides.blacklist || []);

	// --- materialize: sort by distance asc then frequency desc, cap, blacklist ---
	const homophones = {};
	for (const [word, m] of candidateMap) {
		if (blacklist.has(word)) {
			homophones[word] = [];
			continue;
		}
		homophones[word] = [...m.entries()]
			.sort((a, b) => a[1] - b[1] || (freq.get(b[0]) || 0) - (freq.get(a[0]) || 0))
			.slice(0, MAX_PER_WORD)
			.map(([w]) => w);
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

if (process.argv[1] && process.argv[1].endsWith("build-dictionary.js")) {
	main().catch((err) => {
		console.error(err);
		process.exit(1);
	});
}
