import {CELLS} from './world.mjs';
import {SPECIES} from './simulation.mjs';

const checkpointReadMs=2500;
const replayBudgetMs=1500;
const maxReplayTicks=96;
export const waitFrame=()=>new Promise(resolve=>setTimeout(resolve,0));
export const validTick=tick=>Number.isSafeInteger(tick)&&tick>=0;
const validPosition=p=>Number.isInteger(p)&&p>=0&&p<CELLS;

function validAnimals(rows){
  if(!Array.isArray(rows))return false;
  const occupied=new Uint32Array(Math.ceil(CELLS*SPECIES.length/32));
  for(const row of rows){
    if(!Array.isArray(row)||row.length<7||!row.every(Number.isFinite))return false;
    const [id,species,pos]=row;
    if(!Number.isSafeInteger(id)||id<1||!Number.isInteger(species)||!SPECIES[species]||!validPosition(pos))return false;
    if(row.length>10&&(!Number.isInteger(row[10])||row[10]<-1||row[10]>=8))return false;
    const cell=species*CELLS+pos;
    const mask=1<<(cell&31), word=cell>>>5;
    if(occupied[word]&mask)return false;
    occupied[word]|=mask;
  }
  return true;
}

function validCheckpoint(saved){
  if(!saved||!validTick(saved.tick)||!validTick(saved.random)||!validTick(saved.nextId)||saved.nextId<1)return false;
  if(!validAnimals(saved.animals))return false;
  if(saved.flora!=null&&(!Array.isArray(saved.flora)||saved.flora.length!==Math.ceil(CELLS/32)))return false;
  if(saved.patches!=null&&(!Array.isArray(saved.patches)||!saved.patches.every(entry=>
    Array.isArray(entry)&&validPosition(entry[0])&&Array.isArray(entry[1])&&
    validTick(entry[1][0])&&validTick(entry[1][1])&&entry[1][1]<=saved.tick
  )))return false;
  if(saved.history!=null&&(!Array.isArray(saved.history)||!saved.history.every(rows=>
    Array.isArray(rows)&&rows.every(row=>Array.isArray(row)&&row.length>0&&row.every(Number.isFinite))
  )))return false;
  return true;
}

async function inflate(data){
  const blob=data instanceof Blob?data:new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]);
  const reader=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder=new TextDecoder();
  const deadline=performance.now()+checkpointReadMs;
  const timeout=setTimeout(()=>{void reader.cancel().catch(()=>{});},checkpointReadMs);
  let json='';
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(performance.now()>=deadline)throw new Error('Checkpoint read timed out');
      if(done)return json+decoder.decode();
      json+=decoder.decode(value,{stream:true});
    }
  }finally{
    clearTimeout(timeout);
    void reader.cancel().catch(()=>{});
  }
}

export async function readCheckpoint(input,seed){
  if(input===null)return {saved:null,unreadable:false};
  try{
    const record=typeof input==='string'?JSON.parse(input):input;
    if(!record||(typeof record.data!=='string'&&!(record.data instanceof Blob)))throw new Error('Invalid checkpoint record');
    if(record.seed!==seed)return {saved:null,unreadable:false};
    const raw=record.format==='gzip'?await inflate(record.data):
      record.data instanceof Blob?await record.data.text():record.data;
    const saved=JSON.parse(raw);
    if(validCheckpoint(saved)){
      const restored={saved,unreadable:false};
      if(Number.isFinite(record.writtenAt))restored.writtenAt=record.writtenAt;
      return restored;
    }
  }catch{/* Leave the original record available for a later recovery attempt. */}
  return {saved:null,unreadable:true};
}

export async function replayRecentTicks(sim,target){
  if(target-sim.tick>maxReplayTicks)return;
  const deadline=performance.now()+replayBudgetMs;
  while(sim.tick<target&&sim.animals.length&&performance.now()<deadline){
    const frameEnd=Math.min(deadline,performance.now()+35);
    do{sim.step();}while(sim.tick<target&&sim.animals.length&&performance.now()<frameEnd);
    if(sim.tick<target&&sim.animals.length&&performance.now()<deadline)await waitFrame();
  }
}
