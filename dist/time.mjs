export const daysPerTick=15;
const ticksPerMonth=30/daysPerTick;
const monthsPerYear=12;
const ticksPerYear=ticksPerMonth*monthsPerYear;
const number=new Intl.NumberFormat();

export function formatWorldAge(tick){
  const years=Math.floor(tick/ticksPerYear);
  const months=Math.floor(tick%ticksPerYear/ticksPerMonth);
  const days=(tick%ticksPerMonth)*daysPerTick;
  const parts=[];
  if(years)parts.push(number.format(years)+' yr');
  if(months)parts.push(months+' mo');
  if(days)parts.push(days+' d');
  return parts.join(' ')||'0 d';
}

export const formatTickAge=tick=>'Tick '+number.format(tick)+' · '+formatWorldAge(tick);
export const formatTickDuration=ticks=>number.format(ticks)+(ticks===1?' tick':' ticks')+' · '+formatWorldAge(ticks);

export const playbackSpeeds=[1,4,8,16,'max'];
const tickIntervalMs=680;
export function playbackDelay(speed,elapsedMs=0){
  return speed==='max'?0:Math.max(0,tickIntervalMs/speed-elapsedMs);
}
