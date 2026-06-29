# autoincorrect Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a client-side web app that corrects misspellings and then deliberately swaps words for homophones to produce maximally funny, mangled text.

**Architecture:** A pure, DOM-free engine runs a pipeline (`tokenize → normalize → lookup → score → pick → case → reassemble`, where normalize–case run per word token after tokenization) over homophone + vocabulary data generated at build time from CMUdict and a word-frequency corpus. A thin vanilla-JS UI fetches the data, calls the engine on input, and renders output with a chaos slider and reroll button.

**Tech Stack:** Vanilla JavaScript (ES modules), Vite (dev server + build), Vitest (tests), GitHub Pages (hosting). Build-time data from CMUdict and Norvig's `big.txt`.

## Global Constraints

- **Tabs for indentation**, never spaces (user global rule). All code files use tab indentation.
- **No runtime framework** — vanilla JS ES modules only. Build/dev/test dev-dependencies are allowed; nothing ships a UI framework to the client.
- **Engine is pure and total** — `src/engine/*` imports no DOM API and never throws on user input.
- **No raw data sources ship to the client** — only the processed `public/data/homophones.json` and `public/data/vocabulary.json`.
- **Substitutes are never single letters or pure numbers** — filtered out at build time.
- **Conventional Commits**, imperative subject, no AI attribution (user global rule).
- **Thorough docs + in-depth comments explaining _why_** are a first-class deliverable (per spec). Engine internals and the build script must carry reasoning comments.
- **Chaos tiers:** `0 Exact`, `1 Loose`, `2 Near`, `3 Unhinged`. `chaosLevel` is the inclusive maximum tier.
- **Fuzzy tiers (2/3) are frequency-gated** to the top `COMMON_WORD_LIMIT = 30000` words by frequency on both sides of a match (keeps the shipped JSON to low single-digit MB). Tiers 0/1 are never gated.
- **Candidate object shape (in generated JSON):** `{ "w": <string lowercase>, "t": <tier int> }`.
- **Vocabulary shape (in generated JSON):** `{ "<word lowercase>": <frequency int> }`.

---

## File Structure

| Path | Responsibility |
|------------------------------------|--------------------------------------------------------------|
| `package.json`                     | scripts, dev-deps (vite, vitest)                             |
| `vite.config.js`                   | `base` for Pages, build config                               |
| `index.html`                       | app shell, mounts UI                                         |
| `.gitignore`                       | node_modules, dist, .cache                                   |
| `scripts/fetch-data.js`            | download + cache CMUdict and big.txt                         |
| `scripts/parse-sources.js`         | parse raw sources → pronunciations map + frequency map       |
| `scripts/build-dictionary.js`      | tiers + filtering + overrides → homophones.json, vocabulary.json |
| `data/overrides.json`              | curated comedy picks + blacklist                             |
| `src/engine/hash.js`               | deterministic 32-bit string hash                             |
| `src/engine/tokenize.js`           | text ↔ token stream                                          |
| `src/engine/normalize.js`          | Norvig spell corrector                                       |
| `src/engine/lookup.js`             | tier-bounded candidate lookup                                |
| `src/engine/score.js`              | funniness score (spelling divergence)                        |
| `src/engine/pick.js`               | deterministic occurrence-indexed pick                        |
| `src/engine/case.js`               | reapply original capitalization                              |
| `src/engine/transform.js`          | orchestrate pipeline; public API                            |
| `src/engine/levenshtein.js`        | shared edit-distance helper                                  |
| `src/ui/main.js`                   | fetch data, wire events, debounce, render                    |
| `src/ui/render.js`                 | tokens → DOM spans + stats                                   |
| `src/ui/styles.css`                | layout + highlight styles                                    |
| `docs/architecture.md`             | system overview                                              |
| `docs/build-pipeline.md`           | how the data is generated                                    |
| `docs/decisions.md`                | Decisions & Reasoning (copied/expanded from spec)            |
| `.github/workflows/deploy.yml`     | build + deploy to GitHub Pages                               |

---

## Task 1: Project scaffold

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `src/ui/main.js`, `src/engine/sanity.test.js`

**Interfaces:**
- Produces: a working Vite project; `npm run dev`, `npm run build`, `npm test` all function.

- [ ] **Step 1: Create `package.json`**

```json
{
	"name": "autoincorrect",
	"version": "0.0.0",
	"private": true,
	"type": "module",
	"scripts": {
		"dev": "vite",
		"build": "vite build",
		"preview": "vite preview",
		"test": "vitest run",
		"test:watch": "vitest",
		"data:fetch": "node scripts/fetch-data.js",
		"data:build": "node scripts/build-dictionary.js"
	},
	"devDependencies": {
		"vite": "^5.4.0",
		"vitest": "^2.1.0"
	}
}
```

- [ ] **Step 2: Create `.gitignore`**

```
node_modules/
dist/
.cache/
```

- [ ] **Step 3: Create `vite.config.js`**

```js
import { defineConfig } from "vite";

// base must match the GitHub Pages sub-path (repo name) so asset URLs resolve
// when served from https://janscarton.github.io/autoincorrect/.
export default defineConfig({
	base: "/autoincorrect/",
	build: { outDir: "dist" },
});
```

- [ ] **Step 4: Create `index.html`**

```html
<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>autoincorrect</title>
	</head>
	<body>
		<div id="app"></div>
		<script type="module" src="/src/ui/main.js"></script>
	</body>
</html>
```

- [ ] **Step 5: Create a placeholder `src/ui/main.js`**

```js
// Wired fully in Task 11. Placeholder keeps the dev server booting.
document.querySelector("#app").textContent = "autoincorrect";
```

- [ ] **Step 6: Write a sanity test `src/engine/sanity.test.js`**

```js
import { describe, it, expect } from "vitest";

describe("toolchain", () => {
	it("runs vitest", () => {
		expect(1 + 1).toBe(2);
	});
});
```

- [ ] **Step 7: Install and verify**

Run: `npm install && npm test`
Expected: 1 test passes.

