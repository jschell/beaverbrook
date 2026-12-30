// Creekside's authored weather pattern: three normal days, three low-water days, then one
// telegraphed high-water pulse that rises in two staged steps and falls overnight.
// Staged water amplitude only. No velocity, current, discharge or damage is computed.
// Fictional days and heights in game units; not weather or hydrology.
export const WEATHER_DAYS=8,DRY_DAYS=[4,5,6],PULSE_DAYS=[7,8],FLOOD_STEPS=[.6,1.1],DRY_DROP=.25;
export const NORMAL_PROFILE=Object.freeze({regime:'normal',step:0,rise:0,up:0,down:0,spill:0});
export function cycleDay(day){return ((Math.floor(day)-1)%WEATHER_DAYS+WEATHER_DAYS)%WEATHER_DAYS+1;}
// The single day-to-regime function; every water path and every forecast reads it.
export function regimeOfDay(day){const d=cycleDay(day);return PULSE_DAYS.includes(d)?'flood':DRY_DAYS.includes(d)?'dry':'normal';}
export function floodStep(day){const d=cycleDay(day);return d===PULSE_DAYS[0]?1:d===PULSE_DAYS[1]?2:0;}
// `up` and `down` shift the creek baseline above and below the family dam; `spill` shifts the
// level a finished crest can hold. Low water lowers both; the pulse raises the creek only.
export function flowProfile(day){
 const regime=regimeOfDay(day);
 if(regime==='flood'){const rise=FLOOD_STEPS[floodStep(day)-1];return {regime,step:floodStep(day),rise,up:rise,down:rise,spill:0};}
 if(regime==='dry')return {regime,step:0,rise:-DRY_DROP,up:-DRY_DROP,down:0,spill:-DRY_DROP};
 return {regime:'normal',step:0,rise:0,up:0,down:0,spill:0};
}
export function flowName(day){
 const regime=regimeOfDay(day);
 return regime==='flood'?(floodStep(day)===1?'high water, rising':'high water, at its peak'):regime==='dry'?'low water':'steady flow';
}
function firstDayWith(day,predicate){
 for(let d=Math.max(1,Math.floor(day));d<Math.floor(day)+WEATHER_DAYS*2;d++)if(predicate(d))return d;
 return Math.floor(day);
}
export function nextDryDay(day){return firstDayWith(day,d=>regimeOfDay(d)==='dry');}
export function nextNormalDay(day){return firstDayWith(day+1,d=>regimeOfDay(d)==='normal');}
export function peakDay(day){return Math.floor((day-1)/WEATHER_DAYS)*WEATHER_DAYS+WEATHER_DAYS;}
export function weatherCycle(day){return Math.floor((day-1)/WEATHER_DAYS);}
