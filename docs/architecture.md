# Architecture

autoincorrect has two runtime layers — the engine and the UI — plus a one-time build pipeline that generates the data both layers consume.

## Layers

**Engine** (`src/engine/`) is pure JavaScript with no DOM dependency. It runs the full transformation pipeline and exposes a single public function:

```js
transform(text, { chaosLevel, rerollSeed, data, topN }) → { tokens, stats }
```

Each output token carries its complete history (`original → corrected → substitute`), the tier that fired, and whether the word changed. The engine never throws on any user input.

**UI** (`src/ui/`) fetches the data files on startup, wires events to the input textarea, and calls the engine on each input change (debounced). It renders output as inline spans and owns the chaos slider, reroll button, copy buttons, and stats line. It knows nothing about phonetics or phoneme data.

**Build pipeline** (`scripts/`) runs once — or whenever the source data changes — to generate the JSON files the UI fetches at runtime. The raw CMUdict and frequency corpus never reach the browser; only the processed output does.

## The input as source of truth

The input textarea is never mutated. All chaos is derived from it: changing the chaos level or pressing Reroll simply re-runs the engine over the same untouched input and re-renders the output. Each token carries `original → corrected → substitute` history, which powers the hover tooltip and the "Copy original" button without any separate state.

## Engine pipeline

The seven stages run in this order: `tokenize → normalize → lookup → score → pick → case → reassemble`. Normalize through case run per word token during a single pass over the token stream; non-word tokens (whitespace, punctuation, numbers) pass through untouched.

**Tokenize** (`src/engine/tokenize.js`) splits the full input into a stream of word and non-word tokens. Words are runs of ASCII letters with optional internal apostrophes (`don't`, `rock'n'roll`). Every character — whitespace, punctuation, numbers — lands in exactly one token, so joining `out ?? text` across the token stream reproduces the original input exactly.

**Normalize** (`src/engine/normalize.js`) runs a Norvig-style spell corrector over each word token before any phonetic work. If the word is already in the known-word list it passes through unchanged. If not, the corrector generates edit-distance-1 candidates (falling back to distance 2) and picks the most frequent real word. Correcting a typo makes it eligible for homophone substitution downstream; if no plausible candidate exists, the word passes through untouched.

**Lookup** (`src/engine/lookup.js`) takes the corrected, lowercased word and returns its homophone candidates at or below the current chaos tier. The data is pre-indexed at build time, so this stage is a map read plus a filter — no phonetic computation at runtime.

**Score** (`src/engine/score.js`) ranks candidates by funniness. The v1 scorer uses a single signal: normalized Levenshtein distance on spellings, where higher visual divergence scores higher. A candidate that looks very different from the original beats one that looks nearly the same.

**Pick** (`src/engine/pick.js`) selects one candidate deterministically, using a stable hash of `(word, occurrenceIndex, rerollSeed)`. It sorts candidates by score, keeps the top-N, then maps the hash into that pool. Each occurrence of the same word hashes independently, giving variety across the document without re-rolling on every keystroke.

**Case** (`src/engine/case.js`) reapplies the original word's capitalization pattern to the chosen substitute: all-caps stays all-caps, initial capital stays initial capital, and lowercase stays lowercase.

**Reassemble** (`src/engine/tokenize.js`) stitches the token stream back into a string by joining each token's `out ?? text`. `transform()` itself returns `{ tokens, stats }` without calling `reassemble` — the UI renders the token list directly via `renderTokens`, and the `reassemble` helper is called by tests and other consumers that need a plain string.

## File map

| File                        | Responsibility                                    |
|-----------------------------|---------------------------------------------------|
| `src/engine/transform.js`   | Pipeline orchestration; public API                |
| `src/engine/normalize.js`   | Norvig spell corrector                            |
| `src/engine/tokenize.js`    | Text ↔ token stream; `reassemble` helper          |
| `src/engine/lookup.js`      | Tier-bounded candidate lookup                     |
| `src/engine/score.js`       | Funniness score (spelling divergence)             |
| `src/engine/pick.js`        | Deterministic occurrence-indexed pick             |
| `src/engine/case.js`        | Reapply original capitalization                   |
| `src/engine/hash.js`        | Stable 32-bit FNV-1a hash                         |
| `src/engine/levenshtein.js` | Edit-distance helper (strings and phoneme arrays) |
| `src/ui/main.js`            | Fetch data, wire events, debounce, re-render      |
| `src/ui/render.js`          | Tokens → DOM spans + stats                        |
| `src/ui/styles.css`         | Layout and highlight styles                       |
