// What the player has seen of conditions that change: the water level of each explored cell and the stock of
// each known supply place, with the game day and the water era at the time. Both counters move only through
// rests and water-changing actions, so nothing ages while the player stands still. This is a record of
// observations for the map, previews and hints; the world keeps its real state, and safety indicators stay live.
import {BOUNDS,CHANNELS,creekWater,groundHeight} from './explore-rules.mjs';
export const SIGHT=7,NEAR=5.5,REMEMBERED='○',SWIMMABLE=.32;
export const WATER_ACTIONS=['entrance','dig','siteDig','build','pack','lower','customBuild','customPack','customLower','customRemove'];
export const CHANGING_ACTIONS=[...WATER_ACTIONS,'rest'];
export const freshKnowledge=()=>({version:1,era:0,water:{},stock:{}});
export const cellKey=(x,z)=>Math.floor(x)+','+Math.floor(z);
export function isLive(s,x,z){return !!s.lab||Math.hypot(x-s.x,z-s.z)<=SIGHT;}
export function noteChange(s){if(s.knowledge)s.knowledge.era++;}
export function observe(s,places=[]){
  const changed={water:[],stock:[]},k=s.knowledge;
  if(!k||s.lab)return changed;
  const wet=creekWater(s).wet;
  for(let z=Math.max(-BOUNDS,Math.floor(s.z-SIGHT));z<Math.min(BOUNDS,Math.ceil(s.z+SIGHT));z++)
   for(let x=Math.max(-BOUNDS,Math.floor(s.x-SIGHT));x<Math.min(BOUNDS,Math.ceil(s.x+SIGHT));x++){
    if(!isLive(s,x+.5,z+.5))continue;
    const key=x+','+z,level=wet.get(key)??null,rec=k.water[key];
    if(!rec||rec[0]!==level||rec[1]!==s.day||rec[2]!==k.era){k.water[key]=[level,s.day,k.era];changed.water.push(key);}
   }
  for(const p of places){
    if(p.max===undefined||!s.known?.[p.id]||Math.hypot(p.x-s.x,p.z-s.z)>NEAR)continue;
    const rec=k.stock[p.id];
    if(!rec||rec[0]!==p.stock||rec[1]!==s.day){k.stock[p.id]=[p.stock,s.day];changed.stock.push(p.id);}
  }
  return changed;
}
// A save from before this record has explored ground but no observations: it is remembered as seen now.
export function initialKnowledge(s,places=[]){
  const k=freshKnowledge(),wet=creekWater(s).wet;
  for(const [key,flag] of Object.entries(s.explored||{}))if(flag)k.water[key]=[wet.get(key)??null,s.day,0];
  for(const p of places)if(p.max!==undefined&&s.known?.[p.id])k.stock[p.id]=[p.stock,s.day];
  return k;
}
const integer=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
const bag=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
export function cleanKnowledge(k,s){
  if(!bag(k)||k.version!==1||!integer(k.era)||!bag(k.water)||!bag(k.stock))return null;
  const out=freshKnowledge();out.era=k.era;
  const day=n=>integer(n)&&n>=1&&n<=s.day;
  for(const [key,rec] of Object.entries(k.water)){
    if(!/^-?\d+,-?\d+$/.test(key)||!s.explored?.[key]||!Array.isArray(rec)||rec.length!==3||!(rec[0]===null||Number.isFinite(rec[0])&&Math.abs(rec[0])<20)||!day(rec[1])||!integer(rec[2])||rec[2]>k.era)continue;
    out.water[key]=[rec[0],rec[1],rec[2]];
  }
  for(const [id,rec] of Object.entries(k.stock)){
    if(!s.known?.[id]||!Array.isArray(rec)||rec.length!==2||!integer(rec[0])||!day(rec[1]))continue;
    out.stock[id]=[rec[0],rec[1]];
  }
  return out;
}
export const waterRecord=(s,key)=>{const rec=s.knowledge?.water?.[key];return rec?{level:rec[0],day:rec[1],era:rec[2]}:null;};
export const stockRecord=(s,id)=>{const rec=s.knowledge?.stock?.[id];return rec?{amount:rec[0],day:rec[1]}:null;};
export const ageOf=(s,day)=>Math.max(0,s.day-day);
const FRESH={stale:false,icon:'',text:'seen today'};
export function seen(s,day,unchanged){
  const age=ageOf(s,day);
  if(unchanged&&age===0)return FRESH;
  return {stale:true,icon:REMEMBERED,text:age===0?'seen earlier today':age===1?'seen 1 day ago':'seen '+age+' days ago'};
}
export const waterSeen=(s,rec)=>seen(s,rec.day,rec.era===(s.knowledge?.era??rec.era));
export const stockSeen=(s,rec)=>seen(s,rec.day,true);
export function recalledWater(s,key){
  const [x,z]=key.split(',').map(Number),level=creekWater(s).wet.get(key)??null;
  if(isLive(s,x+.5,z+.5)||!s.knowledge)return level;
  return s.knowledge.water[key]?s.knowledge.water[key][0]:level;
}
// Whole-map views are memoized per state object: the rules clone state on every move and action,
// so identity is the revision. Callers must not mutate a state's knowledge or explored fields in
// place; build a new state instead, or the memo will keep serving the earlier view.
const waterMemo=new WeakMap(),wetMemo=new WeakMap(),summaryMemo=new WeakMap();
export function knownWater(s){
  let out=waterMemo.get(s);
  if(!out){
    out=new Map();
    for(const [key,flag] of Object.entries(s.explored||{}))if(flag)out.set(key,recalledWater(s,key));
    waterMemo.set(s,out);
  }
  return out;
}
export function knownWet(s){
  let out=wetMemo.get(s);
  if(!out){out=new Map([...knownWater(s)].filter(([,level])=>level!==null));wetMemo.set(s,out);}
  return out;
}
export function knowledgeSummary(s){
  let out=summaryMemo.get(s);
  if(out)return out;
  let live=0,stale=0,staleWet=0,min=Infinity,max=0,wetMin=Infinity,wetMax=0,total=0;
  for(const [key,flag] of Object.entries(s.explored||{})){
    if(!flag)continue;total++;
    const [x,z]=key.split(',').map(Number);
    if(isLive(s,x+.5,z+.5)){live++;continue;}
    const rec=waterRecord(s,key);if(!rec)continue;
    if(!waterSeen(s,rec).stale)continue;
    const age=ageOf(s,rec.day);stale++;min=Math.min(min,age);max=Math.max(max,age);
    if(rec.level!==null){staleWet++;wetMin=Math.min(wetMin,age);wetMax=Math.max(wetMax,age);}
  }
  out={total,live,remembered:total-live,stale,staleWet,minAge:stale?min:0,maxAge:max,wetMinAge:staleWet?wetMin:0,wetMaxAge:staleWet?wetMax:0};
  summaryMemo.set(s,out);
  return out;
}
const range=(min,max)=>min===max?(min===0?'earlier today':min===1?'1 day ago':min+' days ago'):(min===0?'earlier today':min===1?'1 day':min+' days')+' to '+(max===1?'1 day':max+' days')+' ago';
export const ageRange=sum=>range(sum.minAge,sum.maxAge);
export const wetAgeRange=sum=>sum.staleWet?range(sum.wetMinAge,sum.wetMaxAge):null;
export function mapLegend(s){
  const sum=knowledgeSummary(s),hatched=sum.staleWet?` ${REMEMBERED} Hatched water is remembered: seen ${wetAgeRange(sum)}; it may have changed.`:sum.stale?` ${REMEMBERED} Remembered ground was seen ${ageRange(sum)}; the creek may have changed.`:' Water has not changed since you saw it.';
  return 'Lighter ground is seen now. Darker ground is remembered.'+hatched+` ${sum.total} ground cells explored.`;
}
export function baselineNote(s){const sum=knowledgeSummary(s);return sum.stale?` Baseline: water last seen ${ageRange(sum)}.`:'';}
export function placeKnowledge(s,p){
  if(p.max!==undefined){
    const rec=stockRecord(s,p.id);
    if(!rec)return {unknown:true,stale:true,icon:REMEMBERED,text:'not seen yet',status:'not seen yet'};
    const view=stockSeen(s,rec);
    return {...view,amount:rec.amount,status:`${rec.amount} of ${p.max} ${p.unit}`};
  }
  const point=p.approach||p,key=cellKey(point.x,point.z),rec=waterRecord(s,key);
  if(!rec)return {unknown:true,stale:true,icon:REMEMBERED,text:'not seen yet',status:'not seen yet'};
  const view=waterSeen(s,rec);
  const level=rec.level,swimmable=level!==null&&level-groundHeight(point.x,point.z,s)>=SWIMMABLE;
  return {...view,level,swimmable,status:(p.kind==='site'?'way in ':'')+(swimmable?'deep enough to swim':'too shallow to swim')};
}
// Arriving on foot at a remembered place refreshes it; when the water or stock differs from the stale memory, say so once.
export function arrivalNotes(before,after,places){
  if(!before.knowledge||!after.knowledge||before.day!==after.day)return null;
  for(const p of places){
    if(!before.known?.[p.id])continue;
    const was=placeKnowledge(before,p),now=placeKnowledge(after,p);
    if(was.unknown||!was.stale||now.stale)continue;
    if(p.max!==undefined){
      if(was.amount>now.amount)return `${p.name} has less ${p.unit} than you remembered: ${was.amount} then, ${now.amount} now.`;
      if(was.amount<now.amount)return `${p.name} has more ${p.unit} than you remembered: ${was.amount} then, ${now.amount} now.`;
      continue;
    }
    const what=p.kind==='site'?`The way into the ${p.name}`:`The ${p.name}`;
    if(was.swimmable&&!now.swimmable)return `${what} is shallower than you remembered. ${p.kind==='site'?'The family cannot swim in yet. Hold more water with a dam.':'It no longer floats a load. Deepen it or hold more water.'}`;
    if(!was.swimmable&&now.swimmable)return `${what} is deeper than you remembered. ${p.kind==='site'?'The family can swim in now.':'It floats a load now.'}`;
  }
  return null;
}
export function staleRoutes(s){
  if(!s.knowledge)return [];
  return CHANNELS.filter(p=>s.known[p.id]).flatMap(p=>{
    const rec=waterRecord(s,cellKey(p.x,p.z));
    return rec&&waterSeen(s,rec).stale?[{...p,record:rec}]:[];
  });
}
