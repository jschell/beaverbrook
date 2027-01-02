import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatAction,habitatOptions,habitatMove,loadHabitat,primaryHabitatAction,DAY_WORK,PATCHES,obstaclesFor,homeStatus} from '../playtest/habitat-rules.mjs';
import {SITES,TREES,canStand,activeHome,homeDepth as depthAt,lodgeApproachDepth,LODGE} from '../playtest/explore-rules.mjs';
import {siteStatus,siteForecast,moveIssue,validFounding,freshFounding,mudWithinReach,MEADOW_DAM,SHELTER_WOOD,SHELTER_MUD,cycleOfDay} from '../playtest/founding-rules.mjs';
import {makeDamPlan,commitDam,damCenter} from '../playtest/dam-placement.mjs';
import {remainingConstruction,sectionStep} from '../playtest/construction-rules.mjs';
import {familyOutlook} from '../playtest/journey-rules.mjs';

const [MEADOW,BEND]=SITES;
const at=(s,p)=>({...s,x:p.x,z:p.z+(p===LODGE?4.4-p.z:0)});
const beside=(s,site)=>({...s,x:site.x,z:site.z+2.2});
const act=(s,id)=>{const r=habitatAction(s,id);assert.notEqual(r.state,s,`${id}: ${r.message}`);return r.state;};
const option=(s,id)=>habitatOptions(s).find(a=>a.id===id);
const explore=s=>{for(let z=-24;z<24;z++)for(let x=-24;x<24;x++)s.explored[x+','+z]=true;return s;};
function travel(s,p,threshold=.6){for(let i=0;i<2400&&Math.hypot(s.x-p.x,s.z-p.z)>threshold;i++)s=habitatMove(s,{x:p.x-s.x,z:p.z-s.z},.05);assert.ok(Math.hypot(s.x-p.x,s.z-p.z)<=threshold,`reached ${p.x},${p.z}`);return s;}
const pile=s=>s.loose.find(p=>p.wood>0&&!p.food)||s.loose.find(p=>p.wood>0);
const stand=(s,least)=>PATCHES.find(p=>s.patches[p.id].stock>=least);
const home=s=>s.founding.home?SITES.find(p=>p.id===s.founding.home):LODGE;
const balance=s=>assert.ok(loadHabitat(JSON.stringify(s)),'save stays loadable');
function rested(s,need){
 if(s.effort+need<=DAY_WORK)return s;
 if(s.cargo)s=act(at(s,LODGE),'store');
 while(s.food<4){assert.ok(stand(s,1),'a stand can still feed the family');s=act(at(s,stand(s,1)),'browse');s=act(at(s,LODGE),'store');}
 return act(at(s,home(s)),'rest');
}
function woodLoad(s){s=rested(s,3);if(!pile(s)){assert.ok(stand(s,2),'a stand has wood to fell');s=act(at(s,stand(s,2)),'fell');}return act(at(s,pile(s)),'pickup');}
function mudLoad(s){return act({...rested(s,1),x:-4,z:4.8},'gatherMud');}
function buildSection(s,index){
 const center=()=>damCenter(s.placedDam.sections[index]);
 if(sectionStep(s.placedDam.sections[index]).natural)return s;
 while(remainingConstruction(s.placedDam.sections[index]).wood>0){s=woodLoad(s);s=act(at(s,center()),'customDeposit');if(s.cargo?.food)s=act(at(s,LODGE),'store');}
 s=act(at(rested(s,1),center()),'customBuild');
 while(remainingConstruction(s.placedDam.sections[index]).mud>0){s=mudLoad(s);s=act(at(s,center()),'customDeposit');}
 return act(at(rested(s,1),center()),'customPack');
}
function buildShelter(s,site,{dig=false,move=false}={}){
 const home=beside(s,site);
 if(dig)s=act(rested(s,3),home,'siteDig');
 for(let i=0;i<SHELTER_WOOD/2;i++){s=woodLoad(s);s=act(beside(s,site),'siteDeposit');if(s.cargo?.food)s=act(at(s,LODGE),'store');}
 s=act(beside(rested(s,1),site),'siteBuild');
 s=mudLoad(s);s=act(beside(s,site),'siteDeposit');s=act(beside(rested(s,1),site),'sitePack');
 return move?act(beside(rested(s,2),site),'moveIn'):s;
}

