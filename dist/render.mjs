import {BIOMES,SIZE,rng} from './world.mjs';
import {SPECIES} from './simulation.mjs';
import {formatWorldAge} from './time.mjs';
const tau=Math.PI*2;
const fertilityFrames=new WeakMap();
const fertilityOpacity=Uint8Array.from({length:256},(_,amount)=>amount===0?0:Math.min(128,49+amount*1.3));
export const highlightColors=[
  '#b8ff65','#ff3248','#65dcff','#ffe14d','#f69bff','#ff9e43','#12e6a1','#b398ff',
  '#ff8cb0','#9ab7ff','#f9fff0','#f97b62','#13e1d3','#daaefe','#ffd6ab'
];
export function drawTerrain(canvas,world){
  const g=canvas.getContext('2d',{alpha:false});
  g.putImageData(new ImageData(world.rgba,SIZE,SIZE),0,0);
  // Small ink marks distinguish forest, prairie and water at atlas scale.
  const random=rng(world.seed^18273);
  for(let i=0;i<11500;i++){
    const x=Math.floor(random.next()*SIZE),y=Math.floor(random.next()*SIZE),kind=world.terrain[y*SIZE+x];
    if(kind===1||kind===5){
      const h=2+random.next()*4;
      if(world.rockyRidges[y*SIZE+x])continue;
      g.fillStyle=kind===1?'rgba(44,74,53,.26)':'rgba(29,67,46,.23)';
      if(kind===1){
        g.beginPath();g.moveTo(x,y-h);g.lineTo(x-h*.44,y);g.lineTo(x+h*.44,y);g.fill();g.fillRect(x,y,1,1.4);
      }else{g.fillRect(x,y,h*.85,1);g.fillRect(x+1,y-1.5,h*.5,2);}
    }else if(kind===6 && i%5===0){
      g.fillStyle='rgba(226,236,214,.30)';g.fillRect(x,y,3+random.next()*5,.9);
    }else if((kind===3||kind===2)&&i%3===0){
      g.fillStyle='rgba(75,87,50,.23)';g.fillRect(x,y,1,2);g.fillRect(x+2,y-1,1,2);
    }
  }
}
export function drawFertility(canvas,sim){
  let frame=fertilityFrames.get(canvas);
  if(frame?.sim===sim&&frame.tick===sim.tick)return;
  const context=canvas.getContext('2d');
  if(!frame){
    const pixels=context.createImageData(SIZE,SIZE);
    for(let i=0;i<pixels.data.length;i+=4){
      pixels.data[i]=48;
      pixels.data[i+1]=163;
      pixels.data[i+2]=58;
    }
    frame={pixels};
    fertilityFrames.set(canvas,frame);
  }
  const {data}=frame.pixels;
  const {flora,world:{terrain}}=sim;
  const untouched=BIOMES.map((_,biome)=>sim.untouchedFertility(biome));
  for(let p=0;p<flora.length;p++){
    data[p*4+3]=fertilityOpacity[Math.min(flora[p],untouched[terrain[p]])];
  }
  for(const p of sim.patches.keys())data[p*4+3]=fertilityOpacity[sim.fertility(p)];
  context.putImageData(frame.pixels,0,0);
  frame.sim=sim;
  frame.tick=sim.tick;
}
function labelPosition(world,kind,targetX,targetY,placed){
  let best=null, score=Infinity;
  for(let y=48;y<SIZE-50;y+=12)for(let x=88;x<SIZE-88;x+=16){
    if(world.terrain[y*SIZE+x]!==kind)continue;
    const distance=((x-targetX)/1.2)**2+((y-targetY)*1.35)**2;
    if(distance>=score || placed.some(p=>Math.abs(p.x-x)<185 && Math.abs(p.y-y)<78))continue;
    let penalty=0;
    for(const [dx,dy] of [[-55,0],[55,0],[0,18],[0,-18],[-30,-10],[30,10]]){
      if(world.terrain[(y+dy)*SIZE+x+dx]!==kind)penalty+=7500;
    }
    if(distance+penalty<score){best={x,y};score=distance+penalty;}
  }
  return best;
}
export function drawLabels(canvas,world){
  const g=canvas.getContext('2d');g.clearRect(0,0,SIZE,SIZE);
  g.strokeStyle='rgba(37,64,48,.21)';g.lineWidth=1;g.setLineDash([4,7]);g.beginPath();
  for(let at=135;at<SIZE;at+=135){g.moveTo(at,0);g.lineTo(at,SIZE);g.moveTo(0,at);g.lineTo(SIZE,at);}
  g.stroke();g.setLineDash([]);
  g.fillStyle='rgba(44,63,49,.66)';g.font='15px monospace';g.textAlign='left';
  for(const [y,lat] of [[270,'45° N'],[540,'0°'],[810,'45° S']])g.fillText(lat,13,y-7);
  const placed=[{x:994,y:87},{x:112,y:1022}];
  const names=[[0,'Northern icefields',485,51],[1,'Boreal forest',340,190],[2,'Grasslands',735,265],[3,'Steppe',270,355],[5,'Equatorial jungle',700,520],[4,'Desert',340,625],[0,'Southern icefields',565,1031]];
  for(const [kind,name,x,y] of names){
    const point=labelPosition(world,kind,x,y,placed);if(!point)continue;placed.push(point);
    g.save();g.translate(point.x,point.y);g.rotate(-.035);
    g.textAlign='center';g.textBaseline='middle';g.font='italic 24px Georgia,serif';
    g.lineJoin='round';g.lineWidth=3.4;g.strokeStyle='rgba(242,239,211,.60)';g.fillStyle='rgba(43,64,46,.86)';
    g.strokeText(name,0,0);g.fillText(name,0,0);g.restore();
  }
  g.save();g.translate(SIZE-62,74);g.fillStyle='#344b3e';g.textAlign='center';g.font='bold 18px Georgia,serif';g.fillText('N',0,-33);
  g.strokeStyle='#354d40';g.lineWidth=1.2;g.beginPath();g.arc(0,0,19,0,tau);g.stroke();
  for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);const len=i%2?23:30;
    g.fillStyle='#344b3e';g.beginPath();g.moveTo(0,-len);g.lineTo(-5,0);g.lineTo(0,0);g.fill();
    g.fillStyle='#eeeeda';g.beginPath();g.moveTo(0,-len);g.lineTo(5,0);g.lineTo(0,0);g.fill();g.stroke();g.restore();}
  g.restore();
  g.save();g.translate(22,SIZE-26);g.fillStyle='#344a3c';g.font='15px monospace';g.textAlign='left';g.fillText('500 km',0,-8);
  const w=500/Math.sqrt(10);g.fillRect(0,0,w,3);g.fillStyle='#f1efda';g.fillRect(w/2,0,w/2,2);g.restore();
}
export function drawAnimals(canvas,sim,settings){
  const g=canvas.getContext('2d');g.clearRect(0,0,SIZE,SIZE);
  if(!settings.life)return;
  for(let s=0;s<SPECIES.length;s++){
    if(!settings.visible[s]||settings.highlights?.[s]!=null)continue;
    const color=SPECIES[s].color;
    g.fillStyle='#35403099';
    for(const a of sim.cells[s].values())g.fillRect(a.pos%SIZE-1,Math.floor(a.pos/SIZE)-1,3.8,3.8);
    g.fillStyle=color;
    for(const a of sim.cells[s].values())g.fillRect(a.pos%SIZE-.6,Math.floor(a.pos/SIZE)-.7,2.9,2.9);
  }
  for(let s=0;s<SPECIES.length;s++){
    const color=highlightColors[settings.highlights?.[s]];
    if(!settings.visible[s]||!color)continue;
    g.fillStyle='#192624';
    for(const a of sim.cells[s].values())g.fillRect(a.pos%SIZE-4,Math.floor(a.pos/SIZE)-4,9,9);
    g.fillStyle=color;
    for(const a of sim.cells[s].values())g.fillRect(a.pos%SIZE-2.5,Math.floor(a.pos/SIZE)-2.5,6,6);
  }
}
export function sparkline(canvas,history,now){
  const rows=history.range(Math.max(0,now-70),now,100);
  const data=rows.map(r=>r.slice(1).reduce((a,b)=>a+b,0));
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;g.clearRect(0,0,w,h);
  if(!data.length)return;
  const lo=Math.min(...data)-1,hi=Math.max(...data)+1;
  g.strokeStyle='#9ba98a';g.setLineDash([3,4]);g.beginPath();g.moveTo(0,h-4);g.lineTo(w,h-4);g.stroke();g.setLineDash([]);
  g.beginPath();
  for(let i=0;i<data.length;i++){
    const x=w-3-(data.length-1-i)*(w-6)/Math.max(18,data.length-1),y=h-6-(data[i]-lo)/(hi-lo)*(h-10);
    if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
  }
  const last=h-6-(data.at(-1)-lo)/(hi-lo)*(h-10);
  g.strokeStyle='#758b67';g.lineWidth=2.1;g.stroke();g.fillStyle='#718a61';g.beginPath();g.arc(w-3,last,2.8,0,tau);g.fill();
}
const graphPaper='#fcfbf5', graphInk='#25392f';
const graphLabelFont='600 11px system-ui, sans-serif';
const extinctionRowHeight=20;
const formatTick=new Intl.NumberFormat();

