# Populous

Populous simulates six land and six water species on a seeded 1,080 × 1,080 biome map. Each cell covers 10 km². Hover or tap a cell to inspect its average temperature and remaining fertility.

## Run locally

From the repository root, run `python3 -m http.server 8080 --directory dist` and open [Populous on localhost](http://localhost:8080). All simulation, rendering, and storage run in the browser. The app has no package dependencies.

The atlas has terrain, label, and lifeform overlays, a per-species census, and a separate population graph. Use the time controls to pause or advance at 1×, 2×, or 4×. New world replaces the current session after confirmation.

## Simulation

The terrestrial web links Grant’s gazelles, oribis, and waterbucks to African wild dogs, spotted hyenas, and lions. The aquatic web links Antarctic copepods and krill to lanternfish and silverfish, which feed Antarctic squid. Toothfish hunt squid and silverfish. [African mammal food-web dataset](https://doi.org/10.5061/dryad.zkh1893nh) · [Weddell Sea diet records](https://github.com/EcoComplex/SouthMetawebs/blob/main/Data/WeddellSea_links_standarized.csv)

Each animal moves at its species' speed. Hungry predators seek prey, and breeding-ready animals seek a nearby mate. Fertility represents vegetation on land and phytoplankton in water. When a hungry grazer’s current tile falls short of a full meal, it favors a richer neighboring tile in its habitat. Biome base fertility is halved and capped at 85 in Grassland, 90 in Jungle, and 80 in Water before applying local moisture. Positive fertility recovers at a biome-specific rate up to each tile’s capacity. A depleted cell stays barren.

A tick resolves feeding from the top of each food chain before neighboring pairs reproduce. A crowded birth can push older or less reproductive animals along a line into available habitat. An empty world stops ticking.

The browser saves the seed, tick, display settings, and periodic checkpoints in local storage. A checkpoint records animals, random generator state, fertility changes, and population history. Reopening the same origin restores the checkpoint and replays the remaining ticks. Local history retains individual recent ticks and uses progressively coarser samples for older periods.

Opening a world saved with the original seven-species roster starts the new ecosystem at tick zero using the saved terrain seed and general display settings. The original save stays available to the first-run version.

## Rendering

The atlas uses layered Canvas 2D. Fractal terrain, shaded relief, and cartographic labels are rendered once per seed. Moving lifeforms are redrawn on a transparent canvas. Simulation speeds change the delay between complete ticks. WebGL supports batched GPU drawing, but the main recurring work here is animal interaction and the static map needs no per-frame upload. The renderer choice reflects this workload. [MDN canvas optimization guide](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) · [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Run the model checks with `node --test test/simulation.test.mjs`.