test('both shelter sites are clear, reachable and differ in what they need',()=>{
 const s=explore(freshHabitat({flexible:true,construction:true}));
 for(const site of SITES){
  assert.ok(TREES.every(t=>Math.hypot(t.x-site.x,t.z-site.z)>2.6),site.id+' shelter is clear of trees');
  assert.ok(canStand(site.x,site.z+2.2),site.id+' has standing room beside it');
  assert.ok(travel(structuredClone(s),{x:site.x,z:site.z+2.2},1.4),'reached '+site.id+' on foot');
 }
 assert.equal(depthAt(s,'bend'),0,'the bend entrance is dry before digging');
 assert.equal(siteStatus(s,'bend').protected,false);
 const dug=structuredClone(s);dug.founding.sites.bend.dug=1;
 assert.ok(depthAt(dug,'bend')>=.55,'digging reaches deep water at the bend');
 const dry={...dug,day:4};assert.ok(depthAt(dry,'bend')>=.55,'and keeps it at low water without a dam');
 assert.ok(depthAt(s,'meadow')<.32&&depthAt(s,'meadow')>0,'the meadow is wading depth today, not swimmable');
 const forecast=siteForecast(s,'meadow');
 assert.ok(forecast[1].depth>=.32&&forecast[1].dryDepth<.32,'a low dam makes the meadow swimmable in normal flow only');
 assert.ok(forecast[2].depth>=.32&&forecast[2].dryDepth>=.32,'a medium dam also holds it through low water');
 assert.ok(forecast[2].wood>forecast[1].wood&&forecast[2].mud>=forecast[1].mud,'the medium dam costs more');
 assert.ok(MEADOW.dig===false&&BEND.dig===true,'only the bend can be dug');
 assert.ok(Math.hypot(MEADOW.x-PATCHES[2].x,MEADOW.z-PATCHES[2].z)<Math.hypot(BEND.x-PATCHES[2].x,BEND.z-PATCHES[2].z),'the meadow is closer to food than the bend');
 assert.equal(siteForecast(s,'bend'),null,'no dam is suggested for the bend');
});

