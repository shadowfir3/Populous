import test from 'node:test';
import assert from 'node:assert/strict';
import {formatTickAge,formatTickDuration,formatWorldAge,playbackDelay,playbackSpeeds} from '../dist/time.mjs';

test('world age rolls over from days to months and years with exact tick counts',()=>{
  assert.equal(formatTickAge(0),'Tick 0 · 0 d');
  assert.equal(formatTickDuration(1),'1 tick · 15 d');
  assert.equal(formatTickDuration(2),'2 ticks · 1 mo');
  assert.equal(formatWorldAge(23),'11 mo 15 d');
  assert.equal(formatWorldAge(24),'1 yr');
  assert.equal(formatWorldAge(27),'1 yr 1 mo 15 d');
  assert.equal(formatWorldAge(1740),'72 yr 6 mo');
});

test('playback intervals scale with the available speeds and account for tick work',()=>{
  assert.deepEqual(playbackSpeeds,[1,4,8,16,'max']);
  assert.deepEqual(playbackSpeeds.map(speed=>playbackDelay(speed)),[680,170,85,42.5,0]);
  assert.equal(playbackDelay(16,12.5),30);
  assert.equal(playbackDelay(16,55),0);
});
