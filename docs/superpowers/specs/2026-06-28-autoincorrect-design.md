# autoincorrect — Design Spec

_Date: 2026-06-28_

## Summary

`autoincorrect` is a browser-based homophone substitution engine. It takes ordinary text and replaces words with their sound-alikes to produce maximally funny, mangled output — the evil twin of autocorrect. It first _corrects_ misspellings (like autocorrect would), then deliberately _incorrects_ the result by swapping in homophones.

Example: _"I want to see the whole team there"_ → _"Eye wont too sea the hole teem their"_.

The project goal is **maximum chaos and comedy** — when a word has several sound-alikes, the engine prefers the funniest, most-wrong one rather than mimicking realistic human error.

## Goals

- Real-time, client-side transformation of pasted/typed text in a web app.
- A **chaos slider** spanning exact homophones through loose near-homophones ("unhinged").
- A spell-fix pass so misspellings become eligible for substitution (completing the "autoincorrect" joke).
- Funny, varied output: the same word in different positions can be swapped differently.
- Thorough documentation and heavily-commented code (see Non-Goals — the author is not writing the JS and wants the reasoning captured in the codebase).

## Non-Goals

- No server, no backend, no accounts. 100% client-side, deployable to GitHub Pages.
- Not a realistic typo simulator — we optimize for comedy, not plausibility.
- Not a grammar checker. The spell-fix pass exists only to feed the incorrector, not to be correct.
- No framework. Vanilla JS keeps the language front and center and the bundle tiny.

## Tech Stack

- **Vanilla JavaScript** with a **Vite** build (dev server, hot reload, bundling/minification).
- **Vitest** for unit tests.
- **GitHub Pages** for hosting (static output).
- Homophone + frequency data **generated at build time** from public sources; raw sources never ship to the client.

## Architecture

Two clean layers plus a build-time data pipeline.

```
autoincorrect/
├── scripts/
│   └── build-dictionary.js     # CMUdict + frequency list → compact JSON (build time)
├── data/
│   └── overrides.json          # curated comedy picks + blacklist
├── src/
│   ├── engine/                 # pure logic, no DOM, fully tested
│   │   ├── normalize.js        # spell-fix (Norvig corrector)
│   │   ├── tokenize.js
│   │   ├── lookup.js
│   │   ├── score.js
│   │   ├── pick.js
│   │   ├── case.js
│   │   └── transform.js        # orchestrates the pipeline, public API
│   ├── ui/                     # DOM, slider, reroll, copy, stats
│   └── dictionary.json         # generated artifact
├── docs/                       # architecture, build pipeline, per-stage, decisions
└── index.html
```

- **The engine** (`src/engine/`) is pure and framework-free. It knows nothing about the DOM. Its public API is essentially one function:

  ```
  transform(text, { chaosLevel, rerollSeed }) → { tokens, stats }
  ```

  Each word token reports its full history (`original → corrected → substitute`), which tier fired, and whether it changed. The engine is **total**: it never throws on user input.

- **The UI** (`src/ui/`) renders the input, derives and renders output, and owns the slider/reroll/copy/stats. It calls the engine and knows nothing about phonetics.

- **The build pipeline** (`scripts/build-dictionary.js`) downloads CMUdict and an English unigram frequency list, groups words by pronunciation at several fuzz tiers, filters out junk candidates, merges curated overrides, and emits one compact `dictionary.json`. The raw CMUdict is never shipped — only the processed map plus per-word frequency.

## The Engine Pipeline

Order of stages:

```
tokenize → normalize → lookup → score → pick → case → reassemble
```

Tokenize runs first on the whole input; normalize through case then run **per word token** during a single pass over the token stream (you need words before you can correct or swap them). The subsections below are grouped by logical role, starting with the per-word work.

### 1. Normalize (spell-fix)

Runs per word token, immediately after tokenization.

