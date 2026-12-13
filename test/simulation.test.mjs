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
test('fertility is halved in each biome, with lower ceilings for grassland, jungle and water',()=>{
  const ceilings=[17,78.5,85,46.5,19,90,80];
  const min=BIOMES.map(()=>Infinity),max=BIOMES.map(()=>0);
  for(let p=0;p<CELLS;p++){
    const biome=world.terrain[p],food=world.capacity[p];
    min[biome]=Math.min(min[biome],food);
    max[biome]=Math.max(max[biome],food);
  }
  for(const [biome,ceiling] of ceilings.entries()){
    assert.ok(min[biome]>=Math.round(ceiling*.87),BIOMES[biome].name);
    assert.ok(max[biome]<=Math.round(ceiling),BIOMES[biome].name);
    assert.ok(max[biome]>min[biome],BIOMES[biome].name);
  }
});
test('each habitat has its six approved species and every hunter has the approved prey',()=>{
  const land=['gazelle','oribi','waterbuck','wildDog','hyena','lion'];
  const water=['copepod','krill','lanternfish','silverfish','squid','toothfish'];
  const prey={
    wildDog:['gazelle','oribi'],hyena:['oribi','waterbuck'],lion:['gazelle','waterbuck'],
    lanternfish:['copepod','krill'],silverfish:['copepod','krill'],
    squid:['lanternfish','silverfish'],toothfish:['silverfish','squid']
  };
  assert.deepEqual(SPECIES.filter(s=>s.habitat==='land').map(s=>s.id),land);
  assert.deepEqual(SPECIES.filter(s=>s.habitat==='water').map(s=>s.id),water);
  for(const s of SPECIES)assert.deepEqual(s.prey.map(p=>SPECIES[p].id),prey[s.id]??[]);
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
    assert.equal(world.terrain[a.pos]===WATER_BIOME,SPECIES[a.species].habitat==='water');
  }
});
test('end-of-tick predation follows the food chain and habitat-specific grazing consumes fertility',()=>{
  const sim=empty();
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
    grazer.saturation=70;
    sim.feed(grazer);
    assert.equal(sim.fertility(p),world.capacity[p]-30);
    sim.tick+=40;
    assert.ok(sim.fertility(p)>world.capacity[p]-30);
    sim.tick+=1000;
    assert.equal(sim.fertility(p),world.capacity[p]);
    sim.patches.set(p,[2,sim.tick]);
    grazer.saturation=30;
    sim.feed(grazer);
    sim.tick+=1000;
    assert.equal(sim.fertility(p),0);
  }
});
test('a hungry grazer favors a richer, unoccupied neighbor inside its habitat',()=>{
  const terrain=world.terrain.slice(),capacity=world.capacity.slice();
  const [across,occupied,richer]=[land-1,land+SIZE,land+1];
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
    const p=land+x+y*SIZE;
    terrain[p]=2;
    capacity[p]=6;
  }
  terrain[across]=WATER_BIOME;
  capacity[across]=80;
  capacity[occupied]=76;
  capacity[richer]=48;
  const sim=empty({...world,terrain,capacity});
  const gazelle=species('gazelle');
  sim.spawn(gazelle,land);
  sim.spawn(gazelle,occupied);
  sim.animals[0].saturation=60;
  sim.random.next=()=>.99;
  sim.travel(sim.animals[0]);
  assert.equal(sim.animals[0].pos,richer);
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
