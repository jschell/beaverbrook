// One telegraphed high-water pulse against the occupied home. Authored rule, not hydrology:
// a chamber is a floor height compared with the water surface at the home's approach point.
// A wet chamber costs effort and dries out when the water falls; nothing is destroyed.
import {LODGE,LODGE_APPROACH,siteById,activeHome,groundHeight,waterLevel} from './explore-rules.mjs';
import {regimeOfDay,floodStep,nextNormalDay,peakDay} from './flow-rules.mjs';
export const CHAMBER_FLOOR={lodge:.45,shelter:.15},RAISED_CHAMBER=.6,SAFE_CLEARANCE=.1;
export const RAISE_WOOD=2,RAISE_MUD=1,RAISE_WORK=1,WET_CHAMBER_EFFORT=2;
export function approachOf(id){return id==='lodge'?LODGE_APPROACH:siteById(id).approach;}
export function chamberFloor(s,id){
 const lodge=id==='lodge',home=lodge?LODGE:siteById(id),raised=!lodge&&s.founding?.sites?.[id]?.raised;
 return groundHeight(home.x,home.z,s)+CHAMBER_FLOOR[lodge?'lodge':'shelter']+(raised?RAISED_CHAMBER:0);
}
export function chamberClearance(s,id=activeHome(s).id,day=s.day){
 const point=approachOf(id),water=waterLevel(point.x,point.z,{...s,day})??0;
 return Number((chamberFloor(s,id)-water).toFixed(2));
}
export function chamberOutlook(s,id=activeHome(s).id){
 const peak=chamberClearance(s,id,peakDay(s.day));
 return {floor:chamberFloor(s,id),clearance:chamberClearance(s,id),peak,safe:peak>=SAFE_CLEARANCE,peakIn:peakDay(s.day)-s.day};
}
export function floodStatus(s){
 const regime=regimeOfDay(s.day),id=activeHome(s).id,clearance=chamberClearance(s,id),outlook=chamberOutlook(s,id);
 return {regime,step:floodStep(s.day),home:id,clearance,peakClearance:outlook.peak,safe:outlook.safe,flooded:regime==='flood'&&clearance<SAFE_CLEARANCE,
  peakIn:outlook.peakIn,normalIn:nextNormalDay(s.day)-s.day};
}
// Plain words for the announced window and the recovery window; null when the pulse is not near.
export function floodForecast(s){
  const f=floodStatus(s);
  if(f.regime==='flood')return f.step===1?'High water is rising. It peaks tomorrow. Low chambers will be wet.':'High water peaks today. It falls tomorrow. Chambers dry out.';
  if(f.regime!=='dry')return null;
  if(f.peakIn===2)return 'High water rises tomorrow and peaks the day after. '+(f.safe?'This chamber stays dry.':'This chamber would be wet at the peak.');
  return f.peakIn===3?'Low water lasts two more days. High water follows.':null;
}
// A short clause for the always-visible goal line while the pulse is near; the panel may be collapsed.
export function urgentWater(s){
  const f=floodStatus(s);
  if(f.flooded)return 'Chamber wet today';
  if(f.regime==='flood')return f.step===1?'High water peaks tomorrow':'High water peaks today';
  return f.peakIn===2?'High water rises tomorrow':null;
}

