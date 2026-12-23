import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOMES,CELLS,generateWorld,SIZE,WATER_BIOME} from '../dist/world.mjs';
import {Simulation,History,SPECIES} from '../dist/simulation.mjs';

const world=generateWorld(532179);
const empty=(map=world)=>new Simulation(map,{tick:0,nextId:1,random:42,animals:[],patches:[],history:[]});
const land=world.terrain.findIndex((b,i)=>b===2&&i>SIZE*2&&i%SIZE>5&&i%SIZE<SIZE-5&&world.terrain[i+1]===2);
const water=world.terrain.indexOf(WATER_BIOME);
const species=id=>SPECIES.findIndex(s=>s.id===id);
const ready=(id,s,p,age=20)=>[id,s,p,age,100,85,0];

test('water stays below one fifth across seeds and the grid contains all seven biomes',()=>{
  for(const w of [world,generateWorld(721321),generateWorld(113),generateWorld(0)]){
    assert.equal(w.counts.reduce((a,b)=>a+b),CELLS);
    assert.ok(w.counts[WATER_BIOME]<=CELLS/5);assert.ok(w.counts.every(n=>n>0));
  }
});
test('flora starts at one unit per seeded tile, with dot densities by biome',()=>{
  const ceilings=[10.2,47.1,51,27.9,11.4,54,48];
  const expectedDensities=[.04,.65,1,.32,.08,1,1];
  const min=BIOMES.map(()=>Infinity),max=BIOMES.map(()=>0);
  const fertile=BIOMES.map(()=>0);
  const sim=empty();
  for(let p=0;p<CELLS;p++){
    const biome=world.terrain[p],capacity=world.capacity[p];
    assert.equal(sim.fertility(p),world.initialFlora[p]);
    fertile[biome]+=world.initialFlora[p];
    min[biome]=Math.min(min[biome],capacity);
    max[biome]=Math.max(max[biome],capacity);
  }
  for(const [biome,ceiling] of ceilings.entries()){
    const density=fertile[biome]/world.counts[biome];
    if(expectedDensities[biome]===1)assert.equal(density,1);
    else assert.ok(Math.abs(density-expectedDensities[biome])<.015,BIOMES[biome].name);
    assert.ok(min[biome]>=Math.round(ceiling*.87),BIOMES[biome].name);
    assert.ok(max[biome]<=Math.round(ceiling),BIOMES[biome].name);
  }
  for(const biome of [2,5,WATER_BIOME])assert.ok(max[biome]>min[biome],BIOMES[biome].name);
  const regenerated=generateWorld(world.seed);
  assert.deepEqual(regenerated.capacity,world.capacity);
  assert.deepEqual(regenerated.initialFlora,world.initialFlora);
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
  initialFlora:new Uint8Array(CELLS)
});
test('the staggered flora scan visits every combination of x and y offsets over sixteen ticks',()=>{
  const map=spreadMap(), targets=[];
  for(let phase=0;phase<16;phase++){
    const x=16+phase*8+phase%4, y=16+Math.floor(phase/4);
    const p=y*SIZE+x;
    targets.push(p);
    map.initialFlora[p+1]=1;
  }
  const sim=empty(map);
  sim.spawn(species('gazelle'),500*SIZE+500);
  sim.travel=()=>{};
  assert.deepEqual(sim.spreadDirection,[1,0]);
  for(const [phase,p] of targets.entries()){
    assert.ok(sim.step());
    assert.equal(sim.fertility(p),1);
    assert.ok(sim.fertility(p+1)>0);
    for(const future of targets.slice(phase+1))assert.equal(sim.fertility(future),0);
  }
  assert.ok(targets.every(p=>sim.fertility(p)>0));
});
test('flora uses the destination probability and spreads only from the chosen same-habitat neighbor',()=>{
  const map=spreadMap(), row=40*SIZE;
  const [desert,grass,coast,water,wrongSide,edge]=[40,44,48,52,56,SIZE-1].map(x=>row+x);
  map.terrain[desert]=map.terrain[grass+1]=4;
  map.terrain[coast+1]=map.terrain[water]=WATER_BIOME;
  for(const donor of [desert+1,grass+1,coast+1,water+1,wrongSide-1,edge+1])map.initialFlora[donor]=1;
  const sim=empty(map), animalRandom=sim.random.state;
  sim.tick=1;
  sim.spreadFlora();
  assert.equal(sim.fertility(grass),1);
  for(const p of [desert,coast,water,wrongSide])assert.equal(sim.fertility(p),0);
  sim.tick=4;
  sim.spreadFlora();
  assert.equal(sim.fertility(edge),0);
  sim.tick=65;
  sim.spreadFlora();
  assert.equal(sim.fertility(desert),1);
  assert.equal(sim.random.state,animalRandom);
});
test('legacy depletion migrates as bare and checkpoints retain newly established flora at capacity',()=>{
  const map=spreadMap(), p=40*SIZE+40, bare=p+4, grazed=p+8;
  for(const donor of [p+1,bare,grazed])map.initialFlora[donor]=1;
  const previous={tick:64,nextId:1,random:42,animals:[],patches:[[bare,[0,20]],[grazed,[2,64]]],history:[]};
  const sim=new Simulation(map,previous);
  assert.equal(sim.fertility(p),0);
  assert.equal(sim.fertility(bare),0);
  assert.equal(sim.fertility(grazed),2);
  sim.tick=65;
  sim.spreadFlora();
  assert.equal(sim.fertility(p),1);
  assert.equal(sim.fertility(bare),0);
  sim.tick=1000;
  const saved=JSON.parse(JSON.stringify(sim.save()));
  assert.deepEqual(saved.patches,[]);
  const resumed=new Simulation(map,saved);
  assert.deepEqual(resumed.spreadDirection,sim.spreadDirection);
  assert.equal(resumed.fertility(p),map.capacity[p]);
  assert.equal(resumed.fertility(bare),0);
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
test('end-of-tick predation follows the food chain and habitat-specific grazing consumes fertility',()=>{
  const capacity=world.capacity.slice();
  capacity[land]=capacity[water]=100;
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
    grazer.saturation=30;
    sim.feed(grazer);
    assert.equal(sim.fertility(p),30);
    sim.tick+=40;
    assert.ok(sim.fertility(p)>30);
    sim.tick+=1000;
    assert.equal(sim.fertility(p),100);
    sim.patches.set(p,[2,sim.tick]);
    grazer.saturation=30;
    sim.feed(grazer);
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
  capacity[across]=80;
  capacity[occupied]=76;
  capacity[richer]=48;
  const sim=empty({...world,terrain,capacity,initialFlora});
  sim.tick=240;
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
test('predator births set a cooldown that increases with food-chain level',()=>{
  const p=450*SIZE+100;
  for(const [id,biome,cooldown] of [['lion',2,145],['squid',WATER_BIOME,189],['human',2,255]]){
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
test('a birth in a crowded neighborhood displaces a neighbor and preserves unique occupancy',()=>{
  const pos=world.terrain.findIndex((b,i)=>b===2&&i%SIZE>3&&i%SIZE<SIZE-4&&i>3*SIZE&&[-2,-1,0,1,2].every(dx=>[-2,-1,0,1,2].every(dy=>world.terrain[i+dx+dy*SIZE]!==WATER_BIOME)));
  const animals=[ready(1,0,pos,390)];let id=2;
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)if(x||y)animals.push(ready(id++,0,pos+x+y*SIZE,370));
  const sim=new Simulation(world,{tick:1,nextId:id,random:2,animals,patches:[],history:[]});
  const parent=sim.animals[0],mate=sim.animals[1];sim.birth(parent,mate);
  assert.equal(sim.animals.length,10);assert.equal(sim.cells[0].size,10);
  assert.equal(parent.ready,false);assert.equal(mate.ready,false);
  assert.ok(Math.abs(sim.animals.at(-1).pos%SIZE-pos%SIZE)<=1);
  assert.ok(Math.abs(Math.floor(sim.animals.at(-1).pos/SIZE)-Math.floor(pos/SIZE))<=1);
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
