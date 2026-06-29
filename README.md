# autoincorrect

A browser-based homophone substitution engine — the evil twin of autocorrect. It first _corrects_ misspellings (like autocorrect would), then deliberately _incorrects_ the result by swapping words for their sound-alikes.

_"I want to see the whole team there"_ → _"Eye wont too sea the hole teem their"_

<!-- TODO: add live demo link after Task 15 deploy -->

## Quick start

```bash
npm install
npm run data:fetch   # download CMUdict and big.txt into .cache/
npm run data:build   # generate public/data/homophones.json and vocabulary.json
npm run dev          # start the Vite dev server
```

The data fetch and build steps are one-time (unless you want to regenerate). The `.cache/` directory is gitignored; the generated `public/data/` files are committed.

## How it works

A pure engine (`src/engine/`) runs a six-stage pipeline — `tokenize → normalize → lookup → pick → case → reassemble` — over homophone data generated at build time from CMUdict and a word-frequency corpus. The engine substitutes _exact homophones_ only: words whose pronunciation is identical after stress stripping, such as _there/their_, _you/yew/ewe_, _to/two/too_, and _I/eye_. Candidates are ranked best-first in the data file so the most recognizable sound-alike wins most of the time; a reroll button reshuffles picks across the document. The app is 100% client-side with no backend and targets GitHub Pages for hosting. `homophones.json` is approximately 262 KB.

## npm scripts

| Script               | What it does                                      |
|----------------------|---------------------------------------------------|
| `npm run dev`        | Start the Vite dev server with hot reload         |
| `npm run build`      | Bundle and minify to `dist/`                      |
| `npm test`           | Run all Vitest tests                              |
| `npm run data:fetch` | Download source corpora to `.cache/`              |
| `npm run data:build` | Generate `public/data/*.json` from cached sources |

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — system overview: layers, engine stages, file map
- [`docs/build-pipeline.md`](docs/build-pipeline.md) — how to regenerate data, phonetic distance, overrides
- [`docs/decisions.md`](docs/decisions.md) — why each key design decision was made
