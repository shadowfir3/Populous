# Populous

## Build and compatibility

- Edit application sources in `dist/`. Run `npm run build` and commit the regenerated root `index.html`.
- Run `npm test`. For UI changes, serve the repository root and check desktop and mobile layouts.
- Keep stored species indices and checkpoint fields backward compatible. Version 4 stores occupied flora tiles as 32-bit words. Older checkpoints derive occupancy from the seeded initial map and migrate zero-valued patches to bare tiles.
- Use relative asset URLs so Pages works under `/Populous/`. Update the manifest, iOS icon, and service worker together when asset paths change.

## Simulation rules

- The map is a bounded 1080×1080 grid. Land and aquatic species stay in their respective habitats. Humans use both. Each tile holds at most one lifeform of each species. Preserve the acyclic prey graph and its 15 groups, including the shared human apex.
- A tick advances hunger, age, and cooldown, then moves lifeforms, resolves feeding and deaths in predator-before-prey order, resolves breeding, spreads flora, and records population history. An extinct species stays extinct within the run. Pausing or exhausting all lifeforms stops tick advancement.
- Hunger begins below `100/3` satiety. Hungry grazers prefer richer legal neighbors and consume local food one-for-one. Hungry predators take at most one listed prey on their tile per tick, restoring satiety to 100. There is no feeding cooldown.
- Positive satiety permits flight from predators within eight tiles. Flight takes movement priority and blocks breeding for the tick. Lions, sharks, and humans search eight times farther below `100/6` satiety and roam in habitat-respecting legs of up to 96 steps when they have no approachable prey.
- Zero satiety triggers starvation grace of 2 ticks per trophic level above grazers, followed by a loss of 3 health per tick. Satiety above 55 restores 1 health per tick, capped at 100. Zero health or reaching the species lifespan causes death.
- Breeding requires satiety of at least `100/3`, health of at least 50, age of at least 12 ticks, zero cooldown, and an eligible mate of the same species on an adjacent tile. A birth costs each parent 20 satiety and resets its cooldown. Grazer cooldowns are species-specific. Predator cooldown is `145 + 22 × (level − 3)` ticks.
- Flora is plants on land and algae in water. Each tile has a moisture-adjusted cap. At tick 0, the biome’s base probability seeds one food unit. Grazed patches with food grow from their remaining amount at the biome recovery rate. Bare tiles require colonization. Flora occupancy and the sparse growth patches represent separate state.
- Flora samples the grid with stride 4 on both axes at phase `(tick − 1) % 16`. X takes the first four offsets before Y advances. The seed picks one nonzero adjacent donor offset for the run. A bare sampled tile can gain one unit by rolling its own biome’s base probability when the donor has flora and shares its land or water habitat. The donor retains its stock. Spread uses seeded randomness independent of animals and resumes by seed and tick.
- Update the relevant rules in README.md when changing simulation behavior.
