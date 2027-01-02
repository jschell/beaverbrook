import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatAction,habitatOptions,loadHabitat,DAY_WORK,PATCHES} from '../playtest/habitat-rules.mjs';
import {SITES,LODGE,groundHeight,creekWater,waterLevel,waterDepth,activeHome} from '../playtest/explore-rules.mjs';
import {regimeOfDay,floodStep,flowProfile,flowName,nextDryDay,nextNormalDay,peakDay,FLOOD_STEPS} from '../playtest/flow-rules.mjs';
import {floodStatus,floodForecast,chamberClearance,chamberFloor,SAFE_CLEARANCE,RAISE_WOOD,RAISE_MUD,WET_CHAMBER_EFFORT} from '../playtest/flood-rules.mjs';
import {siteCard,siteStatus,validFounding,freshFounding,moveIssue} from '../playtest/founding-rules.mjs';
import {familyOutlook,journeyStatus,journeyHint,journeyFeedback,transitionFacts} from '../playtest/journey-rules.mjs';
import {solveBarrierWater} from '../playtest/dam-water.mjs';

const [,BEND]=SITES;
const close=(a,b,eps=1e-6,message='')=>assert.ok(Math.abs(a-b)<eps,`${message} ${a} ≈ ${b}`);
const at=(s,p)=>({...s,x:p.x,z:p.z});
const beside=(s,site)=>({...s,x:site.x,z:site.z+2.2});
const act=(s,id)=>{const r=habitatAction(s,id);assert.notEqual(r.state,s,`${id}: ${r.message}`);return r.state;};
const option=(s,id)=>habitatOptions(s).find(a=>a.id===id);
const atHome=s=>s.founding.home?beside(s,activeHome(s)):at(s,{x:LODGE.x,z:4.4});
function fed(s,need=4){
 if(s.food>=need)return s;
 const stand=PATCHES.find(p=>s.patches[p.id].stock>=1);assert.ok(stand,'a stand can still feed the family');
 s=act(at(s,stand),'browse');return act(atHome(s),s.founding.home?'siteDeposit':'store');
}
function rest(s){s=fed(s);return act(atHome(s),'rest');}
function through(s,day){while(s.day<day)s=rest(s);return s;}
// A family that founded the dug bend den on day 1, through the rules rather than by editing state.
function founded(){
 let s=freshHabitat({flexible:true,construction:true});
 s=act(at(s,PATCHES[0]),'fell');
 const pile=s.loose.find(p=>p.wood>0&&!p.food)||s.loose.find(p=>p.wood>0);
 for(let i=0;i<2;i++){s=act(at(s,pile),'pickup');s=act(at(s,{x:LODGE.x,z:4.4}),'store');}
 for(let i=0;i<2;i++){s=act(at(s,{x:LODGE.x,z:4.4}),'takeWood');s=act(at(s,BEND.approach),'siteDeposit');}
 s=act(at(s,BEND.approach),'siteDig');s=act(at(s,BEND.approach),'siteBuild');
 s=act({...s,x:-4,z:4.8},'gatherMud');s=act(at(s,BEND.approach),'siteDeposit');s=act(at(s,BEND.approach),'sitePack');
 s=act(beside(s,BEND),'moveIn');
 assert.equal(s.founding.home,'bend');assert.equal(s.day,1);return s;
}

test('one day-to-regime function: three normal days, three low-water days, a two-day pulse, then normal again',()=>{
 const pattern=['normal','normal','normal','dry','dry','dry','flood','flood'];
 for(let day=1;day<=24;day++)assert.equal(regimeOfDay(day),pattern[(day-1)%8],'day '+day);
 assert.deepEqual([1,7,8,9].map(floodStep),[0,1,2,0]);
 assert.deepEqual([1,4,7,8].map(flowName),['steady flow','low water','high water, rising','high water, at its peak']);
 assert.equal(nextDryDay(1),4);assert.equal(nextDryDay(7),12);assert.equal(nextDryDay(16),20);
 assert.equal(nextNormalDay(6),9);assert.equal(nextNormalDay(8),9);assert.equal(peakDay(5),8);assert.equal(peakDay(9),16);
 assert.deepEqual(flowProfile(1),{regime:'normal',step:0,rise:0,up:0,down:0,spill:0});
 assert.deepEqual(flowProfile(4),{regime:'dry',step:0,rise:-.25,up:-.25,down:0,spill:-.25});
 assert.deepEqual(flowProfile(7),{regime:'flood',step:1,rise:FLOOD_STEPS[0],up:FLOOD_STEPS[0],down:FLOOD_STEPS[0],spill:0});
 assert.deepEqual(flowProfile(8),{regime:'flood',step:2,rise:FLOOD_STEPS[1],up:FLOOD_STEPS[1],down:FLOOD_STEPS[1],spill:0});
});

