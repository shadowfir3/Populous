# Species

Populous has seven land groups, seven water groups, and one shared group, humans. The tables use the same names as the census. Plants and algae form trophic level 1, grazers are level 2, and each predator is one level above its highest-level prey.

Levels describe who eats whom. The order in the **Diet** column determines which prey a hungry predator eats when several eligible species share its tile. See [Simulation rules](simulation-rules.md) for feeding, movement, and breeding.

## How to read the traits

- **Base population** is the starting headcount before the world seed varies it by up to about 9%. The census profile shows the actual tick-zero count when it is available.
- **Speed** is the base movement rate in tiles per tick. **Satiety used** is the number of points the lifeform spends each tick.
- **Lifespan** is the maximum age in the simulation. One simulation year is 24 ticks. **Breeding cooldown** comes from a reference breeding interval where available, or from the 20-tick base plus a size allowance. **Starvation grace** is the number of ticks at zero satiety before health starts to drop.
- **Starting individuals** have 100 health and 55–99 satiety. The seed assigns an age below 35% of the species’ lifespan and a cooldown from zero to one tick below its full value. Newborns start at age zero with 100 health, 65 satiety, and the full cooldown.

## Land species

Deer, rabbits, and buffalo graze on plants. Deer have the largest base land population. Rabbits have the shortest breeding cooldown among land grazers, and buffalo have the longest. Wild dogs and foxes hunt the same prey with different feeding priorities. Lions have an extended hunting range when severely hungry, and humans can hunt them.

| Species | Level | Diet | Hunted by |
|---|---:|---|---|
| Deer | 2 | Plants | Wild dogs, lions, foxes, humans |
| Rabbits | 2 | Plants | Wild dogs, hyenas, foxes, humans |
| Buffalo | 2 | Plants | Hyenas, lions, humans |
| Wild dogs | 3 | Deer, rabbits | None |
| Hyenas | 3 | Rabbits, buffalo | None |
| Lions | 3 | Deer, buffalo | Humans |
| Foxes | 3 | Rabbits, deer | None |

| Species | Base population | Speed (tiles/tick) | Satiety used (points/tick) | Lifespan (years / ticks) | Breeding cooldown (ticks) | Starvation grace (ticks) |
|---|---:|---:|---:|---:|---:|---:|
| Deer | 450 | 0.82 | 0.51 | 15 / 360 | 44 | 0 |
| Rabbits | 405 | 0.75 | 0.47 | 10 / 240 | 25 | 0 |
| Buffalo | 350 | 0.66 | 0.46 | 23 / 552 | 68 | 0 |
| Wild dogs | 63 | 1.56 | 0.19 | 12 / 288 | 24 | 2 |
| Hyenas | 58 | 1.47 | 0.18 | 20 / 480 | 30 | 2 |
| Lions | 51 | 1.55 | 0.16 | 16 / 384 | 43 | 2 |
| Foxes | 35 | 1.38 | 0.12 | 10 / 240 | 24 | 2 |

## Water species

Plankton and shrimp eat algae. Small and medium fish hunt both grazers, and medium fish also eat small fish. Squid and large fish link those groups to sharks. Large fish have the fastest base movement rate in the roster. Sharks are the highest-level water-only group and can search up to 400 tiles for prey when severely hungry.

| Species | Level | Diet | Hunted by |
|---|---:|---|---|
| Plankton | 2 | Algae | Small fish, medium fish |
| Shrimp | 2 | Algae | Small fish, medium fish, humans |
| Small fish | 3 | Plankton, shrimp | Medium fish, squid, humans |
| Medium fish | 4 | Small fish, shrimp, plankton | Squid, large fish, humans |
| Squid | 5 | Small fish, medium fish | Large fish, sharks, humans |
| Large fish | 6 | Medium fish, squid | Sharks, humans |
| Sharks | 7 | Large fish, squid | Humans |

