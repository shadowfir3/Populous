import {SIZE,CELLS,BIOMES,WATER_BIOME,legacyInitialFlora,rng} from './world.mjs';
import {daysPerTick,ticksPerYear} from './time.mjs';

// Checkpoints store species by index. Keep this order when changing the roster.
const roster = [
  {id:'gazelle',name:'Deer',singular:'Deer',habitat:'land',color:'#bd813b',
    speed:.82,breedDelay:24,hunger:.51,lifespanYears:15,initial:450,prey:[]},
  {id:'oribi',name:'Rabbits',singular:'Rabbit',habitat:'land',color:'#966334',
    speed:.75,breedDelay:5,hunger:.47,lifespanYears:10,initial:405,prey:[]},
  {id:'waterbuck',name:'Buffalo',singular:'Buffalo',habitat:'land',color:'#797749',
    speed:.66,breedDelay:48,hunger:.46,lifespanYears:23,initial:350,prey:[]},
  {id:'wildDog',name:'Wild dogs',singular:'Wild dog',habitat:'land',color:'#855e86',
    speed:1.56,breedingIntervalDays:362,hunger:.19,lifespanYears:12,initial:63,prey:['gazelle','oribi']},
  {id:'hyena',name:'Hyenas',singular:'Hyena',habitat:'land',color:'#b46572',
    speed:1.47,breedingIntervalDays:449,hunger:.18,lifespanYears:20,initial:58,prey:['oribi','waterbuck']},
  {id:'lion',name:'Lions',singular:'Lion',habitat:'land',color:'#bc562f',apex:true,
    speed:1.55,breedingIntervalDays:649,hunger:.16,lifespanYears:16,initial:51,prey:['gazelle','waterbuck']},
  {id:'copepod',name:'Plankton',singular:'Plankton',habitat:'water',color:'#348a86',
    speed:.58,breedDelay:0,hunger:.74,lifespanYears:2,initial:445,prey:[]},
  {id:'krill',name:'Shrimp',singular:'Shrimp',habitat:'water',color:'#c26964',
    speed:.78,breedDelay:2,hunger:.67,lifespanYears:7,initial:405,prey:[]},
  {id:'lanternfish',name:'Small fish',singular:'Small fish',habitat:'water',color:'#426b9a',
    speed:1.24,breedDelay:4,hunger:.15,lifespanYears:3.5,initial:120,prey:['copepod','krill']},
  {id:'silverfish',name:'Medium fish',singular:'Medium fish',habitat:'water',color:'#5486a3',
    speed:1.34,breedingIntervalDays:365,hunger:.115,lifespanYears:20,initial:107,prey:['lanternfish','krill','copepod']},
  {id:'squid',name:'Squid',singular:'Squid',habitat:'water',color:'#62589c',
    speed:1.65,breedingIntervalDays:365,hunger:.085,lifespanYears:2,initial:42,prey:['lanternfish','silverfish']},
  {id:'toothfish',name:'Large fish',singular:'Large fish',habitat:'water',color:'#3c656a',
    speed:1.87,breedingIntervalDays:365,hunger:.075,lifespanYears:39,initial:30,prey:['silverfish','squid']},
  {id:'fox',name:'Foxes',singular:'Fox',habitat:'land',color:'#b97458',
    speed:1.38,breedingIntervalDays:365,hunger:.12,lifespanYears:10,initial:35,prey:['oribi','gazelle']},
  {id:'shark',name:'Sharks',singular:'Shark',habitat:'water',color:'#3c5371',apex:true,
    speed:1.82,breedingIntervalDays:730,hunger:.045,lifespanYears:20,initial:16,prey:['toothfish','squid']},
  {id:'human',name:'Humans',singular:'Human',habitat:'both',color:'#703e57',apex:true,
    speed:1.55,breedingIntervalDays:639,hunger:.037,lifespanYears:72.5,initial:28,
    meals:[['lion',100],['shark',100],['waterbuck',85],['toothfish',65],['gazelle',55],
      ['squid',30],['silverfish',20],['oribi',18],['lanternfish',8],['krill',6]]}
];
const speciesIndex=new Map(roster.map(({id},index)=>[id,index]));
export const preySearchRadius={land:64,water:50,both:64};
export const foodThreshold=100/3;
export const floraSatietyPerUnit=.5;
export const longRangeHunger=foodThreshold/2;
export const longRangeMultiplier=8;
export const predatorDetectionRadius=8;
export const roamingLegLength=96;
export const baseBreedCooldown=20;
export const breedingAge=12, breedingHealth=50, breedingCost=20;
export const startingLifeform={
  health:100, ageFraction:.35, minSatiety:55, satietyChoices:45, newbornSatiety:65
};
export const SPECIES=[];
for(const {meals,...spec} of roster){
  const prey=(spec.prey??meals.map(([id])=>id)).map(id=>speciesIndex.get(id));
  const preySatiety=meals?.map(([,satiety])=>satiety);
  const level=prey.length?1+Math.max(...prey.map(index=>SPECIES[index].level)):2;
  const starvationGrace=2*(level-2);
  const breed=spec.breedingIntervalDays===undefined
    ?baseBreedCooldown+spec.breedDelay
    :Math.max(1,Math.round(spec.breedingIntervalDays/daysPerTick));
  const life=Math.round(spec.lifespanYears*ticksPerYear);
  SPECIES.push({...spec,prey,preySatiety,level,starvationGrace,breed,life});
}
const feedingOrder=SPECIES.map((_,index)=>index).reverse();
export const predatorsBySpecies=SPECIES.map(()=>[]);
for(const [predator,{prey}] of SPECIES.entries()){
  for(const species of prey)predatorsBySpecies[species].push(predator);
}
const dirs=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const migrationSpace=3, migrationSearchLimit=96;
const migrationDirections=dirs.map((_,heading)=>[0,1,-1,2,-2,3,-3,4].map(turn=>(heading+turn+8)%8));
const ownSpecies=SPECIES.map((_,index)=>[index]);
const floraStride=4;
const floraCycle=floraStride**2;
function offset(p,dx,dy) {
  const x=p%SIZE+dx, y=Math.floor(p/SIZE)+dy;
  return x<0||y<0||x>=SIZE||y>=SIZE?-1:y*SIZE+x;
}
function fits(species,biome) {
  const {habitat}=SPECIES[species];
  return habitat==='both'||(habitat==='water')===(biome===WATER_BIOME);
}
export class lifeform {
  #reproductionState;
  constructor(id,species,pos,age,health,saturation,cycle,starvationTicks=0,roamDirection=-1,roamRemaining=0,migrationDirection=-1) {
    Object.assign(this,{id,species,pos,age,health,saturation,starvationTicks,roamDirection,roamRemaining,migrationDirection});
    this.#reproductionState=Math.min(cycle,SPECIES[species].breed);
  }
  get name(){return SPECIES[this.species].singular+' '+this.id;}
  get movementSpeed(){return SPECIES[this.species].speed;}
  get reproductionRate(){return 1/SPECIES[this.species].breed;}
  get hungerRate(){return SPECIES[this.species].hunger;}
  get hungry(){return this.saturation<foodThreshold;}
  get ready(){return !this.hungry&&this.#reproductionState<=0&&this.health>=breedingHealth&&this.age>=breedingAge;}
  advance(){this.#reproductionState=Math.max(0,this.#reproductionState-1);this.age++;this.saturation=Math.max(0,this.saturation-this.hungerRate);}
  reproduce(){this.#reproductionState=SPECIES[this.species].breed;this.saturation-=breedingCost;}
  loseHealthIfStarving(){
    if(this.saturation>0){
      this.starvationTicks=0;
      if(this.saturation>55)this.health=Math.min(100,this.health+1);
    }else if(++this.starvationTicks>SPECIES[this.species].starvationGrace){
      this.health-=3;
    }
  }
  save(){
    const row=[this.id,this.species,this.pos,this.age,this.health,this.saturation,this.#reproductionState,this.starvationTicks];
    if(this.roamDirection>=0||this.migrationDirection>=0)row.push(this.roamDirection,this.roamRemaining);
    if(this.migrationDirection>=0)row.push(this.migrationDirection);
    return row;
  }
}
const bucketWidth=12, columns=Math.ceil(SIZE/bucketWidth);
const bucket=p=>Math.floor(p%SIZE/bucketWidth)+columns*Math.floor(p/(SIZE*bucketWidth));
const bucketDistance=(coord,index)=>{
  const first=index*bucketWidth;
  return Math.max(0,first-coord,coord-(first+bucketWidth-1));
};

export class History {
  constructor(levels=[],width=2048,extinctions=[]){
    this.levels=levels;this.width=width;
    this.extinctions=SPECIES.map((_,species)=>extinctions?.[species]??null);
  }
  recoverExtinctions(tick,counts) {
    const rows=this.range(0,tick,Infinity);
    if(rows.at(-1)?.[0]!==tick)rows.push([tick,...counts]);
    const lastAlive=SPECIES.map(()=>null);
    for(const [sampleTick,...population] of rows){
      for(const [species,count] of population.entries()){
        if(count>0)lastAlive[species]=sampleTick;
        if(count===0&&lastAlive[species]!==null&&!this.extinctions[species]){
          this.extinctions[species]={tick:sampleTick,estimated:sampleTick-lastAlive[species]>1};
        }
      }
    }
  }
  add(tick,counts) {
    for(let i=0;i<18;i++) {
      const stride=4**i;
      if(tick%stride) break;
      const rows=this.levels[i]??=[];
      rows.push([tick,...counts]);
      if(rows.length>this.width+1) rows.shift();
    }
  }
  range(start,end,pixels) {
    if(!this.levels.length)return [];
    const selected=new Map();
    // Fill historical gaps from coarser samples, preferring detailed recent counts.
    const stride=Math.max(1,(end-start)/pixels);
    const detail=Math.max(0,Math.floor(Math.log(stride)/Math.log(4)));
    for(let i=this.levels.length-1;i>=Math.min(detail,this.levels.length-1);i--) {
      for(const row of this.levels[i]) if(row[0]>=start&&row[0]<=end) selected.set(row[0],row);
    }
    return [...selected.values()].sort((a,b)=>a[0]-b[0]);
  }
}
export class Simulation {
  constructor(world,saved=null,historyWidth=2048) {
    this.world=world; this.random=rng(world.seed^872566);
    this.tick=saved?.tick??0;this.nextId=saved?.nextId??1;
    this.patches=new Map(saved?.patches);
    const flora=saved?.flora;
    const initialFlora=saved&&!flora?legacyInitialFlora(world):world.initialFlora;
    this.flora=world.capacity.map((capacity,p)=>{
      const occupied=flora?(flora[p>>>5]>>>(p&31))&1:initialFlora[p];
      return occupied?capacity:0;
    });
    if(!flora){
      for(const [p,[amount]] of this.patches){
        if(amount!==0)continue;
        this.flora[p]=0;
        this.patches.delete(p);
      }
    }
    this.history=new History(saved?.history,Math.max(historyWidth,saved?.historyWidth||0),saved?.extinctions);
    this.animals=[];this.cells=SPECIES.map(()=>new Map());this.buckets=SPECIES.map(()=>Array(columns*columns));
    this.counts=Array(SPECIES.length).fill(0);
    if(saved){
      this.random.state=saved.random;
      for(const row of saved.animals) this.insert(new lifeform(...row));
      if(!saved.extinctions)this.history.recoverExtinctions(this.tick,this.counts);
    }else{
      this.seedPopulations();this.history.add(0,this.counts);
    }
  }
  rand(n){return Math.floor(this.random.next()*n);}
  index(a,add) {
    const cells=this.cells[a.species], groups=this.buckets[a.species], key=bucket(a.pos);
    if(add){
      cells.set(a.pos,a);
      (groups[key]??=new Set()).add(a);
    }else{
      cells.delete(a.pos);
      const group=groups[key];group.delete(a);if(!group.size)groups[key]=undefined;
    }
  }
  insert(a){this.animals.push(a);this.index(a,true);this.counts[a.species]++;}
  move(a,p){
    if(bucket(a.pos)!==bucket(p)){
      this.index(a,false);a.pos=p;this.index(a,true);
    }else{
      // Cell order determines feeding order. Bucket order does not affect a distance/ID lookup.
      const cells=this.cells[a.species];
      cells.delete(a.pos);a.pos=p;cells.set(p,a);
    }
  }
  remove(a){
    this.index(a,false);a.health=0;
    if(--this.counts[a.species]===0){
      this.history.extinctions[a.species]={tick:this.tick,estimated:false};
    }
  }
  spawn(s,p,initial=false){
    const spec=SPECIES[s], {health,ageFraction,minSatiety,satietyChoices,newbornSatiety}=startingLifeform;
    const age=initial?this.rand(Math.floor(spec.life*ageFraction)):0;
    const satiety=initial?minSatiety+this.rand(satietyChoices):newbornSatiety;
    const cooldown=initial?this.rand(spec.breed):spec.breed;
    this.insert(new lifeform(this.nextId++,s,p,age,health,satiety,cooldown));
  }
  seedPopulations(first=0){
    for(let s=first;s<SPECIES.length;s++){
      const spec=SPECIES[s], goal=Math.round(spec.initial*(.91+.18*this.random.next()));
      let anchor=-1;
      const prey=spec.prey.flatMap(i=>Array.from(this.cells[i].values()));
      while(this.counts[s]<goal){
        let p;
        if(anchor>=0 && this.random.next()<.48) p=offset(anchor,this.rand(5)-2,this.rand(5)-2);
        else if(prey.length && this.random.next()<.62) p=offset(prey[this.rand(prey.length)].pos,this.rand(35)-17,this.rand(35)-17);
        else p=this.rand(CELLS);
        if(p<0 || this.cells[s].has(p) || !fits(s,this.world.terrain[p])) continue;
        this.spawn(s,p,true);anchor=p;
      }
    }
  }
  expandPreviousRoster(){
    this.seedPopulations(speciesIndex.get('fox'));
    for(const rows of this.history.levels){
      for(const row of rows){
        while(row.length<SPECIES.length+1)row.push(0);
        if(row[0]===this.tick)row.splice(1,SPECIES.length,...this.counts);
      }
    }
    if(!this.history.levels.length)this.history.add(this.tick,this.counts);
  }
  untouchedFertility(biome){
    return 1+Math.floor(this.tick/BIOMES[biome].recovery);
  }
  fertility(p){
    const capacity=this.flora[p];
    if(!capacity)return 0;
    const biome=this.world.terrain[p];
    const patch=this.patches.get(p);
    if(!patch) return Math.min(capacity,this.untouchedFertility(biome));
    return Math.min(capacity,patch[0]+Math.floor((this.tick-patch[1])/BIOMES[biome].recovery));
  }
  spreadFlora(){
    const phase=(this.tick-1)%floraCycle;
    const cycle=Math.floor((this.tick-1)/floraCycle);
    const startX=phase%floraStride, startY=Math.floor(phase/floraStride);
    const directionRandom=rng(this.world.seed^541305^cycle);
    const [dx,dy]=dirs[Math.floor(directionRandom.next()*dirs.length)];
    const {terrain,capacity,rockyRidges}=this.world;
    const random=rng(this.world.seed^this.tick^983654);
    for(let y=startY;y<SIZE;y+=floraStride){
      const sourceY=y+dy;
      if(sourceY<0||sourceY>=SIZE)continue;
      for(let x=startX;x<SIZE;x+=floraStride){
        const p=y*SIZE+x, sourceX=x+dx;
        if(this.flora[p]||rockyRidges[p]||sourceX<0||sourceX>=SIZE)continue;
        const source=sourceY*SIZE+sourceX, biome=terrain[p];
        if(!this.flora[source]||(biome===WATER_BIOME)!==(terrain[source]===WATER_BIOME))continue;
        if(random.next()>=BIOMES[biome].fertilityDensity)continue;
        this.flora[p]=capacity[p];
        this.patches.set(p,[1,this.tick]);
      }
    }
  }
  nearest(a,species,radius,eligible=b=>fits(a.species,this.world.terrain[b.pos])) {
    const ax=a.pos%SIZE, ay=Math.floor(a.pos/SIZE);
    let best=null, distance=radius*radius;
    const minX=Math.max(0,Math.floor((ax-radius)/bucketWidth));
    const maxX=Math.min(columns-1,Math.floor((ax+radius)/bucketWidth));
    const minY=Math.max(0,Math.floor((ay-radius)/bucketWidth));
    const maxY=Math.min(columns-1,Math.floor((ay+radius)/bucketWidth));
    const bucketCount=(maxX-minX+1)*(maxY-minY+1);
    const centerY=Math.floor(ay/bucketWidth);
    const rowRange=Math.max(centerY-minY,maxY-centerY);
    const consider=b=>{
      if(a===b)return;
      const dx=b.pos%SIZE-ax,dy=Math.floor(b.pos/SIZE)-ay,d=dx*dx+dy*dy;
      if(d>distance||(d===distance&&best&&b.id>=best.id))return;
      if(!eligible(b))return;
      best=b;distance=d;
    };
    for(const s of species){
      // Wide searches over sparse populations are cheaper as a scan of the actual animals.
      if(this.cells[s].size<=bucketCount){
        for(const b of this.cells[s].values())consider(b);
        continue;
      }
      const groups=this.buckets[s];
      // Visit near rows first and skip tiles that cannot beat the current result.
      for(let row=0;row<=rowRange*2;row++){
        const y=centerY+(row%2?-(row+1)/2:row/2);
        if(y<minY||y>maxY)continue;
        const vertical=bucketDistance(ay,y)**2;
        if(vertical>distance)continue;
        const reach=Math.sqrt(distance-vertical);
        const left=Math.max(minX,Math.floor((ax-reach)/bucketWidth));
        const right=Math.min(maxX,Math.floor((ax+reach)/bucketWidth));
        for(let x=left;x<=right;x++){
          if(vertical+bucketDistance(ax,x)**2>distance)continue;
          const group=groups[y*columns+x];
          if(group)for(const b of group)consider(b);
        }
      }
    }
    return best;
  }
  nearbyPredator(a){
    const predators=predatorsBySpecies[a.species];
    if(a.saturation===0||!predators.length)return null;
    const biome=this.world.terrain[a.pos];
    return this.nearest(a,predators,predatorDetectionRadius,b=>fits(b.species,biome));
  }
  canMove(a,p){
    return p>=0&&fits(a.species,this.world.terrain[p])&&!this.cells[a.species].has(p);
  }
  flee(a,predator,steps){
    const predatorX=predator.pos%SIZE,predatorY=Math.floor(predator.pos/SIZE);
    while(steps-->0){
      const dx=a.pos%SIZE-predatorX,dy=Math.floor(a.pos/SIZE)-predatorY;
      const opposite=offset(a.pos,Math.sign(dx),Math.sign(dy));
      if(this.canMove(a,opposite)){
        this.move(a,opposite);
        continue;
      }

      // When blocked or sharing a tile with the predator, choose a legal step that gains distance.
      let destination=a.pos,bestDistance=dx*dx+dy*dy;
      const start=this.rand(dirs.length);
      for(let i=0;i<dirs.length;i++){
        const [stepX,stepY]=dirs[(start+i)%dirs.length];
        const distance=(dx+stepX)**2+(dy+stepY)**2;
        if(distance<=bestDistance)continue;
        const p=offset(a.pos,stepX,stepY);
        if(!this.canMove(a,p))continue;
        destination=p;bestDistance=distance;
      }
      if(destination===a.pos)break;
      this.move(a,destination);
    }
  }
  chooseRoamingLeg(a){
    const start=this.rand(dirs.length),previous=a.roamDirection;
    let bestScore=-Infinity;
    a.roamRemaining=0;
    for(let i=0;i<dirs.length;i++){
      const direction=(start+i)%dirs.length;
      const [dx,dy]=dirs[direction];
      let p=offset(a.pos,dx,dy);
      if(!this.canMove(a,p))continue;
      let length=1;
      while(length<roamingLegLength){
        p=offset(p,dx,dy);
        if(p<0||!fits(a.species,this.world.terrain[p]))break;
        length++;
      }
      const turn=previous<0?0:Math.abs(direction-previous);
      const angle=Math.min(turn,dirs.length-turn);
      // Prefer long, open routes ahead and penalize an immediate reversal.
      const score=length-(angle===4?roamingLegLength:angle*4);
      if(score<=bestScore)continue;
      bestScore=score;
      a.roamDirection=direction;a.roamRemaining=length;
    }
  }
  roam(a,steps){
    while(steps-->0){
      let p=a.roamRemaining?offset(a.pos,...dirs[a.roamDirection]):-1;
      if(!this.canMove(a,p)){
        this.chooseRoamingLeg(a);
        if(!a.roamRemaining)break;
        p=offset(a.pos,...dirs[a.roamDirection]);
      }
      this.move(a,p);a.roamRemaining--;
    }
  }
  hasMigrationSpace(a,p){
    let free=0;
    for(const dir of dirs){
      const neighbor=offset(p,...dir);
      if((neighbor===a.pos||this.canMove(a,neighbor))&&++free>=migrationSpace)return true;
    }
    return false;
  }
  migrationStep(a){
    const queue=this.migrationQueue??=new Int32Array(migrationSearchLimit);
    const firstDirections=this.migrationFirstDirections??=new Int8Array(migrationSearchLimit);
    const visited=this.migrationVisited??=new Set();
    const order=migrationDirections[a.migrationDirection];
    visited.clear();visited.add(a.pos);
    queue[0]=a.pos;firstDirections[0]=-1;
    let end=1, fallback=-1;
    for(let i=0;i<end;){
      const depthEnd=end;
      if(i)fallback=firstDirections[i];
      for(;i<depthEnd;i++){
        const p=queue[i], first=firstDirections[i];
        if(i&&this.hasMigrationSpace(a,p))return first;
        if(end===migrationSearchLimit)continue;
        for(const direction of order){
          const next=offset(p,...dirs[direction]);
          if(visited.has(next)||!this.canMove(a,next))continue;
          visited.add(next);
          queue[end]=next;firstDirections[end++]=first<0?direction:first;
          if(end===migrationSearchLimit)break;
        }
      }
    }
    return fallback;
  }
  migrate(a,steps){
    while(steps-->0){
      const direction=this.migrationStep(a);
      if(direction<0)return;
      this.move(a,offset(a.pos,...dirs[direction]));
      a.migrationDirection=direction;
      if(this.hasMigrationSpace(a,a.pos)){
        a.migrationDirection=-1;
        return;
      }
    }
  }
  richerNeighbor(a) {
    let best=a.pos, food=this.fertility(best);
    if(food*floraSatietyPerUnit>=100-a.saturation)return best;
    const start=this.rand(dirs.length);
    for(let i=0;i<dirs.length;i++){
      const p=offset(a.pos,...dirs[(start+i)%dirs.length]);
      if(!this.canMove(a,p))continue;
      const available=this.fertility(p);
      if(available>food){best=p;food=available;}
    }
    return best;
  }
  travel(a) {
    const predator=this.nearbyPredator(a);
    let steps=Math.floor(a.movementSpeed+this.random.next());
    if(predator){
      a.fledOn=this.tick;
      a.roamRemaining=0;
      this.flee(a,predator,steps);
      return;
    }
    const spec=SPECIES[a.species], hungry=a.hungry;
    const forage=hungry&&!spec.prey.length;
    let target;
    if(hungry&&spec.prey.length){
      const localRadius=preySearchRadius[spec.habitat];
      const radius=spec.apex&&a.saturation<longRangeHunger?localRadius*longRangeMultiplier:localRadius;
      const canApproach=b=>{
        const terrain=this.world.terrain;
        if(!fits(a.species,terrain[b.pos]))return false;
        const dx=Math.sign(b.pos%SIZE-a.pos%SIZE);
        const dy=Math.sign(Math.floor(b.pos/SIZE)-Math.floor(a.pos/SIZE));
        return fits(a.species,terrain[offset(a.pos,dx,dy)]);
      };
      target=this.nearest(a,spec.prey,radius,spec.apex?canApproach:undefined);
      if(spec.apex&&!target){
        this.roam(a,steps);
        return;
      }
    }
    a.roamRemaining=0;
    if(!hungry&&a.migrationDirection>=0){
      if(!this.hasMigrationSpace(a,a.pos)){
        this.migrate(a,steps);
        return;
      }
      a.migrationDirection=-1;
    }
    if(!target && a.ready) target=this.nearest(a,ownSpecies[a.species],25,b=>b.ready&&b.migrationDirection<0&&b.fledOn!==this.tick);
    while(steps-->0){
      if(forage){
        const p=this.richerNeighbor(a);
        if(p!==a.pos){this.move(a,p);continue;}
      }
      let dx,dy;
      if(target){
        dx=target.pos%SIZE-a.pos%SIZE;dy=Math.floor(target.pos/SIZE)-Math.floor(a.pos/SIZE);
        if(target.species===a.species && Math.abs(dx)<=1&&Math.abs(dy)<=1)break;
        if(dx===0&&dy===0)break;
        dx=Math.sign(dx);dy=Math.sign(dy);
      }else{
        if(!hungry&&!a.ready && this.random.next()<.76) break;
        [dx,dy]=dirs[this.rand(8)];
      }
      let p=offset(a.pos,dx,dy);
      if(!this.canMove(a,p)){
        const dir=dirs[this.rand(8)];p=offset(a.pos,...dir);
      }
      if(this.canMove(a,p))this.move(a,p);
    }
  }
  feed(a){
    if(!a.hungry)return;
    const spec=SPECIES[a.species];
    if(spec.prey.length){
      for(let i=0;i<spec.prey.length;i++){
        const prey=this.cells[spec.prey[i]].get(a.pos);
        if(!prey)continue;
        this.remove(prey);
        a.saturation=spec.preySatiety?Math.min(100,a.saturation+spec.preySatiety[i]):100;
        a.roamRemaining=0;
        break;
      }
    }else{
      const food=this.fertility(a.pos);
      const needed=Math.ceil((100-a.saturation)/floraSatietyPerUnit);
      const eaten=Math.min(food,needed);
      if(!eaten)return;
      const remaining=food-eaten;
      if(remaining)this.patches.set(a.pos,[remaining,this.tick]);
      else{
        this.flora[a.pos]=0;
        this.patches.delete(a.pos);
      }
      a.saturation=Math.min(100,a.saturation+eaten*floraSatietyPerUnit);
    }
  }
  birth(parent,mate){
    const s=parent.species, start=this.rand(8);
    for(let k=0;k<8;k++){
      const p=offset(parent.pos,...dirs[(start+k)%8]);
      if(!this.canMove(parent,p))continue;
      this.spawn(s,p);parent.reproduce();mate.reproduce();return;
    }
    const dx=Math.sign(parent.pos%SIZE-mate.pos%SIZE);
    const dy=Math.sign(Math.floor(parent.pos/SIZE)-Math.floor(mate.pos/SIZE));
    const away=dirs.findIndex(([x,y])=>x===dx&&y===dy);
    parent.migrationDirection=away;
    mate.migrationDirection=(away+4)%8;
  }
  step(){
    if(!this.animals.length)return false;
    this.tick++;
    const animals=this.animals, startingPopulation=animals.length;
    for(let i=0;i<startingPopulation;i++){
      const a=animals[i];a.advance();this.travel(a);
    }
    // End-of-tick feeding resolves predators before their prey can feed.
    for(const s of feedingOrder){
      for(const a of this.cells[s].values()){
        this.feed(a);
        a.loseHealthIfStarving();
        if(a.health<=0 || a.age>=SPECIES[s].life)this.remove(a);
      }
    }
    for(let i=0;i<startingPopulation;i++){
      const a=animals[i];
      if(!a.ready||a.migrationDirection>=0||a.fledOn===this.tick)continue;
      const start=this.rand(8);
      for(let i=0;i<8;i++){
        const other=this.cells[a.species].get(offset(a.pos,...dirs[(start+i)%8]));
        if(!other?.ready||other.migrationDirection>=0||other.fledOn===this.tick)continue;
        if(this.nearbyPredator(a))break;
        if(this.nearbyPredator(other))continue;
        this.birth(a,other);break;
      }
    }
    if(animals.length!==this.counts.reduce((sum,count)=>sum+count,0)){
      let living=0;
      for(const a of animals)if(a.health>0)animals[living++]=a;
      animals.length=living;
    }
    this.spreadFlora();
    if(this.tick%96===0)this.prune();
    this.history.add(this.tick,this.counts);
    return true;
  }
  prune(){for(const p of this.patches.keys())if(this.fertility(p)===this.world.capacity[p])this.patches.delete(p);}
  save(){
    this.prune();
    const flora=new Uint32Array(Math.ceil(this.flora.length/32));
    for(let p=0;p<this.flora.length;p++){
      if(this.flora[p])flora[p>>>5]|=1<<(p&31);
    }
    return {tick:this.tick,nextId:this.nextId,random:this.random.state,animals:this.animals.map(a=>a.save()),flora:Array.from(flora),patches:[...this.patches].sort((a,b)=>a[0]-b[0]),history:this.history.levels,historyWidth:this.history.width,extinctions:this.history.extinctions};
  }
}
