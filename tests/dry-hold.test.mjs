import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatAction,loadHabitat,PATCHES} from '../playtest/habitat-rules.mjs';
import {SITES,LODGE,activeHome} from '../playtest/explore-rules.mjs';
import {DRY_DAYS,weatherCycle} from '../playtest/flow-rules.mjs';
import {initialJourney,validJourney,advanceJourney,journeyStatus,journeyFeedback} from '../playtest/journey-rules.mjs';

const [,BEND]=SITES;
const at=(s,p)=>({...s,x:p.x,z:p.z});
const beside=(s,site)=>({...s,x:site.x,z:site.z+2.2});
const act=(s,id)=>{const r=habitatAction(s,id);assert.notEqual(r.state,s,`${id}: ${r.message}`);return r.state;};
const atHome=s=>s.founding.home?beside(s,activeHome(s)):at(s,{x:LODGE.x,z:4.4});
// Food is topped up through the rules so every held night ends with a reserve.
function fed(s,need=6){
 while(s.food<need){
  const stand=PATCHES.find(p=>s.patches[p.id].stock>=1);assert.ok(stand,'a stand can still feed the family');
  s=act(at(s,stand),'browse');s=act(atHome(s),s.founding.home?'siteDeposit':'store');
 }
 return s;
}
function rest(s){return act(atHome(fed(s)),'rest');}
function through(s,day){while(s.day<day)s=rest(s);return s;}
function founded(){
 let s=freshHabitat({flexible:true,construction:true});
 s=act(at(s,PATCHES[0]),'fell');
 const pile=s.loose.find(p=>p.wood>0&&!p.food)||s.loose.find(p=>p.wood>0);
 for(let i=0;i<2;i++){s=act(at(s,pile),'pickup');s=act(at(s,{x:LODGE.x,z:4.4}),'store');}
 for(let i=0;i<2;i++){s=act(at(s,{x:LODGE.x,z:4.4}),'takeWood');s=act(at(s,BEND.approach),'siteDeposit');}
 s=act(at(s,BEND.approach),'siteDig');s=act(at(s,BEND.approach),'siteBuild');
 s=act({...s,x:-4,z:4.2},'gatherMud');s=act(at(s,BEND.approach),'siteDeposit');s=act(at(s,BEND.approach),'sitePack');
 s=act(beside(s,BEND),'moveIn');
 assert.equal(s.founding.home,'bend');return s;
}
const firstDry=day=>weatherCycle(day)*8+DRY_DAYS[0];

test('the dry window is three nights; a hold is three fed, swimmable nights in a row at one home',()=>{
 let s=freshHabitat({flexible:true,construction:true});
 s=act(at(s,{x:LODGE.x,z:4.4}),'entrance');
 s=through(s,firstDry(1));
 assert.equal(s.day,4,'the first low-water morning');
 assert.equal(s.journey.dryRun,null,'nothing is held before the window');
 s=rest(s);assert.deepEqual(s.journey.dryRun,{cycle:0,home:'lodge',nights:1},'night one counted');
 assert.match(journeyStatus(s).forecast,/^Night 1 of 3 held at this home\./);
 s=rest(s);assert.equal(s.journey.dryRun.nights,2);
 const beforeHold=s;s=rest(s);assert.equal(s.day,7,'the morning after the last low-water night');
 assert.deepEqual(s.journey.holds,{lodge:{first:7,last:7,count:1}},'the hold is recorded the morning after the third night');
 assert.equal(s.journey.dryRun,null,'the run closes');
 assert.match(journeyFeedback(beforeHold,s,'rest'),/Three low-water nights, fed, with a swimmable way home/,'the first hold is announced');
 assert.ok(loadHabitat(JSON.stringify(s)),'the hold survives save and reload');
});

test('two legal ways to hold: the lodge with a dug entrance and stored food, or the dug bend den',()=>{
 let lodge=freshHabitat({flexible:true,construction:true});
 lodge=act(at(lodge,{x:LODGE.x,z:4.4}),'entrance');lodge=through(lodge,7);
 assert.equal(lodge.journey.holds.lodge.first,7);
 let den=through(founded(),7);
 assert.deepEqual(den.journey.holds,{bend:{first:7,last:7,count:1}},'the den holds through its dug entrance');
 assert.equal(lodge.founding.home,null);
 assert.notEqual(Object.keys(lodge.journey.holds)[0],Object.keys(den.journey.holds)[0],'the two ways end at different homes');
 assert.equal(lodge.entrance,1);assert.equal(den.entrance,0);assert.equal(den.founding.sites.bend.dug,1);
});

