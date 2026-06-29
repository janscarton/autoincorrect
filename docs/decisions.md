# Decisions & Reasoning

Every design choice here had alternatives. This document records what was chosen, what was rejected, and why — capturing the reasoning so the codebase stays legible to anyone who didn't write it.

## CMUdict with curated overrides

CMUdict (~134k entries) provides broad pronunciation coverage that lets the engine separate "their" from "there" and produce phonetically coherent swaps across the full vocabulary. A hand-curated list alone would cover only a few hundred words and miss most of what users type. A third-party homophone API would introduce a runtime network dependency and likely return plausible-but-boring picks rather than funny ones. The hybrid approach — CMUdict for coverage, `data/overrides.json` for comedy curation — keeps both concerns separate: the build pipeline handles bulk coverage, and the override file is the place to force a funnier pick or blacklist a swap that isn't working.

## No chaos slider or tiers

Live testing showed that high-chaos tiers (phoneme edit distance 1–2 from the source word) produced output that read as unintelligible noise rather than plausible autocorrect errors. The four-tier chaos slider was removed entirely: there is no user control over the substitution aggressiveness. The app always offers true homophones — words that sound identical to the source — ranked by the build-time ordering. This is the setting that consistently produced the funniest, most readable output in testing.

## Weighted phonetic distance scoring

The v1 engine ranked candidates by spelling divergence (normalized Levenshtein on character sequences). Spelling divergence is the wrong signal: it preferred obscure-looking swaps like "I→Ay" over recognizable sound-alikes like "I→Eye", and it had no concept of phonemic similarity at all. The v2 build pipeline scores candidates by weighted ARPABET edit distance instead. Vowel-to-vowel substitutions are cheaper (0.5) than consonant-to-consonant (1.0), and vowel-to-consonant swaps (2.0) are the most expensive. Edits at the word onset carry a ×2 multiplier because onset changes destroy perceived similarity most strongly — `what→watt` (interior vowel swap, distance 0.5) sounds almost identical, while `what→that` (onset consonant swap, distance 2.5) sounds like a completely different word. The distance is computed at build time, stored implicitly as the sort order in `homophones.json`, and never recalculated at runtime.

## Exact homophones only (MAX_PHONETIC_DISTANCE = 0)

Live testing showed that even close sound-alikes — phonetic distance 0.5 to 1.0, such as `what→white` or `see→say` — read as "too different" in practice: they felt like random substitutions rather than plausible mishearings. The build constant `MAX_PHONETIC_DISTANCE` is set to `0`, which restricts candidates to true homophones: words whose stress-stripped ARPABET sequence is identical. The phonetic-distance module, the weighted edit-distance DP, and the SymSpell-style delete index for sound-alikes are all retained intact. Raising `MAX_PHONETIC_DISTANCE` (for example to `1.0`) re-enables sound-alikes with no other code change; the `0` case short-circuits the delete-index pass entirely since it can produce no valid candidates.

## English dictionary candidate gate

A candidate is only added to the substitution list if it appears in a real English dictionary word list (the build-time dev-dependency `an-array-of-english-words`, ~275k entries). This replaced an earlier approach that used corpus frequency as the gate. Frequency was the wrong signal: it dropped real but text-rare words like _ewe_ (frequency 0 in the corpus, so `you→ewe` was lost) while keeping proper-name and abbreviation junk like `hugh`, `tu`, and `thuy` that happen to appear in the training corpus. Dictionary membership is the right test for "recognizable" — it keeps _ewe_, _yore_, _knave_, and _rye_ while dropping entries that are not standard English words. The _source_ word is unrestricted (the engine looks up whatever the user types); only the substitution target must pass the dictionary check. Forced entries in `data/overrides.json` bypass this filter. Corpus frequency is retained only as a ranking signal within the build (highest-frequency candidate wins ties), not as a gate.

## Deterministic, occurrence-indexed picker with mix32

Pure randomness re-rolls every word on every keystroke, which prevents the user from settling on a version they like. Per-word-only determinism (hashing on the word alone) makes every instance of "to" identical — monotonous in a long text. The implemented approach hashes on `(word, occurrenceIndex, rerollSeed)`: each occurrence of a word gets its own stable pick, the whole document reshuffles when the user presses Reroll, and picks remain stable as the user continues typing at the end of the text. The known trade-off is that inserting a word in the middle of existing text shifts later occurrence indices, re-rolling some downstream picks — this minor flicker is accepted over re-randomizing everything on every keystroke.

FNV-1a is used as the base hash for its simplicity and zero dependencies. However, FNV-1a does not adequately avalanche its high bits when only the trailing bytes of the key change. Because `rerollSeed` is the last field in the key string, small seed increments barely affected the high bits, and rerolls frequently landed in the same weight bucket — producing no visible change. The fix is `mix32`, a Murmur3-style 32-bit finalizer applied after FNV-1a: it fully avalanches all bits before the range division, making every distinct seed produce a well-distributed result.

The picker takes the top-N candidates (best-ranked by build-time ordering) and assigns geometric weights `decay^i` so the highest-ranked candidate wins most of the time while rerolls and varied occurrences still surface variety. At the default `decay = 0.4` the top candidate wins roughly 60% of the time across a four-candidate pool.

## No single-letter or number substitutes

Candidates like "C", "R", "U", "2", "4", "8" are filtered out at build time. Letter and number homophones are less funny than real-word swaps and frequently break the readability of the output rather than enhancing it.

## Hand-rolled Norvig corrector

The spell-fix pass exists only to make typos eligible for homophone substitution — the corrected form flows into lookup, then is immediately "incorrected." That low bar means a 20-line Norvig-style corrector is sufficient and avoids shipping a second large dictionary to the browser. Libraries like Typo.js or nspell bring their own Hunspell dictionary, which would duplicate the CMUdict-derived word list already present and inflate the bundle. The `normalize()` interface is a clean abstraction: a library could replace the hand-rolled implementation without touching any other module.

## Vanilla JS + Vite, 100% client-side

No framework means no framework noise in the bundle and no concepts layered between the reader and the JavaScript. Vite handles dev-server hot reload, bundling, and minification with zero framework configuration. Hosting on GitHub Pages (or any static server) requires no backend. All choices here maximize legibility and minimize moving parts for a project where readable, well-commented code is a stated goal.

## MAX_PER_WORD = 24 cap

Some source words accumulate many homophone candidates. A hard cap of 24 candidates per word limits per-entry JSON weight without meaningfully reducing output variety, because the picker samples only the top-N by build-time ranking anyway.

## SymSpell delete-index for sound-alikes

When `MAX_PHONETIC_DISTANCE > 0`, building sound-alike candidates with a naïve all-pairs phoneme Levenshtein over 30,000 common words would cost roughly 900 million comparisons. The build script instead uses a delete index: for each word it generates all phoneme sequences reachable by up to two single-phoneme deletions, indexes those variants to their source words, then for each word queries the index to find candidate neighbors. Only confirmed neighbors — those whose full weighted phonetic distance is within `MAX_PHONETIC_DISTANCE` — are kept. This reduces comparison cost from O(n²) to roughly O(n × average-variants) and keeps the build time in seconds rather than hours. The index is currently never built because `MAX_PHONETIC_DISTANCE = 0`; the code path is retained intact so raising the constant re-enables sound-alikes with no other change.