function positionExtinctions(g,extinctions,visible,start,end,xAt,left,right){
  g.font=graphLabelFont;
  const markers=extinctions.flatMap((event,species)=>{
    if(!event||!visible[species]||event.tick<start||event.tick>end)return [];
    const {name,color}=SPECIES[species];
    const tickText=formatTick.format(event.tick), age=formatWorldAge(event.tick);
    const text=name+' · '+(event.estimated?'≈':'')+tickText+' ('+age+')';
    const width=Math.min(right-left,Math.ceil(g.measureText(text).width)+29);
    const anchor=xAt(event.tick);
    const leftEdge=Math.max(left,Math.min(right-width,anchor-width/2));
    return [{anchor,leftEdge,width,text,name,color,tickText,age,estimated:event.estimated}];
  }).sort((a,b)=>a.anchor-b.anchor);
  const rowEnds=[];
  for(const marker of [...markers].sort((a,b)=>a.leftEdge-b.leftEdge)){
    let row=rowEnds.findIndex(edge=>edge+5<=marker.leftEdge);
    if(row===-1)row=rowEnds.length;
    rowEnds[row]=marker.leftEdge+marker.width;
    marker.y=32+row*extinctionRowHeight;
  }
  return {markers,space:rowEnds.length*extinctionRowHeight};
}

