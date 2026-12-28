import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOMES,CELLS,generateWorld,SIZE,WATER_BIOME} from '../dist/world.mjs';
import {Simulation,History,SPECIES,breedingAge,predatorsBySpecies} from '../dist/simulation.mjs';
import {ticksPerYear} from '../dist/time.mjs';

const world=generateWorld(532179);
function empty(map=world){
  const flora=new Uint32Array(Math.ceil(CELLS/32));
  for(let p=0;p<CELLS;p++)if(map.initialFlora[p])flora[p>>>5]|=1<<(p&31);
  return new Simulation(map,{tick:0,nextId:1,random:42,animals:[],flora,patches:[],history:[]});
}
const land=world.terrain.findIndex((b,i)=>b===2&&world.initialFlora[i]&&i>SIZE*2&&i%SIZE>5&&i%SIZE<SIZE-5&&world.terrain[i+1]===2);
const water=world.terrain.findIndex((b,i)=>b===WATER_BIOME&&world.initialFlora[i]);
const species=id=>SPECIES.findIndex(s=>s.id===id);
const ready=(id,s,p,age=20)=>[id,s,p,age,100,85,0];

test('lifespan limits use the simulation calendar and apply to loaded individuals',()=>{
  const rabbit=species('oribi'), dog=species('wildDog'), plankton=species('copepod');
  assert.equal(SPECIES[rabbit].life,10*ticksPerYear);
  assert.equal(SPECIES[dog].life,12*ticksPerYear);
  assert.equal(SPECIES[plankton].life,2*ticksPerYear);
  for(const spec of SPECIES)assert.ok(spec.life>Math.max(breedingAge,spec.breed),spec.name);
  const original=empty();
  original.spawn(rabbit,land);
  original.spawn(rabbit,land+1);
  original.animals[0].age=500;
  original.animals[1].age=SPECIES[rabbit].life-2;
  const restored=new Simulation(world,original.save());
  restored.travel=()=>{};
  restored.step();
  assert.deepEqual(restored.animals.map(a=>a.age),[SPECIES[rabbit].life-1]);
  restored.step();
  assert.equal(restored.counts[rabbit],0);
});

test('hungry humans pursue lower-tier prey and gain species-specific satiety',()=>{
  const human=species('human');
  for(const [id,p,satiety] of [['oribi',land,18],['lanternfish',water,8],['silverfish',water,20],['krill',water,6]]){
    const sim=empty(), prey=species(id), pos=land===p?p+1:p;
    sim.spawn(human,land===p?p:p-1);
    sim.spawn(prey,pos);
    const [hunter,meal]=sim.animals;
    hunter.saturation=10;
    assert.ok(predatorsBySpecies[prey].includes(human));
    sim.feed(hunter);
    assert.equal(hunter.saturation,10);
    sim.travel(hunter);
    assert.equal(hunter.pos,meal.pos);
    sim.feed(hunter);
    assert.equal(hunter.saturation,10+satiety);
    assert.equal(sim.counts[prey],0);
  }
});

test('humans eat only one prey per tick and favor larger meals on a shared tile',()=>{
  const sim=empty(), human=species('human'), rabbit=species('oribi'), lion=species('lion');
  for(const s of [human,rabbit,lion])sim.spawn(s,land);
  const hunter=sim.animals[0];
  hunter.saturation=25;
  sim.feed(hunter);
  assert.equal(hunter.saturation,100);
  assert.equal(sim.counts[lion],0);
  assert.equal(sim.counts[rabbit],1);
});