test('the meadow plan: a new dam, a shelter, then the family moves in',()=>{
 let s=explore(freshHabitat({flexible:true,construction:true}));
 s=act(at(s,LODGE),'entrance');
 const plan=makeDamPlan(s,MEADOW_DAM.a,MEADOW_DAM.b,2);assert.equal(plan.error,undefined);
 ({state:s}=commitDam(s,plan.dam));assert.ok(s.placedDam);
 for(let i=0;i<s.placedDam.sections.length;i++)s=buildSection(s,i);
 balance(s);
 assert.ok(depthAt(s,'meadow')>=.32,'the finished dam makes the meadow entrance swimmable');
 s=buildShelter(s,MEADOW,{move:true});
 assert.equal(s.founding.home,'meadow');assert.equal(s.founding.sites.meadow.dug,0,'the meadow needed the dam, not a dig');
 assert.equal(activeHome(s).id,'meadow');assert.equal(lodgeApproachDepth(s),depthAt(s,'meadow'));
 assert.ok(homeStatus(s).protected&&familyOutlook(s).accessible,'the occupied home is swimmable');
 assert.equal(s.effort,DAY_WORK,'moving in uses the rest of the day');
 balance(s);
 s=rested(s,12);assert.equal(s.founding.home,'meadow');
 assert.equal(option(at(s,LODGE),'rest'),undefined,'the family no longer rests at the old lodge');
 assert.ok(option(beside(s,MEADOW),'rest'),'rest is offered at the occupied shelter');
 if(cycleOfDay(s.day)===cycleOfDay(s.founding.movedDay)){const wait=moveIssue(s,'lodge');assert.match(wait,/settling in\. They can move again in (a day|\d+ days)\./,'moving back waits for the next weather cycle, with the wait stated in days');assert.doesNotMatch(wait,/NaN/,'the wait is never NaN');}
 assert.equal(moveIssue({...s,day:(cycleOfDay(s.founding.movedDay)+1)*6+1},'lodge')?.match(/settling/)||null,null,'the stated wait matches the day the move becomes legal');
 assert.equal(option(at(s,LODGE),'moveIn').enabled,false);
 if(s.wood){const kept=s.wood;s=act(at(s,LODGE),'takeWood');assert.equal(s.wood,kept-Math.min(2,kept),'lodge wood can still be withdrawn after the move');s=act(at(s,LODGE),'store');}
 assert.equal(s.founding.sites.meadow.stage,2,'the finished shelter stays finished');
 while(cycleOfDay(s.day)===cycleOfDay(s.founding.movedDay))s=rested(s,12);
 assert.equal(moveIssue(s,'lodge'),null,'a new weather cycle allows the move back');
 s=act(at(s,LODGE),'moveIn');assert.equal(s.founding.home,null);assert.equal(activeHome(s).id,'lodge');
 assert.equal(s.founding.sites.meadow.stage,2,'old structures remain');
 balance(s);
 globalThis.meadowWitness=s;
});

test('the deep bend plan: dig, build and move in with real movement, without any dam',()=>{
 let s=freshHabitat({flexible:true,construction:true});
 s=travel(s,PATCHES[0],1.6);s=act(s,'fell');
 const lane={x:-7,z:1.5},door={x:LODGE.x,z:4.4};
 for(let i=0;i<2;i++){s=travel(s,lane,.5);s=travel(s,pile(s),1.2);s=act(s,'pickup');s=travel(s,lane,.5);s=travel(s,door,.6);s=act(s,'store');}
 assert.equal(s.wood,4,'two mixed loads stored at the lodge');
 for(let i=0;i<2;i++){s=travel(s,door,.6);s=act(s,'takeWood');assert.equal(s.cargo.wood,2);s=travel(s,{x:BEND.x,z:BEND.z+2.2},1.9);assert.equal(option(s,'siteDeposit').enabled,true);s=act(s,'siteDeposit');}
 assert.equal(s.founding.sites.bend.wood,4);assert.ok(s.known.bend,'arriving discovers the site');
 s=act(s,'siteBuild');assert.equal(s.founding.sites.bend.stage,1);balance(s);
 assert.equal(option(s,'siteDig').enabled,true,'the bend entrance can be dug');s=act(s,'siteDig');
 assert.ok(depthAt(s,'bend')>=.55,'the dug entrance reaches the creek');
 s=travel(s,{x:-4,z:4.2},.5);s=act(s,'gatherMud');s=travel(s,{x:BEND.x,z:BEND.z+2.2},1.9);s=act(s,'siteDeposit');s=act(s,'sitePack');
 assert.equal(s.founding.sites.bend.stage,2);assert.equal(s.placedDam,null,'no dam was needed');
 assert.equal(option(s,'moveIn').enabled,true);assert.equal(primaryHabitatAction(s).id,'moveIn');
 s=act(s,'moveIn');assert.equal(s.founding.home,'bend');
 assert.ok(canStand(s.x,s.z,obstaclesFor(s))&& !canStand(BEND.x,BEND.z,obstaclesFor(s)),'the finished shelter is an obstacle');
 balance(s);
 s=act(beside(s,BEND),'rest');assert.equal(s.day,2);assert.equal(s.journey.firstNight,2,'the first night is witnessed at the occupied home');
 const meadow=globalThis.meadowWitness;
 assert.ok(meadow,'the meadow witness ran');
 assert.notDeepEqual(s.founding.sites,meadow.founding.sites,'the two plans end in different shelters');
 assert.notEqual(!!s.placedDam,!!meadow.placedDam,'only one plan builds a dam');
 assert.notDeepEqual([s.founding.sites.bend.dug,s.placedDam],[meadow.founding.sites.bend.dug,meadow.placedDam]);
 delete globalThis.meadowWitness;
});

