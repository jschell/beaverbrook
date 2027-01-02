// Non-gating CPU-only benchmark. Run: node scripts/benchmark-creek.mjs [runs]
// This is not a renderer/device frame-rate or storage-backend measurement.
import {performance} from 'node:perf_hooks';
import {freshHabitat,habitatMove,loadHabitat} from '../playtest/habitat-rules.mjs';
import {initialKnowledge,knownWater} from '../playtest/knowledge-rules.mjs';
import {knowledgePlaces} from '../playtest/habitat-rules.mjs';
const runs=Number(process.argv[2]||1);
if(!Number.isInteger(runs)||runs<1||runs>10)throw Error('Runs must be between 1 and 10');
function seed(size){
 let s=freshHabitat({construction:true,flexible:true});
 if(size){for(let z=-size;z<size;z++)for(let x=-size;x<size;x++)s.explored[x+','+z]=true;
 s.knowledge=initialKnowledge(s,knowledgePlaces(s));}
 if(!loadHabitat(JSON.stringify(s)))throw Error('Benchmark seed rejected');
 return s;
}
function stats(a){const sorted=[...a].sort((a,b)=>a-b);return {samples:a.length,medianMs:+sorted[Math.floor(a.length*.5)].toFixed(3),p95Ms:+sorted[Math.ceil(a.length*.95)-1].toFixed(3),over16ms:a.filter(x=>x>16).length};}
function timed(samples,fn){const start=performance.now(),v=fn();samples.push(performance.now()-start);return v;}
const result=[];
for(const [name,size] of [['opening',0],['partly-explored',12],['full-2304',24]]){
 const clone=[],move=[],map=[],serialize=[],frame=[];
 let bytes=0,travel=0,observations=0;
 for(let r=0;r<runs;r++){
  let s=seed(size);
  for(let i=0;i<600;i++){
   const start=performance.now(),direction=[{x:0,z:1},{x:1,z:0},{x:0,z:-1},{x:-1,z:0}][Math.floor(i/50)%4];
   if(i%20===0)timed(clone,()=>structuredClone(s));
   // Last third model a paused/planning interval: no movement or world advancement.
   if(i<400)s=timed(move,()=>habitatMove(s,direction,i===200?.4:.1));
   if(i>=200&&i<400)timed(map,()=>knownWater(s));
   if(i%20===0)timed(serialize,()=>JSON.stringify(s));
   frame.push(performance.now()-start);
  }
  const json=JSON.stringify(s);if(!loadHabitat(json))throw Error('Benchmark final save rejected');
  bytes=Buffer.byteLength(json);travel=s.distance;observations=Object.keys(s.knowledge.water).length;
 }
 result.push({name,runs,bytes,travel,observations,clone:stats(clone),move:stats(move),map:stats(map),serialize:stats(serialize),combinedSample:stats(frame)});
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,notes:'CPU rule, map computation and JSON only; no renderer, layout, localStorage or native-device timings. Fixed 600 simulated ticks; 200 planning/idle; 400ms stall clamps per movement rules.',result},null,2));