test('the water cache distinguishes the flood regime, and both water paths rise by the staged amplitude',()=>{
 const s=freshHabitat({flexible:true,construction:true});
 const key=day=>creekWater({...s,day}).key;
 assert.notEqual(key(6),key(7),'the rise day is a new regime');
 assert.notEqual(key(7),key(8),'the peak day is a new regime');
 assert.equal(key(1),key(9),'normal flow shares one cached entry');
 assert.deepEqual([...creekWater({...s,day:1}).wet],[...creekWater({...s,day:9}).wet],'the water falls back to exactly the normal creek');
 close(waterLevel(0,0,{...s,day:1}),.12);close(waterLevel(0,0,{...s,day:7}),.12+FLOOD_STEPS[0]);close(waterLevel(0,0,{...s,day:8}),.12+FLOOD_STEPS[1]);
 close(waterLevel(0,12,{...s,day:1}),0);close(waterLevel(0,12,{...s,day:7}),FLOOD_STEPS[0]);close(waterLevel(0,12,{...s,day:8}),FLOOD_STEPS[1]);
 assert.ok(creekWater({...s,day:8}).wet.size>creekWater({...s,day:1}).wet.size*3,'the pulse spreads far beyond the normal bank line');
 const simple={...s,flexible:false};
 for(const day of [1,4,7,8]){close(waterLevel(0,0,{...simple,day}),waterLevel(0,0,{...s,day}),1e-6,'simple pond matches the solver upstream');close(waterLevel(0,12,{...simple,day}),waterLevel(0,12,{...s,day}),1e-6,'simple pond matches the solver downstream');}
 const banks=(x,z)=>Math.abs(x)*.5-.6,sections=[{a:{x:-2.5,z:0},b:{x:2.5,z:0},level:1}],pond=3*8+4;
 close(solveBarrierWater({size:8,min:-4,height:banks,baseHeight:banks,sections}).levels[pond],.4);
 close(solveBarrierWater({size:8,min:-4,height:banks,baseHeight:banks,sections,profile:flowProfile(4)}).levels[pond],.15);
 close(solveBarrierWater({size:8,min:-4,height:banks,baseHeight:banks,sections,profile:flowProfile(8)}).levels[pond],.12+FLOOD_STEPS[1]);
});

test('chamber clearance is an authored floor height: the lodge stays dry, a finished shelter floods at the peak unless raised',()=>{
 const lodge=freshHabitat({flexible:true,construction:true});
 close(chamberFloor(lodge,'lodge'),groundHeight(LODGE.x,LODGE.z,lodge)+.45);
 assert.ok(chamberClearance(lodge,'lodge',8)>=SAFE_CLEARANCE,'the lodge chamber stays above the peak');
 const den=founded();
 assert.equal(groundHeight(BEND.x,BEND.z,den),groundHeight(BEND.x,BEND.z,lodge),'the bend dig leaves the den bank at its height');
 assert.ok(chamberClearance(den,'bend',7)>=SAFE_CLEARANCE,'the rise day does not reach the chamber');
 assert.ok(chamberClearance(den,'bend',8)<SAFE_CLEARANCE,'the peak reaches a low chamber');
 const raised=structuredClone(den);raised.founding.sites.bend.raised=1;
 assert.ok(chamberClearance(raised,'bend',8)>=SAFE_CLEARANCE,'a raised chamber stays dry');
 const meadow={...lodge,founding:{...lodge.founding,sites:{...lodge.founding.sites,meadow:{dug:0,stage:2,wood:0,mud:0,raised:0}}}};
 assert.ok(chamberClearance(meadow,'meadow',7)>=SAFE_CLEARANCE&&chamberClearance(meadow,'meadow',8)<SAFE_CLEARANCE,'the meadow shelter floods at the peak only');
 assert.equal(floodStatus({...den,day:7}).flooded,false);assert.equal(floodStatus({...den,day:8}).flooded,true);
 assert.equal(floodStatus({...den,day:9}).flooded,false,'the chamber dries when the water falls');
 assert.equal(floodStatus({...lodge,day:8}).flooded,false,'the lodge is the high chamber to rely on');
});

