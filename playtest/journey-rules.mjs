// Opening-session observations and feedback; never creates resources or unlocks actions.
import {lodgeApproachDepth,waterLevel,activeHome,swimmable} from './explore-rules.mjs';
import {regimeOfDay,floodStep,cycleDay,weatherCycle,DRY_DAYS} from './flow-rules.mjs';
import {floodForecast,floodStatus} from './flood-rules.mjs';
import {moveIssue,siteStatus} from './founding-rules.mjs';
import {staleRoutes} from './knowledge-rules.mjs';
const dry=s=>regimeOfDay(s.day)==='dry',pulse=s=>regimeOfDay(s.day)==='flood';
const improvements={build:'dam',dig:'channel',entrance:'entrance',customBuild:'new-dam'};
export function initialJourney(s){
  const history=s.history||[];
  return {version:1,broughtHome:history.filter(p=>p.action==='store').length,foodGiven:0,improvements:[...new Set(history.map(p=>improvements[p.action]).filter(Boolean))],drySeen:dry(s),normalWater:null,completedDay:null,firstNight:null,dryRun:null,holds:{},pulseExposure:null};
}
export function validJourney(j,s){
  if(!j||typeof j!=='object'||Array.isArray(j))return false;
  const integer=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
  const day=n=>integer(n)&&n>=1&&n<=s.day,name=h=>typeof h==='string'&&h.length>0&&h.length<=32;
  const run=j.dryRun==null||name(j.dryRun.home)&&integer(j.dryRun.cycle)&&j.dryRun.nights>=1&&j.dryRun.nights<DRY_DAYS.length;
  const holds=j.holds==null||typeof j.holds==='object'&&!Array.isArray(j.holds)&&Object.entries(j.holds).every(([h,v])=>name(h)&&v&&day(v.first)&&day(v.last)&&v.first<=v.last&&integer(v.count)&&v.count>=1);
  const exposure=j?.pulseExposure==null||typeof j.pulseExposure==='object'&&!Array.isArray(j.pulseExposure)&&['lodge','meadow','bend'].includes(j.pulseExposure.home)&&integer(j.pulseExposure.cycle)&&j.pulseExposure.cycle<=weatherCycle(s.day)&&[1,2].includes(j.pulseExposure.step)&&typeof j.pulseExposure.dry==='boolean';
  return j&&exposure&&j.version===1&&integer(j.broughtHome)&&integer(j.foodGiven)&&Array.isArray(j.improvements)&&j.improvements.every(p=>Object.values(improvements).includes(p))&&typeof j.drySeen==='boolean'&&(j.normalWater===null||Number.isFinite(j.normalWater)&&Math.abs(j.normalWater)<20)&&(j.completedDay===null||day(j.completedDay))&&(j.firstNight==null||day(j.firstNight))&&run&&holds;
}
export function advanceJourney(before,after,action){
  const j=structuredClone(before.journey||initialJourney(before));
  if(action==='store'||action==='siteDeposit'){const delivered=Math.max(0,after.food-before.food);if(action==='store'||delivered>0)j.broughtHome++;j.foodGiven+=delivered;}
  if(improvements[action]&&!j.improvements.includes(improvements[action]))j.improvements.push(improvements[action]);
  // Exposure is observed when each pulse day begins, and on every change during it.
  // Missing or interrupted histories stay unverified and can never create an award.
  const observed=floodStatus(after),cycle=weatherCycle(after.day);
  if(observed.regime==='flood'){
   const prior=j.pulseExposure,home=observed.home,step=observed.step;
   if(step===1&&(!prior||prior.cycle!==cycle)&&action==='rest'&&after.day===before.day+1&&!pulse(before))j.pulseExposure={cycle,home,step:1,dry:!observed.flooded};
   else if(prior&&prior.cycle===cycle){
    prior.dry=prior.dry&&prior.home===home&&!observed.flooded&&(step===prior.step||step===prior.step+1);
    prior.step=step;
   }
  }
  if(action==='rest'){
   if(!dry(before)&&dry(after))j.normalWater=waterLevel(0,6,before)??null;
   j.drySeen ||= dry(before)||dry(after);
   // Completion witnesses a real fed night at low water, with food still in reserve.
   // A pulse day never witnesses: its depth comes from the flood, not from the player's creek.
    if(!pulse(before)&&!j.completedDay&&dry(before)&&swimmable(lodgeApproachDepth(before))&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2)j.completedDay=after.day;
    if(!pulse(before)&&!j.firstNight&&!j.completedDay&&swimmable(lodgeApproachDepth(before))&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2)j.firstNight=after.day;
   // A dry-cycle hold counts consecutive low-water nights that were fed, with food left, behind a swimmable way home at one home.
   if(dry(before)){
    const held=swimmable(lodgeApproachDepth(before))&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2,home=activeHome(before).id,cycle=weatherCycle(before.day);
    if(held&&j.dryRun&&j.dryRun.cycle===cycle&&j.dryRun.home===home)j.dryRun.nights++;
    else if(held)j.dryRun={cycle,home,nights:1};
    else j.dryRun=null;
    if(j.dryRun&&j.dryRun.nights>=DRY_DAYS.length){const prior=j.holds[home];j.holds[home]={first:prior?prior.first:after.day,last:after.day,count:(prior?.count||0)+1};j.dryRun=null;}
    // The window closes on the morning after the last low-water night; an unfinished run lapses.
    if(!dry(after))j.dryRun=null;
   }
   }
   return j;
}
export function familyOutlook(s){
 const accessible=swimmable(lodgeApproachDepth(s));
 if(s.food<2)return {mood:'hungry',text:'The family is short of supper.'+(floodStatus(s).flooded?' The chamber is wet. The family waits on high ground.':''),accessible};
 if(floodStatus(s).flooded)return {mood:'flooded',text:'The chamber is wet. The family waits on the high bank.',accessible};
 if(!accessible)return {mood:'shallow',text:'The family has food, but the way home is shallow.',accessible};
 return {mood:'settled',text:'The family can swim home and has food for supper.',accessible};
}
export function familyActivity(s){
 const {accessible,mood}=familyOutlook(s);
 const route=accessible?'The adult can swim home now.':'The adult stays by the bank. The way home is too shallow to swim.';
 return route+(mood==='hungry'?' The family needs more food before the next rest.':' There is food for the next family supper.');
}
function foundingText(s){
 const sites=s.founding?.sites;if(!sites)return null;
 if(s.founding.home)return {goal:'Settle into the new home. Keep its way in deep enough to swim.',hint:'Rest at the occupied home. Check its entrance and chamber after weather changes.'};
 const finished=Object.keys(sites).filter(id=>sites[id].stage===2);
 if(finished.length){
   const ready=finished.find(id=>!moveIssue(s,id));
   if(ready)return {goal:'Choose a finished shelter or stay at the lodge.',hint:'The '+siteStatus(s,ready).name+' is ready. Visit it to move in.'};
   return {goal:'Choose a finished shelter or stay at the lodge.',hint:moveIssue(s,finished[0])+' You can stay at the lodge.'};
 }
 const started=Object.keys(sites).find(id=>{const p=sites[id];return p.stage>0||p.dug||p.wood||p.mud;});
 if(started){
   const p=siteStatus(s,started);
   const task=p.stage===1?(p.next.mud?'Deliver '+p.next.mud+' mud to pack the shelter.':'Pack the framework with the delivered mud.'):(p.next.wood?'Deliver '+p.next.wood+' wood for the framework.':'Build the framework using the delivered wood.');
   return {goal:'Finish the shelter. Then the family can move in.',hint:task+' Visit the '+p.name+'.'};
 }
 return {goal:'The kit asks for room. Compare the two banks for a second home.',hint:'The kit asks for room. Visit the meadow bank and the deep bend to compare them. One needs a dam; the other needs digging.'};
}
export function journeyStatus(s){
  const j=s.journey||initialJourney(s),warning=floodForecast(s);
  const trip=s.story&&!s.story.tutorialComplete&&!j.completedDay?firstTrip(s):null,openingGoal=trip?({clear:'Make room for a leafy load.',home:'Bring the food home.',rest:'Rest at home when ready.',explore:'Find a leafy branch for supper.'}[trip.step]||'Find a leafy branch for supper.'):'Help the family through a low-water night, with food left for tomorrow.';
  return {complete:!!j.completedDay,title:pulse(s)?'High water':j.completedDay?'A home through low water':dry(s)?'The creek is low':'Low water is coming',forecast:(j.dryRun?'Night '+j.dryRun.nights+' of '+DRY_DAYS.length+' held at this home. ':'')+(warning||(dry(s)?j.normalWater===null?'Low water exposes more bank. Revisit your routes.':'The exposed band shows where the water used to reach.':cycleDay(s.day)===3?'Water will fall after tonight.':'A dry spell is approaching. Rest at home when you are ready.')),goal:j.completedDay?(intentGuidance(s)?.goal||foundingText(s)?.goal||'Keep exploring and choose what to improve next.'):openingGoal};
}
function pulseHint(s){
 const f=floodStatus(s),warning=floodForecast(s);
 if(!warning||f.regime==='dry'&&f.peakIn===3)return null;
 if(f.flooded)return 'The chamber is wet. The family waits on the high bank. The water falls in '+f.normalIn+' '+(f.normalIn===1?'day':'days')+'.';
 if(f.safe)return warning+' This chamber stays dry. No preparation is needed.';
 const site=s.founding?.sites?.[f.home];
 const raise=site&&!site.raised?(site.wood>=2&&site.mud>=1&&!s.cargo&&s.effort<12?'Raising materials are at the shelter. Go there to raise it.':'Raising needs 2 local wood and 1 local mud. Keep your paws free. Leave enough effort.') : '';
 const issue=moveIssue(s,'lodge');
 return warning+' '+raise+' '+(issue?'Moving to the lodge: '+issue+' You can wait for the water to fall.':'The family can move to the lodge if you go there. You can also wait for the water to fall.');
}
function routeHint(s){
  const now=regimeOfDay(s.day),route=staleRoutes(s).find(p=>regimeOfDay(p.record.day)!==now);
  return route?'You last saw the '+route.name+' before the creek '+(now==='flood'?'rose':now==='dry'?'fell':'changed')+'. Check it again before you haul a load through it.':null;
}
export function journeyHint(s){
  const j=s.journey||initialJourney(s),family=familyOutlook(s);
  const f=floodStatus(s);if(f.flooded||f.peakIn<=2&&pulseHint(s))return pulseHint(s);
  if(s.cargo?.mud)return 'Carry this mud to a dam framework and pack it. Or store it at home. Wood builds. Mud seals.';
  if(s.cargo)return 'Bring this load home to feed the family. Wood can also go straight to a dam. Find home on your map.';
  if(!j.foodGiven&&!s.story?.tutorialComplete)return 'Try bringing a leafy branch home. The nearby willow gives food and wood. Walk up to it and press E. Then come home.';
  if(dry(s)&&!family.accessible)return 'The water fell. The way home is too shallow to swim. '+(s.founding?.home==='meadow'?'Hold more water with a dam. Or wait for higher water.':'Deepen it, or hold more water with a dam. Choose what helps your creek.');
  const warning=pulseHint(s);if(warning)return warning;
  if(s.food<4)return 'Find food and bring it home. The family eats when you rest. Keep some food for tomorrow night.';
  if(j.completedDay&&intentGuidance(s))return intentGuidance(s).hint;
  const route=routeHint(s);if(route)return route;
  if(j.completedDay)return foundingText(s)?.hint||'Follow an unfamiliar bank. Try a new route or a new dam. Your home stays here while you explore.';
  if(!j.improvements.length)return 'Try another supply trip. Where does hauling feel hard? A channel, more water or a deeper way home can help.';
  return 'Rest at home to see what holds as the water changes. You can also explore or gather more food first.';
}
export function journeyFeedback(before,after,action){
  if(before===after)return null;
  const old=before.journey||initialJourney(before),next=after.journey||initialJourney(after);
  const facts=transitionFacts(before,after,action);
  if(facts.firstDry)return 'The family spent a low-water night fed, with food left. This home works. The creek is still yours to explore.';
  if(facts.firstNight)return 'The family swam home and ate well. Food is left for tomorrow. Low water is still coming.';
  const held=facts.held;
  if(held)return facts.firstHold?'Three low-water nights, fed, with a swimmable way home. This home works through a dry spell.':'The family held through the dry spell again at this home.';
  if(!pulse(before)&&pulse(after))return 'The creek is rising. High water peaks tomorrow. Low chambers will be wet then.';
  if(pulse(before)&&!pulse(after)){const record=old.pulseExposure;if(record&&record.cycle===weatherCycle(before.day)&&!record.dry)return 'The water is falling. The family can recover from high water.';return facts.dryThroughHighWater?'The water is falling. The chamber stayed dry through high water.':'The water is falling. Check the chamber.';}
  if(!old.drySeen&&next.drySeen)return 'The creek dropped overnight. A pale band marks the old water line. Check the way home and your cuts. You can adapt.';
 if((action==='store'||action==='siteDeposit'&&after.food>before.food)&&!old.broughtHome)return 'Your first load is home. The family has more now. Try another route. Deepen the way home. Or help the dam hold water.';
 if(!familyOutlook(before).accessible&&familyOutlook(after).accessible)return 'The family can now swim home. Watch them use it. Resting here no longer costs extra energy.';
 if((action==='store'||action==='siteDeposit')&&after.food>before.food)return 'Food is home. The family shares this supply for supper.';
 return null;
}


