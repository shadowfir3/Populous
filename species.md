# Species

Populous has seven land groups, seven water groups, and one shared group, humans. The tables use the same names as the census. Plants and algae form trophic level 1, grazers are level 2, and each predator is one level above its highest-level prey.

Levels describe who eats whom. The order in the **Diet** column determines which prey a hungry predator eats when several eligible species share its tile. See [Simulation rules](simulation-rules.md) for feeding, movement, and breeding.

## How to read the traits

- **Base population** is the starting headcount before the world seed varies it by up to about 9%. The census profile shows the actual tick-zero count when it is available.
- **Speed** is the base movement rate in tiles per tick. **Satiety used** is the number of points the lifeform spends each tick.
- **Lifespan** is the maximum age. **Breeding cooldown** is the 20-tick base plus the species’ size allowance. **Starvation grace** is the number of ticks at zero satiety before health starts to drop.
- **Starting individuals** have 100 health and 55–99 satiety. The seed assigns an age below 35% of the species’ lifespan and a cooldown from zero to one tick below its full value. Newborns start at age zero with 100 health, 65 satiety, and the full cooldown.

## Land species

Deer, rabbits, and buffalo graze on plants. Deer have the largest base land population. Rabbits have the shortest breeding cooldown among land grazers, and buffalo have the longest. Wild dogs and foxes hunt the same prey with different feeding priorities. Lions have an extended hunting range when severely hungry, and humans can hunt them.

| Species | Level | Diet | Hunted by |
|---|---:|---|---|
| Deer | 2 | Plants | Wild dogs, lions, foxes |
| Rabbits | 2 | Plants | Wild dogs, hyenas, foxes |
| Buffalo | 2 | Plants | Hyenas, lions, humans |
| Wild dogs | 3 | Deer, rabbits | None |
| Hyenas | 3 | Rabbits, buffalo | None |
| Lions | 3 | Deer, buffalo | Humans |
| Foxes | 3 | Rabbits, deer | None |

| Species | Base population | Speed (tiles/tick) | Satiety used (points/tick) | Lifespan (ticks) | Breeding cooldown (ticks) | Starvation grace (ticks) |
|---|---:|---:|---:|---:|---:|---:|
| Deer | 450 | 0.82 | 0.51 | 800 | 44 | 0 |
| Rabbits | 405 | 0.75 | 0.47 | 790 | 25 | 0 |
| Buffalo | 350 | 0.66 | 0.46 | 910 | 68 | 0 |
| Wild dogs | 63 | 1.56 | 0.19 | 1,190 | 36 | 2 |
| Hyenas | 58 | 1.47 | 0.18 | 1,260 | 42 | 2 |
| Lions | 51 | 1.55 | 0.16 | 1,400 | 58 | 2 |
| Foxes | 35 | 1.38 | 0.12 | 1,200 | 32 | 2 |

## Water species

Plankton and shrimp eat algae. Small and medium fish hunt both grazers, and medium fish also eat small fish. Squid and large fish link those groups to sharks. Large fish have the fastest base movement rate in the roster. Sharks are the highest-level water-only group and can search up to 400 tiles for prey when severely hungry.

| Species | Level | Diet | Hunted by |
|---|---:|---|---|
| Plankton | 2 | Algae | Small fish, medium fish |
| Shrimp | 2 | Algae | Small fish, medium fish |
| Small fish | 3 | Plankton, shrimp | Medium fish, squid |
| Medium fish | 4 | Small fish, shrimp, plankton | Squid, large fish |
| Squid | 5 | Small fish, medium fish | Large fish, sharks |
| Large fish | 6 | Medium fish, squid | Sharks, humans |
| Sharks | 7 | Large fish, squid | Humans |

| Species | Base population | Speed (tiles/tick) | Satiety used (points/tick) | Lifespan (ticks) | Breeding cooldown (ticks) | Starvation grace (ticks) |
|---|---:|---:|---:|---:|---:|---:|
| Plankton | 445 | 0.58 | 0.74 | 580 | 20 | 0 |
| Shrimp | 405 | 0.78 | 0.67 | 645 | 22 | 0 |
| Small fish | 120 | 1.24 | 0.15 | 990 | 24 | 2 |
| Medium fish | 107 | 1.34 | 0.115 | 920 | 28 | 4 |
| Squid | 42 | 1.65 | 0.085 | 1,200 | 33 | 6 |
| Large fish | 30 | 1.87 | 0.075 | 1,490 | 47 | 8 |
| Sharks | 16 | 1.82 | 0.045 | 1,510 | 68 | 10 |

## Humans

Humans can move and hunt on land and in water. They occupy trophic level 8 with no predators. Their feeding priority is lions, sharks, buffalo, then large fish. When severely hungry, humans can search up to 512 tiles for prey. Their maximum age of 1,740 ticks corresponds to 72 years and 6 months on the simulation clock.

| Base population | Speed (tiles/tick) | Satiety used (points/tick) | Lifespan (ticks) | Breeding cooldown (ticks) | Starvation grace (ticks) |
|---:|---:|---:|---:|---:|---:|
| 28 | 1.55 | 0.037 | 1,740 | 50 | 12 |

[Back to the README](README.md)