test('a shallow entrance, a tired family or an unfinished shelter blocks a move with a reason',()=>{
 let s=explore(freshHabitat({flexible:true,construction:true}));
 s=structuredClone(s);s.founding.sites.meadow.stage=2;
 assert.match(moveIssue(s,'meadow'),/too shallow/,'the meadow needs water before anyone moves in');
 s.founding.sites.bend.stage=2;assert.match(moveIssue(s,'bend'),/too shallow/,'the bend needs its entrance dug');
 s.founding.sites.bend.dug=1;s.effort=11;assert.match(moveIssue(s,'bend'),/too tired/,'a move needs effort left in the day');
 s.founding.sites.bend.stage=1;assert.match(moveIssue(s,'bend'),/Finish the shelter/);
 assert.match(moveIssue(s,'lodge'),/too shallow|settling|already lives here/,'moving back to a shallow lodge is blocked too');
 assert.equal(validFounding(s.founding,s),true);
});

test('shelter deposits join the ledgers, and tampered founding state is rejected',()=>{
 let s=freshHabitat({flexible:true,construction:true});
 s=act(at(s,PATCHES[0]),'fell');s=act(at(s,pile(s)),'pickup');s=act(beside(s,BEND),'siteDeposit');
 assert.equal(s.founding.sites.bend.wood,2);balance(s);
 const starved=structuredClone(s);starved.founding.sites.bend.wood=1;assert.equal(loadHabitat(JSON.stringify(starved)),null,'vanishing wood breaks the balance');
 const forged=structuredClone(s);forged.founding.sites.bend.stage=3;assert.equal(loadHabitat(JSON.stringify(forged)),null);
 const early=structuredClone(s);early.founding.home='bend';assert.equal(loadHabitat(JSON.stringify(early)),null,'nobody can live in an unfinished shelter');
 const future=structuredClone(s);future.founding.movedDay=99;assert.equal(loadHabitat(JSON.stringify(future)),null);
 const dug=structuredClone(s);dug.founding.sites.meadow.dug=1;assert.equal(loadHabitat(JSON.stringify(dug)),null,'the meadow cannot be dug');
 s=act(at(s,LODGE),'store');s=act(beside(s,BEND),'siteTake');assert.equal(s.cargo.wood,1,'unspent wood is recoverable');balance(s);
 assert.equal(validFounding(undefined,s),false);assert.deepEqual(freshFounding().sites.meadow,{dug:0,stage:0,wood:0,mud:0,raised:0});
 assert.ok(mudWithinReach(s)>=50,'mud within reach counts banks and stores');
});

test('a finished shelter is solid, and its framework cannot be raised from inside its footprint',()=>{
 let s=explore(freshHabitat({flexible:true,construction:true}));
 s.founding.sites.bend.wood=4;s.ledger.woodHarvested+=4;
 const close={...s,x:BEND.x,z:BEND.z+1.2};
 assert.equal(option(close,'siteBuild').enabled,false);assert.match(option(close,'siteBuild').reason,/Step back/);
 assert.equal(option(beside(s,BEND),'siteBuild').enabled,true);
 s=act(beside(s,BEND),'siteBuild');assert.equal(s.founding.sites.bend.stage,1);assert.equal(s.ledger.woodUsed,4);
 assert.ok(!canStand(BEND.x,BEND.z,obstaclesFor(s)),'the shelter now blocks movement');
 balance(s);
 const inside=structuredClone(s);inside.x=BEND.x;inside.z=BEND.z;assert.equal(loadHabitat(JSON.stringify(inside)),null,'a save cannot stand inside a shelter');
});

