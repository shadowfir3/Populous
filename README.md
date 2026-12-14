# Populous

Populous is a browser ecosystem simulator. A generated pixel atlas shows how food, habitat, movement, reproduction, and resource exhaustion change interacting populations. Each species appears as colored dots. A census and population graph expose the results over time.

## Run

Serve the repository's `dist/` directory over HTTP.

```sh
python3 -m http.server 3000 --directory dist
```

Open [Populous locally](http://localhost:3000). A modern browser runs the entire application. Python serves static files. JavaScript uses native ES modules and browser APIs. The application has no package dependencies or build step. Node.js 20+ runs the model tests.

```sh
node --test test/simulation.test.mjs
git diff --check
```

## World

- The simulation grid and map canvases are 1,080 × 1,080 cells. One cell represents 10 km², giving 11,664,000 km² in total. Resizing the display preserves this grid.
- Each new world receives a random 32-bit seed. Fractal elevation, moisture, and latitude determine terrain. Identical seeds reproduce the map.
- Polar ice lies near the north and south edges. Boreal forest, grassland, steppe, desert, and jungle occur toward the equator. Moisture and elevation vary their boundaries.
- Low elevations form water bodies of different sizes. The water target varies from 15.8% to 19.7% of the grid. Quantized elevation determines the final coverage, capped below 20%.
- Each cell has a biome, fixed average temperature in °C, fertility capacity, and current fertility. Temperature describes the terrain. Habitat and food govern animal behavior.
- Coordinates stop at the map edges. Movement and reproduction use eight neighbors, including diagonals.

## Fertility

Snails consume land fertility. Small fish consume water fertility, representing plankton. Grazing subtracts the amount eaten during that tick. A cell with positive fertility recovers toward its capacity. A cell depleted to zero stays barren.

| Biome | Base capacity | Ticks per recovered unit |
| --- | ---: | ---: |
| Polar ice | 34 | 24 |
| Boreal forest | 157 | 5 |
| Grassland | 202 | 3 |
| Steppe | 93 | 9 |
| Desert | 38 | 18 |
| Jungle | 244 | 2 |
| Water | 191 | 4 |

Local capacity is `round(base × (0.87 + 0.13 × moisture))`, with moisture normalized to 0–1. Recovery adds one unit per interval in the table, up to local capacity. The model stores changed cells sparsely and calculates recovery when queried.

## Species

Every specimen inherits from `lifeform`. It has an ID-derived name, species, position, age, health, saturation, and a private reproduction countdown. Species define movement speed, hunger rate, breeding interval, lifespan, habitat, diet, and color. Saturation ranges from 0 to 100. Higher values mean a fuller animal.

| Species | Habitat | Food | Speed | Breeding interval | Hunger | Lifespan | Initial base | Color |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Snails | Land | Local fertility | 0.18 | 78 | 0.80 | 610 | 920 | `#b76f39` |
| Birds | Land | Snails | 2.40 | 115 | 0.53 | 850 | 344 | `#4c869e` |
| Cats | Land | Birds | 1.65 | 165 | 0.34 | 1050 | 134 | `#b58843` |
| Wolves | Land | Cats | 1.90 | 230 | 0.24 | 1380 | 56 | `#855e86` |
| Small fish | Water | Local fertility | 1.20 | 68 | 0.85 | 540 | 702 | `#348f8c` |
| Amphibians | Land and water | Small fish, snails | 0.74 | 117 | 0.49 | 790 | 227 | `#759348` |
| Sharks | Water | Small fish, amphibians | 2.10 | 205 | 0.29 | 1200 | 71 | `#526c8c` |

Speed gives the expected movement budget in neighboring-cell steps per tick. The breeding interval and lifespan use ticks. Hunger gives saturation lost per tick. Initial counts are rounded after varying each base by ±9%. Animals start in compatible habitats, with clusters and predators often near prey. Age, saturation, and breeding countdown vary at initialization.

## Tick rules

1. Advance the tick. Visit existing animals in order. Each ages by one, reduces its reproduction countdown toward zero, loses its species' hunger amount, then moves within compatible habitat. Hungry predators seek prey within 46 cells. Breeding-ready animals without a prey target seek a ready mate within 25 cells. Other movement is random, with satisfied animals often staying still. Equal-distance targets resolve by specimen ID.
2. Visit species in the order wolves, sharks, cats, amphibians, birds, small fish, snails. For each remaining animal, resolve feeding followed by survival. Below 72 saturation, predators eat one listed prey on the same cell and refill to 100. Grazers consume available fertility toward 100. Zero saturation costs three health. Saturation above 55 restores one health, capped at 100. Animals die at zero health or their species' lifespan.
3. Reproduce eligible neighboring pairs. Remove dead animals from the animal list, prune fully recovered resource records periodically, and record population counts.

Several species can share a cell. Each species has at most one specimen per cell. Predation follows the listed diets and feeding order.

A breeding-ready animal is at least 12 ticks old, has at least 50 health and 42 saturation, and has a zero reproduction countdown. Two ready specimens of the same species in adjacent cells produce one newborn. Each parent loses 20 saturation and restarts its species' countdown. Newborns start at age zero, 100 health, and 65 saturation, with a full countdown. They first act on the following tick.

A birth first seeks a neighboring cell free of its own species. When all compatible neighbors contain that species, the model tries chains beginning with the lowest-vigor neighbor. Vigor favors readiness and health and decreases with relative age. The chain shifts outward along a horizontal, vertical, or diagonal line until a vacant compatible cell is found. If every chain is blocked by habitat or the map edge, the birth waits.

## Controls and history

- **World atlas** shows biome terrain, species dots, labels, a map scale, and live species counts. Hover or tap a cell for coordinates, average temperature, fertility, and capacity.
- **Layers** toggles terrain, lifeforms, and labels. The census has a master lifeform toggle and individual species switches. Visibility controls affect drawing.
- **Pause / Resume** controls ticking. **1× / 2× / 4×** select delays of 680 / 340 / 170 ms between complete ticks, plus processing time. A hidden tab suspends ticking. A world with zero animals stops automatically.
- **Population graph** plots species count vertically against simulation ticks horizontally. Series toggles, zoom, **All ticks**, and a history-position slider control the view. Detailed zoom uses one tick per plot pixel.
- History stores recent individual ticks and older samples at intervals of 4, 16, 64, and subsequent powers of four. Eighteen levels each retain at most `historyWidth + 1` rows. The width starts at the larger of 2,048 and the viewport width and grows for wider viewports.
- **Expand map** opens fullscreen, with an expanded-page fallback. **New world** asks for confirmation, then replaces terrain, animals, resource state, history, and display settings.

## Saved sessions

The browser saves session metadata after ticks and setting changes, and when leaving the page. A full checkpoint is requested after initialization, every 48 ticks, on pause, when the tab becomes hidden, and at extinction.

| Local storage key | Content |
| --- | --- |
| `populous.session.v1` | Version, world seed, latest tick, display and playback settings |
| `populous.checkpoint.v1` | Seed, format, serialized simulation checkpoint |

Checkpoints contain animals, private reproduction countdowns, random generator state, next ID, changed fertility cells, tick, and history. Gzip compression is used when available, with JSON as the fallback. On reopening the same origin, the application regenerates terrain from the seed, restores a compatible checkpoint, and replays complete ticks to the saved tick. If a checkpoint is unavailable, replay starts from the seed. Time advances while the visible simulation runs.

Sessions belong to a browser profile and origin. Changing host or port uses different local storage. Clearing that storage removes the session. A storage error is reported in the interface when metadata cannot be saved.

## Source layout

`dist/` contains the editable application source and is also the static hosting directory.

| File | Responsibility |
| --- | --- |
| `dist/world.mjs` | Seeded random generator, fractal terrain, biome definitions, temperatures, capacities |
| `dist/simulation.mjs` | Species, lifeforms, spatial indexes, tick rules, resource recovery, history, serialization |
| `dist/app.mjs` | Browser controls, timer, inspection, local storage, checkpoint compression and replay |
| `dist/render.mjs` | Terrain, labels, lifeform dots, population chart, census sparkline |
| `dist/art.mjs` | Interface icons, branding, species illustrations |
| `dist/index.html`, `dist/style.css` | Page structure, responsive atlas interface |
| `test/simulation.test.mjs` | Water bounds, save continuity, predation, fertility, crowded births, history, extinction |
| `.openai/hosting.json` | Existing Sites project identity and static directory |
| `AGENTS.md` | Project memory and implementation guidance for coding agents |

The renderer uses layered Canvas 2D. Terrain and cartographic labels are drawn once per generated world. A transparent lifeform layer updates on ticks. This keeps the static map reusable while the changing layer contains only animals. Canvas optimization and WebGL guidance informed this choice. [MDN canvas optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) · [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Static hosting serves the files in `dist/`. The tracked Sites manifest retains the existing project identity. License is MIT. [LICENSE](LICENSE)
