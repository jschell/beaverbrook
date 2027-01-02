import test from 'node:test';
import assert from 'node:assert/strict';
import * as habitat from '../playtest/habitat-rules.mjs';
import * as rules from '../playtest/explore-rules.mjs';
import * as knowledge from '../playtest/knowledge-rules.mjs';
import {journeyHint} from '../playtest/journey-rules.mjs';
import {makeDamPlan,commitDam,previewDam} from '../playtest/dam-placement.mjs';
import {buildSurvey,traceShoreline} from '../playtest/survey-view.mjs';
import {createDamPlanner} from '../playtest/dam-planner.mjs';

const K=knowledge,{SITES,CHANNELS}=rules,{PATCHES}=habitat,{cellKey,waterRecord,stockRecord,waterSeen,knownWater,placeKnowledge,arrivalNotes,knowledgeSummary,mapLegend}=K;
const fresh=()=>habitat.freshHabitat({flexible:true,construction:true});
const LODGE={x:-7,z:4.4},WILLOW=PATCHES[0],ALDER=PATCHES[2],ASPEN=CHANNELS[1],MEADOW=SITES[0];
function travel(s,p,threshold=.6){for(let i=0;i<2400&&Math.hypot(s.x-p.x,s.z-p.z)>threshold;i++)s=habitat.habitatMove(s,{x:p.x-s.x,z:p.z-s.z},.05);assert.ok(Math.hypot(s.x-p.x,s.z-p.z)<=threshold,'reached '+JSON.stringify(p));return s;}
function act(s,id){const result=habitat.habitatAction(s,id);assert.notEqual(result.state,s,result.message);return result.state;}
const sight=s=>{const out=new Set();for(let z=-24;z<24;z++)for(let x=-24;x<24;x++)if(K.isLive(s,x+.5,z+.5))out.add(x+','+z);return out;};
const level=(s,key)=>rules.creekWater(s).wet.get(key)??null;
const place=(s,p)=>habitat.knowledgePlaces(s).find(q=>q.id===p.id);

test('a fresh creek remembers the water and supplies in sight, stamped with the day',()=>{
  const s=fresh(),keys=Object.keys(s.explored);
  assert.deepEqual(Object.keys(s.knowledge.water).sort(),[...keys].sort(),'every explored cell has an observation');
  for(const key of keys)assert.deepEqual(s.knowledge.water[key],[level(s,key),1,0],key);
  assert.deepEqual(stockRecord(s,'willow'),{amount:5,day:1});assert.equal(stockRecord(s,'aspen'),null,'an unseen stand has no record');
  assert.match(mapLegend(s),/Water has not changed since you saw it\./);assert.doesNotMatch(mapLegend(s),/Hatched/);
  assert.equal(knowledgeSummary(s).stale,0);
});

test('movement changes only the cells and places that come into sight',()=>{
  const start=fresh(),seenBefore=sight(start),recordsBefore=structuredClone(start.knowledge.water);
  let s=start;for(let i=0;i<30;i++)s=habitat.habitatMove(s,{x:1,z:0},.05);
  const seenAfter=sight(s),changed=[...new Set([...Object.keys(recordsBefore),...Object.keys(s.knowledge.water)])].filter(key=>JSON.stringify(recordsBefore[key])!==JSON.stringify(s.knowledge.water[key]));
  assert.ok(changed.length>0,'walking east observes new ground');
  for(const key of changed){assert.ok(seenAfter.has(key)&&!seenBefore.has(key),key+' lies in the new sight only');assert.deepEqual(s.knowledge.water[key],[level(s,key),1,0]);}
  for(const key of seenBefore)assert.deepEqual(s.knowledge.water[key],recordsBefore[key],'ground still in sight is unchanged: '+key);
  assert.deepEqual(s.knowledge.stock,start.knowledge.stock,'supplies out of reach are not observed');
  assert.deepEqual(K.observe(s,habitat.knowledgePlaces(s)),{water:[],stock:[]},'observing again without a change touches nothing');
});

