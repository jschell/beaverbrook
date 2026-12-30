// Opening-session observations and feedback; never creates resources or unlocks actions.
import {lodgeApproachDepth,waterLevel,activeHome} from './explore-rules.mjs';
import {regimeOfDay,floodStep,cycleDay,weatherCycle,DRY_DAYS} from './flow-rules.mjs';
import {floodForecast,floodStatus} from './flood-rules.mjs';
import {staleRoutes} from './knowledge-rules.mjs';
const dry=s=>regimeOfDay(s.day)==='dry',pulse=s=>regimeOfDay(s.day)==='flood';
const improvements={build:'dam',dig:'channel',entrance:'entrance',customBuild:'new-dam'};
export function initialJourney(s){
  const history=s.history||[];
  return {version:1,broughtHome:history.filter(p=>p.action==='store').length,foodGiven:0,improvements:[...new Set(history.map(p=>improvements[p.action]).filter(Boolean))],drySeen:dry(s),normalWater:null,completedDay:null,firstNight:null,dryRun:null,holds:{}};
}
export function validJourney(j,s){
  const integer=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
  const day=n=>integer(n)&&n>=1&&n<=s.day,name=h=>typeof h==='string'&&h.length>0&&h.length<=32;
  const run=j.dryRun==null||name(j.dryRun.home)&&integer(j.dryRun.cycle)&&j.dryRun.nights>=1&&j.dryRun.nights<DRY_DAYS.length;
  const holds=j.holds==null||typeof j.holds==='object'&&!Array.isArray(j.holds)&&Object.entries(j.holds).every(([h,v])=>name(h)&&v&&day(v.first)&&day(v.last)&&v.first<=v.last&&integer(v.count)&&v.count>=1);
  return j&&j.version===1&&integer(j.broughtHome)&&integer(j.foodGiven)&&Array.isArray(j.improvements)&&j.improvements.every(p=>Object.values(improvements).includes(p))&&typeof j.drySeen==='boolean'&&(j.normalWater===null||Number.isFinite(j.normalWater)&&Math.abs(j.normalWater)<20)&&(j.completedDay===null||day(j.completedDay))&&(j.firstNight==null||day(j.firstNight))&&run&&holds;
}
export function advanceJourney(before,after,action){
  const j=structuredClone(before.journey||initialJourney(before));
  if(action==='store'){j.broughtHome++;j.foodGiven+=before.cargo?.food||0;}
  if(improvements[action]&&!j.improvements.includes(improvements[action]))j.improvements.push(improvements[action]);
  if(action==='rest'){
   if(!dry(before)&&dry(after))j.normalWater=waterLevel(0,6,before)??null;
   j.drySeen ||= dry(before)||dry(after);
   // Completion witnesses a real fed night at low water, with food still in reserve.
   // A pulse day never witnesses: its depth comes from the flood, not from the player's creek.
    if(!pulse(before)&&!j.completedDay&&dry(before)&&lodgeApproachDepth(before)>=.32&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2)j.completedDay=after.day;
    if(!pulse(before)&&!j.firstNight&&!j.completedDay&&lodgeApproachDepth(before)>=.32&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2)j.firstNight=after.day;
   // A dry-cycle hold counts consecutive low-water nights that were fed, with food left, behind a swimmable way home at one home.
   if(dry(before)){
    const held=lodgeApproachDepth(before)>=.32&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2,home=activeHome(before).id,cycle=weatherCycle(before.day);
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
 const accessible=lodgeApproachDepth(s)>=.32;
 if(s.food<2)return {mood:'hungry',text:'The family is short of supper.',accessible};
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
 if(s.founding.home)return {goal:'Settle into the new home. Keep its way in deep enough to swim.',hint:'Follow an unfamiliar bank. Try a new route or a new dam. Your new home stays safe while you explore.'};
 if(Object.values(sites).some(p=>p.stage>0||p.dug))return {goal:'Finish the shelter. Then the family can move in.',hint:'The shelter you started needs wood, then mud. Deliver them at its site, then let the family move in.'};
 return {goal:'The kit asks for room. Compare the two banks for a second home.',hint:'The kit asks for room. Visit the meadow bank and the deep bend to compare them. One needs a dam; the other needs digging.'};
}
export function journeyStatus(s){
  const j=s.journey||initialJourney(s),warning=floodForecast(s);
  return {complete:!!j.completedDay,title:pulse(s)?'High water':j.completedDay?'A home through low water':dry(s)?'The creek is low':'Low water is coming',forecast:(j.dryRun?'Night '+j.dryRun.nights+' of '+DRY_DAYS.length+' held at this home. ':'')+(warning||(dry(s)?j.normalWater===null?'Low water exposes more bank. Revisit your routes.':'The exposed band shows where the water used to reach.':cycleDay(s.day)===3?'Water will fall after tonight.':'A dry spell is approaching. Rest at home when you are ready.')),goal:j.completedDay?foundingText(s)?.goal||'Keep exploring and choose what to improve next.':'Help the family through a low-water night, with food left for tomorrow.'};
}
function pulseHint(s){
 const f=floodStatus(s),falls='The water falls '+(f.normalIn===1?'tomorrow':'in '+f.normalIn+' days')+'.';
 if(f.regime==='flood'){
  if(f.flooded)return 'The chamber is wet. The family waits on the high bank. '+falls;
  return f.home==='lodge'?'High water '+(f.step===1?'is rising and peaks tomorrow':'peaks today')+'. The lodge chamber stays dry. '+falls:'High water '+(f.step===1?'is rising and peaks tomorrow. Raise the chamber, or move the family back to the lodge.':'peaks today. The chamber stays dry. '+falls);
 }
 if(f.regime==='dry'&&f.peakIn===2)return f.home==='lodge'?'High water rises tomorrow and peaks the day after. The lodge chamber stays dry.':'High water rises tomorrow and peaks the day after. Raise the chamber, or move the family back to the lodge.';
 return null;
}
function routeHint(s){
  const now=regimeOfDay(s.day),route=staleRoutes(s).find(p=>regimeOfDay(p.record.day)!==now);
  return route?'You last saw the '+route.name+' before the creek '+(now==='flood'?'rose':now==='dry'?'fell':'changed')+'. Check it again before you haul a load through it.':null;
}
export function journeyHint(s){
  const j=s.journey||initialJourney(s),family=familyOutlook(s);
  if(s.cargo?.mud)return 'Carry this mud to a dam framework and pack it. Or store it at home. Wood builds. Mud seals.';
  if(s.cargo)return 'Bring this load home to feed the family. Wood can also go straight to a dam. Find home on your map.';
  if(!j.broughtHome)return 'Try bringing a leafy branch home. The nearby willow gives food and wood. Walk up to it and press E. Then come home.';
  if(dry(s)&&!family.accessible)return 'The water fell. The way home is too shallow to swim. Deepen it, or hold more water with a dam. Choose what helps your creek.';
  const warning=pulseHint(s);if(warning)return warning;
  if(s.food<4)return 'Find food and bring it home. The family eats when you rest. Keep some food for tomorrow night.';
  const route=routeHint(s);if(route)return route;
  if(j.completedDay)return foundingText(s)?.hint||'Follow an unfamiliar bank. Try a new route or a new dam. Your home stays here while you explore.';
  if(!j.improvements.length)return 'Try another supply trip. Where does hauling feel hard? A channel, more water or a deeper way home can help.';
  return 'Rest at home to see what holds as the water changes. You can also explore or gather more food first.';
}
export function journeyFeedback(before,after,action){
  const old=before.journey||initialJourney(before),next=after.journey||initialJourney(after);
  if(!old.completedDay&&next.completedDay)return 'The family spent a low-water night fed, with food left. This home works. The creek is still yours to explore.';
  if(!old.firstNight&&next.firstNight)return 'The family swam home and ate well. Food is left for tomorrow. Low water is still coming.';
  const held=Object.keys(next.holds||{}).find(h=>next.holds[h].last===after.day);
  if(held)return next.holds[held].first===after.day?'The family held through three low-water nights, fed, with a swimmable way home. This home works through a dry spell.':'The family held through the dry spell again at this home.';
  if(!pulse(before)&&pulse(after))return 'The creek is rising. High water peaks tomorrow. Low chambers will be wet then.';
  if(pulse(before)&&!pulse(after))return floodStatus(before).flooded?'The water is falling. Chambers dry out today.':'The water is falling. The chamber stayed dry through high water.';
  if(!old.drySeen&&next.drySeen)return 'The creek dropped overnight. A pale band marks the old water line. Check the way home and your cuts. You can adapt.';
 if(action==='store'&&!old.broughtHome)return 'Your first load is home. The family has more now. Try another route. Deepen the way home. Or help the dam hold water.';
 if(!familyOutlook(before).accessible&&familyOutlook(after).accessible)return 'The family can now swim home. Watch them use it. Resting here no longer costs extra energy.';
 if(action==='store'&&before.cargo?.food)return 'Food is home. The family has another supper. The leafy pile beside the lodge shows your supply.';
 return null;
}
