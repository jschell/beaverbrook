// Experimental geometry only. The shipped movement and save rules do not call this module.
// A point is a beaver centre; radius is intentionally explicit and not calibrated.
import {creekWater} from './explore-rules.mjs';

const EPS=1e-8;
export const TRIAL_RADIUS=.32;
function distanceToSegment(p,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz;
 const t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/den)):0;
 return Math.hypot(p.x-(a.x+t*dx),p.z-(a.z+t*dz));
}
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
function intersects(a,b,c,d){
 const e=EPS;
 return Math.max(a.x,b.x)+e>=Math.min(c.x,d.x)&&Math.max(c.x,d.x)+e>=Math.min(a.x,b.x)&&Math.max(a.z,b.z)+e>=Math.min(c.z,d.z)&&Math.max(c.z,d.z)+e>=Math.min(a.z,b.z)&&cross(a,b,c)*cross(a,b,d)<=e&&cross(c,d,a)*cross(c,d,b)<=e;
}
function segmentDistance(a,b,c,d){
 if(intersects(a,b,c,d))return 0;
 return Math.min(distanceToSegment(a,c,d),distanceToSegment(b,c,d),distanceToSegment(c,a,b),distanceToSegment(d,a,b));
}
export function trialSolids(sections){return sections.filter(p=>p.level>0);}
// A pre-existing overlap can escape if each step strictly increases clearance from
// every solid currently intersected, without entering any new solid.
export function trialMoveAllowed(from,to,sections,radius=TRIAL_RADIUS){
 const solids=trialSolids(sections);
 return solids.every(p=>{
  const old=distanceToSegment(from,p.a,p.b),next=distanceToSegment(to,p.a,p.b);
  if(old<radius-EPS){
   // Do not let an overlapping save jump through the centreline to the far side.
   const sideBefore=cross(p.a,p.b,from),sideAfter=cross(p.a,p.b,to);
   return next>old+EPS && !(sideBefore*sideAfter < -EPS && intersects(from,to,p.a,p.b));
  }
  return segmentDistance(from,to,p.a,p.b)>=radius-EPS;
 });
}
// Advisory trial guard: a caller must supply a separately verified return path.
// This checks barrier geometry only, not terrain, water, reachability, or input.
export function trialSealCheck(player,sections,index,returnPath,radius=TRIAL_RADIUS){
 const part=sections[index];if(!part)return {allowed:false,reason:'Section not found.'};
 if(distanceToSegment(player,part.a,part.b)<radius)return {allowed:false,reason:'Step away from the section before packing.'};
 if(!Array.isArray(returnPath)||returnPath.length<2||Math.hypot(returnPath[0].x-player.x,returnPath[0].z-player.z)>EPS)return {allowed:false,reason:'A verified return path is needed before packing.'};
 const packed=sections.map((p,i)=>i===index?{...p,level:Math.max(1,p.level)}:p);
 if(returnPath.some((p,i)=>i&&!trialMoveAllowed(returnPath[i-1],p,packed,radius)))return {allowed:false,reason:'This path crosses a packed section.'};
 return {allowed:true,reason:'Barrier geometry leaves the supplied path open; terrain must also be checked.'};
}
// Candidate gap and bank points are geometry, not promises of a walkable route.
export function crossingCandidates(sections){
 if(!sections.length)return [];
 const gaps=sections.flatMap((p,i)=>p.level===0?[{kind:'gap',index:i,x:(p.a.x+p.b.x)/2,z:(p.a.z+p.b.z)/2}]:[]);
 const first=sections[0].a,last=sections.at(-1).b;
 return [...gaps,{kind:'bank-end',x:first.x,z:first.z},{kind:'bank-end',x:last.x,z:last.z}];
}
// Compare instantaneous solved cell levels. No gradual filling is simulated.
export function solvedWaterChanges(before,after){
 const old=creekWater(before).wet,now=creekWater(after).wet,keys=new Set([...old.keys(),...now.keys()]),changes=[];
 for(const cell of keys){const a=old.get(cell),b=now.get(cell);if(a===undefined&&b===undefined)continue;
  if(a===undefined||b===undefined||Math.abs(a-b)>.02)changes.push({cell,before:a??null,after:b??null});
 }
 return changes;
}