test('nothing ages while the player stands still',()=>{
  let s=travel(fresh(),LODGE);s=act(s,'rest');
  const legend=mapLegend(s),summary=knowledgeSummary(s);
  for(let i=0;i<60;i++)s=habitat.habitatMove(s,{x:0,z:0},.05);
  s=habitat.habitatMove(s,{x:1,z:0},0);
  assert.deepEqual(s.knowledge,{version:1,era:1,water:s.knowledge.water,stock:s.knowledge.stock});
  assert.deepEqual(knowledgeSummary(s),summary);assert.equal(mapLegend(s),legend);
  const far=Object.keys(s.explored).find(key=>!K.isLive(s,+key.split(',')[0]+.5,+key.split(',')[1]+.5));
  assert.equal(waterSeen(s,waterRecord(s,far)).text,'seen 1 day ago');
});

test('a rest ages remembered water and stock; digging ages it again within the same day',()=>{
  let s=travel(fresh(),{x:-4,z:3},.8);s=travel(s,LODGE);s=act(s,'rest');
  assert.equal(s.day,2);assert.equal(s.knowledge.era,1);
  const sum=knowledgeSummary(s);assert.ok(sum.stale>0&&sum.minAge===1&&sum.maxAge===1);
  assert.match(mapLegend(s),/○ .*seen 1 day ago/);assert.equal(K.baselineNote(s),' Baseline: water last seen 1 day ago.');
  s=travel(s,{x:0,z:8},.8);const east=Object.keys(s.knowledge.water).filter(key=>s.knowledge.water[key][1]===2&&s.knowledge.water[key][2]===1);
  assert.ok(east.length>0,'ground seen today, before the dig');
  const before=s.knowledge.era;s=travel(s,ASPEN,2);s=act(s,'dig');
  assert.equal(s.knowledge.era,before+1,'digging a cut starts a new water era');
  assert.equal(K.ageRange(knowledgeSummary(s)),'earlier today to 1 day ago');
  for(const key of east)assert.equal(waterSeen(s,waterRecord(s,key)).text,K.isLive(s,+key.split(',')[0]+.5,+key.split(',')[1]+.5)?'seen today':'seen earlier today',key);
  s=travel(s,WILLOW,2);const era=s.knowledge.era;s=act(s,'browse');
  assert.equal(s.knowledge.era,era,'gathering food changes no water');
  assert.deepEqual(K.WATER_ACTIONS.sort(),['build','customBuild','customLower','customPack','customRemove','dig','entrance','lower','pack','siteDig'].sort());
  assert.ok(K.CHANGING_ACTIONS.includes('rest')&&!K.CHANGING_ACTIONS.includes('store'));
});

test('the map keeps the water last seen until the player returns',()=>{
  let s=travel(fresh(),{x:-12,z:-2},.8);s=travel(s,{x:-5,z:1});s=travel(s,LODGE);
  assert.equal(waterRecord(s,'-12,-2').level,null,'dry ground when first seen');
  for(let i=0;i<7;i++)s=act(s,'rest');
  assert.equal(s.day,8,'the peak day');
  const far=Object.keys(s.explored).filter(key=>{const rec=waterRecord(s,key);return rec&&waterSeen(s,rec).stale&&rec.level===null&&level(s,key)!==null;});
  assert.ok(far.length>20,'the pulse wets remembered dry ground');
  const water=knownWater(s);
  for(const key of far){assert.equal(water.get(key),null,'remembered dry: '+key);assert.notEqual(level(s,key),null,'actually wet: '+key);}
  assert.match(mapLegend(s),/○ Hatched water is remembered: seen 7 days ago; it may have changed\./);
  const survey=buildSurvey(s);
  assert.equal(survey.stale,true);assert.deepEqual(survey.knownShore,traceShoreline(s.explored,K.knownWet(s)));
  assert.notDeepEqual(survey.knownShore,traceShoreline(s.explored,rules.creekWater(s).wet),'the old shoreline is not drawn as the current one');
  assert.match(survey.summary,/water as you last saw it\. Remembered cells were seen 7 days ago; their water may have changed/);
  for(const [x,z] of [[-10,4],[-12,0],[-12,-2]])s=travel(s,{x,z},.8);
  assert.deepEqual(s.knowledge.water['-12,-2'],[level(s,'-12,-2'),8,7],'arriving records the water as it is now');
  assert.equal(knownWater(s).get('-12,-2'),level(s,'-12,-2'));
});