| Species | Base population | Speed (tiles/tick) | Satiety used (points/tick) | Lifespan (years / ticks) | Breeding cooldown (ticks) | Starvation grace (ticks) |
|---|---:|---:|---:|---:|---:|---:|
| Plankton | 445 | 0.58 | 0.74 | 2 / 48 | 20 | 0 |
| Shrimp | 405 | 0.78 | 0.67 | 7 / 168 | 22 | 0 |
| Small fish | 120 | 1.24 | 0.15 | 3.5 / 84 | 24 | 2 |
| Medium fish | 107 | 1.34 | 0.115 | 20 / 480 | 24 | 4 |
| Squid | 42 | 1.65 | 0.085 | 3 / 72 | 24 | 6 |
| Large fish | 30 | 1.87 | 0.075 | 39 / 936 | 24 | 8 |
| Sharks | 16 | 1.82 | 0.045 | 20 / 480 | 49 | 10 |

## Humans

Humans can move and hunt on land and in water. They occupy trophic level 8 with no predators. Hungry humans pursue the closest prey they can approach and can search up to 512 tiles when severely hungry. They eat at most one animal on their tile per tick, with feeding priority and satiety gain given by the table. Satiety is capped at 100.

| Base population | Speed (tiles/tick) | Satiety used (points/tick) | Lifespan (years / ticks) | Breeding cooldown (ticks) | Starvation grace (ticks) |
|---:|---:|---:|---:|---:|---:|
| 28 | 1.55 | 0.037 | 72.5 / 1,740 | 43 | 12 |

| Prey in feeding order | Satiety gained |
|---|---:|
| Lions, sharks | 100 |
| Buffalo | 85 |
| Large fish | 65 |
| Deer | 55 |
| Squid | 30 |
| Medium fish | 20 |
| Rabbits | 18 |
| Small fish | 8 |
| Shrimp | 6 |

## Lifespan sources

The age at which a lifeform dies is a model cap. Individuals can die earlier from predation or poor health. The land caps use representative wild lifespans or practical estimates for each group. Captive longevity records help put those estimates in context.

| Group | Representative species | Basis for the cap |
|---|---|---|
| Deer | White-tailed deer (*Odocoileus virginianus*) | 15-year model cap for wild deer. AnAge reports 23 years in captivity. |
| Rabbits | European rabbit (*Oryctolagus cuniculus*) | User-set 10-year ceiling. AnAge reports 13 years in captivity. |
| Buffalo | African buffalo (*Syncerus caffer*) | 23-year wild-life model estimate. AnAge reports 32.8 years in captivity. |
| Wild dogs | African wild dog (*Lycaon pictus*) | Upper end of the field guide’s 10–12-year lifespan. |
| Hyenas | Spotted hyena (*Crocuta crocuta*) | Rounded from about 20.5 years between birth and last sighting for a wild individual in the Mara Hyena Project data. |
| Lions | Lion (*Panthera leo*) | 16-year model cap allows for older adults beyond the commonly cited 10–14 years in the wild. |
| Foxes | Red fox (*Vulpes vulpes*) | 10-year model cap for an unusually old wild fox. AnAge reports 21.3 years in captivity. |
| Plankton | Antarctic copepod (*Calanoides acutus*) | Two-year model cap informed by seasonal copepod life-cycle studies. |
| Shrimp | Antarctic krill (*Euphausia superba*) | Seven-year model cap based on reported lifespans above six years. |
| Small fish | Antarctic lanternfish (*Electrona antarctica*) | FishBase wild maximum age, reference 94119. |
| Medium fish | Antarctic silverfish (*Pleuragramma antarctica*) | FishBase wild maximum age, reference 5216. |
| Squid | Glacial squid (*Psychroteuthis glacialis*) | Three-year model estimate that gives squid time to find a mate under the annual breeding cooldown. SeaLifeBase has no maximum age for this species. |
| Large fish | Antarctic toothfish (*Dissostichus mawsoni*) | FishBase wild maximum age, reference 88081. |
| Sharks | Blue shark (*Prionace glauca*) | FishBase wild maximum age, reference 27347. |
| Humans | Human (*Homo sapiens*) | Existing 72.5-year model cap, close to global life expectancy. AnAge lists a verified record of 122.5 years. |