test('pulse-driven depth never completes a journey witness',()=>{
 let s=through(founded(),7);
 assert.ok(s.journey.firstNight||s.journey.completedDay,'earlier nights were witnessed normally');
 s.journey.firstNight=null;s.journey.completedDay=null;s.food=6;
 const night=act(atHome(s),'rest');
 assert.equal(night.day,8);assert.ok(waterDepth(BEND.approach.x,BEND.approach.z,s)>=.32,'the way in was deep because of the pulse');
 assert.equal(night.journey.completedDay,null,'a pulse night is not the low-water outcome');assert.equal(night.journey.firstNight,null,'a pulse night is not the first night either');
 const dryNight=act(atHome({...s,day:6,food:6}),'rest');
 assert.equal(dryNight.journey.completedDay,7,'a real low-water night still witnesses');
});

test('two witnessed strategies keep the family dry through the pulse, and an unprepared one recovers',()=>{
 const start=through(founded(),7);
 assert.equal(floodStatus(start).regime,'flood');assert.equal(moveIssue(start,'lodge'),null,'the family may move back out on the rise day');
 // Strategy 1: raise the chamber on the rise day, with wood pruned from the willow and mud from the near bank.
 const stand=PATCHES.find(p=>start.patches[p.id].stock>=2);assert.ok(stand,'a stand has two stems to prune');
 let a=act(at(start,stand),'prune');a=act(at(a,BEND.approach),'siteDeposit');
 assert.equal(option(at(a,BEND.approach),'siteRaise').enabled,false,'the chamber waits for mud');
 a=act(at(a,stand),'prune');a=act(at(a,BEND.approach),'siteDeposit');
 assert.equal(option(at(a,BEND.approach),'siteRaise').enabled,false,'the chamber waits for mud');
 a=act({...a,x:-4,z:4.8},'gatherMud');a=act(at(a,BEND.approach),'siteDeposit');
 assert.equal(option(at(a,BEND.approach),'siteRaise').enabled,true);
 a=act(at(a,BEND.approach),'siteRaise');
 assert.equal(a.founding.sites.bend.raised,1);assert.equal(a.ledger.woodUsed,6);assert.equal(a.ledger.mudUsed,3);assert.ok(loadHabitat(JSON.stringify(a)),'the raised chamber keeps the save loadable');
 assert.equal(option(at(a,BEND.approach),'siteRaise'),undefined,'a chamber is raised once');
 a=rest(a);assert.equal(a.day,8);assert.equal(floodStatus(a).flooded,false);assert.equal(a.effort,0,'a dry chamber costs nothing on the peak day');
 a=rest(a);assert.equal(a.day,9);assert.equal(floodStatus(a).regime,'normal');assert.equal(a.founding.home,'bend');
 // Strategy 2: move back to the lodge until the pulse passes.
 let b=act(at(fed(start,6),{x:LODGE.x,z:4.4}),'moveIn');
 assert.equal(b.founding.home,null);assert.equal(b.effort,DAY_WORK,'moving back uses the rest of the rise day');
 b=rest(b);assert.equal(b.day,8);assert.equal(floodStatus(b).flooded,false);assert.equal(floodStatus(b).home,'lodge');
 assert.match(moveIssue({...b,day:12},'bend'),/settling in/,'the family waits for the next cycle before returning');
 b=rest(b);assert.equal(b.day,9);assert.equal(b.founding.sites.bend.raised,0,'nothing was raised');
 assert.equal(moveIssue({...b,day:13},'bend'),null);
 b=act(at({...b,day:13},BEND.approach),'moveIn');assert.equal(b.founding.home,'bend');
 // Unprepared: the chamber is wet for one day, then dries out. Nothing is lost.
 const wetNight=habitatAction(fed(start),'rest');
 assert.match(wetNight.message,/chamber is wet.*falls in a day/,'the wet night explains its cost and the recovery window');
 let c=wetNight.state;
 assert.equal(c.day,8);assert.equal(floodStatus(c).flooded,true);assert.equal(c.effort,WET_CHAMBER_EFFORT,'the wet night costs effort on the peak day');
 assert.equal(familyOutlook(c).mood,'flooded');assert.equal(familyOutlook(c).accessible,true);
 assert.ok(c.food>=2&&c.founding.home==='bend','the family keeps its home and its supper');
 c=rest(c);assert.equal(c.day,9);assert.equal(floodStatus(c).flooded,false);assert.equal(c.effort,0,'recovery needs no work once the water falls');
 assert.match(journeyFeedback({...c,day:8},c,'rest'),/recover from high water/);
 const rise=rest(through(freshHabitat({flexible:true,construction:true}),6));assert.equal(rise.day,7);assert.match(journeyFeedback({...rise,day:6},rise,'rest'),/rising/,'the rise is announced as it happens');
 const beforeHeld=through(founded(),6),held=rest(beforeHeld);assert.equal(held.day,7);assert.match(journeyFeedback(beforeHeld,held,'rest'),/Three low-water nights, fed, with a swimmable way home/,'a hold completed on the same morning is announced before the rise');
 assert.notDeepEqual([a.founding.sites.bend.raised,a.founding.movedDay,a.founding.home],[b.founding.sites.bend.raised,b.founding.movedDay,b.founding.home],'the two strategies end in different states');
 assert.notDeepEqual([a.founding.sites.bend.raised,a.effort],[c.founding.sites.bend.raised,c.effort]);
});

