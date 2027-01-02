import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as rules from '../playtest/explore-rules.mjs';
import * as habitat from '../playtest/habitat-rules.mjs';
import * as journey from '../playtest/journey-rules.mjs';
import * as placement from '../playtest/dam-placement.mjs';
import * as construction from '../playtest/construction-rules.mjs';
import * as founding from '../playtest/founding-rules.mjs';
import * as flow from '../playtest/flow-rules.mjs';
import * as flood from '../playtest/flood-rules.mjs';
import * as familyScenes from '../playtest/family-scenes.mjs';
import * as story from '../playtest/story-beats.mjs';
import * as knowledge from '../playtest/knowledge-rules.mjs';
import {lodgeSection} from '../playtest/lodge-section.mjs';
import {damWorkSites,nextDamWork} from '../playtest/dam-work.mjs';
import * as crossing from '../playtest/dam-crossing-trial.mjs';

// Boot the real Creekside entrypoint against a fake document, storage, clock and input.
// It verifies restore, persistence, HUD wiring and the frame loop; no rendering or layout is tested.
const KEY='beaverbrook-creekside-habitat-v2';
let drawn=[];
class Element{
  constructor(id){this.id=id;this.textContent='';this.hidden=false;this.disabled=false;this.open=false;this.dataset={};this.children=[];this.style={setProperty(){}};this.classList={toggle(){},add(){},remove(){}};this.width=576;}
  append(...xs){this.children.push(...xs);}replaceChildren(...xs){this.children=xs;}
  setAttribute(){}addEventListener(){}focus(){this.focused=true;}
  querySelector(){return new Element('child');}querySelectorAll(){return [];}
  getBoundingClientRect(){return {height:0,top:0,bottom:0,left:0,right:0,width:0};}
  getContext(){return new Proxy({},{get:(target,name)=>name==='fillText'?text=>drawn.push(String(text)):()=>{}});}
}
function contextObject(get,{storage=true,search='',raf,clock,handlers,writes,scene}){
  const memory={getItem:key=>{if(storage?.failRead?.(key))throw Error('read blocked');return get.store().get(key)??null;},setItem:(key,value)=>{if(storage?.failWrite?.(key))throw Error('write blocked');get.store().set(key,String(value));writes.count++;}};
  const broken={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
  return {...rules,...habitat,...journey,...placement,...construction,...founding,...flow,...flood,...familyScenes,...story,...knowledge,...crossing,lodgeSection,damWorkSites,nextDamWork,
  createExploreScene:scene||(()=>({mode:'test',update(){},projectWorkSites:()=>[]})),createDamPlanner:()=>({toggle(){},previewState:null,open:false}),
  document:{getElementById:get,createElement:()=>new Element('created'),addEventListener(){}},window:{addEventListener:(type,handler)=>{handlers[type]=handler;}},location:{search},URLSearchParams,structuredClone,
  localStorage:storage?memory:broken,matchMedia:()=>({matches:false,addEventListener(){}}),ResizeObserver:class{observe(){}},
  requestAnimationFrame:cb=>{raf.cb=cb;return 0;},performance:{now:()=>clock.now}};
}
async function boot({saved={},storage=true,search='',scene}={}){
  drawn=[];
  const nodes=new Map(),store=new Map(Object.entries(saved)),get=id=>{if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id);};
  get.store=()=>store;
  const play=get('play');Object.defineProperty(play,'children',{get:()=>[...nodes.values()].filter(n=>n!==play)});
   for(const id of ['restore-note','chapter-moment','map-panel','dam-planner','work-direction','work-help','face-new','drop','nearby','family-scene','error-state','restart-confirmation','retry-save','temporary','save-download','moment-choices','guide-marker','home-choice','show-guide','skip-trip'])get(id).hidden=true;
  const raf={cb:null},clock={now:0},handlers={},writes={count:0};
  const context=vm.createContext(contextObject(get,{storage,search,raf,clock,handlers,writes,scene}));
  const source=(await readFile(new URL('../playtest/explore-app.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'');
  vm.runInContext(source,context);
  const tick=(ms=50)=>{clock.now+=ms;raf.cb&&raf.cb(clock.now);};
  const press=(key,repeat=false)=>{let prevented=false;handlers.keydown?.({key,repeat,preventDefault(){prevented=true;},target:{closest:()=>null}});return prevented;};
  const release=key=>handlers.keyup&&handlers.keyup({key});
  return {get,store,drawn:()=>drawn,tick,press,release,blur:()=>handlers.blur?.(),writes:()=>writes.count};
}
const button=(get,label)=>get('local-actions').children.find(b=>b.textContent.startsWith(label));
function oneLoadFromHome(){
 let s=habitat.freshHabitat({flexible:true,construction:true});
 const at=p=>({...s,x:p.x,z:p===rules.LODGE?4.4:p.z}),act=id=>{const result=habitat.habitatAction(s,id);assert.notEqual(result.state,s,result.message);s=result.state;};
 s=at(rules.LODGE);act('entrance');s=at(habitat.PATCHES[0]);act('browse');s=at(rules.LODGE);
 return JSON.stringify(s);
}

test('a rejected save is kept, explained and replaced only by an explicit restart',async()=>{
 const rejected=JSON.stringify({version:2,day:1}),{get,store}=await boot({saved:{[KEY]:rejected}});
 assert.equal(store.get(KEY),rejected,'boot never overwrites the save it could not load');
 assert.equal(store.get(KEY+'-rejected'),rejected,'the unreadable save is copied aside');
 assert.equal(get('restore-note').hidden,false);assert.match(get('restore-note').textContent,/could not be loaded/);assert.match(get('restore-note').textContent,/Start fresh/);
 assert.equal(get('resume').disabled,true,'resume is unavailable without a loaded save');assert.equal(get('restart').focused,true);
 assert.equal(get('menu').hidden,false);
 get('restart').onclick();get('restart-confirm').onclick();
 assert.ok(habitat.loadHabitat(store.get(KEY)),'restart saves a valid new run');assert.equal(store.get(KEY+'-rejected'),rejected,'the copy survives the restart');
 assert.equal(get('resume').disabled,false);assert.equal(get('restore-note').hidden,true);assert.equal(get('menu').hidden,true);
});

test('a missing or valid save starts or resumes normally with the goal visible in the collapsed panel',async()=>{
 const fresh=await boot();assert.ok(habitat.loadHabitat(fresh.store.get(KEY)));assert.equal(fresh.get('restore-note').hidden,true);assert.equal(fresh.get('resume').disabled,false);
 assert.equal(fresh.get('goal-line').textContent,journey.journeyStatus(habitat.freshHabitat({flexible:true,construction:true})).goal);
 const saved=JSON.parse(oneLoadFromHome());saved.day=3;saved.journey.drySeen=false;
 const resumed=await boot({saved:{[KEY]:JSON.stringify(saved)}});
 assert.equal(JSON.parse(resumed.store.get(KEY)).day,3,'a valid save is resumed and persisted, not replaced');
 assert.equal(resumed.get('resume').disabled,false);assert.equal(resumed.get('menu-title').textContent,journey.journeyStatus(saved).title);
});

test('storing food and resting shows the first-night card once and records it in the save',async()=>{
 const {get,store}=await boot({saved:{[KEY]:oneLoadFromHome()}});
 assert.equal(get('chapter-moment').hidden,true);
 get('resume').onclick();assert.equal(get('menu').hidden,true);
 assert.ok(button(get,'Store load'),'storing is offered at home');button(get,'Store load').onclick();
 assert.equal(get('chapter-moment').hidden,true,'delivering food alone is not the first-night win');
 assert.ok(button(get,'Rest until tomorrow'));button(get,'Rest until tomorrow').onclick();
 assert.equal(get('chapter-moment').hidden,false);assert.equal(get('moment-title').textContent,'A good first night');assert.match(get('moment-detail').textContent,/swam home/);
 assert.match(get('message').textContent,/swam home and ate well/);
 const saved=habitat.loadHabitat(store.get(KEY));assert.equal(saved.day,2);assert.equal(saved.journey.firstNight,2);assert.equal(saved.journey.completedDay,null);
 assert.match(get('home-state').textContent,/Way home is deep enough to swim/,'the HUD describes the occupied home');
 assert.equal(get('goal-line').textContent,journey.journeyStatus(saved).goal);
 get('moment-close').onclick();assert.equal(get('chapter-moment').hidden,true);
});

test('storage failures are reported outside gameplay copy and never stop play from starting',async()=>{
 const {get,store}=await boot({storage:false});
 assert.equal(get('menu').hidden,false);assert.equal(get('resume').disabled,true);
 assert.equal(get('save-state').textContent,'Progress is not saving in this browser.');
 assert.doesNotMatch(get('message').textContent,/Saving is unavailable/);
 get('temporary').onclick();assert.equal(get('menu').hidden,true);
});

test('finishing a shelter and moving in each show a moment card, and the HUD follows the new home',async()=>{
 const act=(st,id)=>{const r=habitat.habitatAction(st,id);assert.notEqual(r.state,st,r.message);return r.state;};
 const bend=rules.SITES[1];
 let s=habitat.freshHabitat({flexible:true,construction:true});
 s=act({...s,x:-4,z:4.8},'gatherMud');s=act({...s,x:bend.x,z:bend.z+2.2},'siteDeposit');s=act({...s},'siteDig');
 s.founding.sites.bend.wood=4;s.ledger.woodHarvested+=4;s.founding.sites.bend.stage=1;
 const {get,store}=await boot({saved:{[KEY]:JSON.stringify(s)}});
 get('resume').onclick();assert.equal(get('chapter-moment').hidden,true);
 assert.match(get('site-evidence-body').textContent,/My guess:/,'detailed site evidence remains expandable');assert.match(get('place-story').textContent,/Shelter|Still needs|Mud is ready/);
 button(get,'Pack the shelter').onclick();
 assert.equal(get('moment-title').textContent,'A shelter is finished');get('moment-close').onclick();
 assert.match(button(get,'Family moves in').textContent,/Family moves in/);button(get,'Family moves in').onclick();assert.equal(get('action-confirmation').hidden,false);get('action-confirm').onclick();
 assert.equal(get('moment-title').textContent,'A new home');assert.match(get('moment-detail').textContent,/deep bend/);
 const saved=habitat.loadHabitat(store.get(KEY));assert.equal(saved.founding.home,'bend');assert.equal(saved.effort,habitat.DAY_WORK,'the move used the rest of the day');
 assert.match(get('home-state').textContent,/Way home is deep enough to swim/,'the HUD describes the occupied home');
 assert.equal(get('goal-line').textContent,journey.journeyStatus(saved).goal);
 assert.match(get('colony').textContent,/Shared food:.*Home:.*Deep bend.*Old lodge:/i);
});

test('high water is named in the HUD, a wet chamber is explained, and a dry shelter earns a card when the water falls',async()=>{
 const act=(st,id)=>{const r=habitat.habitatAction(st,id);assert.notEqual(r.state,st,r.message);return r.state;};
 const bend=rules.SITES[1];
 function den({raised,day}){
  let s=habitat.freshHabitat({flexible:true,construction:true});
  s.ledger.woodHarvested=raised?6:4;s.ledger.woodUsed=raised?6:4;s.ledger.mudGathered=raised?3:2;s.ledger.mudUsed=raised?3:2;s.mudBanks.near-=s.ledger.mudGathered;
  s.founding.sites.bend={dug:1,stage:2,wood:0,mud:0,raised:raised?1:0};s.founding.home='bend';s.founding.movedDay=1;s.journey.broughtHome=1;s.day=day;s.x=bend.x;s.z=bend.z+2.2;
  assert.ok(habitat.loadHabitat(JSON.stringify(s)),'the seeded den is a loadable save');return s;
 }
 let {get,store}=await boot({saved:{[KEY]:JSON.stringify(act({...den({raised:true,day:6}),food:8,ledger:{...den({raised:true,day:6}).ledger,foodHarvested:2}},'rest'))}});
 get('resume').onclick();
 assert.equal(get('stock').textContent,'Day 7 · high water, rising');assert.equal(get('chapter-title').textContent,'High water');
 assert.match(get('forecast').textContent,/peaks tomorrow/);assert.equal(get('home-state').textContent,'High water · the chamber stays dry');
  assert.match(get('place-detail').textContent,/The chamber floor is [\d.]+ above the water\. It stays dry through high water\./);
 button(get,'Rest until tomorrow').onclick();assert.equal(get('chapter-moment').hidden,true,'the peak day brings no card');
 assert.equal(get('stock').textContent,'Day 8 · high water, at its peak');assert.equal(get('home-state').textContent,'High water · the chamber stays dry');
 button(get,'Rest until tomorrow').onclick();
  assert.equal(get('moment-title').textContent,'Dry through high water');assert.match(get('moment-detail').textContent,/The chamber stayed dry\./);
 assert.equal(get('stock').textContent,'Day 9 · steady flow');assert.match(get('message').textContent,/water is falling/i);
 assert.equal(habitat.loadHabitat(store.get(KEY)).day,9);
 ({get,store}=await boot({saved:{[KEY]:JSON.stringify(den({raised:false,day:8}))}}));
 get('resume').onclick();
 assert.equal(get('home-state').textContent,'Chamber wet · family on the high bank · today costs 2 effort');
 assert.equal(get('family-state').dataset.mood,'flooded');assert.match(get('family-state').textContent,/chamber is wet/i);
 assert.match(get('forecast').textContent,/falls tomorrow/);assert.match(get('message').textContent,/chamber is wet|High water/);
 ({get,store}=await boot({saved:{[KEY]:JSON.stringify(den({raised:false,day:7}))}}));
 get('resume').onclick();
 assert.equal(button(get,'Raise the chamber').disabled,true,'the chamber waits for its materials');
 assert.match(get('site-evidence-body').textContent,/Raise the chamber with 2 wood and 1 mud here\./);
 const ready=den({raised:false,day:7});ready.founding.sites.bend.wood=2;ready.founding.sites.bend.mud=1;ready.ledger.woodHarvested+=2;ready.ledger.mudGathered+=1;ready.mudBanks.near-=1;
 ({get,store}=await boot({saved:{[KEY]:JSON.stringify(ready)}}));
 get('resume').onclick();
 button(get,'Raise the chamber').onclick();
 const saved=habitat.loadHabitat(store.get(KEY));assert.equal(saved.founding.sites.bend.raised,1);assert.equal(saved.founding.sites.bend.wood,0,'the raise spends its local wood');
 assert.match(get('message').textContent,/Chamber raised/);assert.equal(get('home-state').textContent,'High water · the chamber stays dry');
});

test('a home held through three low-water nights shows its card once, and repeats only as feedback',async()=>{
 const lodge=(day,dryRun,holds)=>{
  let s=habitat.freshHabitat({flexible:true,construction:true});
  s.entrance=1;s.day=day;s.food=8;s.ledger.foodHarvested=2;s.journey={...s.journey,broughtHome:1,completedDay:day-DRY,firstNight:2,dryRun,holds};
  s.x=rules.LODGE.x;s.z=4.4;
  assert.ok(habitat.loadHabitat(JSON.stringify(s)),'the seeded lodge is a loadable save');return s;
 };
 const DRY=2;
 let {get,store}=await boot({saved:{[KEY]:JSON.stringify(lodge(6,{cycle:0,home:'lodge',nights:2},{}))}});
 get('resume').onclick();
 assert.match(get('forecast').textContent,/^Night 2 of 3 held at this home\./,'the forecast shows the run');
 button(get,'Rest until tomorrow').onclick();
 assert.equal(get('moment-title').textContent,'A home through the dry spell');assert.match(get('moment-detail').textContent,/Three low-water nights/);
 assert.match(get('message').textContent,/Three low-water nights, fed, with a swimmable way home/);
 assert.deepEqual(habitat.loadHabitat(store.get(KEY)).journey.holds,{lodge:{first:7,last:7,count:1}});
 get('moment-close').onclick();
 ({get,store}=await boot({saved:{[KEY]:JSON.stringify(lodge(14,{cycle:1,home:'lodge',nights:2},{lodge:{first:7,last:7,count:1}}))}}));
 get('resume').onclick();
 button(get,'Rest until tomorrow').onclick();
 assert.equal(get('chapter-moment').hidden,true,'a repeat hold brings no card');
 assert.match(get('message').textContent,/held through the dry spell again/,'a repeat hold is feedback only');
 assert.deepEqual(habitat.loadHabitat(store.get(KEY)).journey.holds,{lodge:{first:7,last:15,count:2}});
 ({get,store}=await boot({saved:{[KEY]:JSON.stringify(lodge(6,null,{}))}}));
 get('resume').onclick();
  assert.doesNotMatch(get('forecast').textContent,/held at this home/,'no run is shown when no night was held');
});

test('a family scene adds an icon line after a change and never replaces the indicators',async()=>{
  const saved=JSON.parse(oneLoadFromHome());saved.food=1;saved.ledger.foodEaten=5;
  const {get}=await boot({saved:{[KEY]:JSON.stringify(saved)}});
  assert.equal(get('family-scene').hidden,true,'no scene before an action');
  get('resume').onclick();
  assert.match(get('family-state').textContent,/short of supper/);
  button(get,'Store load').onclick();
  const line=get('family-scene');
  assert.equal(line.hidden,false);assert.equal(line.dataset.scene,'relief');assert.match(line.textContent,/^✦ Supper is back\. /);
  assert.match(get('family-state').textContent,/can swim home and has food for supper/,'the food indicator still reports the rule');
  assert.match(get('home-state').textContent,/^Way home is deep enough to swim/,'the safety indicator still reports the rule');
  assert.ok(get('message').textContent&&!get('message').textContent.includes('Supper is back'),'feedback and scene are separate lines');
  get('restart').onclick();get('restart-confirm').onclick();
  assert.equal(get('family-scene').dataset.scene,'opening','a new creek shows the one-off adult opening after resume');
});

test('a wet chamber shows its scene beside the chamber indicator, and the placement lab shows none',async()=>{
  const bend=rules.SITES[1],s=habitat.freshHabitat({flexible:true,construction:true});
  s.ledger.woodHarvested=s.ledger.woodUsed=4;s.ledger.mudGathered=s.ledger.mudUsed=2;s.mudBanks.near-=2;
  s.founding.sites.bend={dug:1,stage:2,wood:0,mud:0,raised:0};s.founding.home='bend';s.founding.movedDay=1;s.journey.broughtHome=1;s.day=7;s.x=bend.x;s.z=bend.z+2.2;
  let {get}=await boot({saved:{[KEY]:JSON.stringify(s)}});
  get('resume').onclick();assert.equal(get('family-scene').hidden,true);
  button(get,'Rest until tomorrow').onclick();
  assert.equal(get('family-scene').hidden,false);assert.match(get('family-scene').textContent,/^! Water reached the chamber\. /);
  assert.equal(get('home-state').textContent,'Chamber wet · family on the high bank · today costs 2 effort','the chamber indicator is still shown');
  assert.equal(get('family-state').dataset.mood,'flooded');assert.match(get('family-state').textContent,/chamber is wet/i);
  const lab=habitat.freshDamLab({construction:true});lab.x=rules.LODGE.x;lab.z=4.4;lab.food=10;lab.cargo={wood:0,food:2};
  ({get}=await boot({search:'?mode=dam-lab',saved:{'beaverbrook-dam-lab-v1':JSON.stringify(lab)}}));
  get('resume').onclick();button(get,'Store load at lodge').onclick();
  assert.equal(get('family-scene').hidden,true,'the placement lab has no family scenes');
});

test('the map stamps remembered water and supplies with an icon and words, and fresh ground carries none',async()=>{
  const saved=JSON.parse(oneLoadFromHome());
  let {get,drawn}=await boot({saved:{[KEY]:JSON.stringify(saved)}});
  get('resume').onclick();get('map-button').onclick();
  assert.equal(get('map-legend').textContent,'Lighter ground is seen now. Darker ground is remembered. Water has not changed since you saw it. '+Object.keys(saved.explored).length+' ground cells explored.');
  assert.ok(drawn().includes('willow')&&drawn().some(t=>/^\d of 5 growth$/.test(t)),'a place seen today shows its stock without a stamp');
  assert.equal(drawn().some(t=>t.includes('○')||t.includes('seen ')),false);
  ({get,drawn}=await boot({saved:{[KEY]:JSON.stringify({...saved,day:2,x:-9,z:6})}}));
  get('resume').onclick();get('map-button').onclick();
  assert.match(get('map-legend').textContent,/○ Hatched water is remembered: seen 1 day ago; it may have changed\. \d+ ground cells explored\.$/);
  assert.ok(drawn().includes('willow ○'),'a remembered place carries the icon');
  assert.ok(drawn().some(t=>/^\d of 5 growth · seen 1 day ago$/.test(t)),'and its stock is stamped in words');
  assert.ok(drawn().includes('Lodge')&&drawn().includes('You'));
  get('close-map').onclick();assert.equal(get('map-panel').hidden,true);
});

test('the urgent-water clause rides the collapsed-panel goal line, and a wet chamber opens the supplies disclosure',async()=>{
  const bend=rules.SITES.find(p=>p.id==='bend'),seed=day=>{const s=habitat.freshHabitat({flexible:true,construction:true});
   s.ledger.woodHarvested=s.ledger.woodUsed=4;s.ledger.mudGathered=s.ledger.mudUsed=2;s.mudBanks.near-=2;
   s.founding.sites.bend={dug:1,stage:2,wood:0,mud:0,raised:0};s.founding.home='bend';s.founding.movedDay=1;s.journey.broughtHome=1;s.day=day;s.x=bend.x;s.z=bend.z+2.2;return s;};

  let {get}=await boot({saved:{[KEY]:JSON.stringify(seed(7))}});
  get('resume').onclick();
  assert.match(get('goal-line').textContent,/ · High water peaks tomorrow$/,'the rise day is named beside the goal');
  get('supply-notes').open=false;
  button(get,'Rest until tomorrow').onclick();
  assert.equal(get('home-state').textContent,'Chamber wet · family on the high bank · today costs 2 effort');
  assert.match(get('goal-line').textContent,/ · Chamber wet today$/,'the wet morning is named beside the goal');
  assert.equal(get('chapter-goal').textContent,get('goal-line').textContent,'the body goal mirrors the summary goal');
  assert.equal(get('supply-notes').open,true,'the supplies disclosure opens itself when the chamber is wet');
  button(get,'Rest until tomorrow').onclick();
  assert.doesNotMatch(get('goal-line').textContent,/Chamber wet|High water/,'normal water drops the urgent clause');
  assert.equal(get('supply-notes').open,true,'an opened disclosure is not forced closed again');
});

test('every name the app imports is defined in the boot context',async()=>{
  const source=(await readFile(new URL('../playtest/explore-app.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
  const names=[];
  for(const line of source.split('\n')){
    const match=/^import\s+(.+?)\s+from\s+['"][^'"]+['"];?$/.exec(line);if(!match)continue;
    const namespace=/^\*\s+as\s+(\S+)$/.exec(match[1]);if(namespace){names.push(namespace[1]);continue;}
    for(const part of match[1].replace(/[{}]/g,'').split(',')){const name=part.trim().split(/\s+as\s+/).pop();if(name)names.push(name);}
  }
  assert.ok(names.length>40,'the import scan found the app imports ('+names.length+')');
  const get=id=>id;get.store=()=>new Map();
  const context=contextObject(get,{raf:{},clock:{},handlers:{},writes:{count:0}});
  for(const name of names)assert.ok(name in context,'the boot context is missing "'+name+'" — spread its module into contextObject()');
});

test('frame() drives movement, the arrival note and the save throttle; nothing saves while nothing changes',async()=>{
  const meadow=rules.SITES.find(p=>p.id==='meadow'),lodge={x:-7,z:4.4};
  const travel=(s,p,threshold=.6)=>{for(let i=0;i<2400&&Math.hypot(s.x-p.x,s.z-p.z)>threshold;i++)s=habitat.habitatMove(s,{x:p.x-s.x,z:p.z-s.z},.05);assert.ok(Math.hypot(s.x-p.x,s.z-p.z)<=threshold,'reached '+JSON.stringify(p));return s;};
  const act=(s,id)=>{const result=habitat.habitatAction(s,id);assert.notEqual(result.state,s,result.message);return result.state;};
  let s=travel(habitat.freshHabitat({flexible:true,construction:true}),{x:6,z:-3},.8);
  const plan=placement.makeDamPlan(s,{x:-6,z:-3},{x:6,z:-3},1);assert.ok(plan.dam,plan.error);
  s=placement.commitDam(s,plan.dam).state;
  const n=s.placedDam.sections.length;for(const p of s.placedDam.sections){p.level=1;p.frame=1;}
  s.ledger.woodUsed+=n;s.ledger.woodHarvested+=n;s.ledger.mudUsed+=n;s.ledger.mudGathered+=n;s.mudBanks.near-=n;
  s.known.meadow=true;s=travel(s,{x:-4.9,z:1},.8);s=travel(s,lodge,.2);
  s.food+=2;s.ledger.foodHarvested+=2; // enough supper to let the optional arrival note take priority
  for(let i=0;i<3;i++)s=act(s,'rest');
  s={...s,x:-4.9,z:1,yaw:0};
  const {get,tick,press,release,writes,store}=await boot({saved:{[KEY]:JSON.stringify(s)}});
  get('resume').onclick();
  const afterBoot=writes();
  for(let i=0;i<130;i++)tick(50);
  assert.equal(writes(),afterBoot,'a paused, unchanged creek writes nothing more');
  press('w');
  for(let i=0;i<330;i++)tick(16.667);
  release('w');
  assert.match(get('message').textContent,/The way into the Meadow bank is shallower than you remembered\./,'movement raises the arrival note inside frame()');
  assert.ok(writes()>afterBoot,'movement saves through the frame throttle');
  assert.ok(JSON.parse(store.get(KEY)).known.meadow,'the saved state carries the knowledge record');
});

test('frame() expires the scene line and the message on the game clock',async()=>{
  const saved=JSON.parse(oneLoadFromHome());saved.food=1;saved.ledger.foodEaten=5;
  const {get,tick}=await boot({saved:{[KEY]:JSON.stringify(saved)}});
  get('resume').onclick();
  button(get,'Store load').onclick();
  assert.equal(get('family-scene').hidden,false,'the scene line is shown');
  for(let i=0;i<300;i++)tick(50);
  assert.equal(get('family-scene').hidden,true,'the scene line expires through frame()');
  for(let i=0;i<200;i++)tick(50);
  assert.equal(get('hint-panel').hidden,true,'the message expires through frame()');
});

test('a frame that throws no longer freezes the creek: the loop survives and reports',async()=>{
  let frames=0;
  const scene=()=>({mode:'test',update(){frames++;throw new Error('drawing failed');},projectWorkSites:()=>[]});
  const {get,tick,press,release}=await boot({saved:{[KEY]:oneLoadFromHome()},scene});
  get('resume').onclick();
  assert.equal(get('error-state').hidden,true,'no error line before a frame throws');
  tick(16);tick(16);
  assert.equal(get('error-state').hidden,false,'the error line appears');
  assert.match(get('error-state').textContent,/drawing/i);
  assert.ok(get('error-state').title.includes('drawing failed'),'the line carries the fault in its tooltip');
  assert.doesNotThrow(()=>{for(let i=0;i<12;i++)tick(16);},'the loop keeps ticking through the error');
  assert.ok(frames>=14,'every frame still ran');
  press('w');for(let i=0;i<40;i++)tick(16);release('w');
  assert.ok(frames>=54,'movement frames still run while the error line shows');
});

test('a creek parked at the meadow with a dug east bank boots without freezing',async()=>{
  let s=habitat.freshHabitat({flexible:true,construction:true});
  const travel=(state,p,threshold=.6)=>{for(let i=0;i<2400&&Math.hypot(state.x-p.x,state.z-p.z)>threshold;i++)state=habitat.habitatMove(state,{x:p.x-state.x,z:p.z-state.z},.05);return state;};
  const act=(state,id)=>habitat.habitatAction(state,id).state;
  s=travel(s,{x:4,z:-4},.8);s=act(s,'dig');
  const meadow=rules.SITES.find(p=>p.id==='meadow');
  s=travel(s,{x:meadow.x,z:meadow.z+2.2},.6);
  const {get,tick}=await boot({saved:{[KEY]:JSON.stringify(s)}});
  get('resume').onclick();
  assert.match(get('site-evidence-body').textContent,/(?:I cannot plan the usual dam here now|The usual low dam cannot be planned here now)/,'the meadow card degrades in words');
  assert.equal(get('error-state').hidden,true,'no drawing error surfaced');
  assert.doesNotThrow(()=>{for(let i=0;i<20;i++)tick(50);},'the loop runs on the previously crashing save');
});



test('rejected saves cannot resume through Escape and restart can be canceled',async()=>{
 const raw='broken save',app=await boot({saved:{[KEY]:raw}});
 app.press('Escape');app.press('w');for(let i=0;i<60;i++)app.tick(50);
 assert.equal(app.get('menu').hidden,false);assert.equal(app.store.get(KEY),raw);
 app.get('resume').onclick();assert.equal(app.get('menu').hidden,false);
 app.get('restart').onclick();app.get('restart-cancel').onclick();assert.equal(app.store.get(KEY),raw);
});

test('drawing failures do not prevent periodic saves',async()=>{
 const app=await boot({saved:{[KEY]:oneLoadFromHome()},scene:()=>({mode:'test',update(){throw Error('draw');},projectWorkSites:()=>[]})});
 app.get('resume').onclick();app.press('w');for(let i=0;i<100;i++)app.tick(50);app.release('w');
 assert.notEqual(JSON.parse(app.store.get(KEY)).z,JSON.parse(oneLoadFromHome()).z);assert.ok(habitat.loadHabitat(app.store.get(KEY)));
});

test('unavailable reads never overwrite existing bytes, and retry recovers the saved day',async()=>{
 const old=JSON.parse(oneLoadFromHome());old.day=5;const raw=JSON.stringify(old);let unread=true;
 const app=await boot({saved:{[KEY]:raw},storage:{failRead:key=>unread&&key===KEY}});
 assert.equal(app.store.get(KEY),raw);app.get('restart').onclick();app.get('restart-confirm').onclick();
 assert.equal(app.store.get(KEY),raw);app.get('temporary').onclick();app.press('w');for(let i=0;i<60;i++)app.tick(50);
 assert.equal(app.store.get(KEY),raw);assert.match(app.get('save-state').textContent,/Temporary session/);
 app.press('Escape');unread=false;app.get('retry-save').onclick();assert.equal(app.get('resume').disabled,false);assert.match(app.get('stock').textContent,/Day 5/);
});
test('backup failure and an existing distinct backup are reported honestly',async()=>{
 const raw='bad save',existing='other save';
 for(const saved of [{[KEY]:raw},{[KEY]:raw,[KEY+'-rejected']:existing}]){
  const app=await boot({saved,storage:{failWrite:key=>key.endsWith('-rejected')}});
  assert.doesNotMatch(app.get('restore-note').textContent,/verified copy/);app.get('restart').onclick();
  assert.match(app.get('backup-note').textContent,/could not be made/);app.get('restart-cancel').onclick();
  assert.equal(app.store.get(KEY),raw);assert.equal(app.store.get(KEY+'-rejected'),saved[KEY+'-rejected']);
 }
});
test('a valid save survives canceled restart and failed writes retry on the next save tick',async()=>{
 const old=JSON.parse(oneLoadFromHome());old.day=5;const raw=JSON.stringify(old);let fail=false;
 const app=await boot({saved:{[KEY]:raw},storage:{failWrite:key=>fail&&key===KEY}});
 const baseline=app.store.get(KEY);app.get('restart').onclick();app.get('restart-cancel').onclick();assert.equal(app.store.get(KEY),baseline);
 app.get('resume').onclick();fail=true;app.press('w');for(let i=0;i<50;i++)app.tick(50);
 assert.equal(app.store.get(KEY),baseline);assert.match(app.get('save-state').textContent,/not saving/);
 fail=false;for(let i=0;i<50;i++)app.tick(50);app.release('w');
 assert.notEqual(app.store.get(KEY),baseline);assert.ok(habitat.loadHabitat(app.store.get(KEY)));assert.equal(app.get('save-state').textContent,'');
});


test('consequential nearby work needs confirmation while deliveries remain single press',async()=>{
 const saved=JSON.parse(oneLoadFromHome());saved.entrance=0;
 const {get,store}=await boot({saved:{[KEY]:JSON.stringify(saved)}});get('resume').onclick();
 button(get,'Store load').onclick();assert.equal(habitat.loadHabitat(store.get(KEY)).cargo,null);
 const before=store.get(KEY);button(get,'Deepen lodge').onclick();
 assert.equal(get('action-confirmation').hidden,false);assert.equal(store.get(KEY),before);
 get('action-cancel').onclick();assert.equal(get('action-confirmation').hidden,true);assert.equal(store.get(KEY),before);
 button(get,'Deepen lodge').onclick();get('action-confirm').onclick();assert.equal(habitat.loadHabitat(store.get(KEY)).entrance,1);
});

test('fresh trip shows optional cue, food delivery and rest complete it, reload does not replay opening',async()=>{
 const fresh=await boot(),{get,press,release,tick,store}=fresh;
 get('resume').onclick();assert.equal(get('family-scene').dataset.scene,'opening');
 assert.equal(get('show-guide').hidden,false);get('show-guide').onclick();
 assert.match(get('message').textContent,/leafy branch/);press('w');for(let i=0;i<27;i++)tick();release('w');
 assert.ok(button(get,'Prune'),'the willow was reached through movement');button(get,'Prune').onclick();
 assert.match(get('goal-line').textContent,/Bring the food home/);get('show-guide').onclick();
 press('w');for(let i=0;i<75;i++)tick();release('w');
 assert.ok(button(get,'Store load'),'home reached carrying the mixed load');button(get,'Store load').onclick();
 assert.equal(get('family-scene').dataset.scene,'firstFood');assert.match(get('family-scene').textContent,/Kit:/);
 assert.equal(get('last-trip').hidden,false);assert.match(get('last-trip').textContent,/Last carried trip to the lodge: [1-9]/);
 assert.match(get('goal-line').textContent,/Rest at home/);
 button(get,'Rest until tomorrow').onclick();
 let saved=habitat.loadHabitat(store.get(KEY));assert.equal(saved.story.tutorialComplete,true);assert.equal(saved.journey.foodGiven,1);
 assert.equal(get('skip-trip').hidden,true);assert.ok(saved.story.seen.includes('opening'));assert.ok(saved.story.seen.includes('firstFood'));
 const resumed=await boot({saved:{[KEY]:store.get(KEY)}});resumed.get('resume').onclick();assert.equal(resumed.get('family-scene').hidden,true);
});

test('first low-water choice is optional and changes only intent; a reload can change it from Home',async()=>{
 const s=habitat.freshHabitat({flexible:true,construction:true});s.x=-7;s.z=4.4;s.day=4;s.entrance=1;s.story.tutorialComplete=true;
 const {get,store}=await boot({saved:{[KEY]:JSON.stringify(s)}});get('resume').onclick();button(get,'Rest until tomorrow').onclick();
 assert.equal(get('moment-choices').hidden,false);assert.match(get('moment-detail').textContent,/Where should we spend/);
 const after=habitat.loadHabitat(store.get(KEY));get('moment-close').onclick();assert.equal(get('home-choice').hidden,false);
 get('intent-food').onclick();let saved=habitat.loadHabitat(store.get(KEY));assert.equal(saved.story.intent,'food');
 assert.equal(saved.day,after.day);assert.equal(saved.effort,after.effort);assert.deepEqual(saved.ledger,after.ledger);assert.deepEqual(saved.founding,after.founding);
 assert.match(get('goal-line').textContent,/Look near food/);assert.equal(get('show-guide').hidden,true,'unknown meadow has no exact target');
 const re=await boot({saved:{[KEY]:store.get(KEY)}});re.get('resume').onclick();re.get('intent-stay').onclick();saved=habitat.loadHabitat(re.store.get(KEY));
 assert.equal(saved.story.intent,'stay');assert.match(re.get('goal-line').textContent,/Keep this home/);assert.equal(saved.day,after.day);
});

test('skip is persistent and real story records are validated without replaying older saves',async()=>{
 const {get,store}=await boot();get('resume').onclick();get('skip-trip').onclick();
 assert.equal(habitat.loadHabitat(store.get(KEY)).story.tutorialComplete,true);
 const old=habitat.freshHabitat({flexible:true,construction:true});delete old.story;
 const migrated=habitat.loadHabitat(JSON.stringify(old));assert.equal(migrated.story.tutorialComplete,true);
 const re=await boot({saved:{[KEY]:JSON.stringify(old)}});re.get('resume').onclick();assert.equal(re.get('family-scene').hidden,true);
 assert.equal(habitat.loadHabitat(JSON.stringify({...old,story:{version:1,seen:['invented'],intent:null,tutorialComplete:false}})),null);
});

test('blur closes action confirmation before pausing and repeat cannot confirm or rest',async()=>{
 const s=habitat.freshHabitat({flexible:true,construction:true});Object.assign(s,{x:-7,z:4.4});
 const {get,store,blur,press}=await boot({saved:{[KEY]:JSON.stringify(s)}});get('resume').onclick();
 const before=store.get(KEY);button(get,'Deepen lodge').onclick();assert.equal(get('action-confirmation').hidden,false);
 assert.equal(press('Enter',true),true);assert.equal(store.get(KEY),before);
 blur();assert.equal(get('action-confirmation').hidden,true);assert.equal(get('menu').hidden,false);assert.equal(store.get(KEY),before);
 get('resume').onclick();assert.equal(press('e',true),true);assert.equal(store.get(KEY),before);
 button(get,'Rest until tomorrow').onclick();assert.equal(habitat.loadHabitat(store.get(KEY)).day,2);
});

test('map pin list includes discovered places only and a pin changes no rules or save',async()=>{
 const {get,store,drawn}=await boot();get('resume').onclick();get('map-button').onclick();
 const choices=get('map-place-list').children.map(o=>o.value);assert.ok(choices.includes('willow'));assert.ok(!choices.includes('bend'));
 const before=store.get(KEY);get('map-place-list').value='willow';get('map-place-list').onchange();
 assert.match(get('map-pin-detail').textContent,/Bank willow/);assert.ok(drawn().includes('Pinned'));assert.equal(store.get(KEY),before);
 get('map-face-pin').onclick();assert.equal(get('map-panel').hidden,true);assert.equal(store.get(KEY),before);
});