function lowDam(){
  let s=fresh();s=travel(s,{x:6,z:-3},.8);
  const plan=makeDamPlan(s,{x:-6,z:-3},{x:6,z:-3},1);assert.ok(plan.dam,plan.error);
  s=commitDam(s,plan.dam).state;const n=s.placedDam.sections.length;
  for(const p of s.placedDam.sections){p.level=1;p.frame=1;}
  s.ledger.woodUsed+=n;s.ledger.woodHarvested+=n;s.ledger.mudUsed+=n;s.ledger.mudGathered+=n;s.mudBanks.near-=n;
  assert.ok(habitat.loadHabitat(JSON.stringify(s)),'the built dam is a loadable save');return {s,plan:plan.dam};
}

test('previews and the survey compare the target with the water the player last saw',()=>{
  let {s,plan}=lowDam();s.known.meadow=true;
  s=travel(s,{x:-4.9,z:1},.8);assert.equal(placeKnowledge(s,place(s,MEADOW)).swimmable,true,'a low dam floats the meadow way in on day 1');
  s=travel(s,LODGE,.2);for(let i=0;i<3;i++)s=act(s,'rest');
  assert.equal(s.day,4);assert.ok(rules.waterDepth(MEADOW.approach.x,MEADOW.approach.z,s)<.32,'the way in is too shallow at low water');
  const view=placeKnowledge(s,place(s,MEADOW));
  assert.deepEqual([view.stale,view.icon,view.text,view.swimmable,view.status],[true,'○','seen 3 days ago',true,'way in deep enough to swim']);
  const preview=previewDam(s,plan);assert.ok(preview.shallower>0,'the target is compared with remembered water');
  let unchanged=0;for(const [key,old] of rules.creekWater(s).wet){const now=rules.creekWater(preview.state).wet.get(key);if(now===undefined||now<old-.02)unchanged++;}
  assert.equal(unchanged,0,'nothing is shallower in the world: the dam is already built');
  const survey=buildSurvey(s,preview.state);
  assert.notDeepEqual(survey.knownShore,traceShoreline(s.explored,rules.creekWater(s).wet));assert.match(survey.summary,/Remembered cells were seen 3 days ago; their water may have changed/);
});

test('arriving refreshes a remembered place and names a change once',()=>{
  let {s}=lowDam();s.known.meadow=true;
  s=travel(s,{x:-4.9,z:1},.8);s=travel(s,LODGE,.2);for(let i=0;i<3;i++)s=act(s,'rest');
  s=travel(s,{x:-4.9,z:1},.8);
  assert.equal(waterSeen(s,waterRecord(s,cellKey(MEADOW.approach.x,MEADOW.approach.z))).stale,true,'the way in is still remembered');
  const before=s;s=travel(s,MEADOW,2.2);
  assert.match(arrivalNotes(before,s,habitat.knowledgePlaces(s)),/^The way into the Meadow bank is shallower than you remembered\. The family cannot swim in yet\. Hold more water with a dam\.$/);
  assert.equal(placeKnowledge(s,place(s,MEADOW)).stale,false);
  assert.equal(arrivalNotes(s,habitat.habitatMove(s,{x:0,z:.2},.05),habitat.knowledgePlaces(s)),null,'said once');
  assert.equal(arrivalNotes({...before,day:before.day+1},s,habitat.knowledgePlaces(s)),null,'a rest is not an arrival');
});

