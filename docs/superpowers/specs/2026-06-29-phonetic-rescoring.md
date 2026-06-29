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

- **Every candidate must be a real English word** — a candidate is only kept if it appears in a real English **dictionary word list** (a build-time dev-dependency, not shipped to the client). This is the right test for "recognizable": corpus frequency was the wrong signal — it dropped real-but-text-rare words like `ewe` (freq 0 in the corpus, so `you → ewe` was lost) while keeping proper-name/abbreviation junk like `hugh`/`tu` that happen to appear in the corpus. Dictionary membership keeps `ewe`, `yore`, `knave`, `rye` and drops `hugh`, `tu`, `thuy`, `cie`. The *source* word is unrestricted (we look up whatever the user types); only the word we swap *to* must be a real word. Frequency is retained only as a **ranking** signal (below), not as the gate. Forced overrides in `data/overrides.json` bypass this filter.
- **True homophones** (`d == 0`: identical pronunciation, or identical after stress-stripping) are included for any source word, as long as the candidate is recognizable (per above).
- **Sound-alikes** (`0 < d <= MAX_PHONETIC_DISTANCE`) additionally require the source word to be common too (the delete-index is built over common words for build size/time). The SymSpell-style delete-index seeds candidate pairs cheaply; `phoneticDistance` then scores/filters them.
- `MAX_PHONETIC_DISTANCE` (tunable). **Currently set to `0` — exact homophones only.** Live testing showed even close sound-alikes (distance 0.5–1.0, e.g. `what→white`, `see→say`) read as "too different"; the user chose to ship true homophones only for now. The phonetic-distance module and the gated sound-alike pass are retained intact — raising this constant (e.g. to `1.0`) re-enables sound-alikes with no other code change. When `0`, the sound-alike delete-index pass is skipped entirely (it can produce nothing) and only `d == 0` true homophones are kept.
- Exclude the word itself; exclude single-letter and pure-number candidates (unchanged).
- **Order** each word's candidate list by `(distance asc, frequency desc)` and cap at `MAX_PER_WORD = 24`.

Output shape changes:

- `public/data/homophones.json`: `{ [word]: string[] }` — candidate words, **best-first** (closest-sounding, then most recognizable). No `tier`, no `d` (ordering carries the meaning; this also shrinks the file).
- `public/data/vocabulary.json`: unchanged, `{ [word]: freq }`.

## Engine changes

- **`src/engine/score.js` and `score.test.js`: deleted.**
- **`lookup(word, homophones) → string[]`** — `return homophones[word.toLowerCase()] || []`. No `maxTier` parameter.
- **`pick({ word, candidates, occurrenceIndex, rerollSeed, topN = 5, decay = 0.4 }) → string | null`** — `candidates` is a `string[]`, already best-first (closest-sounding, then most frequent). Return `null` if empty. **Rank-weighted selection**: take `pool = candidates.slice(0, topN)`, assign geometric weights `decay^i` (so the best-ranked candidate dominates and later ones form a light tail), and pick deterministically by mapping `hash32(\`${word}#${occurrenceIndex}#${rerollSeed}\`) / 2^32` into the cumulative-weight distribution. This honors the build-time ranking (so `I → Eye` usually, `you → ewe/yew` shared when there's no common winner) while still giving reroll/occurrence variety. `decay` is tunable (~0.4 ⇒ the top candidate wins ~60% of the time for a 4-candidate list). No `score` import. Still occurrence-indexed.
- **`transform(text, { rerollSeed = 0, data: { homophones, vocab }, topN = 5 }) → { tokens, stats }`** — drops `chaosLevel`. Per word token: `normalize → lookup(corrected, homophones) → pick(...) → applyCase`. Word OutToken: `{ type: "word", text, out, original, corrected, substitute, changed }` — **`tier` removed**. `stats` unchanged: `{ words, incorrected, typosFixed }`.
- **`render.js`** — unaffected by the tier removal (the tooltip chain is built from `original / corrected / substitute`); verify it references no `tier`.

## UI changes (`src/ui/main.js`)

- Remove the chaos slider and the tier label entirely.
- Call `transform(text, { rerollSeed, data })`.
- Keep: input textarea (source of truth), output panel, 🎲 Reroll, Copy chaos / Copy original, stats line.
- **Pluralize stats** ("1 typo fixed", "2 typos fixed") — fixes the v1 "1 typos" nit.

## Out of scope (still deferred)

- Finer perceptual phonetics (feature-based vowel similarity, etc.). The weighted distance above is the v2 floor; revisit only if output quality demands it.
