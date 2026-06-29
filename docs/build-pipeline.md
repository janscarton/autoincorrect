# Build Pipeline

The browser never receives raw phonetic data. A one-time build script turns two public corpora into two compact JSON files that the app fetches on startup.

## Regenerating the data

Run these two commands in order:

```bash
npm run data:fetch
npm run data:build
```

`data:fetch` downloads the source corpora into `.cache/` if they are not already present. `data:build` reads them from `.cache/`, applies the homophone rules and overrides, and writes the processed output to `public/data/`.

The `.cache/` directory is gitignored. Deleting it causes `data:fetch` to re-download on the next run.

## Source files

| File                  | Source URL                                                                 |
|-----------------------|----------------------------------------------------------------------------|
| `.cache/cmudict.dict` | `https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict` |
| `.cache/big.txt`      | `https://norvig.com/big.txt`                                               |

CMUdict is the Carnegie Mellon Pronouncing Dictionary — ~134k English words with ARPABET phoneme sequences. `big.txt` is Peter Norvig's English text corpus, used to derive word frequencies for the spell corrector and for frequency-based ranking within the build.

## Phonetic distance

`scripts/phonetic-distance.js` implements a weighted edit distance over ARPABET phoneme arrays. Stress digits are stripped before comparison (`AH1` → `AH`). A phoneme is a vowel if its first letter is A, E, I, O, or U (this covers all ARPABET vowels: AA, AE, AH, AO, AW, AY, EH, ER, EY, IH, IY, OW, OY, UH, UW).

| Operation                          | Cost          |
|------------------------------------|---------------|
| Same phoneme                       | 0             |
| Vowel ↔ vowel substitution         | 0.5           |
| Consonant ↔ consonant substitution | 1.0           |
| Vowel ↔ consonant substitution     | 2.0           |
| Insertion or deletion              | 1.0           |
| Edit at the word onset             | ×2 multiplier |

The ×2 onset multiplier applies to the substitution at position (1,1) in the DP table, to the deletion of the first phoneme of either word, and to the insertion of the first phoneme of either word. This penalizes changes to the part of the word that drives perceived similarity most strongly.

## MAX_PHONETIC_DISTANCE knob

`MAX_PHONETIC_DISTANCE` in `scripts/build-dictionary.js` controls which candidates are included:

- **`0` (current setting)** — exact homophones only. A candidate is accepted only when its stress-stripped phoneme sequence is identical to the source word's. This is the only active pass; the sound-alike delete-index pass is skipped entirely.
- **`> 0`** — sound-alikes up to that distance are also included, for common words on both sides. Raising this value to, for example, `1.0` re-enables the sound-alike pass with no other code change. Both the phonetic-distance module and the SymSpell-style delete index remain in the codebase for this purpose.

Live testing showed that sound-alikes at even short distances (0.5–1.0) read as "too different" and were removed in favour of true homophones only.

## English dictionary candidate gate

A candidate word is only added to the substitution list if it appears in the `an-array-of-english-words` package (~275k lowercase English words), a build-time dev-dependency that is never shipped to the browser. This ensures substitutions are real, recognizable English words. The gate correctly keeps rare-but-real words like _ewe_, _yore_, and _knave_ that have near-zero corpus frequency, while excluding proper-name and abbreviation strings (such as `hugh`, `tu`, `thuy`) that happen to appear in the CMUdict but are not general English vocabulary. The source word is unrestricted — the engine looks up whatever the user types; only the substitution target must pass the check. Forced entries in `data/overrides.json` bypass this filter.

## Output files

**`public/data/homophones.json`** maps every source word that has at least one candidate to an ordered array of candidate words:

```json
{
	"there": ["their", "they're"],
	"you": ["yew", "ewe"],
	"eye": ["i"]
}
```

Each array is sorted by phonetic distance ascending, then by corpus frequency descending within each distance group, and capped at 24 entries per word (`MAX_PER_WORD`). The ordering carries the quality ranking — no per-candidate distance field is stored. The file is approximately 262 KB.

**`public/data/vocabulary.json`** maps every CMUdict word to its frequency count from `big.txt`. Words not seen in the corpus receive frequency `0`.

```json
{
	"the":     79808,
	"abandon": 12,
	"zymurgy": 0
}
```

This file serves two purposes: it is the known-word list for the spell corrector (membership check only), and its frequencies drive frequency-based ranking and tie-breaking within the build.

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

**`force`** — for each key word, the listed substitutes are added at distance 0 regardless of their phonetic distance or dictionary membership. Use this to guarantee a funny pick or add a slang spelling that CMUdict does not cover.

**`blacklist`** — words listed here receive an empty candidate array, so the engine never substitutes them. Use this to suppress a swap that turns out unfunny or confusing in practice.
