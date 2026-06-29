# autoincorrect v2 — Phonetic Rescoring

_Date: 2026-06-29_

## Why

The v1 engine scored candidates by **spelling divergence** and exposed a 4-tier **chaos slider**. Live testing showed two problems:

1. High chaos (tier 3 "Unhinged", and much of tier 2 "Near") produced unintelligible gibberish.
2. Spelling divergence is the wrong signal. We care how a word **sounds**, not how it looks. The scorer preferred obscure spellings ("I→Ay", "whole→hohl") over recognizable sound-alikes ("Eye", "hole").

Worse, raw phoneme **edit distance** is too blunt: `what→watt` (vowel swap) and `what→that` (onset consonant swap) are both "distance 1", yet the first sounds identical and the second is gibberish.

## What changes

- **Score candidates by weighted phonetic distance** (computed at build time on CMUdict phonemes), so close-sounding swaps win and onset changes are penalized.
- **Drop the spelling scorer** (`src/engine/score.js` is deleted).
- **Drop the chaos slider and tiers** — no user control. The app always offers the good sound-alikes, ranked best-first.
- **Simplify the data shape** to ordered word arrays (drops the per-candidate `tier` field).

## Phonetic distance (build time)

New module: `scripts/phonetic-distance.js`, pure, unit-tested.

`phoneticDistance(a, b) → number` — a weighted edit distance between two phoneme arrays. **Strip stress digits** from every phoneme before comparing (`AH1` → `AH`).

A phoneme is a **vowel** iff it starts with a vowel letter: `/^[AEIOU]/` (ARPABET vowels AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW all do; no consonant does).

Costs:

| Operation | Cost |
|--------------------------------|------|
| same phoneme | 0 |
| vowel ↔ vowel substitution | 0.5 |
| consonant ↔ consonant sub | 1.0 |
| vowel ↔ consonant sub | 2.0 |
| insertion or deletion | 1.0 |
| **edit at the word onset** | ×2 multiplier |

"Onset" = the first phoneme of either word. In the DP this means: the substitution at cell `(1,1)`, the deletion of `a[0]`, and the insertion of `b[0]` all get the ×2 multiplier. Implement as a standard edit-distance DP with the cost function above.

Worked examples (stress stripped):
- `what (W AH T)` vs `watt (W AA T)` → vowel sub AH↔AA, not onset → **0.5**
- `what` vs `wait (W EY T)` → vowel sub → **0.5**
- `what` vs `won (W AH N)` → consonant sub T↔N (final) → **1.0**
- `what` vs `that (DH AE T)` → onset consonant sub W↔DH (×2 = 2.0) + vowel sub 0.5 → **2.5**
- `what` vs `cut (K AH T)` → onset consonant sub K↔W (×2) → **2.0**

## Build pipeline changes (`scripts/build-dictionary.js`)

For each source word, collect candidate words with their **minimum** phonetic distance across all pronunciation-pair combinations, then:

- **True homophones** (`d == 0`: identical pronunciation, or identical after stress-stripping) are included for **all** words, ungated.
- **Sound-alikes** (`0 < d <= MAX_PHONETIC_DISTANCE`) are included **only when both the source word and the candidate are common** (the existing top-`COMMON_WORD_LIMIT = 30000` by-frequency gate, kept for build size/time). The SymSpell-style delete-index still seeds candidate pairs cheaply; `phoneticDistance` then scores/filters them.
- `MAX_PHONETIC_DISTANCE = 1.25` (tunable; tune on real output so genuine sound-alikes survive and onset-swaps like `what→that` are excluded).
- Exclude the word itself; exclude single-letter and pure-number candidates (unchanged).
- **Order** each word's candidate list by `(distance asc, frequency desc)` and cap at `MAX_PER_WORD = 24`.

Output shape changes:

- `public/data/homophones.json`: `{ [word]: string[] }` — candidate words, **best-first** (closest-sounding, then most recognizable). No `tier`, no `d` (ordering carries the meaning; this also shrinks the file).
- `public/data/vocabulary.json`: unchanged, `{ [word]: freq }`.

## Engine changes

- **`src/engine/score.js` and `score.test.js`: deleted.**
- **`lookup(word, homophones) → string[]`** — `return homophones[word.toLowerCase()] || []`. No `maxTier` parameter.
- **`pick({ word, candidates, occurrenceIndex, rerollSeed, topN = 5 }) → string | null`** — `candidates` is a `string[]`, already best-first. `pool = candidates.slice(0, topN)`; return `null` if empty; else `pool[hash32(\`${word}#${occurrenceIndex}#${rerollSeed}\`) % pool.length]`. No `score` import, no re-sort. Still occurrence-indexed for variety.
- **`transform(text, { rerollSeed = 0, data: { homophones, vocab }, topN = 5 }) → { tokens, stats }`** — drops `chaosLevel`. Per word token: `normalize → lookup(corrected, homophones) → pick(...) → applyCase`. Word OutToken: `{ type: "word", text, out, original, corrected, substitute, changed }` — **`tier` removed**. `stats` unchanged: `{ words, incorrected, typosFixed }`.
- **`render.js`** — unaffected by the tier removal (the tooltip chain is built from `original / corrected / substitute`); verify it references no `tier`.

## UI changes (`src/ui/main.js`)

- Remove the chaos slider and the tier label entirely.
- Call `transform(text, { rerollSeed, data })`.
- Keep: input textarea (source of truth), output panel, 🎲 Reroll, Copy chaos / Copy original, stats line.
- **Pluralize stats** ("1 typo fixed", "2 typos fixed") — fixes the v1 "1 typos" nit.

## Out of scope (still deferred)

- Finer perceptual phonetics (feature-based vowel similarity, etc.). The weighted distance above is the v2 floor; revisit only if output quality demands it.