test('arriving names changed growth and stays quiet when nothing changed',()=>{
  let s=fresh();
  for(let i=0;i<2;i++){s=travel(s,WILLOW);s=act(s,'browse');s=travel(s,LODGE);s=act(s,'store');}
  s=travel(s,ASPEN);s=act(s,'dig');s=travel(s,ALDER,2);s=act(s,'prune');s=travel(s,{x:-5,z:1});s=travel(s,LODGE);s=act(s,'store');s=act(s,'entrance');
  assert.deepEqual(stockRecord(s,'alder'),{amount:4,day:1});
  for(let i=0;i<3;i++)s=act(s,'rest');
  assert.equal(s.day,4);assert.equal(s.food,5);
  assert.match(journeyHint(s),/^You last saw the Aspen cut before the creek fell\. Check it again before you haul a load through it\.$/);
  assert.doesNotMatch(journeyHint(s),/Willow cut/,'a cut within sight of home is not stale');
  s=travel(s,{x:4,z:5},.8);const cut=s;s=travel(s,ASPEN);
  assert.equal(arrivalNotes(cut,s,habitat.knowledgePlaces(s)),null,'an unchanged cut is announced by nothing');
  assert.doesNotMatch(journeyHint(s),/Aspen cut/,'a revisited cut needs no warning');
  s=travel(s,{x:-7,z:-3},.8);const alder=s;s=travel(s,ALDER,2);
  assert.equal(arrivalNotes(alder,s,habitat.knowledgePlaces(s)),'Upstream alder has more growth than you remembered: 4 then, 5 now.');
  assert.equal(placeKnowledge(s,place(s,ALDER)).status,'5 of 5 growth');
  assert.equal(arrivalNotes({...alder,knowledge:{...alder.knowledge,stock:{...alder.knowledge.stock,alder:[6,1]}}},s,habitat.knowledgePlaces(s)),'Upstream alder has less growth than you remembered: 6 then, 5 now.');
});

test('legacy saves retain current sight, damaged observations are dropped, and the lab is live',()=>{
  const legacy=JSON.parse(JSON.stringify(fresh()));delete legacy.knowledge;
  const loaded=habitat.loadHabitat(JSON.stringify(legacy));
  assert.deepEqual(Object.keys(loaded.knowledge.water).sort(),Object.keys(loaded.explored).sort());
  assert.doesNotMatch(mapLegend(loaded),/Hatched|Remembered ground/,'nothing is stale on the day it is remembered');
  const s=travel(fresh(),{x:-12,z:-2},.8);
  assert.deepEqual(habitat.loadHabitat(JSON.stringify(s)).knowledge,s.knowledge,'observations survive a reload');
  const key=Object.keys(s.explored)[0];
  const broken=JSON.parse(JSON.stringify(s));broken.knowledge.water[key]=['x',1,0];broken.knowledge.water['20,20']=[.5,1,0];broken.knowledge.stock.aspen=[3,1];broken.knowledge.water['-3,3']=[.12,99,0];broken.knowledge.stock.near=[20,1,'extra'];
  const cleaned=habitat.loadHabitat(JSON.stringify(broken)).knowledge;
  assert.equal(cleaned.water[key],undefined,'a bad level is dropped');assert.equal(cleaned.water['20,20'],undefined,'an unexplored cell is dropped');
  assert.equal(cleaned.water['-3,3'],undefined,'a future day is dropped');assert.equal(cleaned.stock.aspen,undefined,'an unknown place is dropped');assert.equal(cleaned.stock.near,undefined,'a malformed record is dropped');assert.deepEqual(cleaned.stock.willow,[5,1]);
  for(const era of [-1,1.5,'2']){const bad=JSON.parse(JSON.stringify(s));bad.knowledge.era=era;assert.ok(habitat.loadHabitat(JSON.stringify(bad)),'era '+era+' is rebuilt, not rejected');}
  const lab=habitat.freshDamLab(),seen=[...knownWater(lab)];
  assert.equal(seen.length,Object.keys(lab.explored).length);
  assert.deepEqual(seen.filter(([,value])=>value!==null).sort(),[...rules.creekWater(lab).wet].sort(),'the surveyed lab shows the creek as it is');
  assert.deepEqual(K.observe(lab,habitat.knowledgePlaces(lab)),{water:[],stock:[]});
});

