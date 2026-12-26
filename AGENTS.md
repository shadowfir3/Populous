# Populous

## Build and compatibility

- Edit application sources in `dist/`. Run `npm run build` and commit the regenerated root `index.html`.
- For every change to a simulation rule or framework definition, update the internal specification in this file and the human-facing rules in `README.md` in the same change.
- Run `npm test`. For UI changes, serve the repository root and check desktop and mobile layouts.
- Keep stored species indices and checkpoint fields backward compatible. Version 4 stores occupied flora tiles as 32-bit words. Older checkpoints reconstruct their original dot-based map and migrate zero-valued patches to bare tiles. Cap loaded breeding cooldowns at each species’ current total.
- Open the latest usable checkpoint for the world seed. Limit startup replay to gaps of at most 96 ticks and 1.5 seconds of replay work. If the checkpoint is unreadable or missing and recovery falls short, keep the previous save until the user chooses to save the temporary recovery or generate a new world.
- Use relative asset URLs so Pages works under `/Populous/`. Update the manifest, iOS icon, and service worker together when asset paths change.

## Simulation rules

- The map is a bounded 1080×1080 grid. Land and aquatic species stay in their respective habitats. Humans use both. Each tile holds at most one lifeform of each species. Preserve the acyclic prey graph and its 15 groups, including the shared human apex.
- A tick advances hunger, age, and cooldown, then moves lifeforms, resolves feeding and deaths in predator-before-prey order, resolves breeding, spreads flora, and records population history. An extinct species stays extinct within the run. Pausing or exhausting all lifeforms stops tick advancement.
- Store and calculate durations in ticks. Display each tick as 15 simulated days on a 360-day calendar. The clock uses padded years and days in fixed-width slots alongside the tick count. Playback targets a 680 ms tick interval at 1× and divides it by 4, 8, or 16 at higher fixed speeds. Max yields between bursts without a fixed delay. Restore a saved 2× setting as 1×.
- Hunger begins below `100/3` satiety. Hungry grazers prefer richer legal neighbors and gain 0.5 satiety per whole unit of plants or algae consumed. Count food in satiety points when deciding whether the current tile can fill the grazer. Hungry predators take at most one listed prey on their tile per tick, restoring satiety to 100. There is no feeding cooldown.
- Positive satiety permits flight from predators within eight tiles. Flight takes movement priority and blocks breeding for the tick. Lions, sharks, and humans search eight times farther below `100/6` satiety and roam in habitat-respecting legs of up to 96 steps when they have no approachable prey.
- Zero satiety triggers starvation grace of 2 ticks per trophic level above grazers, followed by a loss of 3 health per tick. Satiety above 55 restores 1 health per tick, capped at 100. Zero health or reaching the species lifespan causes death.
- Breeding requires satiety of at least `100/3`, health of at least 50, age of at least 12 ticks, zero cooldown, and an eligible mate of the same species on an adjacent tile. A birth costs each parent 20 satiety and resets its cooldown to 20 ticks plus the roster’s species-specific size allowance. Total cooldowns range from 20 to 68 ticks.
- Flora is plants on land and algae in water. Generate the biome and relief layers first. At tick 0, seed one unit where coherent seeded noise on a 14-tile grid falls below `0.08 + 0.51 × biome.fertilityDensity`. Exclude land where the ridge contribution to relief is at least 14. Halve the rounded moisture-adjusted baseline food cap and round down to whole units. Saved flora keeps its occupancy and uses the new cap. Grazed patches with food regrow at the biome recovery rate. Bare tiles require colonization.
- Flora samples the grid with stride 4 on both axes at phase `(tick − 1) % 16`. Advance X each tick and Y every four ticks. The seed and `floor((tick − 1) / 16)` pick one of eight adjacent donor offsets for that cycle. A bare sampled tile off the rocky ridges can gain one unit by rolling its own biome probability when the donor has flora and shares its land or water habitat. The donor keeps its stock. Spread randomness is independent of animals and resumes by seed and tick.
