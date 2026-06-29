# Build Pipeline

The browser never receives raw phonetic data. A one-time build script turns two public corpora into two compact JSON files that the app fetches on startup.

## Regenerating the data

Run these two commands in order:

```bash
npm run data:fetch
npm run data:build
```

`data:fetch` downloads the source corpora into `.cache/` if they are not already present. `data:build` reads them from `.cache/`, applies the tier rules and overrides, and writes the processed output to `public/data/`.

The `.cache/` directory is gitignored. Deleting it causes `data:fetch` to re-download on the next run.

## Source files

| File                   | Source URL                                                                    |
|------------------------|-------------------------------------------------------------------------------|
| `.cache/cmudict.dict`  | `https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict`    |
| `.cache/big.txt`       | `https://norvig.com/big.txt`                                                  |

CMUdict is the Carnegie Mellon Pronouncing Dictionary — ~134k English words with ARPABET phoneme sequences. `big.txt` is Peter Norvig's English text corpus, used to derive word frequencies for the spell corrector and the fuzzy-tier frequency gate.

## Output files

**`public/data/homophones.json`** maps every word that has at least one candidate to an array of candidate objects:

```json
{
	"there": [
		{ "w": "their",   "t": 0 },
		{ "w": "they're", "t": 0 },
		{ "w": "dare",    "t": 2 }
	]
}
```

Each candidate object has two fields: `w` (the candidate word, lowercase) and `t` (the tier number). Candidates are sorted by tier ascending, then by frequency descending within each tier, and capped at 24 per word (`MAX_PER_WORD`).

**`public/data/vocabulary.json`** maps every CMUdict word to its frequency count from `big.txt`. Words not seen in the corpus receive frequency `0`.

```json
{
	"the":     79808,
	"abandon": 12,
	"zymurgy": 0
}
```

This file serves two purposes: it is the known-word list for the spell corrector (membership check), and its frequencies drive the fuzzy-tier frequency gate and correction ranking (higher frequency wins ties).

## Tier definitions

| Tier | Name     | Rule                                                                           |
|------|----------|--------------------------------------------------------------------------------|
| 0    | Exact    | Identical full phoneme sequence (stress digits kept)                           |
| 1    | Loose    | Identical phoneme sequence with stress digits stripped                         |
| 2    | Near     | Stress-stripped edit distance = 1 (frequency-gated — common words only)        |
| 3    | Unhinged | Stress-stripped edit distance = 2 (frequency-gated — common words only)        |

Tiers 2 and 3 apply only when _both_ the source word and the candidate appear in the top 30,000 words by frequency (`COMMON_WORD_LIMIT = 30000`). Words with frequency `0` are never considered common and never receive fuzzy-tier candidates. Without this gate, edit-distance-2 phoneme matching across all of CMUdict produces a ~43 MB JSON; with the gate the file is ~7.6 MB (~1.1 MB compressed). See `docs/decisions.md` for the full rationale.

Tiers 2 and 3 use a SymSpell-style delete index to avoid the O(n²) all-pairs Levenshtein cost. The index maps every deletion variant of each common word's phoneme sequence to the set of common words that produced it; the build then queries the index per word to find candidates and confirms their distance with a full Levenshtein check.

## Overrides

Edit `data/overrides.json` to force or block specific substitutions, then re-run `npm run data:build`.

```json
{
	"force": {
		"knight": ["night", "nite"]
	},
	"blacklist": ["i"]
}
```

**`force`** — for each key word, the listed substitutes are added as tier-0 candidates regardless of phonetic distance. Use this to guarantee a funny pick or add a slang spelling that CMUdict doesn't cover.

**`blacklist`** — words listed here receive an empty candidate array, so the engine never substitutes them. Use this to suppress a swap that turns out unfunny or confusing in practice.