test('the planner names its baseline and draws the shoreline as last seen',()=>{
  const nodes=new Map(),ctx=new Proxy({},{get:()=>()=>{}});
  const element=()=>({value:'',hidden:false,checked:true,disabled:false,textContent:'',children:[],listeners:{},addEventListener(type,handler){this.listeners[type]=handler;},append(o){this.children.push(o);},replaceChildren(){this.children=[];},getContext:()=>ctx,focus(){},querySelectorAll:()=>[],setAttribute(){}});
  const prior=globalThis.document;globalThis.document={getElementById:id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},createElement:element};
  try{
    let {s}=lowDam();s.known.meadow=true;s.explored['6,4']=true;
    s=travel(s,{x:-4.9,z:1},.8);s=travel(s,LODGE,.2);for(let i=0;i<3;i++)s=act(s,'rest');
    const plan=makeDamPlan(s,{x:-6,z:4},{x:6,z:4},2).dam;assert.ok(plan,plan&&plan.error);
    const counts=q=>[q.newlyWet,q.deeper,q.shallower];
    assert.notDeepEqual(counts(previewDam(s,plan)),counts(previewDam({...s,lab:true},plan)),'the preview compares with remembered water, not with the world');
    nodes.set('dam-height',{...element(),value:'2'});
    const planner=createDamPlanner({getState:()=>s,setState:next=>s=next,notify(){},onToggle(){}});
    planner.toggle(true);
    assert.match(nodes.get('dam-preview-note').textContent,/shallower\. Baseline: water last seen 3 days ago\./);
    assert.match(nodes.get('dam-survey-legend').textContent,/Solid shoreline: water as you last saw it\. Remembered cells were seen 3 days ago; their water may have changed\./);
  }finally{globalThis.document=prior;}
});

test('the legend states the age of the hatched water it draws, and unknown places say so',()=>{
  let s=fresh();
  s=travel(s,{x:-12,z:-2},.8);s=travel(s,{x:-5,z:1},.6);s=travel(s,LODGE,.6);
  for(let i=0;i<8;i++)s=act(s,'rest');
  const wet=Object.keys(s.explored).find(key=>{const rec=waterRecord(s,key);return rec&&waterSeen(s,rec).stale&&rec.level!==null;});
  const dry=Object.keys(s.explored).find(key=>{const rec=waterRecord(s,key);return rec&&waterSeen(s,rec).stale&&rec.level===null;});
  assert.ok(wet&&dry,'a state with stale wet and dry records exists');
  const ages={...s,knowledge:{...s.knowledge,water:{...s.knowledge.water},stock:{...s.knowledge.stock}}};
  for(const [key,rec] of Object.entries(ages.knowledge.water)){
    const seen=waterSeen(s,{level:rec[0],day:rec[1],era:rec[2]});
    if(!seen.stale)continue;
    ages.knowledge.water[key]=[rec[0],rec[0]!==null?s.day-1:s.day-7,rec[2]];
  }
  const mixed=knowledge.knowledgeSummary(ages);
  assert.deepEqual([mixed.wetMinAge,mixed.wetMaxAge],[1,1],'wet ages are tracked apart from dry ages');
  assert.deepEqual([mixed.minAge,mixed.maxAge],[1,7]);
  assert.match(mapLegend(ages),/○ Hatched water is remembered: seen 1 day ago; it may have changed\./);
  assert.doesNotMatch(mapLegend(ages),/seen 7 days ago/,'the hatched sentence never states a dry record\'s age');
  delete ages.knowledge.stock.willow;
  const unknown=placeKnowledge({...ages,x:WILLOW.x+6,z:WILLOW.z},place(s,WILLOW));
  assert.deepEqual([unknown.unknown,unknown.status,unknown.text,unknown.amount],[true,'not seen yet','not seen yet',undefined]);
  assert.equal(arrivalNotes({...ages,x:WILLOW.x+6,z:WILLOW.z},travel({...ages,x:WILLOW.x+6,z:WILLOW.z},WILLOW,2),habitat.knowledgePlaces(ages)),null,'a never-seen place is not compared with a memory');
});