// Facts describe transitions, never an inferred history from the current chamber alone.
export function transitionFacts(before,after,action){
 const old=before.journey||initialJourney(before),next=after.journey||initialJourney(after),record=old.pulseExposure;
 const rested=action==='rest'&&after.day===before.day+1;
 const exited=rested&&pulse(before)&&!pulse(after);
 const held=rested&&Object.keys(next.holds||{}).find(h=>(next.holds[h].count||0)>(old.holds?.[h]?.count||0));
 const beforeFlood=floodStatus(before),afterFlood=floodStatus(after);
 return {
  dryThroughHighWater:!!(exited&&record&&record.cycle===weatherCycle(before.day)&&record.step===2&&record.dry&&record.home===activeHome(before).id&&record.home!=='lodge'&&!beforeFlood.flooded),
  held:held||null,firstHold:!!(held&&next.holds[held].first===after.day),
  firstDry:!!(rested&&!old.completedDay&&next.completedDay),firstNight:!!(rested&&!old.firstNight&&next.firstNight),
  movedHome:action==='moveIn'&&activeHome(before).id!==activeHome(after).id,
  finishedShelter:action==='sitePack'&&Object.entries(after.founding?.sites||{}).some(([id,site])=>site.stage===2&&before.founding?.sites?.[id]?.stage!==2),
  foodDelivered:(action==='store'||action==='siteDeposit')?Math.max(0,after.food-before.food):0,
  becameWet:afterFlood.flooded&&!beforeFlood.flooded,becameDry:beforeFlood.flooded&&!afterFlood.flooded,
  shortage:!!after.shortage&&!before.shortage
 };
}

