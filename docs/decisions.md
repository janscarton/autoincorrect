# Decisions & Reasoning

Every design choice here had alternatives. This document records what was chosen, what was rejected, and why — capturing the reasoning so the codebase stays legible to anyone who didn't write it.

## CMUdict with curated overrides

CMUdict (~134k entries) provides broad pronunciation coverage that lets the engine separate "their" from "there" and produce phonetically coherent swaps across the full vocabulary. A hand-curated list alone would cover only a few hundred words and miss most of what users type. A third-party homophone API would introduce a runtime network dependency and likely return plausible-but-boring picks rather than funny ones. The hybrid approach — CMUdict for coverage, `data/overrides.json` for comedy curation — keeps both concerns separate: the build pipeline handles bulk coverage, and the override file is the place to force a funnier pick or blacklist a swap that isn't working.

## Chaos slider (Exact → Unhinged)

The four tiers (Exact, Loose, Near, Unhinged) exist on a dial rather than being hard-committed at build time because the tiers produce qualitatively different output. Exact homophones ("there/their") read as plausible autocorrect errors. Unhinged near-homophones read as clearly mangled. Letting the user slide between them both demonstrates the range and lets them find the funniest setting for a given piece of text.

## Deterministic, occurrence-indexed picker

Pure randomness re-rolls every word on every keystroke, which prevents the user from settling on a version they like. Per-word-only determinism (hashing on the word alone) makes every instance of "to" identical — monotonous in a long text. The implemented approach hashes on `(word, occurrenceIndex, rerollSeed)`: each occurrence of "to" gets its own stable pick, the whole document reshuffles when the user presses Reroll, and picks remain stable as the user continues typing at the end of the text. The known trade-off is that inserting a word in the middle of existing text shifts later occurrence indices, re-rolling some downstream picks — this minor flicker is accepted over re-randomizing everything on every keystroke.

## No single-letter or number substitutes

Candidates like "C", "R", "U", "2", "4", "8" are filtered out at build time. Letter and number homophones are less funny than real-word swaps and frequently break the readability of the output rather than enhancing it.

## Hand-rolled Norvig corrector

The spell-fix pass exists only to make typos eligible for homophone substitution — the corrected form flows into lookup, then is immediately "incorrected." That low bar means a 20-line Norvig-style corrector is sufficient and avoids shipping a second large dictionary to the browser. Libraries like Typo.js or nspell bring their own Hunspell dictionary, which would duplicate the CMUdict-derived word list already present and inflate the bundle. The `normalize()` interface is a clean abstraction: a library could replace the hand-rolled implementation without touching any other module.

## v1 funniness scorer: spelling divergence only

The v1 scorer ranks candidates by how visually different they look from the original word — normalized Levenshtein distance on spellings. This single signal makes "aural → oral" rank above "to → too" without any tuning. A second signal weighted by word frequency or absurdity would make rare, surprising words rank higher, and the frequency data needed for it already exists from the build pipeline. That signal is deferred to v2: the picker samples only the top-N candidates by score, so the scorer only needs to be roughly right, and v1 output will need to be demonstrably weak before the complexity is warranted.

## Vanilla JS + Vite, 100% client-side

No framework means no framework noise in the bundle and no concepts layered between the reader and the JavaScript. Vite handles dev-server hot reload, bundling, and minification with zero framework configuration. Hosting on GitHub Pages (or any static server) requires no backend. All choices here maximize legibility and minimize moving parts for a project where readable, well-commented code is a stated goal.

## Frequency-gated fuzzy tiers

Generating tiers 2 and 3 (Near and Unhinged) across all ~134k CMUdict words without restriction produces a ~43 MB JSON file — too large for the browser to fetch and parse on load. Gating fuzzy-tier matches so both sides must appear in the top 30,000 words by frequency (`COMMON_WORD_LIMIT = 30000`) cuts the output to ~7.6 MB (~1.1 MB gzipped or brotli-compressed). Tiers 0 and 1 — true and stress-insensitive homophones — remain ungated because their groups are inherently small. The gate also improves output quality: fuzzy candidates are now recognizable common words rather than obscure CMUdict entries. The compressed JSON ships comfortably from either GitHub Pages (automatic gzip) or a self-hosted nginx vhost with `brotli_static`.

## MAX_PER_WORD = 24 cap

Even after frequency gating, some common words — prepositions, articles — accumulate many near-homophone candidates across tiers 2/3. A hard cap of 24 candidates per word limits per-entry JSON weight without meaningfully reducing output variety, because the picker samples only the top-N by funniness score anyway.

## SymSpell delete-index for tiers 2/3

Building tier 2/3 candidates with a naïve all-pairs phoneme Levenshtein over 30,000 words would cost roughly 900 million comparisons. The build script instead uses a _delete index_: for each word it generates all phoneme sequences reachable by up to two single-phoneme deletions, indexes those variants to their source words, then for each word queries the index to find candidate neighbors. Only confirmed neighbors — those whose full Levenshtein distance is ≤ 2 — are kept, with exact distance determining their tier. This reduces comparison cost from O(n²) to roughly O(n × average-variants) and keeps the build time in seconds rather than hours.
