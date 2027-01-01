// Founding a second home: two authored shelter sites, material deposits and one household move.
// Fictional costs and days; no structural strength, erosion or family autonomy is simulated.
import {SITES,waterDepth,homeDepth} from './explore-rules.mjs';
import {makeDamPlan,previewDam} from './dam-placement.mjs';
import {MUD_BANKS} from './construction-rules.mjs';
import {nextDryDay} from './flow-rules.mjs';
import {chamberOutlook,floodStatus,RAISE_WOOD,RAISE_MUD,SAFE_CLEARANCE} from './flood-rules.mjs';
export const SHELTER_WOOD=4,SHELTER_MUD=2,SHELTER_WORK=1,DIG_WORK=3,MOVE_EFFORT=2,MOVE_COOLDOWN_DAYS=6;
export const MEADOW_DAM={a:{x:-6,z:-3},b:{x:4,z:-3}};
const int=n=>Number.isInteger(n)&&n>=0&&n<=1e6;
export const cycleOfDay=day=>Math.floor((day-1)/MOVE_COOLDOWN_DAYS);
export function freshFounding(){return {home:null,movedDay:null,sites:Object.fromEntries(SITES.map(p=>[p.id,{dug:0,stage:0,wood:0,mud:0,raised:0}]))};}
export function validFounding(f,s){
 if(!f||typeof f!=='object'||Array.isArray(f.sites)||typeof f.sites!=='object')return false;
 for(const site of SITES){
   const x=f.sites[site.id];if(!x||!int(x.wood)||!int(x.mud)||![0,1,2].includes(x.stage)||![0,1].includes(x.dug)||![0,1,undefined].includes(x.raised))return false;
   if(!site.dig&&x.dug)return false;
   if(x.raised&&x.stage!==2)return false;
  }
 if(f.home!==null&&!SITES.some(p=>p.id===f.home&&f.sites[f.home].stage===2))return false;
 if(f.home!==null&&f.movedDay===null)return false;
 return f.movedDay===null||int(f.movedDay)&&f.movedDay>=1&&f.movedDay<=s.day;
}
export function siteDeposits(s,kind){return Object.values(s.founding?.sites||{}).reduce((n,p)=>n+p[kind],0);}
export function shelterObstacles(s){return SITES.filter(p=>s.founding?.sites[p.id]?.stage>0).map(p=>({x:p.x,z:p.z,radius:1.15,height:1.2}));}
export function moveIssue(s,target,dayWork=12){
 if(s.founding.home===target)return 'The family already lives here.';
 if(target!=='lodge'&&s.founding.sites[target].stage!==2)return 'Finish the shelter before the family moves in.';
 if(homeDepth(s,target)<.32)return 'The way in is too shallow to swim. Deepen it or hold more water first.';
 if(s.founding.movedDay!==null&&cycleOfDay(s.day)===cycleOfDay(s.founding.movedDay)){const wait=(cycleOfDay(s.founding.movedDay)+1)*MOVE_COOLDOWN_DAYS+1-s.day;return 'The family is settling in. They can move again in '+(wait===1?'a day':wait+' days')+'.';}
 if(s.effort>dayWork-MOVE_EFFORT)return 'The family is too tired to move today. Rest first.';
 return null;
}
export function siteStatus(s,id,dayWork=12){
 const site=SITES.find(p=>p.id===id),shelter=s.founding.sites[id],depth=waterDepth(site.approach.x,site.approach.z,s),chamber=chamberOutlook(s,id);
 return {id,name:site.name,x:site.x,z:site.z,dig:site.dig,dug:!!shelter.dug,depth,protected:depth>=.32,stage:shelter.stage,wood:shelter.wood,mud:shelter.mud,raised:!!shelter.raised,occupied:s.founding.home===id,
  chamber,canRaise:shelter.stage===2&&!shelter.raised&&shelter.wood>=RAISE_WOOD&&shelter.mud>=RAISE_MUD,
  next:shelter.stage===0?{wood:Math.max(0,SHELTER_WOOD-shelter.wood),mud:0}:shelter.stage===1?{wood:0,mud:Math.max(0,SHELTER_MUD-shelter.mud)}:{wood:0,mud:0},move:shelter.stage===2?moveIssue(s,id,dayWork):'Finish the shelter before the family moves in.'};
}
export function siteForecast(s,id){
 if(id!=='meadow')return null;
 const approach=SITES.find(p=>p.id===id).approach,lab={...s,lab:true},out={};
 for(const target of [1,2]){
   const plan=makeDamPlan(lab,MEADOW_DAM.a,MEADOW_DAM.b,target);if(plan.error){out[target]=null;continue;}
   const preview=previewDam(s,plan.dam),dry={...preview.state,day:nextDryDay(s.day)};
   out[target]={wood:preview.woodNeeded,mud:preview.mudNeeded,work:preview.workNeeded,depth:waterDepth(approach.x,approach.z,preview.state),dryDepth:waterDepth(approach.x,approach.z,dry),limited:preview.limited};
  }
 return out;
}
export function mudWithinReach(s){return MUD_BANKS.reduce((n,p)=>n+(s.mudBanks?.[p.id]||0),0)+(s.mud||0)+(s.damMud||0)+siteDeposits(s,'mud')+(s.cargo?.mud||0)+(s.placedDam?.sections||[]).reduce((n,p)=>n+p.mud,0);}
export function siteCard(s,id,dayWork=12){
  const status=siteStatus(s,id,dayWork),forecast=siteForecast(s,id),flood=floodStatus(s),options=[];
  if(status.dig&&!status.dug)options.push('Dig the entrance here, 3 effort.');
  if(status.stage===0)options.push('Deliver '+status.next.wood+' wood here for the framework.');
  if(status.stage===1)options.push('Deliver '+status.next.mud+' mud here to pack the shelter.');
  if(status.stage===2){
   options.push(status.occupied?'Rest here when you are ready.':'Let the family move in.'+(status.move?' '+status.move:''));
   if(!status.raised)options.push('Raise the chamber with '+RAISE_WOOD+' wood and '+RAISE_MUD+' mud here.'+(status.canRaise?' They are delivered and ready.':' Deliver them here first.'));
  }
  const chamber=status.stage===2?' The chamber floor is '+status.chamber.clearance.toFixed(2)+' above the water.':'';
  const floodGuess=status.stage<2?'':' High water on day '+(s.day+flood.peakIn)+' '+(status.chamber.safe?'stays below this chamber.':'would reach this chamber. Raise it first.');
  const guess=siteGuess(forecast);
  return [
   'What I saw: the way in is '+(status.protected?'deep enough to swim':'too shallow to swim')+'. The shelter is '+['not started','a framework','finished'][status.stage]+'.'+(status.dig?' The entrance '+(status.dug?'is dug open.':'can be dug.'):' This bank cannot be dug.')+chamber,
   'My guess: '+guess+floodGuess,
   'What I still wonder: '+(status.occupied?'will it hold through the next dry spell?':'will the family settle here? The way in must stay deep enough to swim.'),
   'My options: '+(options.join(' ')||'nothing right now.')+(forecast?' Mud within reach: about '+mudWithinReach(s)+'.':''),
   'What happened: '+(status.occupied?(flood.flooded?'the chamber is wet today. The family waits on the high bank.':'the family lives here now.'):status.stage===2?'the shelter is finished; the family has not moved in.':status.stage===1?'the framework is up.':'nothing is built yet.')
  ];
}
// A dug east bank can leave the authored meadow dam unplannable; the forecast then holds null
// targets and the guess must say so in words rather than dereference them.
function siteGuess(forecast){
  if(!forecast)return 'Once dug, this entrance stays deep even at low water.';
  const low=forecast[1],medium=forecast[2];
  const parts=[
   low?'A low dam keeps it swimmable now. At low water it goes too shallow.':'',
   medium?'A medium dam holds all cycle.':'',
   low?'The low dam needs about '+low.wood+' wood and '+low.mud+' mud.':'',
   medium?'The medium needs about '+medium.wood+' wood and '+medium.mud+' mud.':''
  ].filter(Boolean);
  return parts.length?parts.join(' '):'I cannot plan the usual dam here now. The nearby bank has been dug lower. A dam of your own may still work.';
}
