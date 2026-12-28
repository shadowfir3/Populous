# Simulation rules

## World and clock

The world is a bounded grid of 1,080 × 1,080 tiles. Land groups can occupy any land biome, aquatic groups stay in water, and humans can occupy both. Each tile can hold one individual of each species. The world seed determines the map, starting flora, founding populations, and the sequence of random decisions in the simulation. See [Species](species.md) for each group’s habitat, prey, and traits.

One tick represents 15 simulated days on a calendar of 30-day months and 12-month years. The clock displays both the tick and the elapsed years and days. The default **1×** setting targets one tick every 0.68 real seconds. **4×**, **8×**, and **16×** shorten that interval. **Max** runs short bursts of ticks and yields to the browser between them. Pausing stops the clock, as does the death of the last lifeform in the world.

Each tick runs in this order.

1. Each lifeform ages by one tick, spends satiety, advances its breeding cooldown toward zero, and moves.
2. Feeding, health changes, and deaths are resolved. Each predator group is processed before the groups it hunts.
3. Eligible pairs breed.
4. Flora spreads, and the simulation records population counts.

## Movement and feeding

A lifeform can take steps to the eight neighboring tiles in its habitat, within the map boundary. It can move onto a tile occupied by a different species. Its base movement rate determines how many steps it can attempt in a tick.

- **Flight** takes priority when a lifeform has positive satiety and detects a predator within eight tiles that can enter its tile’s habitat. It tries to move away from the closest predator it detects. Flight blocks breeding for the rest of that tick.
- **Food seeking** begins below one-third satiety. Grazers favor adjacent tiles in their habitat with more plants or algae. Predators seek the closest eligible prey within 64 tiles on land or 50 tiles in water. Humans use 64 tiles in either habitat.
- **Extended hunting** applies to lions, sharks, and humans below one-sixth satiety. Their search radius grows eightfold. When hungry and without prey they can approach, they roam within their habitat in legs of up to 96 steps. They turn when blocked and resume hunting as soon as they find reachable prey.
- **Mate seeking** becomes available when a lifeform meets the breeding requirements. It can approach a ready member of the same species within 25 tiles.

Feeding happens on the tile where a hungry lifeform ends its movement. A grazer consumes whole units of plants or algae, each restoring 0.5 satiety points up to 100. A predator eats at most one listed prey on its tile per tick. Humans can hunt both large and small prey. Each meal adds a fixed number of satiety points based on the prey, up to 100 total. If several prey share the tile, humans take the one that yields the most satiety. Other predators refill to 100 after a meal and use their listed prey order. There is no feeding cooldown. [Species diets](species.md) · [Human meal values](species.md#humans)

## Breeding and survival

Breeding requires age of at least 12 ticks, health of at least 50, satiety of at least one-third, and zero cooldown. Both parents must be ready, belong to the same species, and occupy adjacent tiles. Flight earlier in the tick or predator detection at the breeding stage rules out either parent.

A successful birth places one newborn on a legal neighboring tile. Each parent spends 20 satiety and begins its species’ cooldown. Published breeding intervals and seasonal proxies are rounded to the nearest 15-day tick. Other groups use a 20-tick base plus a size allowance. [Breeding interval sources](species.md#breeding-interval-sources)

If every neighboring tile is blocked, the pair abandons the birth and starts migrating. A tile is free for this purpose if it is in the species’ habitat and has space for one more individual of that species. The canceled attempt costs zero satiety and adds zero cooldown. Each migrant seeks a reachable tile with at least three free neighbors and can breed again when it reaches one. Flight and food seeking take priority during migration. A lifeform surrounded by its own species waits for a legal step to open.

At zero satiety, predators receive two ticks of starvation grace per trophic level above the grazers’ level 2. Grazers start losing health immediately at zero satiety. After the grace period, a starving lifeform loses three health per tick. Eating resets the starvation count. Satiety above 55 restores one health per tick, up to 100.

A lifeform dies at zero health or when it reaches its species’ maximum lifespan. Each group’s age limit uses 24 ticks per simulated year. A group is extinct when its last member dies. The population graph marks extinction with a dashed line and a skull-and-crossbones. A tick marked **≈** is estimated from less detailed history. [Species lifespans](species.md#lifespan-sources)

## Flora growth and spread

Flora means plants on land and algae in water. The seed creates clusters of covered tiles. Patches are densest in grassland, jungle, and water, and desert patches are rare. Rocky mountain ridges start bare. Each covered tile starts with one food unit and grows at its biome’s rate. Local food caps are half the original moisture-adjusted caps, rounded down to whole units.

| Biome | Food cap before moisture | Spread chance per eligible check | Ticks per food unit |
|---|---:|---:|---:|
| Polar ice | 5 | 4% | 30 |
| Boreal forest | 23 | 65% | 6.25 |
| Grassland | 25 | 100% | 3.75 |
| Steppe | 14 | 32% | 11.25 |
| Desert | 5 | 8% | 22.5 |
| Jungle | 27 | 100% | 2.5 |
| Water | 24 | 100% | 5 |

Growth adds whole food units on simulation ticks. The starting share of green tiles varies with the seed and terrain. A tile with zero food, whether it started bare or was grazed clean, can turn green again through spread.

1. At the start of each 16-tick cycle, the world seed and cycle number select one of the eight neighboring directions.
2. At the end of each tick, the simulation checks every fourth column on every fourth row. It shifts one column each tick and advances the row offset every four ticks, so it checks every tile once per cycle.
3. A bare tile can receive flora from its neighbor in the selected direction when both tiles are on land or both are in water. Rocky ridges and map edges block spread. Lifeforms can occupy either tile.
4. The destination biome determines the chance of spread. A successful check adds one food unit to the destination while the neighbor keeps its food.

## Saved worlds

The browser or installed app keeps checkpoints on the device. Large checkpoints go into IndexedDB as compressed blobs when the browser supports compression. Checkpoints retain individual ages, active migration, population history, and flora. Loading a checkpoint applies the current food caps and caps remaining breeding cooldowns at their species’ current totals. Individuals at or above their species’ current lifespan can die of old age on the next tick. Map highlight selections are saved with the display settings.

Startup opens the latest usable checkpoint and attempts a short catch-up. A recovery notice shows if the world opened at an earlier tick. If a checkpoint cannot be opened, Populous can open a temporary recovery from the same world seed. Choose **Save this recovery** to replace the previous save.

[Back to the README](README.md)