test('the pulse is announced in plain words before it arrives, and the site card shows the chamber risk',()=>{
 const s=through(founded(),5),floor=chamberFloor(s,'bend').toFixed(2);
 assert.match(journeyStatus(s).forecast,/Low water lasts two more days\. High water follows\./,'two days before the rise');
 assert.match(journeyStatus({...s,day:6}).forecast,/High water rises tomorrow and peaks the day after\./);assert.equal(journeyStatus({...s,day:6,journey:{...s.journey,completedDay:null}}).title,'The creek is low');
 assert.match(journeyHint({...s,day:6,food:6}),/Raising needs 2 local wood/);
 assert.equal(journeyStatus({...s,day:7}).title,'High water');assert.match(journeyStatus({...s,day:7}).forecast,/peaks tomorrow/);
 assert.match(journeyHint({...s,day:7,food:6}),/peaks tomorrow/);
 assert.match(journeyStatus({...s,day:8}).forecast,/falls tomorrow\. Chambers dry out/);assert.match(journeyHint({...s,day:8,food:6}),/chamber is wet/);
 assert.doesNotMatch(journeyStatus({...s,day:2}).forecast,/high water/i,'no warning on a normal day');assert.equal(floodForecast({...s,day:2}),null);
 const lodgeDay8={...freshHabitat({flexible:true,construction:true}),day:8,journey:{...freshHabitat({flexible:true}).journey,broughtHome:1}};
 assert.match(journeyHint({...lodgeDay8,food:6}),/chamber stays dry/,'a family at the lodge is told it is safe');
 assert.match(journeyHint({...lodgeDay8,day:6,entrance:1,food:6}),/chamber stays dry/,'a day earlier the lodge family is warned and reassured');
 const card=siteCard(s,'bend');
 assert.ok(card[0].includes('The chamber floor is '+floor+' above the water.'),card[0]);
  assert.match(card[1],/High water on day 8 would reach this chamber/);
  assert.match(card[3],/Raise the chamber with 2 wood and 1 mud here\. Deliver them here first\./);
  const ready={...s,founding:{...s.founding,sites:{...s.founding.sites,bend:{...s.founding.sites.bend,wood:2,mud:1}}}};
  assert.match(siteCard(ready,'bend')[3],/Raise the chamber with 2 wood and 1 mud here\. They are delivered and ready\./);assert.equal(siteStatus(ready,'bend').canRaise,true);assert.equal(siteStatus(s,'bend').canRaise,false);
  const raisedCard=siteCard({...s,founding:{...s.founding,sites:{...s.founding.sites,bend:{...s.founding.sites.bend,raised:1}}}},'bend');
  assert.match(raisedCard[1],/High water on day 8 stays below this chamber\./);assert.doesNotMatch(raisedCard[3],/raise the chamber/);
 assert.match(siteCard({...s,day:8},'bend')[4],/the chamber is wet today/);
});

