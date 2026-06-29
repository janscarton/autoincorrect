# Architecture

autoincorrect has two runtime layers — the pure engine and the UI — plus a one-time build pipeline that generates the data both layers consume.

## Two-layer design

**Engine** (`src/engine/`) is pure JavaScript with no DOM dependency. It runs the full transformation pipeline and exposes a single public function:

```js
transform(text, { rerollSeed, data, topN }) → { tokens, stats }
```

Each output token carries its complete history (`original → corrected → substitute`) and whether the word changed. The engine never throws on any user input.

**UI** (`src/ui/`) fetches the data files on startup, wires events to the input textarea, and calls the engine on each input change (debounced). It renders output as inline spans and owns the reroll button, copy buttons, and stats line. It knows nothing about phonetics or phoneme data.

**Build pipeline** (`scripts/`) runs once — or whenever the source data changes — to generate the JSON files the UI fetches at runtime. The raw CMUdict and frequency corpus never reach the browser; only the processed output does.

## Engine pipeline

The six stages run in this order: `tokenize → normalize → lookup → pick → case → reassemble`. Normalize through case run per word token during a single pass over the token stream; non-word tokens (whitespace, punctuation, numbers) pass through untouched.

**Tokenize** (`src/engine/tokenize.js`) splits the full input into a stream of word and non-word tokens. Words are runs of ASCII letters with optional internal apostrophes (`don't`, `rock'n'roll`). Every character — whitespace, punctuation, numbers — lands in exactly one token, so joining `out ?? text` across the token stream reproduces the original input exactly.

**Normalize** (`src/engine/normalize.js`) runs a Norvig-style spell corrector over each word token before any phonetic work. If the word is already in the known-word list it passes through unchanged. If not, the corrector generates edit-distance-1 candidates (falling back to distance 2) and picks the most frequent real word. Correcting a typo makes it eligible for homophone substitution downstream; if no plausible candidate exists, the word passes through untouched.

**Lookup** (`src/engine/lookup.js`) takes the corrected, lowercased word and returns its pre-ranked homophone candidates as a plain string array. The data is indexed and ordered at build time — closest phonetic distance first, then highest corpus frequency — so this stage is a single map read with no phonetic computation at runtime.

**Pick** (`src/engine/pick.js`) selects one candidate deterministically using geometric decay weights over the top-N pool and a stable hash of `(word, occurrenceIndex, rerollSeed)`. Weights follow `decay^i`, so the best-ranked candidate dominates and later ones form a light tail. The FNV-1a hash is passed through a Murmur3-style finalizer (`mix32`) before the range division to correct a high-bit avalanche deficiency. Each occurrence of the same word hashes independently, giving variety across the document without re-rolling on every keystroke.

**Case** (`src/engine/case.js`) reapplies the original word's capitalization pattern to the chosen substitute: all-caps stays all-caps, initial capital stays initial capital, and lowercase stays lowercase.

**Reassemble** (`src/engine/tokenize.js`) stitches the token stream back into a string by joining each token's `out ?? text`. `transform()` itself returns `{ tokens, stats }` without calling `reassemble` — the UI renders the token list directly via `renderTokens`, and the `reassemble` helper is called by tests and other consumers that need a plain string.

## Build-time data pipeline

`scripts/build-dictionary.js` reads two cached source files — CMUdict (pronunciations) and Norvig's `big.txt` (word frequencies) — and produces the two JSON files the browser fetches at runtime. `scripts/phonetic-distance.js` computes weighted ARPABET edit distance at build time, penalizing onset changes and applying lower cost to vowel-to-vowel swaps than consonant swaps. `scripts/parse-sources.js` parses both source formats into in-memory maps that `build-dictionary.js` consumes.

The output is:

- **`homophones.json`**: `{ [word]: string[] }` — for each source word, an ordered list of candidate substitutes, best-first (closest phonetic distance, then highest corpus frequency). Candidates are filtered to real English dictionary words at build time; the word itself and single-letter or purely numeric candidates are excluded.
- **`vocabulary.json`**: `{ [word]: number }` — corpus frequency for each CMUdict word, used by the spell corrector (membership) and by frequency-based tie-breaking within the build.

## The input as source of truth

The input textarea is never mutated. All output is derived from it: pressing Reroll simply re-runs the engine over the same untouched input with an incremented seed and re-renders the output panel. Each token carries `original → corrected → substitute` history, which powers the hover tooltip and the "Copy original" button without any separate state.

## File map

| File                             | Responsibility                                  |
|----------------------------------|-------------------------------------------------|
| `src/engine/transform.js`        | Pipeline orchestration; public API              |
| `src/engine/tokenize.js`         | Text ↔ token stream; `reassemble` helper        |
| `src/engine/normalize.js`        | Norvig spell corrector                          |
| `src/engine/lookup.js`           | Pre-ranked candidate lookup                     |
| `src/engine/pick.js`             | Deterministic rank-weighted pick                |
| `src/engine/case.js`             | Reapply original capitalization                 |
| `src/engine/hash.js`             | Stable 32-bit FNV-1a hash                       |
| `src/engine/levenshtein.js`      | Edit-distance helper (strings or arrays)        |
| `src/ui/main.js`                 | Fetch data, wire events, debounce, re-render    |
| `src/ui/render.js`               | Tokens → DOM spans + stats                      |
| `src/ui/styles.css`              | Layout and highlight styles                     |
| `scripts/build-dictionary.js`    | Build homophones.json and vocabulary.json       |
| `scripts/phonetic-distance.js`   | Weighted ARPABET phoneme edit distance          |
| `scripts/parse-sources.js`       | Parse CMUdict and big.txt                       |
| `scripts/fetch-data.js`          | Download source corpora to .cache/              |