Mammal and human references. [AnAge data snapshot](https://github.com/trwilcoxson/animal-longevity-analysis/blob/4beecc5510b822154996126fafd1fd31509bfbf1/data/anage_data.txt) · [African wild dog field guide](https://github.com/zooniverse-glacier/snapshot-wisconsin/blob/0fabcbd67951329c07f17f029db893f8784c163a/app/lib/field-guide-content/wild_dog.coffee) · [Mara Hyena Project cohort data](https://github.com/laubach/hyena_toxo_boldness/blob/995ab23498397c72eea414549f8a59ca532d1ed9/data/02_toxo_detrmnt_data.RData) · [Lion overview](https://en.wikipedia.org/wiki/Lion) · [Fox overview](https://en.wikipedia.org/wiki/Fox) · [World Bank life expectancy](https://data.worldbank.org/indicator/SP.DYN.LE00.IN)

Aquatic references. [Antarctic copepod life cycles](https://doi.org/10.1016/1054-3139(95)80068-9) · [Krill life cycle](https://en.wikipedia.org/wiki/Krill#Life_cycle) · [FishBase release](https://github.com/ropensci/rfishbase/releases/tag/fb-21.06) · [SeaLifeBase release](https://github.com/ropensci/rfishbase/releases/tag/slb-21.08)

## Breeding interval sources

The simulation divides each reference interval by 15 days and rounds to the nearest tick. For mammals, the interval is the time between births or litters. For seasonally spawning fish, an annual opportunity is used as the model interval. Individual fish may skip seasons.

| Group | Representative species | Basis | Days used | Cooldown (ticks) |
|---|---|---|---:|---:|
| Wild dogs | African wild dog (*Lycaon pictus*) | AnAge inter-litter interval | 362 | 24 |
| Hyenas | Spotted hyena (*Crocuta crocuta*) | AnAge inter-litter interval | 449 | 30 |
| Lions | Lion (*Panthera leo*) | AnAge inter-litter interval | 649 | 43 |
| Foxes | Red fox (*Vulpes vulpes*) | AnAge inter-litter interval | 365 | 24 |
| Medium fish | Antarctic silverfish (*Pleuragramma antarctica*) | FishBase seasonal spawning records | 365 | 24 |
| Squid | Glacial squid (*Psychroteuthis glacialis*) | Annual cohort proxy for a squid that typically breeds once | 365 | 24 |
| Large fish | Antarctic toothfish (*Dissostichus mawsoni*) | FishBase records August–September spawning in the Ross Sea | 365 | 24 |
| Sharks | Blue shark (*Prionace glauca*) | FishBase record of half a spawning cycle per year | 730 | 49 |
| Humans | Human (*Homo sapiens*) | AnAge interbirth interval | 639 | 43 |

The shark calibration uses the two-year FishBase estimate. AnAge reports a shorter interval of 365 days for blue shark. SeaLifeBase describes adult squid dying after spawning or brooding. The one-year squid value is a gameplay proxy for cohort turnover.

Sources for the intervals and reproductive modes. [AnAge](https://genomics.senescence.info/species/) · [AnAge data snapshot](https://github.com/trwilcoxson/animal-longevity-analysis/blob/4beecc5510b822154996126fafd1fd31509bfbf1/data/anage_data.txt) · [FishBase release](https://github.com/ropensci/rfishbase/releases/tag/fb-21.06) · [SeaLifeBase release](https://github.com/ropensci/rfishbase/releases/tag/slb-21.08)

[Back to the README](README.md)
