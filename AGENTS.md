# Populous agent memory

## Purpose and baseline

- Browser ecosystem simulator with a seeded pixel atlas, seven interacting species, a live census, population history, and local session recovery.
- README.md records the product rules, parameters, controls, and commands. Keep it aligned with implemented behavior.
- Upstream is `https://github.com/shadowfir3/Populous.git`. This documentation describes the seven-species implementation on `work`.
- `feature/earth-food-webs` contains a separate twelve-species extension. Inspect the active branch and its save schema before assuming roster compatibility.
- Native JavaScript ES modules, HTML, and CSS. `dist/` is editable source and the served directory. Static hosting requires no build or package installation.

## Entry points

- `dist/index.html` loads `app.mjs`.
- `world.mjs` owns `SIZE`, `CELLS`, `BIOMES`, `rng`, and `generateWorld`.
- `simulation.mjs` owns `SPECIES`, `lifeform`, `Simulation`, and `History`.
- `app.mjs` owns timers, controls, display settings, storage, compression, and deterministic replay.
- `render.mjs` owns Canvas 2D drawing. `art.mjs` owns icons and species illustrations. `style.css` owns layout.
- `test/simulation.test.mjs` uses Node's built-in test runner.
- `.openai/hosting.json` identifies the existing Site and serves `dist/`.

## Model contracts

- Grid is 1,080 × 1,080. Each cell covers 10 km². Position is `y * SIZE + x`. Eight-neighbor movement stops at edges.
- Biome IDs are array indices 0–6 for polar ice, boreal forest, grassland, steppe, desert, jungle, water. Water coverage stays below 20%.
- Terrain generation and simulation each use a seeded random generator. Drawing uses its own seeded generator. Keep random consumption independent of rendering and timing for reproducible replay.
- Species IDs 0–6 are snails, birds, cats, wolves, small fish, amphibians, sharks. Land chain is snails → birds → cats → wolves. Amphibians eat fish and snails. Sharks eat fish and amphibians.
- Habitat checks currently depend on numeric species IDs. Amphibians use both habitats. Fish and sharks use water. The remaining species use land.
- Species IDs also index constructors, counts, occupancy maps, spatial buckets, UI groups, illustrations, rendering, chart series, and saved rows. Update these together and migrate stored data when changing the roster.
- A cell holds at most one animal per species. Different species can share it. Feeding uses explicit prey lists and the fixed order `[3, 6, 2, 5, 1, 4, 0]`.
- `lifeform` keeps reproduction state in `#reproductionState`. `save()` serializes it. Readiness requires age ≥12, health ≥50, saturation ≥42, and countdown zero.
- `Simulation.step()` ages and moves existing animals, resolves feeding and survival, breeds neighboring pairs, removes dead animals, and records history. Newborns act next tick. An empty world returns `false` without advancing.
- A crowded birth tries lower-vigor neighbors first and shifts same-species chains outward into compatible vacant cells. Keep all occupancy and bucket indexes consistent through displacement.
- `animals`, per-species `cells`, per-species `buckets`, and `counts` represent the same population. Use `insert`, `move`, and `remove` to maintain them. Spatial buckets are 24 cells wide. Equal-distance target selection uses specimen ID.
- Grazers deduct fertility. Positive fertility recovers lazily to capacity. Zero remains depleted. `patches` stores `[cell, [remainingFertility, changedTick]]`. `prune()` drops fully recovered records.
- Habitat, diet, and resources govern animal actions. Average temperature is stored for cell inspection.

## Persistence and history

- Session key is `populous.session.v1`. Metadata is `{version, seed, tick, settings}`.
- Checkpoint key is `populous.checkpoint.v1`. Its envelope is `{seed, format, data}`, with format `gzip` or `json`.
- Checkpoint fields are `tick`, `nextId`, `random`, `animals`, `patches`, `history`, and `historyWidth`.
- Animal row order is `[id, species, pos, age, health, saturation, reproductionCountdown]`.
- History row order is `[tick, ...speciesCounts]`. Eighteen levels sample at `4 ** level` intervals. Each level keeps at most `historyWidth + 1` rows. Tick zero seeds every level.
- Terrain comes from the seed. Recovery restores a checkpoint and replays to the metadata tick. Seed-only replay handles a missing checkpoint. Saved random state and ID tie-breaking preserve continuity.
- Preserve older saved sessions when changing parameters, terrain generation, roster, or row formats. Version or migrate incompatible state explicitly.
- Checkpoint compression is asynchronous. Keep the existing source-simulation check so an old checkpoint cannot overwrite a newly generated world.
- Playback schedules complete ticks at `680 / speed` ms. Pause, hidden tabs, generation, reset dialogs, and extinction suspend scheduling. Speed choices are 1, 2, and 4.

## Interface and rendering

- Retain the atlas layout, biome colors, distinct species colors, responsive controls, and accessible names and toggle states.
- Terrain, lifeforms, and labels use separate 1,080 × 1,080 canvases. Redraw static layers on world creation and the animal layer on ticks or visibility changes.
- Drawing switches affect presentation. Census counts and simulation behavior continue independently of visibility.
- Population graph uses species colors, tick on x, count on y, series toggles, zoom, and history position. Detailed zoom is one tick per plot pixel. Older data uses coarser samples.
- New world replaces the current local session after confirmation. Restoring a session keeps its seed, tick, settings, animals, resource changes, and population history.

## Working commands

```sh
python3 -m http.server 3000 --directory dist
node --test test/simulation.test.mjs
git diff --check
```

- Serve over HTTP so native module imports work. Browser use needs local storage and Canvas 2D. Node.js 20+ runs model tests.
- Run model tests after simulation, world, history, or persistence changes. For interface changes, check playback, visibility, graphs, reset, and reload in a browser when available.
- Keep project memory factual, terse, and synchronized with code. Record verification limits accurately.
