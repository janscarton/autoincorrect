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

A pure engine (`src/engine/`) runs a seven-stage pipeline — `normalize → tokenize → lookup → score → pick → case → reassemble` — over homophone data generated at build time from CMUdict and a word-frequency corpus. A thin vanilla-JS UI calls the engine on each input change and renders output with a chaos slider (Exact · Loose · Near · Unhinged) and a reroll button. The app is 100% client-side with no backend.

## npm scripts

| Script               | What it does                                          |
|----------------------|-------------------------------------------------------|
| `npm run dev`        | Start the Vite dev server with hot reload             |
| `npm run build`      | Bundle and minify to `dist/`                          |
| `npm test`           | Run all Vitest tests                                  |
| `npm run data:fetch` | Download source corpora to `.cache/`                  |
| `npm run data:build` | Generate `public/data/*.json` from cached sources     |

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — system overview: layers, engine stages, file map
- [`docs/build-pipeline.md`](docs/build-pipeline.md) — how to regenerate data, tier definitions, overrides
- [`docs/decisions.md`](docs/decisions.md) — why each key design decision was made