test('a failed night or a move restarts the run, an unfinished run lapses, and the next cycle retries',()=>{
 let s=freshHabitat({flexible:true,construction:true});
 s=through(s,4);
 s=rest(s);assert.equal(s.journey.dryRun,null,'a shallow lodge approach holds nothing');
 s=act(at(s,{x:LODGE.x,z:4.4}),'entrance');s=rest(s);s=rest(s);
 assert.equal(s.day,7);assert.equal(s.journey.holds.lodge,undefined,'two of three nights are not a hold');
 assert.equal(s.journey.dryRun,null,'the unfinished run lapses when the window closes');
 s=rest(s);assert.equal(s.day,8,'the rise day');
 assert.doesNotMatch(journeyStatus(s).forecast,/held at this home/,'no stale run is shown outside the window');
 s=through(s,12);assert.equal(s.day,12,'the next low-water window after the pulse and three normal days');
 assert.equal(s.journey.dryRun,null,'a new weather cycle starts empty');
 s=rest(s);assert.deepEqual(s.journey.dryRun,{cycle:1,home:'lodge',nights:1});
 s=rest(s);const beforeRetry=s;s=rest(s);assert.equal(s.day,15,'the hold lands on the pulse rise day');
 assert.deepEqual(s.journey.holds.lodge,{first:15,last:15,count:1},'the retried window is recorded as the first hold');
 assert.match(journeyFeedback(beforeRetry,s,'rest'),/Three low-water nights, fed, with a swimmable way home/);
 s=through(s,20);s=rest(s);s=rest(s);const beforeRepeat=s;s=rest(s);assert.equal(s.day,23);
 assert.deepEqual(s.journey.holds.lodge,{first:15,last:23,count:2},'the next hold updates the same record');
 assert.match(journeyFeedback(beforeRepeat,s,'rest'),/held through the dry spell again/,'a repeat is announced as a repeat');
 // A home change inside a window is only possible when the earlier move belongs to the previous cycle.
 let moved=through(founded(),2);moved=act(at(moved,{x:LODGE.x,z:4.4}),'entrance');moved=through(moved,12);
 moved=rest(moved);assert.deepEqual(moved.journey.dryRun,{cycle:1,home:'bend',nights:1});
 moved=fed(moved,8);moved=act(at(moved,{x:LODGE.x,z:4.4}),'moveIn');assert.equal(moved.founding.home,null);
 moved=act(atHome(moved),'rest');assert.deepEqual(moved.journey.dryRun,{cycle:1,home:'lodge',nights:1},'moving starts a new run at the new home');
});

test('the hold record is validated, and saves from before it load with empty fields',()=>{
 const s=freshHabitat({flexible:true,construction:true}),j=initialJourney(s);
 assert.equal(validJourney(j,s),true);
 assert.equal(validJourney({...j,dryRun:{cycle:0,home:'lodge',nights:3}},s),false,'a run cannot already be a hold');
 assert.equal(validJourney({...j,dryRun:{cycle:0,home:'lodge',nights:0}},s),false);
 assert.equal(validJourney({...j,dryRun:{cycle:0,home:'',nights:1}},s),false);
 assert.equal(validJourney({...j,holds:{lodge:{first:99,last:99,count:1}}},s),false,'a future hold is rejected');
 assert.equal(validJourney({...j,holds:{lodge:{first:5,last:3,count:1}}},s),false);
 assert.equal(validJourney({...j,holds:{lodge:{first:1,last:1,count:0}}},s),false);
 const old=structuredClone(j);delete old.dryRun;delete old.holds;
 const loaded=loadHabitat(JSON.stringify({...s,journey:old}));
 assert.ok(loaded,'saves from before the hold load');assert.equal(loaded.journey.dryRun,null);assert.deepEqual(loaded.journey.holds,{});
 assert.equal(advanceJourney(s,{...s,day:2},'browse').dryRun,null,'a night is only counted at rest');
});