function drawSkull(g,x,y){
  g.save();g.translate(x,y);
  g.lineWidth=1.4;g.lineCap='round';
  g.beginPath();g.moveTo(-5,1.5);g.lineTo(5,6.5);g.moveTo(5,1.5);g.lineTo(-5,6.5);g.stroke();
  g.beginPath();g.arc(0,-2,4.6,0,tau);g.fill();g.fillRect(-2.2,-1,4.4,4.6);
  g.fillStyle=graphPaper;
  g.beginPath();g.arc(-1.7,-2,1.05,0,tau);g.arc(1.7,-2,1.05,0,tau);g.fill();
  g.restore();
}

function drawEndLabels(g,endpoints,right,top,bottom){
  const gap=16;
  let next=top+6;
  endpoints.sort((a,b)=>a.y-b.y||a.species-b.species);
  for(const point of endpoints){
    point.labelY=Math.max(point.y,next);
    next=point.labelY+gap;
  }
  next=bottom-6;
  for(let i=endpoints.length-1;i>=0;i--){
    const point=endpoints[i];
    point.labelY=Math.min(point.labelY,next);
    next=point.labelY-gap;
  }
  g.font=graphLabelFont;g.textAlign='left';g.textBaseline='middle';
  for(const {x,y,labelY,species} of endpoints){
    const {name,color}=SPECIES[species];
    g.strokeStyle=color;g.lineWidth=1;
    g.beginPath();g.moveTo(x,y);g.lineTo(right+4,labelY);g.lineTo(right+9,labelY);g.stroke();
    g.fillStyle=graphInk;g.fillText(name,right+12,labelY);
  }
}