test('saves from before founding still load and gain nothing',()=>{
 let s=freshHabitat({flexible:true,construction:true});s=act(at(s,LODGE),'entrance');s=act(at(s,LODGE),'rest');
 const old=structuredClone(s);delete old.founding;
 const loaded=loadHabitat(JSON.stringify(old));assert.ok(loaded,'an older save loads');
 assert.equal(loaded.founding.home,null);assert.deepEqual(loaded.founding.sites,freshFounding().sites,'no shelter progress is granted');
 assert.equal(activeHome(loaded).id,'lodge');
});

test('the site card names what was seen, a guess, a wonder, options and what happened',async()=>{
 const {siteCard}=await import('../playtest/founding-rules.mjs');
 let s=explore(freshHabitat({flexible:true,construction:true}));
 const meadow=siteCard(s,'meadow');
 assert.deepEqual(meadow.map(p=>p.split(':')[0]),['What I saw','My guess','What I still wonder','My options','What happened'],'five parts in a fixed order');
 assert.match(meadow[0],/too shallow to swim/);assert.match(meadow[0],/cannot be dug/);
 assert.match(meadow[1],/low dam: swimmable today\. At low water: too shallow/);assert.match(meadow[1],/medium dam: swimmable today\. At low water: swimmable/);
 assert.match(meadow[3],/Mud within reach: about 52\./,'the card states mud within reach');
  const bend=siteCard(s,'bend');assert.match(bend[0],/can be dug/);assert.match(bend[1],/Once dug, check the entrance at low water/);assert.match(bend[3],/Dig the entrance here, 3 effort\./);
 s.founding.sites.bend.dug=1;s.founding.sites.bend.stage=2;s.founding.home='bend';s.founding.movedDay=s.day;
  const home=siteCard(s,'bend');assert.match(home[0],/deep enough to swim/);assert.match(home[3],/Rest here when you are ready\./);assert.match(home[4],/the family lives here now/);
  s.founding.home=null;s.founding.movedDay=null;assert.match(siteCard(s,'bend')[3],/Let the family move in/);
});


test('the meadow card survives a dug east bank and says so in words',async()=>{
  const {siteCard}=await import('../playtest/founding-rules.mjs');
  let s=travel(freshHabitat({flexible:true,construction:true}),{x:4,z:-4},.8);
  s=act(s,'dig');
  assert.equal(s.channels.east,1,'the east cut is dug once');
  assert.deepEqual(siteForecast(s,'meadow'),{1:null,2:null},'the authored meadow dam no longer plans: its east endpoint was dug lower');
  const card=siteCard(s,'meadow');
  assert.deepEqual(card.map(part=>part.split(':')[0]),['What I saw','My guess','What I still wonder','My options','What happened']);
  assert.match(card[1],/usual low dam cannot be planned.*usual medium dam cannot be planned/);
  assert.match(card[3],/Deliver 4 wood here for the framework\./,'the shelter options are unaffected');
  balance(s);
  const west=act(travel(freshHabitat({flexible:true,construction:true}),{x:-4,z:-1},.5),'dig');
  const intact=siteForecast(west,'meadow');
  assert.ok(intact[1]&&intact[2],'a dug west bank leaves the meadow dam plannable');
  assert.match(siteCard(west,'meadow')[1],/low dam: swimmable today/);
  assert.doesNotMatch(siteCard(west,'meadow')[1],/I cannot plan/);
  assert.match(siteCard(s,'bend')[1],/Once dug, check the entrance at low water/,'the bend card is unaffected');
  const reloaded=loadHabitat(JSON.stringify(s));
  assert.match(siteCard(reloaded,'meadow')[1],/usual low dam cannot be planned/,'the degradation survives a reload');
});


