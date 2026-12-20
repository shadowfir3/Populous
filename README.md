# Populous

Watch an ecosystem evolve on a living map. Fifteen groups, from plankton and rabbits to sharks and humans, follow the food web as populations spread, breed, and decline. [Play Populous](https://shadowfir3.github.io/Populous/)

## Play

- **World atlas** shows the biomes and lifeforms. Tap or hover over a tile to see its temperature and food. The green layer shows current fertility and can be toggled in **Layers**.
- **Species census** shows each group’s population and diet. Tap a group to show or hide its lifeforms on the atlas.
- **Population graph** labels each population curve and marks extinctions with dashed lines and skull-and-crossbones. A tick marked **≈** comes from older, less detailed history. Tap a name in the legend to show or hide that group.
- **Time controls** let you pause or run at **1×**, **2×**, **4×**, or **Max**. **New world** replaces the current map and population history after confirmation.

The browser or installed app saves your world on the device.

## Add to an iPhone or iPad

1. Open the published site in Safari. If you’re inside another app’s browser, tap **Install** in Populous to copy the address into Safari.
2. Tap **Share**. On Safari layouts with a **More** button, open it and choose **Share**.
3. Scroll to **Add to Home Screen**. If the action is missing, tap **Edit Actions** and add it there.
4. Turn on **Open as Web App** if shown, then tap **Add**. Launch the Home Screen app online once to enable offline play.

## How lifeforms work

| Rule | What happens |
|---|---|
| Flight | A lifeform with positive satiety flees the nearest predator that can eat it within eight tiles and skips breeding that tick. A starving lifeform keeps seeking food. |
| Food | Below one-third satiety, predators seek prey and grazers seek richer tiles unless they are fleeing. A predator eats one prey animal on its tile and refills its satiety. A grazer consumes local fertility. |
| Breeding | At one-third satiety or higher, a healthy adult with zero cooldown can seek an eligible mate of the same species. Both parents spend 20 satiety after a successful birth. |
| Breeding cooldown | Grazers have species-specific cooldowns. Predators wait 145 ticks at level 3, plus 22 ticks for each higher level. |
| Survival | Predators get two extra ticks at zero satiety per level above grazers before losing health. Severely hungry lions, sharks, and humans search up to eight times farther. |
| Roaming | Hungry lions, sharks, and humans without prey they can approach travel through their habitat in legs of up to 96 steps. They turn when blocked and resume hunting as soon as they find prey they can approach. |
| Habitat | Land and aquatic species stay in their habitat. Humans use both. Each tile holds at most one individual of each species. |

Fertility represents plants on land and algae in water. Grassland, Jungle, and Water start with one unit per tile. The other biomes have scattered fertile tiles, with fewer in deserts and polar ice. Food grows at a biome-specific rate up to the tile’s capacity. The current caps are 51 in grassland, 54 in jungle, and 48 in water before applying local moisture. A depleted tile stays barren.

## Develop

Serve the repository root with `python3 -m http.server 3000` and open [Populous on localhost](http://localhost:3000). Run `npm test` for the simulation tests. If the build dependency is missing, run `npm ci`.

Edit the sources in `dist/`, then run `npm run build` to regenerate the self-contained root `index.html`. GitHub Pages serves the root of `feature/earth-food-webs` under `/Populous/`.
