// Opening-session observations and feedback; never creates resources or unlocks actions.
import {lodgeApproachDepth,waterLevel} from './explore-rules.mjs';
const dry=s=>s.day%6>=4||s.day%6===0;
const improvements={build:'dam',dig:'channel',entrance:'entrance',customBuild:'new-dam'};
export function initialJourney(s){
 const history=s.history||[];
 return {version:1,broughtHome:history.filter(p=>p.action==='store').length,foodGiven:0,improvements:[...new Set(history.map(p=>improvements[p.action]).filter(Boolean))],drySeen:dry(s),normalWater:null,completedDay:null,firstNight:null};
}
export function validJourney(j,s){
 const integer=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
 return j&&j.version===1&&integer(j.broughtHome)&&integer(j.foodGiven)&&Array.isArray(j.improvements)&&j.improvements.every(p=>Object.values(improvements).includes(p))&&typeof j.drySeen==='boolean'&&(j.normalWater===null||Number.isFinite(j.normalWater)&&Math.abs(j.normalWater)<20)&&(j.completedDay===null||integer(j.completedDay)&&j.completedDay>=1&&j.completedDay<=s.day)&&(j.firstNight==null||integer(j.firstNight)&&j.firstNight>=1&&j.firstNight<=s.day);
}
export function advanceJourney(before,after,action){
 const j=structuredClone(before.journey||initialJourney(before));
 if(action==='store'){j.broughtHome++;j.foodGiven+=before.cargo?.food||0;}
 if(improvements[action]&&!j.improvements.includes(improvements[action]))j.improvements.push(improvements[action]);
 if(action==='rest'){
  if(!dry(before)&&dry(after))j.normalWater=waterLevel(0,6,before)??null;
  j.drySeen ||= dry(before)||dry(after);
  // Completion witnesses a real fed night at low water, with food still in reserve.
   if(!j.completedDay&&dry(before)&&lodgeApproachDepth(before)>=.32&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2)j.completedDay=after.day;
   if(!j.firstNight&&!j.completedDay&&lodgeApproachDepth(before)>=.32&&after.ledger.foodEaten-before.ledger.foodEaten===2&&after.food>=2)j.firstNight=after.day;
  }
  return j;
}
export function familyOutlook(s){
 const accessible=lodgeApproachDepth(s)>=.32;
 if(s.food<2)return {mood:'hungry',text:'The family is short of supper.',accessible};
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
  const j=s.journey||initialJourney(s);
  return {complete:!!j.completedDay,title:j.completedDay?'A home through low water':dry(s)?'The creek is low':'Low water is coming',forecast:dry(s)?j.normalWater===null?'Low water exposes more bank. Revisit your routes.':'The exposed band shows where the water used to reach.':s.day%6===3?'Water will fall after tonight.':'A dry spell is approaching. Rest at home when you are ready.',goal:j.completedDay?foundingText(s)?.goal||'Keep exploring and choose what to improve next.':'Help the family through a low-water night, with food left for tomorrow.'};
}
export function journeyHint(s){
 const j=s.journey||initialJourney(s),family=familyOutlook(s);
 if(s.cargo?.mud)return 'Carry this mud to a dam framework and pack it. Or store it at home. Wood builds. Mud seals.';
 if(s.cargo)return 'Bring this load home to feed the family. Wood can also go straight to a dam. Find home on your map.';
 if(!j.broughtHome)return 'Try bringing a leafy branch home. The nearby willow gives food and wood. Walk up to it and press E. Then come home.';
 if(dry(s)&&!family.accessible)return 'The water fell. The way home is too shallow to swim. Deepen it, or hold more water with a dam. Choose what helps your creek.';
 if(s.food<4)return 'Find food and bring it home. The family eats when you rest. Keep some food for tomorrow night.';
  if(j.completedDay)return foundingText(s)?.hint||'Follow an unfamiliar bank. Try a new route or a new dam. Your home stays here while you explore.';
 if(!j.improvements.length)return 'Try another supply trip. Where does hauling feel hard? A channel, more water or a deeper way home can help.';
 return 'Rest at home to see what holds as the water changes. You can also explore or gather more food first.';
}
export function journeyFeedback(before,after,action){
 const old=before.journey||initialJourney(before),next=after.journey||initialJourney(after);
 if(!old.completedDay&&next.completedDay)return 'The family spent a low-water night fed, with food left. This home works. The creek is still yours to explore.';
 if(!old.firstNight&&next.firstNight)return 'The family swam home and ate well. Food is left for tomorrow. Low water is still coming.';
 if(!old.drySeen&&next.drySeen)return 'The creek dropped overnight. A pale band marks the old water line. Check the way home and your cuts. You can adapt.';
 if(action==='store'&&!old.broughtHome)return 'Your first load is home. The family has more now. Try another route. Deepen the way home. Or help the dam hold water.';
 if(!familyOutlook(before).accessible&&familyOutlook(after).accessible)return 'The family can now swim home. Watch them use it. Resting here no longer costs extra energy.';
 if(action==='store'&&before.cargo?.food)return 'Food is home. The family has another supper. The leafy pile beside the lodge shows your supply.';
 return null;
}