test('a raised chamber is validated with the shelter, and saves from before the pulse gain none',()=>{
 const s=founded();
 const forged=structuredClone(s);forged.founding.sites.bend.raised=1;forged.founding.sites.bend.stage=1;
 assert.equal(loadHabitat(JSON.stringify(forged)),null,'an unfinished shelter cannot have a raised chamber');
 const bad=structuredClone(s);bad.founding.sites.bend.raised=2;assert.equal(loadHabitat(JSON.stringify(bad)),null);
 const old=structuredClone(s);delete old.founding.sites.bend.raised;const loaded=loadHabitat(JSON.stringify(old));
 assert.ok(loaded,'saves from before the pulse still load');assert.equal(loaded.founding.sites.bend.raised??0,0);
 const fresh=freshFounding();assert.equal(validFounding({...fresh,sites:{...fresh.sites,bend:{dug:0,stage:2,wood:0,mud:0,raised:1}}},s),true);
 assert.equal(RAISE_WOOD,2);assert.equal(RAISE_MUD,1);
});



test('pulse history witnesses continuous dry occupancy, survives reload, and rejects late rescue awards',()=>{
 let start=through(founded(),7);
 const stand=PATCHES.find(p=>start.patches[p.id].stock>=2);
 for(let i=0;i<2;i++){start=act(at(start,stand),'prune');start=act(at(start,BEND.approach),'siteDeposit');}
 start=act({...start,x:-4,z:4.8},'gatherMud');start=act(at(start,BEND.approach),'siteDeposit');
 let prepared=act(at(start,BEND.approach),'siteRaise');prepared=rest(prepared);
 prepared=loadHabitat(JSON.stringify(prepared));assert.ok(prepared);
 const preparedEnd=rest(prepared);assert.equal(transitionFacts(prepared,preparedEnd,'rest').dryThroughHighWater,true);
 let wet=rest(start);assert.equal(floodStatus(wet).flooded,true);
 wet=loadHabitat(JSON.stringify(wet));assert.ok(wet);
 wet=act(at(wet,BEND.approach),'siteRaise');assert.equal(floodStatus(wet).flooded,false);
 const rescued=rest(wet);assert.equal(transitionFacts(wet,rescued,'rest').dryThroughHighWater,false);assert.doesNotMatch(journeyFeedback(wet,rescued,'rest'),/stayed dry/);
 let moved=act(at(fed(start,6),{x:LODGE.x,z:4.4}),'moveIn');moved=rest(moved);const movedEnd=rest(moved);
 assert.equal(transitionFacts(moved,movedEnd,'rest').dryThroughHighWater,false);
 const old=structuredClone(prepared);delete old.journey.pulseExposure;const legacy=loadHabitat(JSON.stringify(old));assert.ok(legacy);
 assert.equal(transitionFacts(legacy,rest(legacy),'rest').dryThroughHighWater,false);
 const bad=structuredClone(prepared);bad.journey.pulseExposure.step=3;assert.equal(loadHabitat(JSON.stringify(bad)),null);
 assert.equal(transitionFacts(prepared,prepared,'siteRaise').dryThroughHighWater,false);
});

test('completed dry hold feedback occurs once and never on an unrelated action',()=>{
 const before=through(founded(),6),held=rest(before);assert.match(journeyFeedback(before,held,'rest'),/Three low-water nights/);
 const stand=PATCHES.find(p=>held.patches[p.id].stock>0),b=at(held,stand),a=act(b,'browse');
 assert.doesNotMatch(journeyFeedback(b,a,'browse')||'',/Three low-water nights/);
});