export function drawGraph(canvas,sim,settings,windowScale,endTick,fit){
  const w=canvas.clientWidth;if(!w||!canvas.clientHeight)return null;
  const g=canvas.getContext('2d');
  const left=w<500?44:68,right=w-(w<500?86:104),width=right-left;
  const span=fit?Math.max(1,sim.tick):Math.max(1,Math.floor(width*windowScale));
  const end=endTick===null?sim.tick:Math.max(Math.min(span,sim.tick),Math.min(sim.tick,endTick));
  const start=Math.max(0,end-span),domainEnd=fit?Math.max(1,end):Math.max(span,end);
  const xAt=tick=>left+(tick-start)/(domainEnd-start)*width;
  const {extinctions}=sim.history;
  const {markers,space}=positionExtinctions(g,extinctions,settings.series,start,end,xAt,left,right);
  canvas.parentElement.style.setProperty('--extinction-space',space+'px');
  const h=canvas.clientHeight,top=37+space,bottom=h-59,height=bottom-top;
  const dpr=Math.min(2,devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  g.scale(dpr,dpr);
  const rows=sim.history.range(start,end,width);
  if(end===sim.tick&&rows.at(-1)?.[0]!==end)rows.push([end,...sim.counts]);
  let maximum=1;
  for(const row of rows)for(let s=0;s<SPECIES.length;s++)if(settings.series[s])maximum=Math.max(maximum,row[s+1]);
  const step=10**Math.floor(Math.log10(maximum));maximum=Math.ceil(maximum/step)*step;
  g.font='12px monospace';g.fillStyle='#63715f';g.textAlign='left';g.fillText('Population',left,17);
  for(let i=0;i<=4;i++){
    const y=top+i*height/4;g.textAlign='right';g.fillText(Math.round(maximum*(1-i/4)).toLocaleString(),left-10,y+4);
    g.strokeStyle='#d9ddce';g.setLineDash([4,5]);g.beginPath();g.moveTo(left,y);g.lineTo(right,y);g.stroke();
  }
  const divisions=Math.max(1,Math.min(6,Math.floor(width/96),domainEnd-start));
  const labelWidth=Math.min(left*2-4,width/divisions-6);
  g.textAlign='center';
  for(let i=0;i<=divisions;i++){
    const tick=Math.round(start+i*(domainEnd-start)/divisions), x=xAt(tick);
    g.fillText(formatTick.format(tick),x,h-40,labelWidth);
    g.fillText(formatWorldAge(tick),x,h-24,labelWidth);
  }
  g.fillText('Tick / world age',left+width/2,h-4);
  g.globalAlpha=.7;g.setLineDash([4,4]);
  const drawnMarkers=new Set();
  for(const {anchor,color} of markers){
    if(drawnMarkers.has(anchor))continue;
    drawnMarkers.add(anchor);
    g.strokeStyle=color;
    g.beginPath();g.moveTo(anchor,top);g.lineTo(anchor,bottom);g.stroke();
  }
  g.globalAlpha=1;g.setLineDash([]);

  const endpoints=[];
  for(const [species,{color}] of SPECIES.entries()){
    const extinction=extinctions[species];
    if(!settings.series[species]||extinction?.tick<start)continue;
    g.strokeStyle=color;g.fillStyle=color;g.lineWidth=2;g.lineJoin='round';g.beginPath();
    let x,y;
    for(const row of rows){
      if(extinction&&row[0]>=extinction.tick)break;
      const count=row[species+1];
      if(count===undefined)continue;
      const nextX=xAt(row[0]), nextY=top+height*(1-count/maximum);
      if(x===undefined)g.moveTo(nextX,nextY);else g.lineTo(nextX,nextY);
      x=nextX;y=nextY;
    }
    if(extinction&&extinction.tick<=end){
      const endX=xAt(extinction.tick);
      if(x!==undefined)g.lineTo(endX,bottom);
      x=endX;y=bottom;
    }else if(x!==undefined){
      endpoints.push({x,y,species});
    }
    g.stroke();
    if(x!==undefined){g.beginPath();g.arc(x,y,2.7,0,tau);g.fill();}
  }

  g.font=graphLabelFont;g.textAlign='left';g.textBaseline='middle';g.lineWidth=1;
  for(const {anchor,leftEdge,width:labelWidth,y,color} of markers){
    const labelAnchor=Math.max(leftEdge+5,Math.min(leftEdge+labelWidth-5,anchor));
    g.strokeStyle=color;
    g.beginPath();g.moveTo(labelAnchor,y+8);g.lineTo(anchor,top);g.stroke();
  }
  for(const {leftEdge,width:labelWidth,y,text,color} of markers){
    g.fillStyle=graphPaper;g.fillRect(leftEdge,y-8,labelWidth,16);
    g.fillStyle=color;g.strokeStyle=color;drawSkull(g,leftEdge+9,y);
    g.fillStyle=graphInk;g.fillText(text,leftEdge+19,y,labelWidth-24);
  }
  drawEndLabels(g,endpoints,right,top,bottom);
  return {span,end,width,extinctions:markers};
}
