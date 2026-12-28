# Populous

Watch an ecosystem evolve on a living map. Fifteen groups, from plankton and rabbits to sharks and humans, follow the food web as populations spread, breed, and decline. [Play Populous](https://shadowfir3.github.io/Populous/)

## Reference

- Land and water food webs, including diets, predators, and traits for all 15 groups. [Species guide](species.md)
- Simulation ticks, movement, feeding, breeding, survival, flora, and saved worlds. [Simulation rules](simulation-rules.md)

## Play

- **World atlas** shows the biomes and lifeforms. Click or tap a tile or a nearby lifeform marker to keep the tile’s temperature, food, and its occupants’ health and satiety in view. Click outside the map or press Escape to dismiss the details. Toggle the green **Plants & algae** layer in **Layers**.
- **Species census** shows each group’s population. Tap its icon to highlight its markers on the atlas or tap it again to restore the usual color. The first three highlights are light green, red, and light blue. Tap a name to open its profile, and use the switch beside the population to show or hide the group.
- **Population graph** shows population history and extinctions. Tap a name in the legend to open its profile or its colored dot to toggle the curve.
- **Time controls** show the current tick and elapsed years and days. Play at **1×**, **4×**, **8×**, **16×**, or **Max**. **New world** replaces the current map and population history after confirmation.

The browser or installed app saves your world on the device. A recovery notice shows if startup opened an earlier tick.

## Add to an iPhone or iPad

1. Open the published site in Safari. If you’re inside another app’s browser, tap **Install** in Populous to copy the address into Safari.
2. Tap **Share**. On Safari layouts with a **More** button, open it and choose **Share**.
3. Scroll to **Add to Home Screen**. If the action is missing, tap **Edit Actions** and add it there.
4. Turn on **Open as Web App** if shown, then tap **Add**. Launch the Home Screen app online once to enable offline play.

## Develop

Run `npm test` for the simulation tests. If the build dependency is missing, run `npm ci`. Serve the repository root with `python3 -m http.server 3000` to play locally. [Populous on localhost](http://localhost:3000)

Edit the sources in `dist/`, then run `npm run build` to regenerate the self-contained root `index.html`. GitHub Pages serves the root of `feature/earth-food-webs` under `/Populous/`.