// A cue is optional and describes only observations supplied by the caller. Distant stock
// is remembered, not asserted as current. Coordinates come from authored known places.
export function firstTrip(s,places=[]){
 const j=s.journey||initialJourney(s);
 if(s.story?.tutorialComplete)return null;
 if(s.cargo&&!s.cargo.food)return {step:'clear',text:'Your paws are full. Store this load at home or set it down before gathering food.',target:{type:'home',id:activeHome(s).id}};
 if(s.cargo?.food>0)return {step:'home',text:'Bring this food home for family supper.',target:{type:'home',id:activeHome(s).id}};
 if(j.foodGiven>0&&s.food>=2)return {step:'rest',text:'Food is home. Rest uses 2 food for family supper.',target:{type:'home',id:activeHome(s).id}};
 if(s.effort>=12)return {step:'rest',text:'You are tired. Rest at home to recover; supper uses 2 food.',target:{type:'home',id:activeHome(s).id}};
 const candidates=places.filter(p=>s.known?.[p.id]&&['shrub','tree'].includes(p.kind)&&p.max!==undefined).map(p=>{
  const live=Math.hypot(s.x-p.x,s.z-p.z)<=5.5,rec=s.knowledge?.stock?.[p.id];
  return {p,live,amount:live?s.patches?.[p.id]?.stock:rec?.[0],day:rec?.[1]};
 }).filter(p=>p.amount>0).sort((a,b)=>Math.hypot(s.x-a.p.x,s.z-a.p.z)-Math.hypot(s.x-b.p.x,s.z-b.p.z));
 const found=candidates[0];
 if(found)return {step:'gather',text:found.live?'The family needs supper. Gather a leafy branch here.':'The family needs supper. This leafy source was stocked when last seen; check it again.',target:{type:'place',id:found.p.id,x:found.p.x,z:found.p.z},remembered:!found.live};
 return {step:'explore',text:'The family needs supper. Explore a bank for a leafy source.',target:null};
}
export function intentGuidance(s){
 const intent=s.story?.intent,home=activeHome(s).id;
 if(intent==='stay')return {intent,goal:'Keep this home and its way in usable.',hint:'Check the entrance and shared food before resting.',target:{type:'home',id:home}};
 if(intent==='food'||intent==='water'){
  const id=intent==='food'?'meadow':'bend',known=!!s.known?.[id]||home===id,site=s.founding?.sites?.[id];
  if(home===id)return {intent,goal:'Care for your current home.',hint:'Check its entrance and shared food before resting. You can still explore other banks.',target:{type:'home',id:home}};
  if(known&&site?.stage===2)return {intent,goal:'Consider the finished shelter or keep your current home.',hint:moveIssue(s,id)||'Visit the finished shelter if you choose to move in.',target:{type:'site',id}};
  if(known&&site&&(site.stage>0||site.wood||site.mud||site.dug)){const status=siteStatus(s,id);return {intent,goal:'Consider the shelter you started or keep your current home.',hint:site.stage===1?(status.next.mud?'Deliver '+status.next.mud+' mud to pack the shelter.':'Pack the shelter with the delivered mud.'):(status.next.wood?'Deliver '+status.next.wood+' wood for the framework.':'Build the framework with the delivered wood.'),target:{type:'site',id}};}
  return {intent,goal:intent==='food'?'Look near food before choosing where to live.':'Follow deep water before choosing where to live.',hint:intent==='food'?known?'Visit the meadow bank and compare what you find.':'Follow the bank toward leafy growth. You can stay here.':known?'Visit the deep bend and check the water yourself.':'Follow the creek toward deeper water. You can stay here.',target:known?{type:'site',id}:null};
 }
 if(intent==='later')return {intent,goal:'Explore and decide where to live later.',hint:'Your family can stay here while you explore.',target:{type:'home',id:home}};
 return null;
}