1. If the word **is** in the known-word list (CMUdict's ~134k words), leave it alone — it is "correctly spelled."
2. If **not**, generate edit-distance-1 candidates (insertions, deletions, transpositions, replacements); fall back to distance-2 if no distance-1 candidate is a known word. Keep only real known words and pick the **most frequent** one (frequency breaks ties, e.g. "teh" → "the", not "tea").
3. If nothing plausible is found, pass the word through untouched.

Implementation is a hand-rolled **Norvig-style corrector** over the generated word+frequency list. Rationale recorded in Decisions below. The corrected word (if any) is stored in token metadata and flows into lookup.

### 2. Tokenize

Splits input into a stream of tokens preserving everything — words, whitespace, punctuation, numbers — each word token keeping its position. Non-word tokens pass through untouched. Reassembly of an unchanged run must reproduce the original text exactly.

### 3. Lookup

For a lowercased word, returns its homophone candidates **at or below the current chaos tier**. The generated dictionary keys each word to candidates tagged by tier:

| Tier | Name     | Match rule                                          |
|------|----------|-----------------------------------------------------|
| 0    | Exact    | identical pronunciation                             |
| 1    | Loose    | stress-insensitive pronunciation match             |
| 2    | Near     | one-phoneme edit distance / stress shift           |
| 3    | Unhinged | looser distance / partial matches                  |

The chaos slider sets the maximum tier included. Candidates that are **single letters or pure numbers are excluded at build time** ("C", "2", "4", "R", "U", "8" never enter the pool), so words are only ever swapped _to_ real words.

### 4. Score (funniness)

Ranks candidates so the picker can prefer funnier swaps.

- **v1 scorer:** a single signal — **spelling divergence** from the original (normalized edit distance). This alone makes "aural → oral" beat "to → too". A few lines.
- **Deferred:** a second weighted signal using word frequency / absurdity (rarer or more surprising real words score higher). Added only if v1 output is not funny enough. The frequency data needed for this already exists from the build pipeline.

The picker selects from the **top-N** candidates by score, so the scorer only needs to be roughly right, not precise.

### 5. Pick

Deterministic and occurrence-aware:

```
index = hash(word + occurrenceIndex + rerollSeed) % min(N, candidates.length)
```

- **Occurrence-aware** so the 1st, 2nd, 3rd "to" each roll independently — variety across the document.
- **Stable while typing**: text already written keeps its picks as you add more at the end (earlier occurrence indices do not change).
- **Reroll** bumps `rerollSeed` and reshuffles every pick at once.
- **Known caveat:** inserting a word _in the middle_ shifts occurrence indices after it, so some downstream picks may re-roll mid-edit. This is an accepted minor flicker; the alternative (global re-randomization every keystroke) was explicitly rejected.

### 6. Case

Reapplies the original word's capitalization to the substitute: `Whole` → `Hole`, `THERE` → `THEIR`, `whole` → `hole`.

### 7. Reassemble

Stitches tokens back into a single string, splicing substitutes in place of originals and leaving all non-word tokens (whitespace, punctuation) untouched.

## Data: Source of Truth

The input textarea is the **source of truth** and is never mutated. All chaos is _derived_ from it into a separate output area, so the slider and reroll can re-derive infinitely without degrading the source. Each token additionally carries its `original → corrected → substitute` history, powering tooltips, highlighting, and copy-original-vs-copy-chaos.

## UI / UX

A single screen, no routing.

- **Input panel** — a textarea (source of truth); placeholder shows a tempting example.
- **Output panel** — incorrected text as inline spans; swapped words subtly highlighted; hover/tap reveals the history tooltip (`teh → the → hole`); unchanged words render plain.
- **Chaos slider** — labeled stops `Exact · Loose · Near · Unhinged`; slides live, output re-derives instantly.
- **Reroll button** — 🎲 reshuffles all picks.
- **Copy buttons** — "Copy chaos" and "Copy original".
- **Stats line** — e.g. "37 words · 21 incorrected · 4 typos fixed".

Live behavior: input → debounced engine re-run → re-render output, all client-side. Visual design will go through the frontend-design skill at build time so it does not read as templated.

## Error Handling

- **Engine is pure and total** — never throws on user input. Empty string → empty result; unknown word → passes through; no candidates → unchanged.
- **Dictionary load failure** — UI shows a clear message and the input still echoes (graceful degradation).

## Testing

Vitest, written test-first (TDD) as each stage is implemented.

- Tokenizer round-trips: reassembly === original when chaos is off.
- Normalizer fixes known typos and leaves unknowns alone.
- Lookup respects tier ceilings (no Tier 2 candidates when slider is at Tier 1).
- Picker is deterministic given a seed and varies across occurrences.
- Caser preserves capitalization patterns.
- Build script: a small fixture test over a CMUdict sample.

## Documentation Deliverables

Documentation is a first-class deliverable.

- **In-depth code comments** explaining _why_, especially in the engine (phonetic grouping, edit-distance generation, scoring, picker math).
- **`docs/` set**: architecture, the build pipeline, each engine stage, and a dedicated **"Decisions & Reasoning"** doc.

## Decisions & Reasoning

- **CMUdict (hybrid with curated overrides)** over a hand-curated-only list — CMUdict's ~134k words give the broad coverage that separates "their/there" from fully phonetically-scrambled sentences. Overrides force specific funny picks and blacklist unfunny ones.
- **Chaos slider (exact → unhinged)** over hard-committing to max fuzz — lets us demo the difference and find the funniest setting; fuzzy swaps sound slightly off, so a dial is worth it.
- **Deterministic, occurrence-indexed picker** over pure random — pure random flickers on every keystroke and can't be "locked in"; per-word-only determinism makes every "to" identical (less funny). Occurrence indexing gives variety _and_ typing stability.
- **No single-letter / number substitutes** — filtered at build time; "C"/"2" swaps are less funny than real-word swaps and the user does not want them.
- **Hand-rolled Norvig corrector** over a library (Typo.js/nspell) — avoids shipping a duplicate Hunspell dictionary to the browser, keeps one source of truth shared with the incorrector, and is tuned for our low-stakes goal (make a typo eligible for chaos, not be correct). Library remains a clean fallback behind the `normalize()` interface.
- **v1 funniness scorer = spelling divergence only** — keeps the hard part small; the top-N picker tolerates a rough ranking; multi-signal scoring deferred until proven necessary.
- **Vanilla JS + Vite, client-side** — smallest bundle, no framework noise, free static hosting.
- **Frequency-gated fuzzy tiers** — generating tiers 2/3 (near/unhinged) across all ~134k CMUdict words produced a 43 MB JSON, far too heavy for the browser to fetch and `JSON.parse`. We gate fuzzy tiers to matches between the top ~30k words by frequency (both sides); tiers 0/1 (true homophones) stay ungated. This cut the file to low single-digit MB and made swaps funnier (recognizable words instead of obscure ones). The app stays 100% client-side; the small JSON ships compressed (GitHub Pages gzip or self-hosted nginx `brotli_static`).

## Build Order (high level)

1. Build pipeline + generated `dictionary.json` (with a fixture test).
2. Engine stages, TDD, in pipeline order.
3. UI shell wired to the engine.
4. Visual design pass (frontend-design skill).
5. Deploy to GitHub Pages.