test('water stays below one fifth across seeds and the grid contains all seven biomes',()=>{
  for(const w of [world,generateWorld(721321),generateWorld(113),generateWorld(0)]){
    assert.equal(w.counts.reduce((a,b)=>a+b),CELLS);
    assert.ok(w.counts[WATER_BIOME]<=CELLS/5);assert.ok(w.counts.every(n=>n>0));
  }
});
test('initial flora forms biome-weighted patches away from rocky ridges',()=>{
  const baselineCeilings=[10.2,47.1,51,27.9,11.4,54,48];
  const ranges=[[0,.05],[.16,.45],[.30,.80],[.04,.20],[.001,.05],[.30,.80],[.45,.85]];
  const min=BIOMES.map(()=>Infinity),max=BIOMES.map(()=>0);
  const fertile=BIOMES.map(()=>0);
  const sim=new Simulation(world);
  let grassNeighbors=0,greenGrassNeighbors=0,rockyTiles=0;
  for(let p=0;p<CELLS;p++){
    const biome=world.terrain[p],capacity=world.capacity[p];
    assert.equal(sim.fertility(p),world.initialFlora[p]);
    if(world.rockyRidges[p]){
      rockyTiles++;
      assert.equal(world.initialFlora[p],0);
      assert.notEqual(biome,WATER_BIOME);
    }
    if(biome===2&&world.initialFlora[p]&&p%SIZE<SIZE-1&&world.terrain[p+1]===2){
      grassNeighbors++;
      greenGrassNeighbors+=world.initialFlora[p+1];
    }
    fertile[biome]+=world.initialFlora[p];
    min[biome]=Math.min(min[biome],capacity);
    max[biome]=Math.max(max[biome],capacity);
  }
  for(const [biome,ceiling] of baselineCeilings.entries()){
    const density=fertile[biome]/world.counts[biome];
    const [lower,upper]=ranges[biome];
    assert.ok(density>lower&&density<upper,BIOMES[biome].name);
    assert.ok(min[biome]>=Math.floor(Math.round(ceiling*.87)/2),BIOMES[biome].name);
    assert.ok(max[biome]<=Math.floor(Math.round(ceiling)/2),BIOMES[biome].name);
  }
  assert.ok(rockyTiles>0);
  assert.ok(greenGrassNeighbors/grassNeighbors>.85);
  for(const biome of [2,5,WATER_BIOME])assert.ok(max[biome]>min[biome],BIOMES[biome].name);
  const regenerated=generateWorld(world.seed);
  assert.deepEqual(regenerated.capacity,world.capacity);
  assert.deepEqual(regenerated.initialFlora,world.initialFlora);
  assert.deepEqual(regenerated.rockyRidges,world.rockyRidges);
});
test('flora grows at its biome rate and bare tiles have no spontaneous recovery',()=>{
  const sim=empty();
  const barren=world.initialFlora.indexOf(0);
  const previousRecovery=[24,5,3,9,18,2,4];
  assert.deepEqual(BIOMES.map(b=>b.recovery),previousRecovery.map(ticks=>ticks*1.25));
  sim.tick=previousRecovery[world.terrain[land]];
  assert.equal(sim.fertility(land),1);
  sim.tick=Math.ceil(BIOMES[world.terrain[land]].recovery);
  assert.equal(sim.fertility(land),2);
  assert.equal(sim.fertility(barren),0);
  sim.tick=1000;
  assert.equal(sim.fertility(land),world.capacity[land]);
  assert.equal(sim.fertility(barren),0);
});
const spreadMap=()=>({
  seed:2,
  terrain:new Uint8Array(CELLS).fill(2),
  capacity:new Uint8Array(CELLS).fill(40),
  initialFlora:new Uint8Array(CELLS),
  rockyRidges:new Uint8Array(CELLS)
});
test('each 16-tick scan covers all x and y offsets using its own fixed direction',()=>{
  const map=spreadMap(), targets=[];
  for(let i=0;i<32;i++){
    const phase=i%16, cycle=Math.floor(i/16);
    const x=16+phase*8+phase%4, y=16+Math.floor(phase/4);
    const p=(y+cycle*8)*SIZE+x, donor=p+1+cycle*SIZE;
    targets.push({p,donor});
    map.initialFlora[donor]=1;
  }
  const sim=empty(map);
  sim.spawn(species('gazelle'),500*SIZE+500);
  sim.travel=()=>{};
  for(const [i,{p,donor}] of targets.entries()){
    assert.ok(sim.step());
    assert.equal(sim.fertility(p),1,`tick ${sim.tick}`);
    assert.ok(sim.fertility(donor)>0);
    for(const future of targets.slice(i+1))assert.equal(sim.fertility(future.p),0);
  }
  assert.ok(targets.every(({p})=>sim.fertility(p)>0));
});
test('flora uses the destination probability and cannot spread onto rock or across habitat boundaries',()=>{
  const map=spreadMap(), row=40*SIZE;
  const [desert,grass,coast,water,wrongSide,ridge,edge]=[40,44,48,52,56,60,SIZE-1].map(x=>row+x);
  map.terrain[desert]=map.terrain[grass+1]=4;
  map.terrain[coast+1]=map.terrain[water]=WATER_BIOME;
  map.rockyRidges[ridge]=1;
  for(const donor of [desert+1,grass+1,coast+1,water+1,wrongSide-1,ridge+1,edge+1])map.initialFlora[donor]=1;
  const sim=empty(map), animalRandom=sim.random.state;
  sim.tick=1;
  sim.spreadFlora();
  assert.equal(sim.fertility(grass),1);
  for(const p of [desert,coast,water,wrongSide,ridge])assert.equal(sim.fertility(p),0);
  sim.tick=4;
  sim.spreadFlora();
  assert.equal(sim.fertility(edge),0);
  sim.tick=65;
  sim.spreadFlora();
  assert.equal(sim.fertility(desert),1);
  assert.equal(sim.random.state,animalRandom);
});
test('legacy checkpoints restore original starting flora and keep depleted tiles bare',()=>{
  const map=spreadMap(), p=40*SIZE+40, bare=p+4, grazed=p+8;
  const previous={tick:64,nextId:1,random:42,animals:[],patches:[[bare,[0,20]],[grazed,[2,64]]],history:[]};
  const sim=new Simulation(map,previous);
  assert.equal(sim.fertility(p),18);
  assert.equal(sim.fertility(bare),0);
  assert.equal(sim.fertility(grazed),2);
});
test('checkpoints retain newly established flora after it reaches capacity',()=>{
  const map=spreadMap(), p=40*SIZE+40, bare=p+4;
  map.initialFlora[p+1]=1;
  const sim=empty(map);
  sim.tick=1;
  sim.spreadFlora();
  assert.equal(sim.fertility(p),1);
  assert.equal(sim.fertility(bare),0);
  sim.tick=1000;
  const saved=JSON.parse(JSON.stringify(sim.save()));
  assert.deepEqual(saved.patches,[]);
  const resumed=new Simulation(map,saved);
  assert.equal(resumed.fertility(p),map.capacity[p]);
  assert.equal(resumed.fertility(bare),0);
});
test('food saved above a lowered fertility cap takes the new cap on load',()=>{
  const previous=empty({...world,capacity:world.capacity.map(capacity=>capacity*2)});
  previous.tick=500;
  const amount=world.capacity[land]+1;
  previous.patches.set(land,[amount,previous.tick]);
  const saved=previous.save();
  assert.deepEqual(saved.patches,[[land,[amount,500]]]);
  const resumed=new Simulation(world,saved);
  assert.equal(resumed.fertility(land),world.capacity[land]);
  assert.equal(resumed.save().patches.length,0);
});
test('both habitats have eight groups with a shared human apex and an eight-level food chain',()=>{
  for(const habitat of ['land','water']){
    assert.equal(SPECIES.filter(s=>s.habitat===habitat||s.habitat==='both').length,8);
  }
  const chain=['copepod','lanternfish','silverfish','squid','toothfish','shark','human'].map(species);
  assert.deepEqual(chain.map(s=>SPECIES[s].level),[2,3,4,5,6,7,8]);
  for(let i=1;i<chain.length;i++)assert.ok(SPECIES[chain[i]].prey.includes(chain[i-1]));
  const human=species('human');
  assert.deepEqual(SPECIES.filter(s=>s.habitat==='both').map(s=>s.id),['human']);
  assert.ok(SPECIES[human].prey.includes(species('lion')));
  assert.ok(SPECIES.every(s=>!s.prey.includes(human)));
});
test('expanding a previous roster preserves its checkpoint and adds the new groups to history',()=>{
  const deer=species('gazelle');
  const oldHistory=[64,...Array(12).fill(0)];
  oldHistory[deer+1]=1;
  const saved={tick:64,nextId:2,random:42,animals:[ready(1,deer,land)],patches:[[land,[200,63]]],history:[[[0,...oldHistory.slice(1)],oldHistory]]};
  const sim=new Simulation(world,saved);
  sim.expandPreviousRoster();
  assert.equal(sim.tick,64);
  assert.deepEqual(sim.animals[0].save(),[...saved.animals[0],0]);
  assert.equal(sim.history.levels[0][0].length,SPECIES.length+1);
  assert.deepEqual(sim.history.levels[0][0].slice(13),[0,0,0]);
  assert.deepEqual(sim.history.levels[0].at(-1),[64,...sim.counts]);
  for(const added of ['fox','shark','human'])assert.ok(sim.counts[species(added)]>0);
  assert.equal(sim.fertility(land),world.capacity[land]);
});
test('reloading a checkpoint produces the same subsequent population, locations and fertility',()=>{
  const sim=new Simulation(world);
  for(let i=0;i<90;i++)sim.step();
  const other=new Simulation(world,JSON.parse(JSON.stringify(sim.save())));
  for(let i=0;i<35;i++){sim.step();other.step();}
  assert.deepEqual(other.save(),sim.save());
  assert.equal(sim.counts.reduce((a,b)=>a+b),sim.animals.length);
  for(const a of sim.animals){
    assert.equal(sim.cells[a.species].get(a.pos),a);
    const habitat=SPECIES[a.species].habitat;
    if(habitat!=='both')assert.equal(world.terrain[a.pos]===WATER_BIOME,habitat==='water');
  }
});
test('humans hunt in both habitats and feed before the sharks and lions they can hunt',()=>{
  const sim=empty(), human=species('human'), shark=species('shark'), lion=species('lion');
  for(const [s,p] of [[human,land],[human,water],[lion,land],[shark,water]])sim.spawn(s,p);
  for(const a of sim.animals)a.saturation=30;
  sim.travel=()=>{};
  sim.step();
  assert.equal(sim.cells[lion].size,0);
  assert.equal(sim.cells[shark].size,0);
  assert.equal(sim.cells[human].get(land).saturation,100);
  assert.equal(sim.cells[human].get(water).saturation,100);
});
test('predators get two ticks of starvation grace per level above grazers',()=>{
  const barren={...world,initialFlora:new Uint8Array(CELLS)};
  for(const [id,p,grace] of [['gazelle',land,0],['lion',land,2],['squid',water,6],['shark',water,10],['human',land,12]]){
    const sim=empty(barren);
    sim.spawn(species(id),p);
    sim.travel=()=>{};
    const [animal]=sim.animals;
    animal.saturation=0;
    for(let i=0;i<grace;i++){
      sim.step();
      assert.equal(animal.health,100,id);
    }
    sim.step();
    assert.equal(animal.health,97,id);
  }
});
test('a meal resets starvation grace and a checkpoint preserves progress through it',()=>{
  const sim=empty(), human=species('human'), lion=species('lion');
  sim.spawn(human,land);
  sim.animals[0].saturation=0;
  sim.travel=()=>{};
  for(let i=0;i<12;i++)sim.step();
  const restored=new Simulation(world,JSON.parse(JSON.stringify(sim.save())));
  restored.travel=()=>{};
  restored.step();
  assert.equal(restored.animals[0].health,97);

  sim.spawn(lion,land);
  sim.step();
  assert.equal(sim.animals[0].saturation,100);
  assert.equal(sim.animals[0].starvationTicks,0);
  sim.animals[0].saturation=0;
  sim.step();
  assert.equal(sim.animals[0].health,100);
});
test('lions, sharks, and humans expand their hunting radius eightfold when low on food',()=>{
  const p=450*SIZE+100;
  for(const [id,preyId,biome,range] of [['lion','gazelle',2,512],['shark','toothfish',WATER_BIOME,400],['human','lion',2,512]]){
    const terrain=new Uint8Array(CELLS).fill(biome);
    const sim=empty({...world,terrain});
    const hunter=species(id), prey=species(preyId);
    sim.spawn(hunter,p);
    sim.spawn(prey,p+range+1);
    const [animal,target]=sim.animals;
    sim.random.next=()=>.9;
    sim.rand=()=>7;
    animal.saturation=15;
    sim.travel(animal);
    assert.equal(animal.pos,p+2-2*SIZE,id);
    sim.move(animal,p);
    sim.move(target,p+range);
    animal.saturation=25;
    sim.travel(animal);
    assert.equal(animal.pos,p+2-2*SIZE,id);
    sim.move(animal,p);
    animal.saturation=15;
    sim.travel(animal);
    assert.equal(animal.pos,p+2,id);
    assert.equal(animal.roamRemaining,0,id);
  }
});
test('a hungry apex predator traverses a region until it detects new prey',()=>{
  const [lion,deer]=['lion','gazelle'].map(species);
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(2);
  const sim=empty({...world,terrain});
  sim.spawn(lion,p);
  sim.spawn(deer,p+120);
  const [hunter]=sim.animals;
  hunter.saturation=30;
  sim.random.next=()=>.25;
  sim.rand=()=>0;
  for(let i=0;i<56;i++)sim.travel(hunter);
  assert.equal(hunter.pos,p+56);
  assert.ok(hunter.roamRemaining>0);

  sim.travel(hunter);
  assert.equal(hunter.pos,p+57);
  assert.equal(hunter.roamRemaining,0);
  for(let i=0;i<63;i++)sim.travel(hunter);
  sim.feed(hunter);
  assert.equal(sim.counts[deer],0);
  assert.equal(hunter.saturation,100);
});
test('a shark roams its own waters when nearby prey are across a shore',()=>{
  const [shark,fish]=['shark','toothfish'].map(species);
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(2);
  for(let row=0;row<110;row++)terrain[p+row*SIZE]=WATER_BIOME;
  terrain[p+2]=WATER_BIOME;
  const sim=empty({...world,terrain});
  sim.spawn(shark,p);
  sim.spawn(fish,p+2);
  const [hunter]=sim.animals;
  hunter.saturation=25;
  sim.random.next=()=>.25;
  sim.travel(hunter);
  assert.equal(hunter.pos,p+2*SIZE);
  assert.equal(hunter.roamDirection,2);
});
test('a roaming leg continues after loading a checkpoint',()=>{
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(2);
  const map={...world,terrain};
  const sim=empty(map);
  sim.spawn(species('lion'),p);
  sim.animals[0].saturation=25;
  sim.travel(sim.animals[0]);
  const saved=JSON.parse(JSON.stringify(sim.save()));
  const restored=new Simulation(map,saved);
  assert.ok(restored.animals[0].roamRemaining>0);
  for(let i=0;i<80;i++){
    sim.travel(sim.animals[0]);
    restored.travel(restored.animals[0]);
  }
  assert.deepEqual(restored.save(),sim.save());
});
test('predation follows the food chain and each land or water food unit restores half a satiety point',()=>{
  const capacity=world.capacity.slice();
  capacity[land]=capacity[water]=200;
  const sim=empty({...world,capacity});
  sim.tick=1000;
  const [copepod,lanternfish,squid,toothfish]=['copepod','lanternfish','squid','toothfish'].map(species);
  for(const s of [copepod,lanternfish,squid,toothfish])sim.spawn(s,water);
  for(const a of sim.animals)a.saturation=30;
  sim.travel=()=>{};
  sim.step();
  assert.equal(sim.cells[squid].size,0);
  assert.equal(sim.cells[copepod].size,0);
  assert.equal(sim.cells[toothfish].get(water).saturation,100);
  assert.equal(sim.cells[lanternfish].get(water).saturation,100);

  for(const [s,p] of [[species('gazelle'),land],[copepod,water]]){
    sim.spawn(s,p);
    const grazer=sim.cells[s].get(p);
    grazer.saturation=30.25;
    sim.feed(grazer);
    assert.equal(grazer.saturation,100);
    assert.equal(sim.fertility(p),60);
    sim.tick+=40;
    assert.ok(sim.fertility(p)>60);
    sim.tick+=1000;
    assert.equal(sim.fertility(p),200);
    sim.patches.set(p,[1,sim.tick]);
    grazer.saturation=30;
    sim.feed(grazer);
    assert.equal(grazer.saturation,30.5);
    sim.tick+=1000;
    assert.equal(sim.fertility(p),0);
  }
});
test('a hungry grazer favors a richer, unoccupied neighbor inside its habitat',()=>{
  const terrain=world.terrain.slice(),capacity=world.capacity.slice(),initialFlora=world.initialFlora.slice();
  const [across,occupied,richer]=[land-1,land+SIZE,land+1];
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
    const p=land+x+y*SIZE;
    terrain[p]=2;
    capacity[p]=6;
    initialFlora[p]=1;
  }
  terrain[across]=WATER_BIOME;
  capacity[land]=90;
  capacity[across]=180;
  capacity[occupied]=176;
  capacity[richer]=120;
  const sim=empty({...world,terrain,capacity,initialFlora});
  sim.tick=700;
  const gazelle=species('gazelle');
  sim.spawn(gazelle,land);
  sim.spawn(gazelle,occupied);
  sim.animals[0].saturation=20;
  sim.random.next=()=>.99;
  sim.travel(sim.animals[0]);
  assert.equal(sim.animals[0].pos,richer);
});
test('a predator seeks food below one-third satiety and seeks a mate at or above it',()=>{
  const lion=species('lion'),deer=species('gazelle');
  const p=450*SIZE+100;
  const terrain=new Uint8Array(CELLS).fill(2);
  const map={...world,terrain};
  for(const [satiety,dx] of [[100/3-.01,2],[100/3,-2]]){
    const hunter=ready(1,lion,p);
    hunter[5]=satiety;
    const animals=[hunter,ready(2,lion,p-10),ready(3,deer,p+10)];
    const sim=new Simulation(map,{tick:1,nextId:4,random:42,animals,patches:[],history:[]});
    sim.random.next=()=>.9;
    const [animal]=sim.animals;
    sim.travel(animal);
    assert.equal(animal.pos,p+dx);
    sim.move(sim.animals[2],animal.pos);
    sim.feed(animal);
    assert.equal(sim.counts[deer],dx>0?0:1);
  }
});
test('prey flee and skip breeding even if a mate stays adjacent',()=>{
  const [deer,lion]=['gazelle','lion'].map(species);
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(2);
  const animals=[ready(1,deer,p),ready(2,deer,p+1),[3,lion,p+3+2*SIZE,0,100,85,200]];
  const sim=new Simulation({...world,terrain},{tick:0,nextId:4,random:42,animals,patches:[],history:[]});
  sim.random.next=()=>.25;
  const [first,second,predator]=sim.animals;

  sim.step();
  assert.equal(first.pos,p-1-SIZE);
  assert.equal(second.pos,p-SIZE);
  assert.equal(sim.counts[deer],2);

  sim.move(predator,p+100);
  sim.step();
  assert.equal(sim.counts[deer],3);
});
test('a water predator interrupts hunting until the prey reaches zero satiety',()=>{
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(WATER_BIOME);
  const [fish,squid,shrimp,shark]=['lanternfish','squid','krill','shark'].map(species);
  const sim=empty({...world,terrain});
  sim.spawn(fish,p);sim.spawn(shrimp,p+4);sim.spawn(squid,p+8);
  const [animal,,predator]=sim.animals;
  sim.random.next=()=>.25;
  animal.saturation=5;
  sim.travel(animal);
  assert.equal(animal.pos,p-1);

  sim.move(animal,p);
  animal.saturation=0;
  sim.travel(animal);
  assert.equal(animal.pos,p+1);

  sim.move(animal,p);
  sim.remove(predator);
  sim.spawn(shark,p+2);
  animal.saturation=5;
  sim.travel(animal);
  assert.equal(animal.pos,p+1);
});
test('fleeing takes a legal step that gains distance when the direct retreat is blocked',()=>{
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(2);
  for(const d of [-SIZE,0,SIZE])terrain[p-1+d]=WATER_BIOME;
  const sim=empty({...world,terrain});
  sim.spawn(species('gazelle'),p);sim.spawn(species('lion'),p+2);
  sim.random.next=()=>.25;
  sim.travel(sim.animals[0]);
  assert.equal(sim.animals[0].pos,p+SIZE);
});
test('prey detect an amphibious predator on the other side of a shore',()=>{
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(WATER_BIOME);
  terrain[p+1]=2;
  const sim=empty({...world,terrain});
  sim.spawn(species('shark'),p);sim.spawn(species('human'),p+1);
  sim.random.next=()=>.25;
  sim.travel(sim.animals[0]);
  assert.equal(sim.animals[0].pos,p-2);
});
test('a predator that arrives after movement can still stop a birth',()=>{
  const [deer,lion]=['gazelle','lion'].map(species);
  const p=450*SIZE+100,terrain=new Uint8Array(CELLS).fill(2);
  const animals=[ready(1,deer,p),ready(2,deer,p+1),[3,lion,p+100,0,100,85,200]];
  const sim=new Simulation({...world,terrain},{tick:0,nextId:4,random:42,animals,patches:[],history:[]});
  const travel=sim.travel.bind(sim);
  sim.travel=a=>a.species===lion?sim.move(a,p+3):travel(a);
  sim.step();
  assert.equal(sim.counts[deer],2);
});
test('births use the current size-based or breeding-cycle cooldown',()=>{
  const p=450*SIZE+100;
  const examples=[
    ['copepod',WATER_BIOME,20],['oribi',2,25],['wildDog',2,24],['hyena',2,30],['lion',2,43],['fox',2,24],
    ['silverfish',WATER_BIOME,24],['squid',WATER_BIOME,24],['toothfish',WATER_BIOME,24],
    ['shark',WATER_BIOME,49],['human',2,43]
  ];
  for(const [id,biome,cooldown] of examples){
    const s=species(id),terrain=new Uint8Array(CELLS).fill(biome);
    const animals=[ready(1,s,p),ready(2,s,p+1)];
    const sim=new Simulation({...world,terrain},{tick:1,nextId:3,random:42,animals,patches:[],history:[]});
    const [parent,mate]=sim.animals;
    sim.birth(parent,mate);
    assert.equal(sim.animals.length,3,id);
    for(const a of [parent,mate]){
      assert.equal(a.saturation,65,id);
      assert.equal(a.save()[6],cooldown,id);
      for(let i=1;i<cooldown;i++)a.advance();
      assert.equal(a.ready,false,id);
      a.advance();
      assert.equal(a.ready,true,id);
    }
  }
});
test('loading a checkpoint caps remaining cooldowns at the new species intervals',()=>{
  const lion=ready(1,species('lion'),land), shark=ready(2,species('shark'),water), human=ready(3,species('human'),land);
  lion[6]=58; shark[6]=68; human[6]=9;
  const saved={tick:64,nextId:4,random:42,animals:[lion,shark,human],patches:[],history:[]};
  const resumed=new Simulation(world,saved);
  assert.deepEqual(resumed.animals.map(a=>a.save()[6]),[43,49,9]);
});
test('a crowded pair cancels birth and follows a legal route to three vacant neighbors',()=>{
  const p=450*SIZE+100, terrain=new Uint8Array(CELLS).fill(WATER_BIOME);
  for(const tile of [p,p+1,p-1,p-2,p-3,p-3+SIZE,p-3-SIZE,p-9])terrain[tile]=2;
  const map={...world,terrain};
  const animals=[ready(1,0,p),ready(2,0,p+1),ready(3,0,p-1)];
  const sim=new Simulation(map,{tick:1,nextId:4,random:2,animals,patches:[],history:[]});
  const [parent,mate,blocker]=sim.animals;
  sim.birth(parent,mate);
  assert.deepEqual(sim.animals.map(a=>a.pos),[p,p+1,p-1]);
  assert.equal(parent.saturation,85);
  assert.equal(mate.saturation,85);
  assert.equal(parent.save()[6],0);
  assert.equal(mate.save()[6],0);
  assert.ok(parent.migrationDirection>=0&&mate.migrationDirection>=0);
  sim.random.next=()=>.99;
  sim.travel(parent);
  assert.equal(parent.pos,p);

  sim.move(blocker,p-9);
  sim.travel(parent);
  assert.equal(parent.pos,p-1);
  assert.ok(parent.migrationDirection>=0);
  const resumed=new Simulation(map,JSON.parse(JSON.stringify(sim.save())));
  assert.equal(resumed.animals[0].migrationDirection,parent.migrationDirection);
  resumed.random.next=()=>.99;
  for(const [run,animal] of [[sim,parent],[resumed,resumed.animals[0]]]){
    run.travel(animal);
    assert.equal(animal.pos,p-2);
    assert.equal(animal.migrationDirection,-1);
  }
  assert.deepEqual(resumed.save(),sim.save());
});
test('nearest searches preserve distance, eligibility, and ID ties across bucket boundaries',()=>{
  const p=360*SIZE+360, sim=empty({...world,terrain:new Uint8Array(CELLS).fill(2)});
  sim.spawn(0,p+1);sim.spawn(0,p-1);sim.spawn(0,p-SIZE);
  for(let i=0;i<80;i++)sim.spawn(0,p+SIZE*10+i);
  const [east,west,north]=sim.animals;
  assert.equal(sim.nearest({pos:p},[0],8,()=>true),east);
  assert.equal(sim.nearest({pos:p},[0],8,a=>a!==east),west);
  sim.move(east,p+2);
  assert.equal(sim.nearest({pos:p},[0],8,()=>true),west);
  assert.equal(sim.nearest({pos:p},[0],8,a=>a===north),north);
  assert.equal(sim.nearest({pos:p},[0],.9,()=>true),null);
});
test('history retains recent ticks, coarser older samples and the original population',()=>{
  const h=new History([],20);
  for(let tick=0;tick<400;tick++)h.add(tick,[tick,1,2,3,4,5,6]);
  assert.deepEqual(h.range(380,399,20).map(r=>r[0]),Array.from({length:20},(_,i)=>380+i));
  const old=h.range(0,399,15);assert.equal(old[0][0],0);assert.ok(old.length<80);
  assert.ok(h.levels.every(l=>l.length<=21));
});
test('an extinct world stops advancing',()=>{const sim=empty();assert.equal(sim.step(),false);assert.equal(sim.tick,0);});
test('extinction records the tick of the last death and survives a checkpoint',()=>{
  const lion=species('lion'),sim=empty();
  sim.spawn(lion,land);
  sim.spawn(lion,land+1);
  const [first,last]=sim.animals;
  sim.travel=()=>{};
  first.age=SPECIES[lion].life-1;
  sim.step();
  assert.equal(sim.history.extinctions[lion],null);
  last.age=SPECIES[lion].life-1;
  sim.step();
  assert.deepEqual(sim.history.extinctions[lion],{tick:2,estimated:false});
  const saved=JSON.parse(JSON.stringify(sim.save()));
  saved.history=[];
  const restored=new Simulation(world,saved);
  assert.deepEqual(restored.history.extinctions,sim.history.extinctions);
});
test('older checkpoints infer extinctions from the finest available population samples',()=>{
  const [lion,shark,human]=['lion','shark','human'].map(species);
  const sample=(tick,lions,sharks)=>{
    const row=[tick,...SPECIES.map(()=>0)];
    row[lion+1]=lions;row[shark+1]=sharks;
    return row;
  };
  const history=[[sample(19,1,0),sample(20,0,0)],[sample(0,2,1),sample(16,1,1),sample(20,0,0)]];
  const sim=new Simulation(world,{tick:20,nextId:1,random:42,animals:[],patches:[],history});
  assert.deepEqual(sim.history.extinctions[lion],{tick:20,estimated:false});
  assert.deepEqual(sim.history.extinctions[shark],{tick:19,estimated:true});
  assert.equal(sim.history.extinctions[human],null);
});