test('meadow preview words follow the predicted depths and peak across the weather cycle',async()=>{
 const {siteCard}=await import('../playtest/founding-rules.mjs');
 const base=freshHabitat({flexible:true,construction:true});
 for(let day=1;day<=16;day++){
  const s={...base,day},forecast=siteForecast(s,'meadow'),text=siteCard(s,'meadow')[1];
  for(const [level,label] of [[1,'low'],[2,'medium']]){
   const p=forecast[level];if(!p)continue;
   assert.ok(text.includes('A '+label+' dam: '+(p.depth>=.32?'swimmable today':'too shallow today')+'. At low water: '+(p.dryDepth>=.32?'swimmable':'too shallow')));
   assert.ok(text.includes('At peak water the chamber '+(p.chamber.safe?'would stay dry':'would be wet')));
  }
 }
});

test('finished homes, shared food and local stores remain coherent through a move and return',async()=>{
 const {journeyStatus,journeyHint}=await import('../playtest/journey-rules.mjs');
 const {homeSummary}=await import('../playtest/founding-rules.mjs');
 let s=freshHabitat({flexible:true,construction:true});
 s=act(at(s,LODGE),'entrance');
 s=act(beside(rested(s,3),BEND),'siteDig');s=buildShelter(s,BEND,{move:false});
 s.journey.completedDay=s.day;s.journey.broughtHome=1;
 assert.match(journeyStatus(s).goal,/Choose a finished shelter/);
 s=rested(s,2);s=act(beside(s,BEND),'moveIn');
 assert.equal(homeSummary(s).id,'bend');assert.equal(option(s,'rest').enabled,true);
 assert.equal(option(at(s,LODGE),'rest'),undefined);
 s=act(beside(s,BEND),'rest');
 const stockBefore=s.food,foodGiven=s.journey.foodGiven,brought=s.journey.broughtHome;
 s=act(at(s,stand(s,1)),'prune');s=act(beside(s,BEND),'siteDeposit');
 assert.equal(s.food,stockBefore+1);assert.equal(s.journey.foodGiven,foodGiven+1);assert.equal(s.journey.broughtHome,brought+1);assert.equal(homeSummary(s).localWood,1);
 s=act({...s,x:-4,z:4.8},'gatherMud');s=act(beside(s,BEND),'siteDeposit');assert.equal(s.journey.foodGiven,foodGiven+1);assert.equal(s.journey.broughtHome,brought+1);
 assert.equal(homeSummary(s).lodgeWood,s.wood);balance(s);
 while(cycleOfDay(s.day)===cycleOfDay(s.founding.movedDay)){
   s=fedForReturn(s);s=act(beside(s,BEND),'rest');
 }
 s=act(at(s,LODGE),'moveIn');assert.equal(homeSummary(s).id,'lodge');assert.equal(homeSummary(s).sharedFood,s.food);
 assert.match(journeyStatus(s).goal,/Choose a finished shelter/);assert.doesNotMatch(journeyHint(s),/Finish the shelter/);
 assert.equal(s.founding.sites.bend.wood,1);balance(s);
 function fedForReturn(t){while(t.food<4){t=act(at(t,stand(t,1)),'browse');t=act(beside(t,BEND),'siteDeposit');}return t;}
});

test('an existing dam project is not presented as a second legal dam plan',async()=>{
 const {siteCard}=await import('../playtest/founding-rules.mjs');
 const s=explore(freshHabitat({flexible:true,construction:true}));
 const plan=makeDamPlan(s,MEADOW_DAM.a,MEADOW_DAM.b,1);assert.ok(plan.dam);
 const placed=commitDam(s,plan.dam).state;
 assert.deepEqual(siteForecast(placed,'meadow'),{1:null,2:null});assert.match(siteCard(placed,'meadow')[1],/dam project already exists/);
});
