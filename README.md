# Populous

Populous simulates eight animal groups in each habitat, with one human population shared by land and water. Each cell on the seeded 1,080 × 1,080 map covers 10 km². Hover or tap a cell to inspect its average temperature and remaining fertility.

## Run locally

From the repository root, run `python3 -m http.server 3000` and open [Populous on localhost](http://localhost:3000). All simulation, rendering, and storage run in the browser.

The atlas has terrain, fertility, label, and lifeform overlays, a per-species census, and a separate population graph. The green fertility layer is visible by default and can be toggled in **Layers**. Brighter green indicates more food. Use the time controls to pause or advance at 1×, 2×, 4×, or Max. Max advances in short bursts with no deliberate delay between ticks. New world replaces the current session after confirmation.

## GitHub Pages and iOS

GitHub Pages serves the root of `feature/earth-food-webs`. The checked-in `index.html` embeds the JavaScript and CSS. Changes to `dist/` can be bundled into the root page by running `npm ci` and `npm run build`, then committing the generated `index.html`. The site runs directly from the published files. [Open Populous](https://shadowfir3.github.io/Populous/)

On iPhone or iPad, open Populous in Safari. The **Install** button shows the Home Screen steps. Tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, and tap **Add**. Launch the Home Screen app once while online to cache it for offline use. The app saves the simulation on the device.

## Simulation

On land, deer, rabbits, and buffalo graze plants and are hunted by foxes, wild dogs, hyenas, and lions. One eight-level route through the water food web runs from algae to plankton, small fish, medium fish, squid, large fish, sharks, and humans. Humans can hunt in either habitat. The census shows each group’s food and its highest level in the web.

Each animal moves at its species' speed. Hungry predators seek prey, and breeding-ready animals seek a nearby mate. Fertility represents plants on land and algae in water. Grassland, Jungle, and Water start with one unit per tile. The other biomes start with one unit per fertile dot, with the sparsest dots in Desert and Polar ice. Hungry grazers favor richer neighboring tiles when their current tile falls short of a meal. Positive fertility grows at a biome-specific rate up to each tile’s capacity, which depends on local moisture. A depleted cell stays barren.

A tick resolves feeding from the top of each food chain before neighboring pairs reproduce. A crowded birth can push older or less reproductive animals along a line into available habitat. An empty world stops ticking.

Predators get two extra ticks without food per level above the grazers before losing health. For example, sharks have 10 ticks of grace and humans have 12. When lions, sharks, and humans run low on food, they search for prey up to eight times farther than their usual habitat range.

The browser saves the seed, tick, display settings, and periodic checkpoints in local storage. A checkpoint records animals, random generator state, fertility changes, and population history. Reopening the same origin restores the checkpoint and replays the remaining ticks. Local history retains individual recent ticks and uses progressively coarser samples for older periods.

The eight-group update can restore checkpoints from the previous 12-species version. Foxes, sharks, and humans enter the simulation at the checkpoint tick alongside its existing inhabitants. If only the seed is available, or the save uses the original seven-species roster, the expanded ecosystem starts at tick zero on the saved map.

## Rendering

The atlas uses layered Canvas 2D. Fractal terrain, shaded relief, and cartographic labels are rendered once per seed. Moving lifeforms are redrawn on a transparent canvas. Simulation speeds change the delay between complete ticks. WebGL supports batched GPU drawing, but the main recurring work here is animal interaction and the static map needs no per-frame upload. The renderer choice reflects this workload. [MDN canvas optimization guide](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) · [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)

Run the model checks with `node --test test/simulation.test.mjs`.
