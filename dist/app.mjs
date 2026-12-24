import {generateWorld,SIZE,BIOMES} from './world.mjs';
import {
  Simulation,SPECIES,startingLifeform,baseBreedCooldown,breedingAge,breedingHealth,breedingCost,
  foodThreshold,floraSatietyPerUnit,predatorsBySpecies,predatorDetectionRadius,preySearchRadius,
  longRangeHunger,longRangeMultiplier,roamingLegLength
} from './simulation.mjs';
import {icon,animalArt} from './art.mjs';
import {drawTerrain,drawFertility,drawLabels,drawAnimals,drawGraph,sparkline} from './render.mjs';
const $=id=>document.getElementById(id);
const number=new Intl.NumberFormat();
const threshold=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
const saveVersion=4;
const metaKey='populous.session.v'+saveVersion,snapshotKey='populous.checkpoint.v'+saveVersion;
const defaults=()=>({paused:false,speed:1,life:true,terrain:true,fertility:true,labels:true,visible:SPECIES.map(()=>true),series:SPECIES.map(()=>true),view:'atlas',scale:1,fit:true});
const mapLayerControls=[['terrainCheck','terrain'],['fertilityCheck','fertility'],['lifeCheck','life'],['labelCheck','labels']];
let world,sim,settings=defaults(),timer=null,graphEnd=null,checkpointJob=null,building=false;
let graphWidth=0;
let nextMaxRefresh=0;
let inspectedTile=null;
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const waitFrame=()=>new Promise(resolve=>setTimeout(resolve,0));
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function status(text){$('saveStatus').lastElementChild.textContent=text;}
function saveMeta(){
  if(!sim || building)return;
  try{
    localStorage.setItem(metaKey,JSON.stringify({version:saveVersion,seed:world.seed,tick:sim.tick,settings}));
    status('Saved locally');
  }catch{status('Storage unavailable');}
}
function toBase64(bytes){
  let encoded='';for(let i=0;i<bytes.length;i+=16384)encoded+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(encoded);
}
async function checkpoint(){
  if(!sim||building||checkpointJob)return;
  const source=sim;checkpointJob=source;
  try{
    const value=JSON.stringify(source.save());
    let data=value,format='json';
    if(typeof CompressionStream!=='undefined'){
      const stream=new Blob([value]).stream().pipeThrough(new CompressionStream('gzip'));
      data=toBase64(new Uint8Array(await new Response(stream).arrayBuffer()));format='gzip';
    }
    if(sim===source && !building)localStorage.setItem(snapshotKey,JSON.stringify({seed:world.seed,format,data}));
  }catch{/* The seed and tick remain a deterministic recovery point when a checkpoint exceeds quota. */}
  finally{checkpointJob=null;}
}
async function restoreSnapshot(meta){
  const record=read('populous.checkpoint.v'+meta.version);if(!record || record.seed!==meta.seed)return null;
  try{
    let raw=record.data;
    if(record.format==='gzip'){
      const bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
      raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    }
    const saved=JSON.parse(raw);
    return saved.tick<=meta.tick&&Array.isArray(saved.animals)?saved:null;
  }catch{return null;}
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

  const foodWeb=[
    ['Diet',speciesDiet(spec)],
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
    ['Starting age','0–'+number.format(Math.floor(spec.life*ageFraction)-1)+' ticks'],
    ['Starting cooldown','0–'+(spec.breed-1)+' ticks']
  ];
  if(startingCount!==undefined)starting.splice(1,0,['This world at tick 0',number.format(startingCount)]);

  $('speciesTitle').textContent=spec.name;
  $('speciesSummary').textContent=({land:'Land',water:'Water',both:'Land & water'})[spec.habitat]+' · Trophic level '+spec.level;
  $('speciesPortrait').innerHTML=animalArt(spec.id,spec.color);
  $('speciesDetails').innerHTML=
    speciesStats('Life cycle',[
      ['Breeding cooldown',spec.breed+' ticks ('+baseBreedCooldown+' base + '+spec.breedDelay+' size)'],
      ['Ready to breed from',breedingAge+' ticks old, '+breedingHealth+' health, '+threshold.format(foodThreshold)+' satiety'],
      ['Birth cost per parent',breedingCost+' satiety'],
      ['Newborn satiety',newbornSatiety+' points'],
      ['Maximum lifespan',number.format(spec.life)+' ticks']
    ])+
    speciesStats('Starting values',starting)+
    speciesStats('Food web',foodWeb)+
    speciesStats('Movement and survival',[
      ['Base movement speed',number.format(spec.speed)+' tiles per tick'],
      ['Satiety used',number.format(spec.hunger)+' points per tick'],
      ['Starvation grace',spec.starvationGrace+' ticks at zero satiety']
    ]);
  $('speciesDialog').showModal();
  $('speciesDetails').scrollTop=0;
}
function initializeUI(){
  for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
  const installed=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
  $('installApp').hidden=installed||!document.querySelector('link[rel=manifest]');
  $('installLink').value=document.querySelector('link[rel=canonical]')?.href??location.href;
  for(const [group,habitat,glyph] of [['Land','land','land'],['Water','water','water'],['Land & water','both','people']]){
    const h=document.createElement('div');h.className='grouptitle';h.innerHTML='<i>'+icon(glyph)+'</i>'+group;$('groups').append(h);
    for(const [s,spec] of SPECIES.entries()){
      if(spec.habitat!==habitat)continue;
      const row=document.createElement('div');row.className='speciesrow';
      row.innerHTML='<button class="speciesopen" aria-haspopup="dialog" aria-label="'+spec.name+'" aria-describedby="diet'+s+'">'+
        '<span class="specimenbox" aria-hidden="true">'+animalArt(spec.id,spec.color)+'</span>'+
        '<span class="speciesinfo"><span class="spname">'+spec.name+'</span><span class="diet" id="diet'+s+'">Level '+spec.level+' · Eats '+speciesDiet(spec).toLowerCase()+'</span></span></button>'+
        '<span class="amount" id="count'+s+'">0</span>'+
        '<button class="speciesvisibility" data-species="'+s+'" aria-label="Show '+spec.name.toLowerCase()+' on the map" title="Toggle map visibility" aria-pressed="true"><span class="toggle"></span></button>';
      row.firstElementChild.onclick=()=>openSpeciesDetails(s);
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
  const extinctions=bounds.extinctions.map(({name,tickText,estimated})=>name+' extinct '+(estimated?'by':'at')+' tick '+tickText+'.').join(' ');
  graph.setAttribute('aria-label','Species population by simulation tick.'+(extinctions?' '+extinctions:''));
  $('timeline').max=sim.tick;$('timeline').min=Math.min(bounds.span,sim.tick);$('timeline').value=bounds.end;
  $('timeline').disabled=bounds.span>=sim.tick;$('zoomIn').disabled=!settings.fit&&settings.scale<=1;
  for(const b of $('graphLegend').querySelectorAll('[data-series]'))b.setAttribute('aria-pressed',settings.series[+b.dataset.series]);
}
function refresh(){
  if(!sim)return;
  $('tick').textContent='Tick '+number.format(sim.tick);$('total').textContent=number.format(sim.animals.length);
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
function schedule(){
  stopTimer();
  if(!sim || building || settings.paused || !sim.animals.length || $('resetDialog').open || $('installDialog').open || document.hidden)return;
  const max=settings.speed==='max';
  timer=setTimeout(()=>{
    // At Max speed, run a short burst of complete ticks before yielding to the browser.
    const deadline=performance.now()+8;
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
    schedule();
  },max?0:680/settings.speed);
}
async function start(seed,meta){
  building=true;stopTimer();$('dashboard').inert=true;$('graphView').inert=true;
  $('loading').textContent=meta?'Restoring world…':'Generating terrain…';$('loading').hidden=false;
  await waitFrame();
  world=generateWorld(seed);
  const saved=meta?await restoreSnapshot(meta):null;
  const width=Math.max(2048,Math.ceil(innerWidth));
  const upgrading=meta?.version===2;
  let shouldReplay=meta&&!upgrading;
  try{
    sim=new Simulation(world,saved,width);
    if(saved&&upgrading){
      sim.expandPreviousRoster();
      shouldReplay=true;
    }
  }catch{sim=new Simulation(world,null,width);}
  if(shouldReplay){
    while(sim.tick<meta.tick&&sim.animals.length){
      const limit=performance.now()+35;
      do{sim.step();}while(sim.tick<meta.tick&&sim.animals.length&&performance.now()<limit);
      if(sim.tick<meta.tick)await waitFrame();
    }
  }
  drawTerrain($('terrain'),world);drawLabels($('labels'),world);
  $('seed').textContent='World seed · '+seed.toString(16).toUpperCase().padStart(8,'0');
  $('loading').hidden=true;$('dashboard').inert=false;$('graphView').inert=false;
  building=false;graphEnd=null;setView(settings.view);schedule();void checkpoint();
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
for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{
  settings.speed=b.dataset.speed==='max'?'max':Number(b.dataset.speed);
  refresh();saveMeta();schedule();
};
$('atlasTab').onclick=()=>{if(!building)setView('atlas');};$('graphTab').onclick=()=>{if(!building)setView('graph');};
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
  $('resetDialog').close();settings=defaults();setView('atlas');void start(newSeed(),null);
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
    '<br>Food units '+food+' / '+cap+'<br>Satiety from food '+number.format(food*floraSatietyPerUnit)+' / '+number.format(cap*floraSatietyPerUnit);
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
const validSession=(session,version)=>session?.version===version&&Number.isInteger(session.seed)&&Number.isSafeInteger(session.tick)&&session.tick>=0;
const meta=read(metaKey);
const previous=read('populous.session.v3');
if(validSession(meta,saveVersion)){
  settings={...defaults(),...meta.settings};void start(meta.seed,meta);
}else if(validSession(previous,3)){
  settings={...defaults(),...previous.settings};void start(previous.seed,previous);
}else{
  const legacy=read('populous.session.v2');
  const firstRun=read('populous.session.v1');
  if(validSession(legacy,2)){
    const fresh=defaults();
    settings={...fresh,...legacy.settings};
    settings.visible=fresh.visible.map((value,i)=>legacy.settings?.visible?.[i]??value);
    settings.series=fresh.series.map((value,i)=>legacy.settings?.series?.[i]??value);
    void start(legacy.seed,legacy);
  }else if(validSession(firstRun,1)){
    const fresh=defaults();
    settings={...fresh,...firstRun.settings,visible:fresh.visible,series:fresh.series};
    void start(firstRun.seed,null);
  }else void start(newSeed(),null);
}
