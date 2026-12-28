import {generateWorld,SIZE,BIOMES} from './world.mjs';
import {
  Simulation,SPECIES,startingLifeform,baseBreedCooldown,breedingAge,breedingHealth,breedingCost,
  foodThreshold,predatorsBySpecies,predatorDetectionRadius,preySearchRadius,
  longRangeHunger,longRangeMultiplier,roamingLegLength
} from './simulation.mjs';
import {icon,animalArt} from './art.mjs';
import {drawTerrain,drawFertility,drawLabels,drawAnimals,drawGraph,sparkline,highlightColors} from './render.mjs';
import {readCheckpoint,replayRecentTicks,validTick,waitFrame} from './restore.mjs';
import {largeCheckpointBytes,readLargeCheckpoint,writeLargeCheckpoint} from './checkpoints.mjs';
import {daysPerTick,formatClockAge,formatTickAge,formatTickDuration,formatWorldAge,playbackDelay,playbackSpeeds} from './time.mjs';
const $=id=>document.getElementById(id);
const number=new Intl.NumberFormat();
const threshold=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
const saveVersion=4;
const metaKey='populous.session.v'+saveVersion,snapshotKey='populous.checkpoint.v'+saveVersion;
const defaults=()=>({
  paused:false,speed:1,life:true,terrain:true,fertility:true,labels:true,
  visible:SPECIES.map(()=>true),series:SPECIES.map(()=>true),highlights:SPECIES.map(()=>null),
  view:'atlas',scale:1,fit:true
});
const mapLayerControls=[['terrainCheck','terrain'],['fertilityCheck','fertility'],['lifeCheck','life'],['labelCheck','labels']];
let world,sim,settings=defaults(),timer=null,graphEnd=null,checkpointJob=null,building=false;
let graphWidth=0;
let nextMaxRefresh=0;
let inspectedTile=null;
let keepSave=false,checkpointFailed=false;
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function status(text){$('saveStatus').lastElementChild.textContent=text;}
function saveMeta(){
  if(!sim||building||keepSave)return;
  try{
    localStorage.setItem(metaKey,JSON.stringify({version:saveVersion,seed:world.seed,tick:sim.tick,settings}));
    status(checkpointFailed?'Checkpoint write failed':'Saved locally');
  }catch{status('Storage unavailable');}
}
function toBase64(bytes){
  let encoded='';for(let i=0;i<bytes.length;i+=16384)encoded+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(encoded);
}
async function checkpoint(replace=false){
  if(!sim||building||checkpointJob===sim||(keepSave&&!replace))return false;
  const source=sim;checkpointJob=source;
  const isCurrent=()=>sim===source&&!building;
  try{
    const seed=world.seed,tick=source.tick;
    const value=JSON.stringify(source.save());
    let data=new Blob([value]),format='json';
    if(typeof CompressionStream!=='undefined'){
      const stream=data.stream().pipeThrough(new CompressionStream('gzip'));
      data=await new Response(stream).blob();format='gzip';
    }
    if(!isCurrent())return false;
    const record={seed,tick,format,data,writtenAt:Date.now()};
    let usedDatabase=false;
    if(data.size>largeCheckpointBytes){
      try{usedDatabase=await writeLargeCheckpoint(record,isCurrent);}catch{/* Try the existing storage on this device. */}
    }
    if(!usedDatabase&&isCurrent()){
      const text=format==='gzip'?toBase64(new Uint8Array(await data.arrayBuffer())):value;
      if(!isCurrent())return false;
      try{localStorage.setItem(snapshotKey,JSON.stringify({...record,data:text}));}
      catch(error){
        if(data.size>largeCheckpointBytes)throw error;
        if(!await writeLargeCheckpoint(record,isCurrent))return false;
      }
    }
    if(!isCurrent())return false;
    checkpointFailed=false;
    saveMeta();
    return true;
  }catch{
    if(sim===source&&!building){
      checkpointFailed=true;
      status('Checkpoint write failed');
    }
    return false;
  }
  finally{if(checkpointJob===source)checkpointJob=null;}
}
async function restoreCheckpoint(meta,seed){
  const local=await readCheckpoint(localStorage.getItem('populous.checkpoint.v'+meta.version),seed);
  if(meta.version!==saveVersion)return local;
  try{
    const record=await readLargeCheckpoint();
    const preferLarge=!local.saved||(local.writtenAt===undefined
      ?record?.tick>=local.saved.tick
      :record?.writtenAt>=local.writtenAt);
    if(record?.seed===seed&&preferLarge){
      const large=await readCheckpoint(record,seed);
      if(large.saved||!local.saved)return large;
    }
  }catch{if(!local.saved)return {saved:null,unreadable:true};}
  return local;
}
const speciesNames=indices=>indices.map(index=>SPECIES[index].name).join(', ');
const speciesDiet=spec=>spec.prey.length?speciesNames(spec.prey):spec.habitat==='land'?'Plants':'Algae';
function speciesStats(title,rows){
  return '<section><h3>'+title+'</h3><dl>'+rows.map(([label,value])=>
    '<div><dt>'+label+'</dt><dd>'+value+'</dd></div>'
  ).join('')+'</dl></section>';
}
function openSpeciesDetails(s){
  const spec=SPECIES[s], predators=predatorsBySpecies[s];
  const {health,ageFraction,minSatiety,satietyChoices,newbornSatiety}=startingLifeform;
  const startingCount=sim.history.range(0,0,1)[0]?.[s+1];
  const maxStartingAge=Math.floor(spec.life*ageFraction)-1, maxStartingCooldown=spec.breed-1;
  const cooldownBasis=spec.breedingIntervalDays===undefined
    ?baseBreedCooldown+' base ticks + '+spec.breedDelay+' for size'
    :'Model interval '+number.format(spec.breedingIntervalDays)+' days';

  const diet=spec.preySatiety
    ?spec.prey.map((index,i)=>SPECIES[index].name+' ('+spec.preySatiety[i]+')').join(', ')
    :speciesDiet(spec);
  const foodWeb=[
    [spec.preySatiety?'Diet (satiety points per prey)':'Diet',diet],
    ['Hunted by',speciesNames(predators)||'None'],
    ['Seeks food below',threshold.format(foodThreshold)+' satiety']
  ];
  if(spec.prey.length){
    const radius=preySearchRadius[spec.habitat];
    foodWeb.push(['Prey search radius',radius+' tiles']);
    if(spec.apex){
      foodWeb.push(
        ['Extended prey search',radius*longRangeMultiplier+' tiles below '+threshold.format(longRangeHunger)+' satiety'],
        ['Roaming without prey','Up to '+roamingLegLength+' steps per leg']
      );
    }
  }
  if(predators.length)foodWeb.push(['Predator detection',predatorDetectionRadius+' tiles']);

  const starting=[
    ['Base starting population',number.format(spec.initial)],
    ['Starting health',health+' points'],
    ['Starting satiety',minSatiety+'–'+(minSatiety+satietyChoices-1)+' points'],
    ['Starting age','0–'+number.format(maxStartingAge)+' ticks · up to '+formatWorldAge(maxStartingAge)],
    ['Starting cooldown','0–'+number.format(maxStartingCooldown)+' ticks · up to '+formatWorldAge(maxStartingCooldown)]
  ];
  if(startingCount!==undefined)starting.splice(1,0,['This world at tick 0',number.format(startingCount)]);

  $('speciesTitle').textContent=spec.name;
  $('speciesSummary').textContent=({land:'Land',water:'Water',both:'Land & water'})[spec.habitat]+' · Trophic level '+spec.level;
  $('speciesPortrait').innerHTML=animalArt(spec.id,spec.color);
  $('speciesDetails').innerHTML=
    speciesStats('Life cycle',[
      ['Breeding cooldown',formatTickDuration(spec.breed)+'<br>'+cooldownBasis],
      ['Ready to breed from',formatTickDuration(breedingAge)+' old<br>'+breedingHealth+' health, '+threshold.format(foodThreshold)+' satiety'],
      ['Birth cost per parent',breedingCost+' satiety'],
      ['Newborn satiety',newbornSatiety+' points'],
      ['Maximum lifespan',formatTickDuration(spec.life)]
    ])+
    speciesStats('Starting values',starting)+
    speciesStats('Food web',foodWeb)+
    speciesStats('Movement and survival',[
      ['Base movement speed',number.format(spec.speed)+' tiles per tick'],
      ['Satiety used',number.format(spec.hunger)+' points per tick'],
      ['Starvation grace',formatTickDuration(spec.starvationGrace)+' at zero satiety']
    ]);
  $('speciesDialog').showModal();
  $('speciesDetails').scrollTop=0;
}
function initializeUI(){
  for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
  const installed=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
  $('installApp').hidden=installed||!document.querySelector('link[rel=manifest]');
  $('installLink').value=document.querySelector('link[rel=canonical]')?.href??location.href;
  for(const speed of playbackSpeeds){
    const b=document.createElement('button');
    b.dataset.speed=speed;b.textContent=speed==='max'?'Max':speed+'×';
    b.setAttribute('aria-pressed',String(speed===settings.speed));
    b.classList.toggle('selected',speed===settings.speed);
    b.onclick=()=>{settings.speed=speed;refresh();saveMeta();schedule();};
    $('speeds').append(b);
  }
  for(const [group,habitat,glyph] of [['Land','land','land'],['Water','water','water'],['Land & water','both','people']]){
    const h=document.createElement('div');h.className='grouptitle';h.innerHTML='<i>'+icon(glyph)+'</i>'+group;$('groups').append(h);
    for(const [s,spec] of SPECIES.entries()){
      if(spec.habitat!==habitat)continue;
      const row=document.createElement('div');row.className='speciesrow';
      row.innerHTML='<button class="specieshighlight specimenbox" data-highlight="'+s+'" aria-label="Highlight '+spec.name.toLowerCase()+' on the map" title="Toggle map highlight" aria-pressed="false">'+
        '<span aria-hidden="true">'+animalArt(spec.id,spec.color)+'</span></button>'+
        '<button class="speciesopen" aria-haspopup="dialog" aria-label="'+spec.name+'" aria-describedby="diet'+s+'">'+
        '<span class="speciesinfo"><span class="spname">'+spec.name+'</span><span class="diet" id="diet'+s+'">Level '+spec.level+' · Eats '+speciesDiet(spec).toLowerCase()+'</span></span></button>'+
        '<span class="amount" id="count'+s+'">0</span>'+
        '<button class="speciesvisibility" data-species="'+s+'" aria-label="Show '+spec.name.toLowerCase()+' on the map" title="Toggle map visibility" aria-pressed="true"><span class="toggle"></span></button>';
      row.querySelector('.specieshighlight').onclick=()=>toggleHighlight(s);
      row.querySelector('.speciesopen').onclick=()=>openSpeciesDetails(s);
      row.lastElementChild.onclick=()=>{settings.visible[s]=!settings.visible[s];refresh();saveMeta();};
      $('groups').append(row);
    }
  }
  $('biomes').innerHTML=BIOMES.map(b=>'<span class="biomeitem"><span class="swatch" style="--color:'+b.color+'"></span>'+b.name+'</span>').join('');
  for(const [s,spec] of SPECIES.entries()){
    const entry=document.createElement('div');entry.className='series';
    entry.innerHTML='<button class="seriesvisibility" data-series="'+s+'" aria-label="Show '+spec.name.toLowerCase()+' on the graph" title="Toggle graph visibility" aria-pressed="true"><span style="--color:'+spec.color+'"></span></button>'+
      '<button class="seriesname" aria-haspopup="dialog">'+spec.name+'</button>';
    entry.firstElementChild.onclick=()=>{settings.series[s]=!settings.series[s];refresh();saveMeta();};
    entry.lastElementChild.onclick=()=>openSpeciesDetails(s);
    $('graphLegend').append(entry);
  }
}
function syncHighlights(){
  for(const button of $('groups').querySelectorAll('[data-highlight]')){
    const color=highlightColors[settings.highlights[+button.dataset.highlight]];
    button.setAttribute('aria-pressed',Boolean(color));
    if(color)button.style.setProperty('--highlight',color);
    else button.style.removeProperty('--highlight');
  }
}
function toggleHighlight(species){
  const slots=settings.highlights;
  slots[species]=slots[species]===null?highlightColors.findIndex((_,slot)=>!slots.includes(slot)):null;
  syncHighlights();
  if(sim&&settings.view==='atlas')drawAnimals($('dots'),sim,settings);
  saveMeta();
}
function setView(view){
  settings.view=view;const graph=view==='graph';
  $('dashboard').classList.toggle('graphmode',graph);$('graphView').hidden=!graph;
  $('pageTitle').textContent=graph?'Population graph':'World atlas';$('pageTitle').classList.toggle('long',graph);
  document.title='Populous — '+$('pageTitle').textContent;
  for(const [id,active] of [['atlasTab',!graph],['graphTab',graph]]){
    $(id).classList.toggle('nav-active',active);
    if(active)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current');
  }
  closeLayers();closeInspector();refresh();saveMeta();
}
function renderGraph(){
  if(!sim||settings.view!=='graph')return;
  const graph=$('graph');
  const bounds=drawGraph(graph,sim,settings,settings.scale,graphEnd,settings.fit);
  if(!bounds)return;
  graphWidth=bounds.width;
  const extinctions=bounds.extinctions.map(({name,tickText,age,estimated})=>name+' extinct '+(estimated?'by':'at')+' tick '+tickText+' ('+age+').').join(' ');
  graph.setAttribute('aria-label','Species population by simulation tick and world age.'+(extinctions?' '+extinctions:''));
  $('timeline').max=sim.tick;$('timeline').min=Math.min(bounds.span,sim.tick);$('timeline').value=bounds.end;
  $('timeline').setAttribute('aria-valuetext',formatTickAge(bounds.end));
  $('timeline').disabled=bounds.span>=sim.tick;$('zoomIn').disabled=!settings.fit&&settings.scale<=1;
  for(const b of $('graphLegend').querySelectorAll('[data-series]'))b.setAttribute('aria-pressed',settings.series[+b.dataset.series]);
}
function refresh(){
  if(!sim)return;
  $('tickCount').textContent='Tick '+number.format(sim.tick);
  $('clockAge').textContent=formatClockAge(sim.tick);
  $('tick').title=formatTickAge(sim.tick)+' · 1 tick = '+daysPerTick+' simulated days';
  $('total').textContent=number.format(sim.animals.length);
  const extinct=sim.animals.length===0,paused=settings.paused||extinct;
  $('pause').innerHTML=icon(paused?'play':'pause')+(paused?'Resume':'Pause');$('pause').disabled=extinct;
  $('live').classList.toggle('idle',paused);$('live').lastElementChild.textContent=extinct?'Extinct':paused?'Paused':'Running';
  for(const b of document.querySelectorAll('[data-speed]')){const selected=b.dataset.speed===String(settings.speed);b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected);}
  $('master').setAttribute('aria-pressed',settings.life);
  for(const [id,key] of mapLayerControls)$(id).checked=settings[key];
  for(const b of document.querySelectorAll('[data-species]')){
    const s=+b.dataset.species;$('count'+s).textContent=number.format(sim.counts[s]);b.setAttribute('aria-pressed',settings.visible[s]);
  }
  if(settings.view==='atlas'){
    $('terrain').hidden=!settings.terrain;$('labels').hidden=!settings.labels;
    $('fertility').hidden=!settings.fertility;
    if(settings.fertility)drawFertility($('fertility'),sim);
    drawAnimals($('dots'),sim,settings);sparkline($('spark'),sim.history,sim.tick);
    renderInspection();
  }else renderGraph();
}
function stopTimer(){clearTimeout(timer);timer=null;}
function schedule(previousStart){
  stopTimer();
  if(!sim || building || settings.paused || !sim.animals.length || $('resetDialog').open || $('installDialog').open || document.hidden)return;
  const max=settings.speed==='max';
  const elapsed=typeof previousStart==='number'?performance.now()-previousStart:0;
  timer=setTimeout(()=>{
    // At Max speed, run a short burst of complete ticks before yielding to the browser.
    const started=performance.now(), deadline=started+8;
    let checkpointDue;
    do{
      sim.step();
      checkpointDue=sim.tick%48===0||!sim.animals.length;
    }while(max&&!checkpointDue&&performance.now()<deadline);

    const now=performance.now();
    if(!max||checkpointDue||now>=nextMaxRefresh){
      refresh();saveMeta();
      nextMaxRefresh=now+33;
    }
    if(checkpointDue)void checkpoint();
    schedule(started);
  },playbackDelay(settings.speed,elapsed));
}
function drawWorld(seed){
  graphEnd=null;
  drawTerrain($('terrain'),world);drawLabels($('labels'),world);
  $('seed').textContent='World seed · '+seed.toString(16).toUpperCase().padStart(8,'0');
  setView(settings.view);
}
function recoveryNotice(message){
  $('restoreMessage').textContent=message;
  $('restoreNotice').hidden=!message;
  $('saveRecovery').hidden=!keepSave||!sim;
}
async function start(seed,meta){
  building=true;keepSave=false;checkpointFailed=false;sim=null;stopTimer();
  recoveryNotice('');
  $('dashboard').inert=true;$('graphView').inert=true;
  $('dashboard').classList.remove('graphmode');$('graphView').hidden=true;
  $('loading').textContent=meta?'Restoring world…':'Generating terrain…';$('loading').hidden=false;
  try{
    await waitFrame();
    world=generateWorld(seed);
    const width=Math.max(2048,Math.ceil(innerWidth));
    const upgrading=meta?.version===2;
    let restored=false,unreadable=false;
    if(meta){
      const {saved,unreadable:badRecord}=await restoreCheckpoint(meta,seed);
      unreadable=badRecord;
      if(saved){
        try{
          sim=new Simulation(world,saved,width);
          if(upgrading)sim.expandPreviousRoster();
          await replayRecentTicks(sim,meta.tick);
          drawWorld(seed);
          restored=true;
        }catch(error){
          console.warn('Populous could not resume its checkpoint.',error);
          unreadable=true;
        }
      }
    }
    if(!restored){
      sim=new Simulation(world,null,width);
      if(meta&&!upgrading)await replayRecentTicks(sim,meta.tick);
      drawWorld(seed);
    }
    const behind=meta&&sim.tick<meta.tick;
    keepSave=!restored&&(unreadable||behind);
    if(keepSave){
      recoveryNotice('Opened this world at '+formatTickAge(sim.tick)+'. The recorded save at '+formatTickAge(meta.tick)+' could not be restored. Save this recovery to replace it.');
      status('Temporary recovery');
    }else if(behind){
      recoveryNotice('Resumed at '+formatTickAge(sim.tick)+'. The latest recorded time was '+formatTickAge(meta.tick)+'.');
    }
    $('loading').hidden=true;$('dashboard').inert=false;$('graphView').inert=false;
  }catch(error){
    console.warn('Populous could not open the world.',error);
    sim=null;
    setView('atlas');
    $('loading').textContent='World unavailable';
    recoveryNotice('This world could not open. Use New world to start a fresh simulation.');
    status('World unavailable');
  }finally{
    building=false;
  }
  if(sim){saveMeta();schedule();void checkpoint();}
}
function closeLayers(){$('layerMenu').hidden=true;$('layersButton').setAttribute('aria-expanded','false');}
$('layersButton').onclick=()=>{const menu=$('layerMenu');menu.hidden=!menu.hidden;$('layersButton').setAttribute('aria-expanded',!menu.hidden);};
document.addEventListener('click',e=>{
  if(!e.target.closest('#layersButton,#layerMenu'))closeLayers();
  if(!e.target.closest('#canvaswrap'))closeInspector();
});
for(const [id,key] of mapLayerControls){
  $(id).onchange=()=>{settings[key]=$(id).checked;refresh();saveMeta();};
}
$('master').onclick=()=>{settings.life=!settings.life;refresh();saveMeta();};
$('pause').onclick=()=>{settings.paused=!settings.paused;refresh();saveMeta();schedule();if(settings.paused)void checkpoint();};
$('atlasTab').onclick=()=>{if(!building&&sim)setView('atlas');};$('graphTab').onclick=()=>{if(!building&&sim)setView('graph');};
$('installApp').onclick=()=>{
  stopTimer();
  $('copyInstallLink').textContent='Copy link';
  $('installDialog').showModal();
};
$('copyInstallLink').onclick=async()=>{
  const link=$('installLink');
  try{
    await navigator.clipboard.writeText(link.value);
    $('copyInstallLink').textContent='Copied';
  }catch{
    link.focus();link.select();
  }
};
$('installDialog').addEventListener('close',schedule);
$('newWorld').onclick=()=>{if(building)return;stopTimer();$('resetDialog').showModal();};
$('cancelReset').onclick=()=>$('resetDialog').close();
$('resetDialog').addEventListener('close',schedule);
$('confirmReset').onclick=()=>{
  $('resetDialog').close();settings=defaults();syncHighlights();void start(newSeed(),null);
};
$('saveRecovery').onclick=async()=>{
  const recovering=sim;
  $('saveRecovery').disabled=true;
  const saved=await checkpoint(true);
  $('saveRecovery').disabled=false;
  if(sim!==recovering||building)return;
  if(saved){
    keepSave=false;
    saveMeta();
    recoveryNotice('Recovered world saved.');
  }else{
    recoveryNotice('Could not save this recovery. Try again to replace the previous save.');
  }
};
function zoom(factor){
  const width=Math.max(1,graphWidth);
  const current=settings.fit?sim.tick/width:settings.scale;
  settings.scale=Math.min(4**16,Math.max(1,current*factor));settings.fit=false;renderGraph();saveMeta();
}
$('zoomIn').onclick=()=>zoom(.5);$('zoomOut').onclick=()=>zoom(2);
$('fit').onclick=()=>{settings.fit=true;graphEnd=null;renderGraph();saveMeta();};
$('timeline').oninput=()=>{graphEnd=+$('timeline').value>=sim.tick?null:+$('timeline').value;renderGraph();};
const map=$('mapcard');
function expanded(){return document.fullscreenElement===map||map.classList.contains('expanded');}
function expandLabel(){const label=expanded()?'Exit expanded map':'Expand map';$('expand').title=label;$('expand').setAttribute('aria-label',label);}
$('expand').onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else if(map.classList.contains('expanded'))map.classList.remove('expanded');
    else if(map.requestFullscreen)await map.requestFullscreen();
    else map.classList.add('expanded');
  }catch{map.classList.toggle('expanded');}
  expandLabel();
};
document.addEventListener('fullscreenchange',()=>{expandLabel();renderInspection();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeLayers();map.classList.remove('expanded');expandLabel();closeInspector();}});
function closeInspector(){
  inspectedTile=null;
  $('inspect').hidden=true;
}
function inspect(e,pinned){
  if(!sim||building)return;
  if(!pinned&&(inspectedTile?.pinned||e.pointerType==='touch'))return;
  const {left,top,width,height}=$('canvaswrap').getBoundingClientRect();
  const x=Math.max(0,Math.min(SIZE-1,Math.floor((e.clientX-left)/width*SIZE)));
  const y=Math.max(0,Math.min(SIZE-1,Math.floor((e.clientY-top)/height*SIZE)));
  let p=y*SIZE+x;
  if(pinned&&settings.life&&!sim.cells.some(cells=>cells.has(p))){
    const visible=SPECIES.flatMap((_,s)=>settings.visible[s]?[s]:[]);
    // At atlas scale a marker can cover several tiles under the pointer.
    const marker=sim.nearest({pos:p},visible,2*SIZE/width,()=>true);
    if(marker)p=marker.pos;
  }
  inspectedTile={p,pinned};
  renderInspection();
}
function renderInspection(){
  if(!inspectedTile)return;
  const {p,pinned}=inspectedTile, x=p%SIZE, y=Math.floor(p/SIZE);
  const food=sim.fertility(p), cap=world.capacity[p];
  let html='<b>'+BIOMES[world.terrain[p]].name+'</b>'+x+', '+y+' · '+world.temperature[p]+' °C avg.'+
    '<br>Food units '+food+' / '+cap;
  for(const cells of sim.cells){
    const animal=cells.get(p);
    if(!animal)continue;
    html+='<div class="tileLifeform"><b>'+animal.name+'</b>'+
      'Health '+number.format(animal.health)+' · Satiety '+number.format(animal.saturation)+'</div>';
  }
  const pop=$('inspect');
  if(pop.innerHTML!==html)pop.innerHTML=html;
  pop.classList.toggle('pinned',pinned);
  const {width,height}=$('canvaswrap').getBoundingClientRect();
  const px=(x+.5)/SIZE*width, py=(y+.5)/SIZE*height;
  pop.hidden=false;pop.style.left=Math.max(3,Math.min(px+13,width-pop.offsetWidth-4))+'px';
  pop.style.top=Math.max(3,Math.min(py+13,height-pop.offsetHeight-4))+'px';
}
$('canvaswrap').onpointermove=e=>inspect(e,false);
$('canvaswrap').onpointerleave=()=>{if(!inspectedTile?.pinned)closeInspector();};
$('canvaswrap').onclick=e=>{if(!e.target.closest('#inspect'))inspect(e,true);};
document.addEventListener('visibilitychange',()=>{saveMeta();if(document.hidden)void checkpoint();schedule();});
window.addEventListener('pagehide',saveMeta);
window.addEventListener('resize',()=>{
  if(sim)sim.history.width=Math.max(sim.history.width,Math.ceil(innerWidth));
  renderGraph();renderInspection();
});
initializeUI();
function restoreSettings(meta){
  const fresh=defaults(), stored=meta.settings;
  settings={...fresh,...stored};
  for(const key of ['visible','series']){
    settings[key]=fresh[key].map((value,i)=>{
      const previous=stored?.[key]?.[i];
      return meta.version>1&&typeof previous==='boolean'?previous:value;
    });
  }
  const usedSlots=new Set();
  settings.highlights=fresh.highlights.map((_,i)=>{
    const slot=stored?.highlights?.[i];
    if(!Number.isInteger(slot)||!highlightColors[slot]||usedSlots.has(slot))return null;
    usedSlots.add(slot);
    return slot;
  });
  syncHighlights();
  if(!playbackSpeeds.includes(settings.speed))settings.speed=fresh.speed;
  if(settings.view!=='graph')settings.view=fresh.view;
  if(!Number.isFinite(settings.scale)||settings.scale<=0)settings.scale=fresh.scale;
}
function startSession(){
  for(const version of [saveVersion,3,2,1]){
    const meta=read('populous.session.v'+version);
    if(meta?.version!==version||!Number.isInteger(meta.seed)||!validTick(meta.tick))continue;
    restoreSettings(meta);
    void start(meta.seed,version===1?null:meta);
    return;
  }
  void start(newSeed(),null);
}
startSession();
