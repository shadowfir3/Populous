import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {readCheckpoint,replayRecentTicks} from '../dist/restore.mjs';

const seed=532179;
const snapshot={
  tick:24,nextId:2,random:42,animals:[[1,0,42,12,100,65,20]],patches:[],history:[[[24,1]]]
};
const record=(data,format='json')=>JSON.stringify({seed,format,data});

test('checkpoint recovery reads both legacy JSON and compressed checkpoints',async()=>{
  const json=JSON.stringify(snapshot);
  const gzip=gzipSync(json).toString('base64');
  for(const entry of [record(json),record(gzip,'gzip')]){
    assert.deepEqual(await readCheckpoint(entry,seed),{saved:snapshot,unreadable:false});
    assert.deepEqual(await readCheckpoint(entry,seed+1),{saved:null,unreadable:false});
  }
});

test('binary checkpoints retain the migration direction and write time',async()=>{
  const saved={...snapshot,animals:[[1,0,42,12,100,65,20,0,-1,0,4]]};
  const writtenAt=1234;
  const data=new Blob([gzipSync(JSON.stringify(saved))]);
  assert.deepEqual(await readCheckpoint({seed,format:'gzip',data,writtenAt},seed),{saved,unreadable:false,writtenAt});
});

test('checkpoint recovery distinguishes absent data from unreadable saves',async()=>{
  assert.deepEqual(await readCheckpoint(null,seed),{saved:null,unreadable:false});
  const invalid=[
    'damaged envelope',
    record('invalid gzip','gzip'),
    record(JSON.stringify({...snapshot,history:[null]})),
    record(JSON.stringify({...snapshot,animals:[...snapshot.animals,[2,0,42,18,80,40,15]]}))
  ];
  for(const entry of invalid){
    assert.deepEqual(await readCheckpoint(entry,seed),{saved:null,unreadable:true});
  }
});

test('startup skips an unbounded replay and catches up a short gap',async()=>{
  const sim={tick:24,animals:[{}],step(){this.tick++;}};
  await replayRecentTicks(sim,1_000_000);
  assert.equal(sim.tick,24);
  await replayRecentTicks(sim,23);
  assert.equal(sim.tick,24);
  await replayRecentTicks(sim,28);
  assert.equal(sim.tick,28);
});

test('startup keeps the tick where the last lifeform dies during replay',async()=>{
  const sim={tick:24,animals:[{}],step(){this.tick++;this.animals=[];}};
  await replayRecentTicks(sim,30);
  assert.equal(sim.tick,25);
});