test('typing dam coordinates debounces the full refresh',async()=>{
  const nodes=new Map(),ctx=new Proxy({},{get:()=>()=>{}});
  const element=()=>({value:'',hidden:false,checked:true,disabled:false,textContent:'',children:[],listeners:{},addEventListener(type,handler){this.listeners[type]=handler;},append(o){this.children.push(o);},replaceChildren(){this.children=[];},getContext:()=>ctx,focus(){},querySelectorAll:()=>[],setAttribute(){}});
  const prior=globalThis.document;globalThis.document={getElementById:id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},createElement:element};
  try{
    let s=fresh();
    for(let i=0;i<2;i++){s=travel(s,WILLOW);s=act(s,'browse');s=travel(s,LODGE);s=act(s,'store');}
    s=travel(s,ASPEN);s=act(s,'dig');s=travel(s,LODGE);for(let i=0;i<3;i++)s=act(s,'rest');
    s={...s,z:4};s.explored['6,4']=true;
    nodes.set('dam-height',{...element(),value:'2'});
    const planner=createDamPlanner({getState:()=>s,setState:next=>s=next,notify(){},onToggle(){}});
    planner.toggle(true);
    const before=nodes.get('dam-preview-note').textContent;
    nodes.get('dam-a-x').value='-2';nodes.get('dam-a-x').listeners.input();
    assert.equal(nodes.get('dam-preview-note').textContent,before,'a keystroke does not run the full refresh synchronously');
    await new Promise(resolve=>setTimeout(resolve,200));
    assert.notEqual(nodes.get('dam-preview-note').textContent,before,'the refresh lands once the hand settles');
    planner.toggle(false);
  }finally{globalThis.document=prior;}
});


test('the planner survey renders with a sealed family dam',()=>{
  const nodes=new Map(),ctx=new Proxy({},{get:()=>()=>{}});
  const element=()=>({value:'',hidden:false,checked:true,disabled:false,textContent:'',children:[],listeners:{},addEventListener(type,handler){this.listeners[type]=handler;},append(o){this.children.push(o);},replaceChildren(){this.children=[];},getContext:()=>ctx,focus(){},querySelectorAll:()=>[],setAttribute(){}});
  const prior=globalThis.document;globalThis.document={getElementById:id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},createElement:element};
  try{
    let s=fresh();
    for(let i=0;i<2;i++){s=act({...s,x:WILLOW.x,z:WILLOW.z},'prune');s=act({...s,x:0,z:10},'deposit');if(s.cargo)s=act({...s,x:LODGE.x,z:4.4},'store');}
    s=act({...s,x:0,z:10},'build');
    s=act({...s,x:-4,z:4.8},'gatherMud');
    s=act({...s,x:0,z:10},'deposit');
    s=act({...s,x:0,z:10},'pack');
    assert.equal(s.dam,1,'the family dam is sealed');
    nodes.set('dam-height',{...element(),value:'2'});
    const planner=createDamPlanner({getState:()=>s,setState:next=>s=next,notify(){},onToggle(){}});
    planner.toggle(true);
    assert.match(nodes.get('dam-survey-legend').textContent,/Family dam crest: 0\.40\./);
  }finally{globalThis.document=prior;}
});

test('a missing distant water record stays unknown and never supplies a preview comparison',()=>{
 let s=fresh();const distant='0,-12';s.explored[distant]=true;
 assert.ok(rules.creekWater(s).wet.has(distant),'actual water exists but is not observed');
 assert.equal(K.waterObservation(s,distant).kind,'unknown');assert.equal(knownWater(s).get(distant),undefined);
 const plan=makeDamPlan({...s,lab:true},{x:-6,z:-3},{x:4,z:-3},1).dam;
 assert.ok(plan);const preview=previewDam(s,plan);assert.equal(preview.unknownBaseline,1);
 const noUnknown={...s,explored:{...s.explored}};delete noUnknown.explored[distant];
 const other=previewDam(noUnknown,plan);assert.deepEqual([preview.newlyWet,preview.deeper,preview.shallower],[other.newlyWet,other.deeper,other.shallower]);
 assert.match(K.baselineNote(s),/Baseline unknown for 1 cells/);
 assert.match(buildSurvey(s,preview.state).summary,/Unknown baseline/);
 assert.equal(K.waterObservation(s,distant).kind,'unknown','opening a preview cannot refresh observation');
 const legacy=structuredClone(s);delete legacy.knowledge;
 assert.equal(K.waterObservation(habitat.loadHabitat(JSON.stringify(legacy)),distant).kind,'unknown');
});

test('a live source with a damaged record can be observed, but a distant source cannot',()=>{
 const s=fresh(),p=place(s,WILLOW);delete s.knowledge.stock.willow;
 assert.equal(placeKnowledge(s,p).amount,s.patches.willow.stock);
 assert.equal(placeKnowledge({...s,x:WILLOW.x+8,z:WILLOW.z},p).unknown,true);
});