Run: `npm run dev` (then Ctrl-C)
Expected: Vite serves with no errors.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json vite.config.js index.html .gitignore src/
git commit -m "chore: scaffold vite + vitest project"
```

---

## Task 2: Shared helpers (hash + levenshtein)

**Files:**
- Create: `src/engine/hash.js`, `src/engine/levenshtein.js`
- Test: `src/engine/hash.test.js`, `src/engine/levenshtein.test.js`

**Interfaces:**
- Produces: `hash32(str: string) → number` (unsigned 32-bit); `levenshtein(a: string[]|string, b: string[]|string) → number`.

- [ ] **Step 1: Write `src/engine/hash.test.js`**

```js
import { describe, it, expect } from "vitest";
import { hash32 } from "./hash.js";

describe("hash32", () => {
	it("is deterministic", () => {
		expect(hash32("to#0#0")).toBe(hash32("to#0#0"));
	});
	it("differs for different inputs", () => {
		expect(hash32("to#0#0")).not.toBe(hash32("to#1#0"));
	});
	it("returns an unsigned 32-bit integer", () => {
		const h = hash32("anything");
		expect(Number.isInteger(h)).toBe(true);
		expect(h).toBeGreaterThanOrEqual(0);
		expect(h).toBeLessThanOrEqual(0xffffffff);
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/hash.test.js`
Expected: FAIL (cannot find `./hash.js`).

- [ ] **Step 3: Implement `src/engine/hash.js`**

```js
// FNV-1a 32-bit hash. We need a *stable, dependency-free* hash so the picker
// produces the same choice across reloads and machines for the same
// (word, occurrence, seed) — JS has no built-in for this. Math.imul does the
// 32-bit multiply FNV requires; `>>> 0` coerces to unsigned.
export function hash32(str) {
	let h = 0x811c9dc5; // FNV offset basis
	for (let i = 0; i < str.length; i++) {
		h ^= str.charCodeAt(i);
		h = Math.imul(h, 0x01000193); // FNV prime
	}
	return h >>> 0;
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/hash.test.js`
Expected: PASS.

- [ ] **Step 5: Write `src/engine/levenshtein.test.js`**

```js
import { describe, it, expect } from "vitest";
import { levenshtein } from "./levenshtein.js";

describe("levenshtein", () => {
	it("is zero for equal sequences", () => {
		expect(levenshtein("abc", "abc")).toBe(0);
	});
	it("counts single edits", () => {
		expect(levenshtein("cat", "cap")).toBe(1); // substitution
		expect(levenshtein("cat", "cats")).toBe(1); // insertion
		expect(levenshtein("cats", "cat")).toBe(1); // deletion
	});
	it("works on arrays (phoneme sequences)", () => {
		expect(levenshtein(["AH", "B"], ["AH", "P"])).toBe(1);
	});
});
```

- [ ] **Step 6: Run test, verify it fails**

Run: `npx vitest run src/engine/levenshtein.test.js`
Expected: FAIL.

- [ ] **Step 7: Implement `src/engine/levenshtein.js`**

```js
// Classic two-row dynamic-programming edit distance. Two rows instead of a
// full matrix keeps memory O(min length) — enough here since we only need the
// distance, not the alignment. Accepts strings or arrays so it can compare
// both spellings (score.js) and phoneme sequences (build-dictionary.js).
export function levenshtein(a, b) {
	const m = a.length;
	const n = b.length;
	if (m === 0) return n;
	if (n === 0) return m;

	let prev = new Array(n + 1);
	let curr = new Array(n + 1);
	for (let j = 0; j <= n; j++) prev[j] = j;

	for (let i = 1; i <= m; i++) {
		curr[0] = i;
		for (let j = 1; j <= n; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			curr[j] = Math.min(
				prev[j] + 1, // deletion
				curr[j - 1] + 1, // insertion
				prev[j - 1] + cost, // substitution
			);
		}
		[prev, curr] = [curr, prev];
	}
	return prev[n];
}
```

- [ ] **Step 8: Run test, verify it passes**

Run: `npx vitest run src/engine/levenshtein.test.js`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/engine/hash.js src/engine/hash.test.js src/engine/levenshtein.js src/engine/levenshtein.test.js
git commit -m "feat: add stable hash and levenshtein helpers"
```

---

## Task 3: Tokenizer

**Files:**
- Create: `src/engine/tokenize.js`
- Test: `src/engine/tokenize.test.js`

**Interfaces:**
- Produces:
  - `tokenize(text: string) → Token[]` where `Token = { type: "word" | "other", text: string }`.
  - `reassemble(tokens: Array<{ text?: string, out?: string }>) → string` — joins `out ?? text`.
- A "word" is a run of ASCII letters with optional internal straight apostrophes (`don't`, `rock'n'roll`). Everything else is an "other" token.

- [ ] **Step 1: Write `src/engine/tokenize.test.js`**

```js
import { describe, it, expect } from "vitest";
import { tokenize, reassemble } from "./tokenize.js";

describe("tokenize", () => {
	it("round-trips arbitrary text exactly", () => {
		const text = "I want to see  the whole team there!\nReally?";
		expect(reassemble(tokenize(text))).toBe(text);
	});
	it("separates words from non-words", () => {
		const tokens = tokenize("hi, there");
		expect(tokens).toEqual([
			{ type: "word", text: "hi" },
			{ type: "other", text: ", " },
			{ type: "word", text: "there" },
		]);
	});
	it("keeps internal apostrophes inside words", () => {
		const tokens = tokenize("don't");
		expect(tokens).toEqual([{ type: "word", text: "don't" }]);
	});
	it("handles empty string", () => {
		expect(tokenize("")).toEqual([]);
	});
	it("reassemble prefers out over text", () => {
		expect(reassemble([{ text: "a", out: "b" }, { text: "!" }])).toBe("b!");
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/tokenize.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/tokenize.js`**

```js
// A word is letters with optional *internal* apostrophes. The trailing
// (?:'[A-Za-z]+)* clause means a dangling apostrophe (end of quote) stays in
// the "other" bucket, so round-tripping is exact. We tokenize with a single
// global regex and emit each match as a word; gaps between matches become
// "other" tokens. Preserving every character verbatim is what lets the UI keep
// the input as the untouched source of truth.
const WORD_RE = /[A-Za-z]+(?:'[A-Za-z]+)*/g;

export function tokenize(text) {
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
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/tokenize.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/tokenize.js src/engine/tokenize.test.js
git commit -m "feat: add tokenizer with exact round-trip"
```

---

## Task 4: Normalizer (Norvig spell corrector)

**Files:**
- Create: `src/engine/normalize.js`
- Test: `src/engine/normalize.test.js`

**Interfaces:**
- Consumes: a `vocab` object — a plain map `{ [word]: frequency }` (lowercase keys). Membership is `word in vocab`; frequency is `vocab[word]`.
- Produces: `normalize(word: string, vocab) → { corrected: string, wasCorrected: boolean }`. Input is treated case-insensitively; `corrected` is lowercase.

- [ ] **Step 1: Write `src/engine/normalize.test.js`**

```js
import { describe, it, expect } from "vitest";
import { normalize } from "./normalize.js";

const vocab = { the: 100, tea: 5, see: 40, sea: 20, hole: 8, whole: 9 };

describe("normalize", () => {
	it("leaves a known word unchanged", () => {
		expect(normalize("see", vocab)).toEqual({ corrected: "see", wasCorrected: false });
	});
	it("lowercases before checking membership", () => {
		expect(normalize("The", vocab)).toEqual({ corrected: "the", wasCorrected: false });
	});
	it("corrects an edit-distance-1 typo to the most frequent real word", () => {
		// "teh" -> {the, tea} are both reachable; "the" wins on frequency.
		expect(normalize("teh", vocab)).toEqual({ corrected: "the", wasCorrected: true });
	});
	it("passes through when no real-word candidate exists", () => {
		expect(normalize("xqzptv", vocab)).toEqual({ corrected: "xqzptv", wasCorrected: false });
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/normalize.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/normalize.js`**

```js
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
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/normalize.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/normalize.js src/engine/normalize.test.js
git commit -m "feat: add norvig spell corrector"
```

---

## Task 5: Lookup

**Files:**
- Create: `src/engine/lookup.js`
- Test: `src/engine/lookup.test.js`

**Interfaces:**
- Consumes: `homophones` — a plain map `{ [word]: Array<{ w: string, t: number }> }` (lowercase keys), and `maxTier: number`.
- Produces: `lookup(word: string, maxTier: number, homophones) → Array<{ w: string, t: number }>` — entries with `t <= maxTier`, never including `word` itself. Input lowercased before lookup. Unknown word → `[]`.

- [ ] **Step 1: Write `src/engine/lookup.test.js`**

```js
import { describe, it, expect } from "vitest";
import { lookup } from "./lookup.js";

const homophones = {
	to: [
		{ w: "too", t: 0 },
		{ w: "two", t: 0 },
		{ w: "true", t: 3 },
	],
};

describe("lookup", () => {
	it("returns only candidates at or below maxTier", () => {
		expect(lookup("to", 0, homophones)).toEqual([
			{ w: "too", t: 0 },
			{ w: "two", t: 0 },
		]);
	});
	it("includes higher tiers as maxTier rises", () => {
		expect(lookup("to", 3, homophones)).toHaveLength(3);
	});
	it("lowercases the query", () => {
		expect(lookup("TO", 0, homophones)).toHaveLength(2);
	});
	it("returns [] for an unknown word", () => {
		expect(lookup("zzz", 3, homophones)).toEqual([]);
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/lookup.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/lookup.js`**

```js
// Pull the candidate list for a word and clamp it to the current chaos tier.
// The generated data already excludes the word itself and any single-letter or
// numeric candidates (that filtering happens once, at build time, so the
// runtime path stays a cheap map read + filter on every keystroke).
export function lookup(word, maxTier, homophones) {
	const entries = homophones[word.toLowerCase()];
	if (!entries) return [];
	return entries.filter((c) => c.t <= maxTier);
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/lookup.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/lookup.js src/engine/lookup.test.js
git commit -m "feat: add tier-bounded homophone lookup"
```

---

## Task 6: Score (funniness v1)

**Files:**
- Create: `src/engine/score.js`
- Test: `src/engine/score.test.js`

**Interfaces:**
- Consumes: `levenshtein` from Task 2.
- Produces: `score(original: string, candidate: string) → number` in `[0, 1]` — normalized spelling divergence (higher = more visually different = funnier).

- [ ] **Step 1: Write `src/engine/score.test.js`**

```js
import { describe, it, expect } from "vitest";
import { score } from "./score.js";

describe("score", () => {
	it("rates a more divergent spelling higher", () => {
		// "aural"->"oral" diverges more than "to"->"too".
		expect(score("aural", "oral")).toBeGreaterThan(score("to", "too"));
	});
	it("returns a value within [0,1]", () => {
		const s = score("see", "sea");
		expect(s).toBeGreaterThanOrEqual(0);
		expect(s).toBeLessThanOrEqual(1);
	});
	it("is case-insensitive", () => {
		expect(score("See", "SEA")).toBe(score("see", "sea"));
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/score.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/score.js`**

```js
import { levenshtein } from "./levenshtein.js";

// v1 funniness = how visually different the swap looks from the original,
// normalized by the longer word so length doesn't dominate. Rationale: a swap
// that *looks* the same ("to"->"too") barely reads as a mistake, while
// "aural"->"oral" is instantly funny. The picker only needs a rough ranking
// (it samples the top-N), so a single signal is enough for v1. A
// frequency/absurdity signal is deferred until this proves too weak — see
// docs/decisions.md.
export function score(original, candidate) {
	const a = original.toLowerCase();
	const b = candidate.toLowerCase();
	const longest = Math.max(a.length, b.length);
	if (longest === 0) return 0;
	return levenshtein(a, b) / longest;
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/score.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/score.js src/engine/score.test.js
git commit -m "feat: add funniness score (spelling divergence)"
```

---

## Task 7: Pick (deterministic, occurrence-indexed)

**Files:**
- Create: `src/engine/pick.js`
- Test: `src/engine/pick.test.js`

**Interfaces:**
- Consumes: `hash32` (Task 2), `score` (Task 6).
- Produces: `pick({ word, candidates, occurrenceIndex, rerollSeed, topN }) → string | null`.
  - `candidates`: `Array<{ w: string, t: number }>`.
  - Ranks candidates by `score(word, c.w)` descending, takes the top `topN` (default 5), then selects one deterministically via `hash32(\`${word}#${occurrenceIndex}#${rerollSeed}\`)`.
  - Returns `null` when `candidates` is empty.

- [ ] **Step 1: Write `src/engine/pick.test.js`**

```js
import { describe, it, expect } from "vitest";
import { pick } from "./pick.js";

const candidates = [
	{ w: "too", t: 0 },
	{ w: "two", t: 0 },
];

describe("pick", () => {
	it("returns null when there are no candidates", () => {
		expect(pick({ word: "to", candidates: [], occurrenceIndex: 0, rerollSeed: 0, topN: 5 })).toBeNull();
	});
	it("is deterministic for the same inputs", () => {
		const a = pick({ word: "to", candidates, occurrenceIndex: 0, rerollSeed: 0, topN: 5 });
		const b = pick({ word: "to", candidates, occurrenceIndex: 0, rerollSeed: 0, topN: 5 });
		expect(a).toBe(b);
	});
	it("can differ across occurrences of the same word", () => {
		const picks = new Set();
		for (let i = 0; i < 8; i++) {
			picks.add(pick({ word: "to", candidates, occurrenceIndex: i, rerollSeed: 0, topN: 5 }));
		}
		expect(picks.size).toBeGreaterThan(1);
	});
	it("always returns one of the candidate words", () => {
		const p = pick({ word: "to", candidates, occurrenceIndex: 3, rerollSeed: 7, topN: 5 });
		expect(["too", "two"]).toContain(p);
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/pick.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/pick.js`**

```js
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
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/pick.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/pick.js src/engine/pick.test.js
git commit -m "feat: add deterministic occurrence-indexed picker"
```

---

## Task 8: Case

**Files:**
- Create: `src/engine/case.js`
- Test: `src/engine/case.test.js`

**Interfaces:**
- Produces: `applyCase(original: string, substitute: string) → string`. `substitute` arrives lowercase. Rules: ALL-CAPS original → substitute upper; Capitalized original → substitute capitalized; otherwise substitute unchanged.

- [ ] **Step 1: Write `src/engine/case.test.js`**

```js
import { describe, it, expect } from "vitest";
import { applyCase } from "./case.js";

describe("applyCase", () => {
	it("preserves all-caps", () => {
		expect(applyCase("THERE", "their")).toBe("THEIR");
	});
	it("preserves leading capital", () => {
		expect(applyCase("Whole", "hole")).toBe("Hole");
	});
	it("leaves lowercase lowercase", () => {
		expect(applyCase("whole", "hole")).toBe("hole");
	});
	it("treats single uppercase letter as capitalized", () => {
		expect(applyCase("I", "eye")).toBe("Eye");
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/case.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/case.js`**

```js
// Reapply the original word's "shape" to the substitute so casing survives the
// swap (THERE->THEIR, Whole->Hole). We only handle the three cases that occur
// in real prose; anything else falls through as lowercase, which is fine since
// substitutes are stored lowercase. Checking all-caps before capitalized
// matters because a single letter like "I" is both — we want "Eye", not "EYE",
// so the capitalized branch must win for length-1 words.
export function applyCase(original, substitute) {
	const isAllCaps = original.length > 1 && original === original.toUpperCase();
	if (isAllCaps) return substitute.toUpperCase();

	const isCapitalized = original[0] === original[0].toUpperCase();
	if (isCapitalized) return substitute[0].toUpperCase() + substitute.slice(1);

	return substitute;
}
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/case.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/case.js src/engine/case.test.js
git commit -m "feat: add capitalization-preserving case stage"
```

---

## Task 9: Transform (pipeline orchestration + public API)

**Files:**
- Create: `src/engine/transform.js`
- Test: `src/engine/transform.test.js`

**Interfaces:**
- Consumes: `tokenize`, `normalize`, `lookup`, `pick`, `applyCase`.
- Produces: `transform(text, options) → { tokens: OutToken[], stats }`.
  - `options`: `{ chaosLevel: number, rerollSeed?: number, data: { homophones, vocab }, topN?: number }`. `rerollSeed` defaults to `0`, `topN` to `5`.
  - `OutToken` for words: `{ type: "word", text, original, corrected, substitute, tier, changed }` where `text` is the final output string (substitute with case applied, or the original if unchanged). `out` is set to `text` so `reassemble` works.
  - `OutToken` for non-words: `{ type: "other", text }`.
  - `stats`: `{ words, incorrected, typosFixed }`.

- [ ] **Step 1: Write `src/engine/transform.test.js`**

```js
import { describe, it, expect } from "vitest";
import { transform } from "./transform.js";
import { reassemble } from "./tokenize.js";

const data = {
	vocab: { i: 50, to: 90, see: 40, the: 100, whole: 9, team: 7, there: 80, want: 30 },
	homophones: {
		i: [{ w: "eye", t: 0 }],
		to: [{ w: "too", t: 0 }, { w: "two", t: 0 }],
		see: [{ w: "sea", t: 0 }],
		whole: [{ w: "hole", t: 0 }],
		there: [{ w: "their", t: 0 }, { w: "they're", t: 0 }],
	},
};

describe("transform", () => {
	it("incorrects known homophones and preserves untouched text exactly", () => {
		const { tokens } = transform("I want to see the whole team there", {
			chaosLevel: 0,
			rerollSeed: 1,
			data,
		});
		const output = reassemble(tokens);
		// Spacing and non-homophone words ("want", "team") survive verbatim.
		expect(output).toMatch(/^Eye want (too|two) sea the hole team (their|they're)$/);
	});
	it("reports stats", () => {
		const { stats } = transform("teh whole", {
			chaosLevel: 0,
			data: { vocab: { the: 100, whole: 9 }, homophones: { hole: [], whole: [{ w: "hole", t: 0 }] } },
		});
		expect(stats.words).toBe(2);
		expect(stats.typosFixed).toBe(1); // "teh" -> "the"
	});
	it("leaves words with no candidates unchanged", () => {
		const { tokens } = transform("team", { chaosLevel: 3, data });
		expect(tokens[0].changed).toBe(false);
		expect(tokens[0].text).toBe("team");
	});
	it("never throws on empty input", () => {
		expect(transform("", { chaosLevel: 0, data }).tokens).toEqual([]);
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run src/engine/transform.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/transform.js`**

```js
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
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run src/engine/transform.test.js`
Expected: PASS.

- [ ] **Step 5: Run the whole engine suite**

Run: `npx vitest run src/engine`
Expected: all engine tests PASS.

- [ ] **Step 6: Commit**

```bash
git add src/engine/transform.js src/engine/transform.test.js
git commit -m "feat: add transform pipeline orchestration"
```

---

## Task 10: Data fetch + parse

**Files:**
- Create: `scripts/fetch-data.js`, `scripts/parse-sources.js`
- Test: `scripts/parse-sources.test.js`

**Interfaces:**
- `scripts/fetch-data.js` (run via `npm run data:fetch`): downloads to `.cache/` if absent:
  - CMUdict → `.cache/cmudict.dict` from `https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict`
  - Frequency corpus → `.cache/big.txt` from `https://norvig.com/big.txt`
- `scripts/parse-sources.js` exports:
  - `parseCmudict(text: string) → Map<string, string[][]>` — word → array of pronunciations, each a phoneme array. Lowercase words; strips the `(2)` variant suffix; ignores comment lines starting with `;;;` and punctuation-only entries.
  - `parseFrequencies(text: string) → Map<string, number>` — lowercase word → count, by tokenizing on `[a-z]+`.

- [ ] **Step 1: Write `scripts/parse-sources.test.js`**

```js
import { describe, it, expect } from "vitest";
import { parseCmudict, parseFrequencies } from "./parse-sources.js";

describe("parseCmudict", () => {
	it("parses words into phoneme arrays and lowercases", () => {
		const map = parseCmudict("ABANDON AH0 B AE1 N D AH0 N\n");
		expect(map.get("abandon")).toEqual([["AH0", "B", "AE1", "N", "D", "AH0", "N"]]);
	});
	it("collapses (2) variants into multiple pronunciations of one word", () => {
		const map = parseCmudict("READ R IY1 D\nREAD(2) R EH1 D\n");
		expect(map.get("read")).toEqual([["R", "IY1", "D"], ["R", "EH1", "D"]]);
	});
	it("ignores comment lines", () => {
		const map = parseCmudict(";;; comment\nA AH0\n");
		expect(map.has("a")).toBe(true);
		expect(map.size).toBe(1);
	});
});

describe("parseFrequencies", () => {
	it("counts lowercased word occurrences", () => {
		const freq = parseFrequencies("The the THE cat.");
		expect(freq.get("the")).toBe(3);
		expect(freq.get("cat")).toBe(1);
	});
});
```

- [ ] **Step 2: Run test, verify it fails**

Run: `npx vitest run scripts/parse-sources.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement `scripts/parse-sources.js`**

```js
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
```

- [ ] **Step 4: Run test, verify it passes**

Run: `npx vitest run scripts/parse-sources.test.js`
Expected: PASS.

- [ ] **Step 5: Implement `scripts/fetch-data.js`**

```js
// Downloads the raw corpora into .cache/ (gitignored) once, so repeated builds
// are offline and fast. We cache rather than commit the raw files because they
// are large and we only ever ship the *processed* JSON. Uses global fetch
// (Node 18+).
import { mkdir, writeFile, access } from "node:fs/promises";
import { join } from "node:path";

const SOURCES = [
	{
		name: "cmudict.dict",
		url: "https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict",
	},
	{ name: "big.txt", url: "https://norvig.com/big.txt" },
];

const CACHE_DIR = ".cache";

async function exists(path) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

async function main() {
	await mkdir(CACHE_DIR, { recursive: true });
	for (const { name, url } of SOURCES) {
		const dest = join(CACHE_DIR, name);
		if (await exists(dest)) {
			console.log(`cached: ${name}`);
			continue;
		}
		console.log(`fetching: ${url}`);
		const res = await fetch(url);
		if (!res.ok) throw new Error(`failed to fetch ${url}: ${res.status}`);
		await writeFile(dest, await res.text(), "utf8");
		console.log(`saved: ${dest}`);
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
```

- [ ] **Step 6: Verify fetch works (requires network)**

Run: `npm run data:fetch`
Expected: `.cache/cmudict.dict` and `.cache/big.txt` exist. (If offline, note it and proceed — Task 11 is independent of having real data.)

- [ ] **Step 7: Commit**

```bash
git add scripts/fetch-data.js scripts/parse-sources.js scripts/parse-sources.test.js
git commit -m "feat: add data fetch and source parsers"
```

---

## Task 11: Build dictionary (tiers + filtering + overrides)

**Files:**
- Create: `scripts/build-dictionary.js`, `data/overrides.json`
- Test: `scripts/build-dictionary.test.js`
- Output (generated, committed): `public/data/homophones.json`, `public/data/vocabulary.json`

**Interfaces:**
- Consumes: `parseCmudict`, `parseFrequencies` (Task 10); `levenshtein` (Task 2).
- Produces exported pure function for testing:
  - `buildHomophones(pronunciations: Map<string,string[][]>, freq: Map<string,number>, overrides) → { homophones, vocabulary }`
    - `homophones`: `{ [word]: Array<{ w, t }> }`, candidates sorted by tier asc, each word excluded from its own list, **single-letter and pure-number candidates removed**, deduped to the lowest tier, capped at `MAX_PER_WORD = 24` (keeping the most frequent candidates for tiers 2–3).
    - **Fuzzy tiers (2/3) are frequency-gated**: a near-homophone candidate is only generated when BOTH the source word and the candidate are among the `COMMON_WORD_LIMIT = 30000` most frequent words (frequency `> 0`). This keeps the JSON small (~43 MB → low single-digit MB) and the swaps recognizable. Tiers 0/1 (true homophones) are NOT gated — every word keeps its real homophones.
    - `vocabulary`: `{ [word]: freq }` for every CMUdict word (freq `0` if absent from the corpus) — this is the corrector's known-word list.
  - `overrides` shape: `{ "force": { "<word>": ["<sub>", ...] }, "blacklist": ["<word>", ...] }`. Forced subs are added at tier `0`; blacklisted words get an empty candidate list.

**Tier rules:**
- Tier 0 (Exact): identical full phoneme sequence (stress kept).
- Tier 1 (Loose): identical phoneme sequence with stress digits stripped.
- Tier 2 (Near): loose-sequence edit distance `=== 1` — **only between common words** (both source and candidate in the top `COMMON_WORD_LIMIT` by frequency).
- Tier 3 (Unhinged): loose-sequence edit distance `=== 2` — **only between common words** (same gate as Tier 2).

- [ ] **Step 1: Create `data/overrides.json`**

```json
{
	"force": {},
	"blacklist": []
}
```

- [ ] **Step 2: Write `scripts/build-dictionary.test.js`**

```js
import { describe, it, expect } from "vitest";
import { buildHomophones } from "./build-dictionary.js";

const pron = new Map([
	["see", [["S", "IY1"]]],
	["sea", [["S", "IY1"]]],
	["c", [["S", "IY1"]]], // single letter -> must be filtered as a candidate
	["pin", [["P", "IH1", "N"]]],
	["pen", [["P", "EH1", "N"]]], // near (one phoneme differs) -> tier 2 vs pin
	["pun", [["P", "AH1", "N"]]], // near to pin/pen, but freq 0 -> NOT common -> no fuzzy
]);
// pin/pen are common (freq > 0). pun has freq 0, so it is NOT in commonWords and
// must receive no fuzzy (tier 2/3) candidates, even though it is phonetically near.
const freq = new Map([["see", 40], ["sea", 20], ["pin", 5], ["pen", 6]]);

describe("buildHomophones", () => {
	it("groups exact homophones at tier 0 and excludes the word itself", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.see).toContainEqual({ w: "sea", t: 0 });
		expect(homophones.see.find((c) => c.w === "see")).toBeUndefined();
	});
	it("filters single-letter candidates", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.see.find((c) => c.w === "c")).toBeUndefined();
	});
	it("assigns near-homophones to tier 2", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(homophones.pin).toContainEqual({ w: "pen", t: 2 });
	});
	it("does not give fuzzy (tier 2/3) candidates to an uncommon (freq 0) word", () => {
		const { homophones } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		// "pun" is phonetically near pin/pen but has freq 0, so the gate excludes it.
		const punCands = homophones.pun || [];
		expect(punCands.every((c) => c.t < 2)).toBe(true);
		// And it must not appear as a fuzzy candidate of a common word either.
		expect(homophones.pin.find((c) => c.w === "pun")).toBeUndefined();
	});
	it("includes every word in vocabulary with a frequency", () => {
		const { vocabulary } = buildHomophones(pron, freq, { force: {}, blacklist: [] });
		expect(vocabulary.see).toBe(40);
		expect(vocabulary.pin).toBe(5);
		expect("c" in vocabulary).toBe(true); // still a known word for the corrector
	});
	it("honors blacklist and forced overrides", () => {
		const { homophones } = buildHomophones(pron, freq, {
			force: { pin: ["needle"] },
			blacklist: ["see"],
		});
		expect(homophones.see).toEqual([]);
		expect(homophones.pin).toContainEqual({ w: "needle", t: 0 });
	});
});
```

- [ ] **Step 3: Run test, verify it fails**

Run: `npx vitest run scripts/build-dictionary.test.js`
Expected: FAIL.

- [ ] **Step 4: Implement `scripts/build-dictionary.js`**

```js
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

// Fuzzy tiers (2/3) are generated ONLY between the most frequent words. Without
// this gate, edit-distance-2 in phoneme space matches almost every word in
// CMUdict and the output JSON balloons to ~43 MB — too heavy for the browser to
// fetch and JSON.parse. Restricting both sides of a near-match to common words
// keeps the file small AND makes the chaos funnier: swaps land on words a reader
// recognizes instead of obscure dictionary entries. Tiers 0/1 (true homophones)
// are NOT gated — those groups are tiny, so every word keeps its real
// homophones. See docs/decisions.md.
const COMMON_WORD_LIMIT = 30000;

const stripStress = (phonemes) => phonemes.map((p) => p.replace(/\d/g, ""));
const isBadCandidate = (word) => word.length === 1 || /^\d+$/.test(word);

export function buildHomophones(pronunciations, freq, overrides) {
	const words = [...pronunciations.keys()];

	// --- vocabulary: every known word with a frequency (0 if unseen) ---
	const vocabulary = {};
	for (const w of words) vocabulary[w] = freq.get(w) || 0;

	// --- common-word set: top N by frequency, used to gate fuzzy tiers 2/3.
	// Deterministic tie-break (frequency desc, then word asc) so the build is
	// reproducible. Words unseen in the corpus (freq 0) are never "common".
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
	// avoids the O(n^2) all-pairs comparison. Restricted to commonWords on BOTH
	// sides: the index only holds common words (so every neighbor is common too)
	// and we only iterate common words as sources. This is the size gate.
	const deleteIndex = new Map(); // variant string -> Set(common words)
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
	for (const w of commonWords) {
		for (const seq of looseSeqs.get(w)) {
			for (const v of deletesUpTo2(seq)) {
				if (!deleteIndex.has(v)) deleteIndex.set(v, new Set());
				deleteIndex.get(v).add(w);
			}
		}
	}
	for (const w of commonWords) {
		const neighbors = new Set();
		for (const seq of looseSeqs.get(w)) {
			for (const v of deletesUpTo2(seq)) {
				for (const other of deleteIndex.get(v)) neighbors.add(other);
			}
		}
		for (const other of neighbors) {
			if (other === w) continue;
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
```

- [ ] **Step 5: Run test, verify it passes**

Run: `npx vitest run scripts/build-dictionary.test.js`
Expected: PASS.

- [ ] **Step 6: Generate the real data (requires Task 10 fetch to have run)**

Run: `npm run data:build`
Expected: writes `public/data/homophones.json` + `public/data/vocabulary.json`; prints word counts. **Report the byte size of `homophones.json`** — with the fuzzy-tier frequency gate (`COMMON_WORD_LIMIT = 30000`) it should be low single-digit MB, not tens of MB. If it exceeds ~8 MB, lower `COMMON_WORD_LIMIT` (e.g. to 20000) and rebuild; report the final value used. Spot-check: `"to"` lists `"too"`/`"two"`; `"see"` lists `"sea"`; no single-letter candidates; a common word (e.g. `"pin"`/`"pen"`) has at least one tier-2 candidate (confirms fuzzy tiers still work after gating).

- [ ] **Step 7: Commit (including generated data)**

```bash
git add scripts/build-dictionary.js scripts/build-dictionary.test.js data/overrides.json public/data/homophones.json public/data/vocabulary.json
git commit -m "feat: build homophone + vocabulary data from corpora"
```

---

## Task 12: UI render module

**Files:**
- Create: `src/ui/render.js`
- Test: `src/ui/render.test.js` (uses Vitest's jsdom-free DOM via document created in test — see note)

**Interfaces:**
- Consumes: engine `OutToken[]` and `stats` from `transform`.
- Produces:
  - `renderTokens(tokens) → DocumentFragment` — words that `changed` become `<span class="swap" data-original=... data-corrected=... title=...>text</span>`; unchanged content becomes text nodes.
  - `formatStats(stats) → string` — e.g. `"37 words · 21 incorrected · 4 typos fixed"`.

**Note:** add `jsdom` as a dev dependency and set Vitest environment so `document` exists in tests.

- [ ] **Step 1: Add jsdom + configure Vitest environment**

Run: `npm install -D jsdom`

Create `vitest.config.js`:

```js
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// jsdom only for UI tests; engine tests don't need it but it's harmless.
		environment: "jsdom",
	},
});
```

- [ ] **Step 2: Write `src/ui/render.test.js`**

```js
import { describe, it, expect } from "vitest";
import { renderTokens, formatStats } from "./render.js";

describe("renderTokens", () => {
	it("wraps changed words in a swap span carrying history", () => {
		const frag = renderTokens([
			{ type: "word", text: "Hole", changed: true, original: "whole", corrected: "whole", substitute: "hole" },
			{ type: "other", text: " " },
			{ type: "word", text: "team", changed: false },
		]);
		const host = document.createElement("div");
		host.appendChild(frag);
		const span = host.querySelector(".swap");
		expect(span.textContent).toBe("Hole");
		expect(span.dataset.original).toBe("whole");
		expect(host.textContent).toBe("Hole team");
	});
});

describe("formatStats", () => {
	it("formats counts", () => {
		expect(formatStats({ words: 37, incorrected: 21, typosFixed: 4 })).toBe(
			"37 words · 21 incorrected · 4 typos fixed",
		);
	});
});
```

- [ ] **Step 3: Run test, verify it fails**

Run: `npx vitest run src/ui/render.test.js`
Expected: FAIL.

- [ ] **Step 4: Implement `src/ui/render.js`**

```js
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

export function formatStats(stats) {
	return `${stats.words} words · ${stats.incorrected} incorrected · ${stats.typosFixed} typos fixed`;
}
```

- [ ] **Step 5: Run test, verify it passes**

Run: `npx vitest run src/ui/render.test.js`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add vitest.config.js package.json package-lock.json src/ui/render.js src/ui/render.test.js
git commit -m "feat: add UI render module with jsdom tests"
```

---

## Task 13: UI shell (wire it all together)

**Files:**
- Modify: `src/ui/main.js`
- Create: `src/ui/styles.css`
- Modify: `index.html` (already loads main.js)

**Interfaces:**
- Consumes: `transform` (Task 9), `renderTokens` + `formatStats` (Task 12), fetched `public/data/*.json`.
- Produces: a working interactive page. No automated test for this glue task; verification is manual via the dev server.

- [ ] **Step 1: Implement `src/ui/styles.css`**

```css
/* Minimal structural styles only; the polished visual pass comes later via the
   frontend-design skill. Tabs for indentation per project rules. */
:root {
	font-family: system-ui, sans-serif;
	line-height: 1.5;
}

#app {
	max-width: 50rem;
	margin: 2rem auto;
	padding: 0 1rem;
}

.panels {
	display: grid;
	gap: 1rem;
}

textarea {
	width: 100%;
	min-height: 8rem;
	font: inherit;
	padding: 0.5rem;
}

.output {
	min-height: 8rem;
	padding: 0.5rem;
	border: 1px solid #ccc;
	white-space: pre-wrap;
}

.swap {
	background: #ffe9a8;
	border-radius: 0.15em;
}

.controls {
	display: flex;
	align-items: center;
	gap: 1rem;
	flex-wrap: wrap;
}
```

- [ ] **Step 2: Implement `src/ui/main.js`**

```js
import { transform } from "../engine/transform.js";
import { renderTokens, formatStats } from "./render.js";
import "./styles.css";

// Vite serves files in public/ at the app base, so this resolves to
// /autoincorrect/data/... in production and /data/... in dev.
const DATA_BASE = `${import.meta.env.BASE_URL}data`;

const TIER_LABELS = ["Exact", "Loose", "Near", "Unhinged"];

const EXAMPLE = "I want to see the whole team there.";

function debounce(fn, ms) {
	let id;
	return (...args) => {
		clearTimeout(id);
		id = setTimeout(() => fn(...args), ms);
	};
}

async function loadData() {
	const [homophones, vocab] = await Promise.all([
		fetch(`${DATA_BASE}/homophones.json`).then((r) => r.json()),
		fetch(`${DATA_BASE}/vocabulary.json`).then((r) => r.json()),
	]);
	return { homophones, vocab };
}

function buildUI(root) {
	root.innerHTML = `
		<h1>autoincorrect</h1>
		<div class="controls">
			<label>Chaos: <input id="chaos" type="range" min="0" max="3" step="1" value="3" /></label>
			<span id="tier"></span>
			<button id="reroll" type="button">🎲 Reroll</button>
			<button id="copy" type="button">Copy chaos</button>
			<button id="copyOriginal" type="button">Copy original</button>
		</div>
		<div class="panels">
			<textarea id="input" placeholder="${EXAMPLE}"></textarea>
			<div id="output" class="output" aria-live="polite"></div>
		</div>
		<p id="stats"></p>
	`;
	return {
		input: root.querySelector("#input"),
		output: root.querySelector("#output"),
		chaos: root.querySelector("#chaos"),
		tier: root.querySelector("#tier"),
		reroll: root.querySelector("#reroll"),
		copy: root.querySelector("#copy"),
		copyOriginal: root.querySelector("#copyOriginal"),
		stats: root.querySelector("#stats"),
	};
}

async function main() {
	const root = document.querySelector("#app");
	const el = buildUI(root);

	let data;
	try {
		data = await loadData();
	} catch (err) {
		el.output.textContent = "Couldn't load the dictionary. The original text still works above.";
		console.error(err);
		// Still let the input echo so the page degrades gracefully.
		el.input.addEventListener("input", () => {
			el.output.textContent = el.input.value;
		});
		return;
	}

	let rerollSeed = 0;

	function run() {
		const text = el.input.value;
		const chaosLevel = Number(el.chaos.value);
		el.tier.textContent = TIER_LABELS[chaosLevel];
		const { tokens, stats } = transform(text, { chaosLevel, rerollSeed, data });
		el.output.replaceChildren(renderTokens(tokens));
		el.stats.textContent = formatStats(stats);
	}

	const debouncedRun = debounce(run, 120);
	el.input.addEventListener("input", debouncedRun);
	el.chaos.addEventListener("input", run);
	el.reroll.addEventListener("click", () => {
		rerollSeed++;
		run();
	});
	el.copy.addEventListener("click", () => navigator.clipboard.writeText(el.output.textContent));
	el.copyOriginal.addEventListener("click", () => navigator.clipboard.writeText(el.input.value));

	el.tier.textContent = TIER_LABELS[Number(el.chaos.value)];
	run();
}

main();
```

- [ ] **Step 3: Manual verification**

Run: `npm run dev`
Then in the browser:
- Type "I want to see the whole team there." → output shows homophone swaps, highlighted.
- Drag the chaos slider from Exact→Unhinged → more words swap; label updates.
- Click Reroll → swaps change.
- Type a typo like "teh" → it gets fixed then incorrected; stats show a typo fixed.
- Hover a highlighted word → tooltip shows the history chain.

Expected: all behaviors work; no console errors.

- [ ] **Step 4: Commit**

```bash
git add src/ui/main.js src/ui/styles.css
git commit -m "feat: wire interactive UI with chaos slider and reroll"
```

---

## Task 14: Documentation

**Files:**
- Create: `docs/architecture.md`, `docs/build-pipeline.md`, `docs/decisions.md`
- Modify: `README.md`

**Interfaces:**
- No code. Deliverable is the doc set required by the spec.

- [ ] **Step 1: Write `docs/decisions.md`** — copy the "Decisions & Reasoning" section from `docs/superpowers/specs/2026-06-28-autoincorrect-design.md` and expand each with the trade-off as implemented (CMUdict+overrides, chaos slider, occurrence-indexed picker, no letters/numbers, hand-rolled Norvig, v1 scorer, vanilla+Vite, plus the build-time `MAX_PER_WORD` cap and the SymSpell delete-index choice for tiers 2/3). Include the **frequency-gating of fuzzy tiers** decision: ungated, edit-distance-2 phoneme matching produced a 43 MB JSON (too heavy for the browser to fetch/parse); gating tiers 2/3 to the top `COMMON_WORD_LIMIT` words by frequency cut it to low single-digit MB and made swaps funnier (recognizable words), while tiers 0/1 stay ungated so every word keeps its true homophones. The app stays 100% client-side; because gating shrank the JSON, it is now small enough to deliver compressed from either GitHub Pages (auto gzip) or a self-hosted nginx vhost (`brotli_static`) — the deploy target is decided at Task 15.

- [ ] **Step 2: Write `docs/architecture.md`** — the two layers + build pipeline, the engine pipeline order with one paragraph per stage, the data-as-source-of-truth principle, and a pointer to each `src/engine/*` file.

- [ ] **Step 3: Write `docs/build-pipeline.md`** — how to regenerate data: `npm run data:fetch` then `npm run data:build`; the source URLs; what each output file contains and its shape; the tier definitions table; how to add a forced/blacklisted override in `data/overrides.json`.

- [ ] **Step 4: Expand `README.md`** — what it is, live demo URL (`https://janscarton.github.io/autoincorrect/`), quick start (`npm install`, `npm run data:fetch`, `npm run data:build`, `npm run dev`), and links into `docs/`.

- [ ] **Step 5: Commit**

```bash
git add docs/architecture.md docs/build-pipeline.md docs/decisions.md README.md
git commit -m "docs: add architecture, build-pipeline, and decisions docs"
```

---

## Task 15: Deploy to GitHub Pages

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- No code. Deliverable is a working Pages deployment from `main`.

- [ ] **Step 1: Create `.github/workflows/deploy.yml`**

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      # Generated data is committed, so the build needs no network for data.
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 2: Verify build output locally**

Run: `npm run build && npm run preview`
Expected: `dist/` builds; preview serves the working app (data loads from `dist/data/`).

- [ ] **Step 3: Commit and push**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: deploy to github pages on push to main"
git push
```

- [ ] **Step 4: Enable Pages**

In the GitHub repo: Settings → Pages → Build and deployment → Source = "GitHub Actions". Then confirm the Actions run succeeds and `https://janscarton.github.io/autoincorrect/` loads.

---

## Self-Review

**Spec coverage:**
- Client-side web app, Vite, vanilla JS → Tasks 1, 13.
- Chaos slider exact→unhinged → Tasks 5, 11 (tiers), 13 (slider).
- Spell-fix before incorrecting → Tasks 4, 9.
- Funniest-wrong, varied across occurrences → Tasks 6, 7.
- CMUdict + overrides hybrid → Tasks 10, 11.
- No single-letter/number substitutes → Task 11.
- Hand-rolled Norvig → Task 4.
- Deterministic occurrence-indexed picker → Task 7.
- Input as untouched source of truth + token history → Tasks 9 (history), 13 (separate panels).
- Tooltips/highlighting/stats → Tasks 12, 13.
- Engine pure & total, graceful dictionary-load failure → Tasks 9, 13.
- Testing per stage (TDD) → Tasks 2–12.
- Thorough docs + comments → comments throughout; Task 14 doc set.
- GitHub Pages deploy → Task 15.

**Placeholder scan:** No TBD/TODO; every code step shows complete code; no "similar to Task N" stubs.

**Type consistency:** Candidate shape `{ w, t }` used consistently (lookup, pick, transform, build). `vocab` is `{ word: freq }` everywhere (normalize, transform, build). `transform` options `{ chaosLevel, rerollSeed, data: { homophones, vocab }, topN }` match between Task 9 definition and Task 13 call. `OutToken` fields (`original`, `corrected`, `substitute`, `changed`, `tier`, `out`, `text`) consistent between Task 9 (producer) and Task 12 (consumer).
