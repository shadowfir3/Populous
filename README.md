# Populous

Watch an ecosystem evolve on a living map. Fifteen groups, from plankton and rabbits to sharks and humans, follow the food web as populations spread, breed, and decline. [Play Populous](https://shadowfir3.github.io/Populous/)

## Play

- **World atlas** shows the biomes and lifeforms. Click or tap a tile or a nearby lifeform marker to keep the tile’s temperature, food, and its occupants’ health and satiety in view. Click outside the map or press Escape to dismiss the details. Toggle the green **Plants & algae** layer in **Layers**.
- **Species census** shows each group’s population and diet. Tap a name for its starting values, breeding cooldown, diet, predators, and survival stats. Use the switch beside the population to show or hide that group on the atlas.
- **Population graph** labels each population curve and marks extinctions with dashed lines and skull-and-crossbones. Tap a name in the legend for species details or its colored dot to toggle the curve. A tick marked **≈** comes from older, less detailed history.
- **Time controls** show world age beside the tick count in a fixed-width format such as **0001y 045d**. Each tick represents 15 simulated days on a 360-day calendar. The model’s 1,740-tick human lifespan reads as 72 years and 6 months. Play at **1×**, **4×**, **8×**, **16×**, or **Max**. Playback speed controls how quickly those ticks pass on your device. **New world** replaces the current map and population history after confirmation.

The browser or installed app saves your world on the device.

On startup, Populous restores the latest usable checkpoint and catches up a short gap when possible. A recovery notice shows if the world opened at an earlier tick. If no checkpoint can be opened, Populous can open a temporary recovery from the same world seed. Choose **Save this recovery** to replace the previous save.

## Add to an iPhone or iPad

1. Open the published site in Safari. If you’re inside another app’s browser, tap **Install** in Populous to copy the address into Safari.
2. Tap **Share**. On Safari layouts with a **More** button, open it and choose **Share**.
3. Scroll to **Add to Home Screen**. If the action is missing, tap **Edit Actions** and add it there.
4. Turn on **Open as Web App** if shown, then tap **Add**. Launch the Home Screen app online once to enable offline play.

## Feeding

Satiety drops each tick at a rate set by the species. Below one-third satiety, lifeforms seek food. A grazer favors a nearby tile in its habitat with more food. A predator approaches prey from its species’ diet. A lifeform with positive satiety that senses a predator within eight tiles tries to flee before pursuing food or a mate.

Feeding happens after movement. A hungry grazer eats plants on land or algae in water from the tile it ends on. Each food unit restores half a point of satiety, up to 100. A hungry predator eats one eligible prey animal on its tile and refills to 100. Predators feed before their prey. Feeding has no cooldown, even for the largest predators. Species have different hunger rates and starvation grace periods.

## Flora growth and spread

Flora means plants on land and algae in water. After drawing the biome map, the simulation uses the world seed to place clusters of flora. Patches are densest in grassland, jungle, and water, and desert patches are rare. Rocky mountain ridges start bare. Each covered tile starts with one food unit and grows at its biome’s rate. Local food caps are half the original moisture-adjusted caps, rounded down to whole units.

A tile with zero food, whether it started bare or was grazed clean, can turn green again through spread. At the start of each 16-tick cycle, the simulation draws one of the eight neighboring directions from the world seed and cycle number. It uses that direction until the next cycle. An empty tile can receive flora if its neighbor in that direction has food and both tiles are on land or both are in water. Rocky ridges and map edges block new growth from spread. Lifeforms can occupy either tile.

At the end of each tick, the simulation checks every fourth column on every fourth row. It shifts one column each tick and advances the row offset after every four ticks, so it checks every tile once in 16 ticks. If a checked tile has a suitable neighbor, the empty tile’s biome determines the chance of spread. Success adds one food unit to the empty tile. The neighbor keeps its food.

| Biome | Food cap before moisture | Spread chance per eligible check | Ticks per food unit |
|---|---:|---:|---:|
| Polar ice | 5 | 4% | 30 |
| Boreal forest | 23 | 65% | 6.25 |
| Grassland | 25 | 100% | 3.75 |
| Steppe | 14 | 32% | 11.25 |
| Desert | 5 | 8% | 22.5 |
| Jungle | 27 | 100% | 2.5 |
| Water | 24 | 100% | 5 |

Growth adds whole food units on simulation ticks. The starting share of green tiles varies with the seed and terrain.

## Breeding and survival

| Rule | What happens |
|---|---|
| Breeding | At one-third satiety or higher, a lifeform at least 12 ticks old with 50 health or more and zero cooldown can seek an eligible mate of the same species. Fleeing blocks breeding for that tick. Both parents spend 20 satiety after a successful birth. |
| Breeding cooldown | Every species waits 20 ticks plus a size-based allowance. Plankton wait 20 ticks, rabbits 25, humans 50, lions 58, and buffalo and sharks 68. |
| Survival | Predators get two extra ticks at zero satiety per level above grazers before losing health. Severely hungry lions, sharks, and humans search up to eight times farther. |
| Roaming | Hungry lions, sharks, and humans without prey they can approach travel through their habitat in legs of up to 96 steps. They turn when blocked and resume hunting as soon as they find prey they can approach. |
| Habitat | Land and aquatic species stay in their habitat. Humans use both. Each tile holds at most one individual of each species. |

## Develop

Serve the repository root with `python3 -m http.server 3000` and open [Populous on localhost](http://localhost:3000). Run `npm test` for the simulation tests. If the build dependency is missing, run `npm ci`.

Edit the sources in `dist/`, then run `npm run build` to regenerate the self-contained root `index.html`. GitHub Pages serves the root of `feature/earth-food-webs` under `/Populous/`.

Checkpoint version 4 stores flora coverage and growth. Existing checkpoints keep their established flora. Reloaded breeding cooldowns are capped at the new species totals.
