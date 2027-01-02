import {MUD_BANKS,enableConstruction,sectionStep,validMaterialSection} from './construction-rules.mjs';
// Trial game economy; compressed days/yields are design abstractions, not biology.
import {freshExplore,moveExplore,discover,waterDepth,lodgeApproachDepth,swimmable,canStand,OBSTACLES,LODGE,CHANNELS,SITES} from './explore-rules.mjs';
import {nearestDamSection} from './dam-placement.mjs';
import {validPlacedDam} from './dam-water.mjs';
import {trialMoveAllowed} from './dam-crossing-trial.mjs';
import {initialJourney,advanceJourney,validJourney} from './journey-rules.mjs';
import {initialStory,validStory,advanceStory} from './story-beats.mjs';
import {freshFounding,validFounding,siteDeposits,shelterObstacles,homeSummary,moveIssue,SHELTER_WOOD,SHELTER_MUD,SHELTER_WORK} from './founding-rules.mjs';
import {regimeOfDay} from './flow-rules.mjs';
import {floodStatus,RAISE_WOOD,RAISE_MUD,RAISE_WORK,WET_CHAMBER_EFFORT} from './flood-rules.mjs';
import {freshKnowledge,observe,noteChange,migrateKnowledge,cleanKnowledge,CHANGING_ACTIONS} from './knowledge-rules.mjs';
export const DAM={id:'dam',name:'Family dam',x:0,z:10};
export const PATCHES=[
 {id:'willow',name:'Bank willow',x:-7,z:0,max:5,kind:'shrub',description:'Close to home. Prune for a mixed load, or browse for food. Leave stems for faster regrowth.'},
  {id:'aspen',name:'Aspen stand',x:7,z:-4,max:6,kind:'tree',description:'Across the creek. Felling leaves several loads of wood and some food. Recovery takes longer.'},
 {id:'alder',name:'Upstream alder',x:-7,z:-11,max:5,kind:'tree',description:'A second wood and food source. A longer journey can protect the nearby willow.'}
];
export const DAY_WORK=12;
export const MAX_LOOSE=500;
const looseCapacityReason='Ground is full. Pick up, store or deliver a nearby load before setting more down.';
const fellLoadCount=stock=>Math.ceil(stock*2/2);
export function freshHabitat({flexible=false,lab=false,construction=false}={}){
  const s={...freshExplore(),version:2,flexible,lab,placedDam:null,day:1,effort:0,food:6,wood:0,dam:0,damWood:0,channels:{west:0,east:0},entrance:0,patches:Object.fromEntries(PATCHES.map(p=>[p.id,{stock:p.max,recovery:0}])),cargo:null,loose:[],ledger:{woodHarvested:0,foodHarvested:0,woodUsed:0,foodEaten:0},nights:0,shortage:false,history:[],founding:freshFounding(),knowledge:freshKnowledge()};
  s.journey=initialJourney(s);s.story=initialStory({legacy:lab});s.known.dam=true;for(const p of [...PATCHES,...CHANNELS])if(Math.hypot(s.x-p.x,s.z-p.z)<5.5)s.known[p.id]=true;
  const next=construction?enableConstruction(discover(s)):discover(s);observe(next,knowledgePlaces(next));return next;
}
export const weather=s=>regimeOfDay(s.day);
export const obstaclesFor=s=>[...OBSTACLES,...shelterObstacles(s)];
export function knowledgePlaces(s){
  return [
   ...PATCHES.map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,max:p.max,unit:'growth',stock:s.patches?.[p.id]?.stock??0})),
   ...CHANNELS.map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,kind:'channel'})),
   ...SITES.map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,approach:p.approach,kind:'site'})),
   ...(s.construction?MUD_BANKS.map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,max:p.stock,unit:'mud',stock:s.mudBanks?.[p.id]??0})):[])];
}
export function habitatMove(s,input,dt,{crossingTrial=false}={}){const sections=crossingTrial?[...(s.placedDam?.sections||[]),...(s.dam?[{a:{x:-9,z:10},b:{x:9,z:10},level:s.dam}]:[])]:null;const next=moveExplore(s,input,dt,obstaclesFor(s),sections?(from,to)=>trialMoveAllowed(from,to,sections):null);for(const p of [...PATCHES,...CHANNELS,...SITES,...(s.construction?MUD_BANKS:[])])if(Math.hypot(next.x-p.x,next.z-p.z)<5.5)next.known[p.id]=true;observe(next,knowledgePlaces(next));return next;}
export function freshDamLab({construction=false}={}){
 const s=freshHabitat({flexible:true,lab:true});s.x=-5;s.z=-3;s.food=12;s.ledger.foodHarvested=6;
 for(let i=0;i<12;i++)s.loose.push({x:-5+(i%3)*.25,z:-2+Math.floor(i/3)*.15,wood:2,food:0});s.ledger.woodHarvested=24;
 for(let z=-24;z<24;z++)for(let x=-24;x<24;x++)s.explored[x+','+z]=true;
 for(const p of [...PATCHES,...CHANNELS])s.known[p.id]=true;if(construction){const next=enableConstruction(s);for(let i=0;i<12;i++)next.loose.push({x:-5+(i%3)*.25,z:-1+Math.floor(i/3)*.15,wood:2,food:0});next.ledger.woodHarvested+=24;for(let i=0;i<6;i++)next.loose.push({x:-5+i*.2,z:-3,wood:0,food:0,mud:2});next.mudBanks.near-=12;next.ledger.mudGathered=12;for(const p of MUD_BANKS)next.known[p.id]=true;return next;}return s;
}
const near=(s,p,r=2.3)=>Math.hypot(s.x-p.x,s.z-p.z)<r;
export function localPlace(s){
 if(near(s,LODGE,2.7))return {type:'lodge',point:LODGE};
 if(near(s,DAM,3.3))return {type:'dam',point:DAM};
 const section=nearestDamSection(s);if(section)return {type:'customDam',index:section.index,point:{...section.point,id:'new-dam',name:'New dam · section '+(section.index+1)}};
  for(const p of SITES)if(near(s,p,2.7))return {type:'site',site:p,point:p};
  for(const p of PATCHES)if(near(s,p,2.6))return {type:'patch',point:p};
 for(const p of CHANNELS)if(near(s,p,2.5))return {type:'channel',point:p};
 if(s.construction)for(const p of MUD_BANKS)if(near(s,p,2.2))return {type:'mud',point:p};
 return null;
}
export function channelStatus(s,id){
 const p=CHANNELS.find(p=>p.id===id);if(!p)return {depth:0,swimmable:false};
 const depth=waterDepth(p.x,p.z,s);return {depth,swimmable:depth>=.32};
}
export function homeStatus(s){
 const depth=lodgeApproachDepth(s);
 return {...homeSummary(s),depth,protected:swimmable(depth),supported:s.food>=2&&swimmable(depth)};
}
function option(s,id,label,cost=0,allowed=true,why=''){
 const tired=s.effort+cost>DAY_WORK;
  return {id,label,cost,enabled:allowed&&!tired,reason:!allowed?why:tired?'Rest at the occupied home to recover.':''};
}
function moveOption(s,target,label){const issue=moveIssue(s,target,DAY_WORK);return option(s,'moveIn',label,0,!issue,issue||'');}
export function siteOptions(s,site){
 const shelter=s.founding.sites[site.id],clear=Math.hypot(s.x-site.x,s.z-site.z)>=1.5,home=s.founding.home===site.id,actions=[];
 if(s.cargo?.wood||s.cargo?.mud||home&&s.cargo?.food)actions.push(option(s,'siteDeposit',home?'Store load at home':'Deliver building materials to this shelter',0));
 if(!s.cargo&&shelter.wood)actions.push(option(s,'siteTake','Recover 1 unspent wood',0));
 if(!s.cargo&&shelter.mud)actions.push(option(s,'siteTakeMud','Recover unspent sealing mud · up to 2',0));
 if(site.dig)actions.push(option(s,'siteDig','Deepen the entrance here',3,!s.cargo&&!shelter.dug,s.cargo?'Set down your load first.':'Entrance already deepened.'));
 if(shelter.stage===0)actions.push(option(s,'siteBuild','Build shelter framework · 4 local wood',SHELTER_WORK,!s.cargo&&shelter.wood>=SHELTER_WOOD&&clear,s.cargo?'Set down your load first.':shelter.wood<SHELTER_WOOD?'Deliver 4 wood to this shelter first.':!clear?'Step back from the shelter to raise its framework.':''));
  if(shelter.stage===1)actions.push(option(s,'sitePack','Pack the shelter · 2 local mud',SHELTER_WORK,!s.cargo&&shelter.mud>=SHELTER_MUD,s.cargo?'Set down your load first.':'Deliver 2 sealing mud to this shelter first.'));
  if(shelter.stage===2&&!shelter.raised)actions.push(option(s,'siteRaise','Raise the chamber · 2 local wood + 1 local mud',RAISE_WORK,!s.cargo&&shelter.wood>=RAISE_WOOD&&shelter.mud>=RAISE_MUD,s.cargo?'Set down your load first.':'Deliver 2 wood and 1 sealing mud to this shelter first.'));
 if(shelter.stage===2)actions.push(moveOption(s,site.id,'Family moves in here'));
 if(home)actions.push(option(s,'rest','Rest until tomorrow · family eats 2',0,!s.cargo,'Store your load before resting.'));
 return actions;
}
export function habitatOptions(s){
 const actions=[],place=localPlace(s),mudBank=s.construction?MUD_BANKS.find(p=>near(s,p,2.2)):null;
 const loose=s.loose.findIndex(p=>near(s,p,1.8));
 if(!s.cargo&&loose>=0)actions.push(option(s,'pickup',s.construction?'Pick up nearby load':'Pick up timber / food',0));
 if(s.construction&&!s.cargo&&s.loose.some(p=>p.mud&&near(s,p,1.8)))actions.push(option(s,'pickupMud','Pick up sealing mud',0));
 if(mudBank)actions.push(option(s,'gatherMud','Gather sealing mud · up to 2',1,!s.cargo&&s.mudBanks[mudBank.id]>0,s.cargo?'Set down your load first.':'This mud bank is exhausted. Try the other bank.'));
 if(place?.type==='patch'){
  const p=place.point,stock=s.patches[p.id].stock,free=!s.cargo;
  actions.push(option(s,'prune','Prune · 1 wood + 1 food',1,free&&stock>=1,!free?'Set down your load first.':'Regrowth needs time.'));
  actions.push(option(s,'browse','Browse · 2 food',1,free&&stock>=1,!free?'Set down your load first.':'Regrowth needs time.'));
  const loads=fellLoadCount(stock);
  actions.push(option(s,'fell',p.kind==='shrub'?'Cut patch · several wood loads':'Fell stand · several wood loads',3,free&&stock>=2&&s.loose.length+loads<=MAX_LOOSE,!free?'Set down your load first.':stock<2?'At least two growth units needed.':s.loose.length+loads>MAX_LOOSE?looseCapacityReason:''));
 }
 if(place?.type==='lodge'){
  if(s.cargo)actions.push(option(s,'store','Store load at lodge',0));
  if(!s.cargo&&s.mud>0)actions.push(option(s,'takeMud','Take stored sealing mud · up to 2',0));
  if(!s.cargo&&s.wood>0)actions.push(option(s,'takeWood','Take stored wood to haul · up to 2',0));
   actions.push(option(s,'entrance','Deepen lodge entrance',3,!s.cargo&&!s.entrance,s.cargo?'Set down your load first.':'Entrance already deepened.'));
   if(s.founding.home)actions.push(moveOption(s,'lodge','Family moves back to the lodge'));
   else actions.push(option(s,'rest','Rest until tomorrow · family eats 2',0,!s.cargo,'Store your load before resting.'));
  }
  if(place?.type==='site'&&s.construction)actions.push(...siteOptions(s,place.site));
 if(place?.type==='dam'&&s.construction){
  const packing=s.familyFrame>s.dam;
  if(s.cargo?.wood||s.cargo?.mud)actions.push(option(s,'deposit','Deliver building materials here · keep food in tow',0));
  if(!s.cargo&&s.damMud)actions.push(option(s,'takeDamMud','Recover unspent sealing mud · up to 2',0));
  actions.push(option(s,packing?'pack':'build',packing?'Pack framework · 1 local mud':s.dam===0?'Repair framework · 2 local wood':s.dam===1?'Raise framework · 3 local wood':'Crest at test limit',packing?1:2,s.dam<2&&(packing?s.damMud>=1:s.damWood>=(s.dam===0?2:3)),packing?'Deliver sealing mud to the dam.':'Deliver wood directly to the dam.'));
  if(s.familyFrame>0)actions.push(option(s,'lower','Open a notch / remove unfinished frame · no refund',1));
 }else if(place?.type==='dam'){
  if(s.cargo)actions.push(option(s,'deposit','Deposit wood here · keep food in tow',0,s.cargo.wood>0,'This load contains only food.'));
  actions.push(option(s,'build',s.dam===0?'Seal leaks · 2 local wood':s.dam===1?'Raise crest · 3 local wood':'Crest at test limit',2,s.dam<2&&s.damWood>=(s.dam===0?2:3),'Deliver enough wood directly to the dam.'));
  if(s.dam>0)actions.push(option(s,'lower','Open a notch · lower water',1));
 }
 if(place?.type==='channel'){
  const level=s.channels[place.point.id];
  actions.push(option(s,'dig',level===0?'Dig hauling channel':level===1?'Deepen channel for dry weather':'Channel fully deepened',3,!s.cargo&&level<2,s.cargo?'Set down your load first.':'Already at test depth.'));
 }
 if(place?.type==='customDam'&&s.construction){
  const p=s.placedDam.sections[place.index],step=sectionStep(p),within=p.frame<=p.target;
  if(s.cargo?.wood||s.cargo?.mud)actions.push(option(s,'customDeposit','Deliver building materials to this section',0));
  if(!s.cargo&&p.wood)actions.push(option(s,'customTake','Recover 1 unspent wood',0));
  if(!s.cargo&&p.mud)actions.push(option(s,'customTakeMud','Recover sealing mud · up to 2',0));
  actions.push(option(s,step.packing?'customPack':'customBuild',step.natural?'Natural bank supports this height':p.level>=p.target&&p.frame<=p.target?'Packed to target':step.packing?step.mud?`Pack framework · ${step.mud} local mud`:'Pack framework · reuse existing mud':step.wood?`Build framework · ${step.wood} local wood`:'Fit framework · reuse existing wood',1,!step.natural&&within&&p.level<p.target&&(step.packing?p.mud>=step.mud:p.wood>=step.wood),step.natural?'The ground already contains water to this target; no construction is needed.':!within?'Notch the unfinished frame to match the lower target.':p.level>=p.target?'Section has reached its planned height.':step.packing?'Deliver sealing mud to this section.':'Deliver wood to this section.'));
  if(p.frame)actions.push(option(s,'customLower','Notch / remove unfinished frame · no refund',1));
  if(p.frame)actions.push(option(s,'customRemove','Remove this section · no refund',1));
 }else if(place?.type==='customDam'){
  const section=s.placedDam.sections[place.index];
  if(s.cargo?.wood)actions.push(option(s,'customDeposit','Deliver wood to this section',0));
  if(!s.cargo&&section.wood)actions.push(option(s,'customTake','Recover 1 unspent wood',0));
  actions.push(option(s,'customBuild',section.level===0?'Build low section · 1 local wood':'Raise this section · 1 local wood',1,section.level<section.target&&section.wood>=1,section.level>=section.target?'Section has reached its planned height.':'Deliver wood to this section first.'));
  if(section.level)actions.push(option(s,'customLower','Notch this section · no refund',1));
  if(section.level)actions.push(option(s,'customRemove','Remove this section · no refund',1));
 }
 if(s.cargo)actions.push(option(s,'drop','Set down load',0,s.loose.length<MAX_LOOSE,looseCapacityReason));
 return actions.map(a=>describeHabitatAction(s,a,place,mudBank));
}
// A descriptor is a snapshot of the action the player was shown. It is checked again
// before execution so the same key cannot silently act on a different target.
function describeHabitatAction(s,a,place,mudBank){
 const looseIndex=a.id==='pickupMud'?s.loose.findIndex(p=>p.mud&&near(s,p,1.8)):a.id==='pickup'?s.loose.findIndex(p=>near(s,p,1.8)):-1;
 const target=looseIndex>=0?{type:'loose',index:looseIndex,load:{...s.loose[looseIndex]}}:a.id==='gatherMud'?{type:'mud',id:mudBank?.id}:place?{type:place.type,id:place.point.id,index:place.index??null}:null;
 const outcomes={store:'All cargo goes into home supplies.',siteDeposit:'Building materials are delivered here; food stays in tow unless this is home.',deposit:'Building materials are delivered here; food stays in tow.',customDeposit:'Building materials are delivered here; food stays in tow.',drop:'Cargo is left on the ground.',prune:'Gain 1 wood and 1 food in tow.',browse:'Gain 2 food in tow.',fell:'Loads are left on the ground.',rest:'No cargo; the family eats 2 food.',moveIn:'Supplies remain where stored; food is shared.'};
 if(['lower','customLower','customRemove'].includes(a.id))outcomes[a.id]='Water may escape. No construction material refund.';
 if(['dig','entrance','siteDig'].includes(a.id))outcomes[a.id]='This changes the terrain permanently.';
 if(a.id==='fell')outcomes[a.id]='Leaves '+fellLoadCount(s.patches[place.point.id].stock)+' piles on the ground. Growth recovers slowly.';
 if(a.id==='siteDeposit'&&s.founding.home===place?.site?.id)outcomes.siteDeposit='All cargo goes into home supplies.';
 if(a.id==='rest'&&s.food<2)outcomes.rest='Not enough food for supper. Tomorrow costs 4 extra effort.';
 return {...a,kind:'habitat',effort:a.id==='moveIn'?DAY_WORK-s.effort:a.cost,timeAdvance:a.id==='rest'?'one day':a.id==='moveIn'?'remaining day':'none',cargoOutcome:outcomes[a.id]||(/^(pickup|take|gatherMud)/.test(a.id)?'A load goes in tow.':'Cargo remains unchanged.'),target,requiresConfirmation:['moveIn','fell','dig','entrance','siteDig','lower','customLower','customRemove'].includes(a.id)};
}
export function primaryHabitatAction(s){const options=habitatOptions(s),place=localPlace(s),packing=s.construction&&(place?.type==='dam'?s.familyFrame>s.dam:place?.type==='customDam'?s.placedDam.sections[place.index].frame>s.placedDam.sections[place.index].level:false);for(const id of ['customDeposit','siteDeposit','store','deposit','customPack','sitePack','pack','customBuild','siteBuild','build',packing?'pickupMud':'pickup','pickup','pickupMud','gatherMud','prune','browse','rest','dig','entrance','siteDig','takeWood','moveIn']){const action=options.find(a=>a.id===id&&a.enabled);if(action)return action;}}
export function habitatAction(state,id,expected){
 const available=habitatOptions(state).find(a=>a.id===id);
 if(expected && (!available || JSON.stringify(available)!==JSON.stringify(expected)))return {state,message:'That action or target changed. Check the nearby choices and try again.'};
 if(!available?.enabled)return {state,message:available?.reason||'Move closer to a stand, lodge, dam or channel marker.'};
  const s=structuredClone(state),place=localPlace(s);s.effort+=available.cost;if(CHANGING_ACTIONS.includes(id))noteChange(s);
 let message='';
 if(id==='gatherMud'){const source=MUD_BANKS.find(p=>near(s,p,2.2)),amount=Math.min(2,s.mudBanks[source.id]);s.mudBanks[source.id]-=amount;s.cargo={wood:0,food:0,mud:amount};s.ledger.mudGathered+=amount;message='Sealing mud gathered. Carry it to a dam framework, or store it at home.';}
 if(id==='prune'||id==='browse'){
  s.patches[place.point.id].stock--;s.cargo={wood:id==='prune'?1:0,food:id==='browse'?2:1};
  s.ledger.woodHarvested+=s.cargo.wood;s.ledger.foodHarvested+=s.cargo.food;
  message=id==='prune'?'A mixed load: edible growth and building wood. Take it home, or bring wood directly to the dam.':'Food gathered. Bring it home before the next rest.';
 }
 if(id==='fell'){
  const p=s.patches[place.point.id],wood=p.stock*2,food=Math.ceil(p.stock/2);p.stock=0;p.recovery=0;
  for(let left=wood,f=food;left>0;left-=2){const edible=Math.min(1,f);f-=edible;s.loose.push({x:place.point.x+(s.loose.length%3-1)*.45,z:place.point.z+.8,wood:Math.min(2,left),food:edible});}
  s.ledger.woodHarvested+=wood;s.ledger.foodHarvested+=food;
  message='Cut wood is on the ground in carryable loads. The stand will recover slowly; nothing has been delivered yet.';
 }
 if(id==='pickup'||id==='pickupMud'){const i=s.loose.findIndex(p=>near(s,p,1.8)&&(id!=='pickupMud'||p.mud>0));const p=s.loose.splice(i,1)[0];s.cargo={wood:p.wood,food:p.food,...(p.mud?{mud:p.mud}:{})};message=s.cargo.mud?'Sealing mud in tow. Deliver it at a framework and pack it.':'Load in tow. Water carries wood faster than the bank.';}
 if(id==='drop'){s.loose.push({...s.cargo,x:s.x,z:s.z});s.cargo=null;message='Load set down here. You can return for it.';}
 if(id==='store'){s.wood+=s.cargo.wood;s.food+=s.cargo.food;if(s.construction)s.mud+=s.cargo.mud||0;s.cargo=null;message='Supplies delivered. Food joins the shared supply. Wood and mud stay at the lodge.';}
 if(id==='takeMud'){const amount=Math.min(2,s.mud);s.mud-=amount;s.cargo={wood:0,food:0,mud:amount};message='Sealing mud in tow. Deliver it locally before packing a framework.';}
 if(id==='takeDamMud'||id==='customTakeMud'){const p=id==='takeDamMud'?s:s.placedDam.sections[place.index],key=id==='takeDamMud'?'damMud':'mud',amount=Math.min(2,p[key]);p[key]-=amount;s.cargo={wood:0,food:0,mud:amount};message='Unspent sealing mud recovered.';}
 if(id==='takeWood'){const amount=Math.min(2,s.wood);s.wood-=amount;s.cargo={wood:amount,food:0};message=amount+' stored wood in tow. Carry it to the dam.';}
 if(id==='deposit'){s.damWood=(s.damWood||0)+s.cargo.wood;s.cargo.wood=0;if(s.construction){s.damMud+=s.cargo.mud||0;s.cargo.mud=0;}if(!s.cargo.food)s.cargo=null;message=s.construction?'Building materials delivered. Build wood into framework, then pack with mud. Food stays in tow.':'Wood delivered at the dam. Food remains in tow for the family.';}
 if(id==='pack'){s.damMud--;s.ledger.mudUsed++;s.dam=s.familyFrame;message='Framework packed. The completed crest now retains water; inspect the pond and lodge approach.';}
 if(id==='build'){const cost=s.dam===0?2:3;s.damWood-=cost;s.ledger.woodUsed+=cost;if(s.construction)s.familyFrame=s.dam+1;else s.dam++;message=s.construction?'Framework built. Deliver sealing mud and pack it before the new crest holds water.':s.dam===1?'Leaks sealed. The higher pond now reaches farther into low banks and shallow cuts.':'Crest raised. More water is retained, but newly flooded vegetation recovers differently.';}
 if(id==='lower'){if(s.construction&&s.familyFrame>s.dam)s.familyFrame=s.dam;else{s.dam--;if(s.construction)s.familyFrame=s.dam;}message='A notch releases retained water. Construction wood is not refunded; inspect your channels before hauling.';}
  if(id==='dig'){s.channels[place.point.id]++;const status=channelStatus(s,place.point.id);message=status.swimmable?'The cut connects to the pond. It is deep enough to swim a load through.':'The cut is open, but too shallow for swimming now. Retain more water or deepen the bed.';}
 if(id==='entrance'){s.entrance=1;message='The lodge approach is deeper. This is an alternative to raising the whole pond.';}
 if(id==='customDeposit'){const section=s.placedDam.sections[place.index];section.wood+=s.cargo.wood;if(s.construction){section.mud+=s.cargo.mud||0;s.cargo.mud=0;}s.cargo.wood=0;if(!s.cargo.food)s.cargo=null;message=s.construction?'Materials delivered to section '+(place.index+1)+'. Wood builds framework; mud packs it.':'Wood delivered to section '+(place.index+1)+'. Only delivered wood can build this section.';}
 if(id==='customTake'){s.placedDam.sections[place.index].wood--;s.cargo={wood:1,food:0};message='Unspent wood recovered. Built materials cannot be reclaimed.';}
  if(id==='customPack'){const p=s.placedDam.sections[place.index],cost=sectionStep(p).mud;p.mud-=cost;s.ledger.mudUsed+=cost;p.level=p.frame;message='Section packed. The packed crest now holds water. Low sections and bank bypasses can still limit the pond.';}
 if(id==='customBuild'){const section=s.placedDam.sections[place.index];if(s.construction){const cost=sectionStep(section).wood;section.wood-=cost;section.frame=section.level+1;s.ledger.woodUsed+=cost;}else{section.wood--;section.level++;s.ledger.woodUsed++;}message=s.construction?'Framework built. Add sealing mud and pack it to retain water.':'Section '+(place.index+1)+' built higher. Gaps, low sections and routes around the banks still limit retention.';}
 if(id==='customLower'||id==='customRemove'){const section=s.placedDam.sections[place.index];if(s.construction){if(id==='customRemove')section.level=section.frame=0;else if(section.frame>section.level)section.frame=section.level;else section.frame=--section.level;}else section.level=id==='customRemove'?0:section.level-1;message='Water can escape through the lowered section. Spent wood is not refunded.';}
   if(id==='siteDeposit'){const site=place.site.id,p=s.founding.sites[site],home=s.founding.home===site;p.wood+=s.cargo.wood;p.mud+=s.cargo.mud||0;s.cargo.wood=0;s.cargo.mud=0;if(home){s.food+=s.cargo.food||0;s.cargo.food=0;}if(!s.cargo.wood&&!s.cargo.mud&&!s.cargo.food)s.cargo=null;message=home?'Supplies delivered. Food joins the shared supply. Wood and mud stay here.':'Materials delivered to this shelter. Wood builds its framework; mud seals it.';}
  if(id==='siteTake'){s.founding.sites[place.site.id].wood--;s.cargo={wood:1,food:0};message='Unspent wood recovered.';}
  if(id==='siteTakeMud'){const p=s.founding.sites[place.site.id],amount=Math.min(2,p.mud);p.mud-=amount;s.cargo={wood:0,food:0,mud:amount};message='Unspent sealing mud recovered.';}
  if(id==='siteDig'){s.founding.sites[place.site.id].dug=1;message='The entrance here is deeper. This site now reaches the creek.';}
  if(id==='siteBuild'){const p=s.founding.sites[place.site.id];p.wood-=SHELTER_WOOD;p.stage=1;s.ledger.woodUsed+=SHELTER_WOOD;message='Framework built. Deliver sealing mud and pack it to finish the shelter.';}
   if(id==='sitePack'){const p=s.founding.sites[place.site.id];p.mud-=SHELTER_MUD;p.stage=2;s.ledger.mudUsed+=SHELTER_MUD;message='Shelter finished. The family can move in.';}
   if(id==='siteRaise'){const p=s.founding.sites[place.site.id];p.wood-=RAISE_WOOD;p.mud-=RAISE_MUD;p.raised=1;s.ledger.woodUsed+=RAISE_WOOD;s.ledger.mudUsed+=RAISE_MUD;message='Chamber raised. High water now stays below this floor.';}
  if(id==='moveIn'){s.founding.home=place.type==='lodge'?null:place.site.id;s.founding.movedDay=s.day;s.effort=DAY_WORK;message=s.founding.home?'The family moved into the new shelter. Rest here when you are ready for tomorrow.':'The family moved back to the lodge. Rest here when you are ready for tomorrow.';}
   if(id==='rest'){
   const eaten=Math.min(2,s.food);s.food-=eaten;s.ledger.foodEaten+=eaten;s.shortage=eaten<2;s.nights+=eaten===2?1:0;s.day++;const wet=floodStatus(s).flooded;s.effort=(homeStatus(s).protected?0:2)+(s.shortage?4:0)+(wet?WET_CHAMBER_EFFORT:0);
   for(const p of PATCHES){const patch=s.patches[p.id],flooded=waterDepth(p.x,p.z,s)>.25;patch.recovery++;const gain=patch.stock>0?1:(patch.recovery>=3?1:0);if(!flooded){patch.stock=Math.min(p.max,patch.stock+gain);if(gain)patch.recovery=0;}}
   message=(!homeStatus(s).protected?'The shallow way home costs 2 effort today. ':'')+(wet?'The chamber is wet. The family slept on the high bank; today costs '+WET_CHAMBER_EFFORT+' effort. The water falls in '+(floodStatus(s).normalIn===1?'a day':floodStatus(s).normalIn+' days')+'. ':'')+(s.shortage?'Food ran short: recovery uses 4 effort today. Bring food home before resting again to recover. ':'The family ate; you are rested. ')+(weather(s)==='flood'?'High water: check the chamber line before tomorrow.':weather(s)==='dry'?'Dry weather: shallow cuts may lose swimming depth.':'Normal flow: inspect regrowth and choose your next improvement.');
  }
  s.carrying=!!s.cargo;s.stored=s.wood;s.groveStock=s.patches.aspen.stock;
  observe(s,knowledgePlaces(s));
  s.journey=advanceJourney(state,s,id);s.story=advanceStory(state,s,id);
 s.history.push({day:s.day,action:id});if(s.history.length>40)s.history.shift();
 return {state:s,message};
}
// A bounded save schema plus material balance prevents stock duplication on reload.
export function loadHabitat(text){
 try{
  const s=JSON.parse(text);if(s.version!==2||![s.x,s.z,s.yaw].every(Number.isFinite)||!canStand(s.x,s.z,obstaclesFor(s)))return null;
  const integer=(n,max=1e6)=>Number.isInteger(n)&&n>=0&&n<=max;
  if(!integer(s.day)||s.day<1||!integer(s.effort,DAY_WORK)||!integer(s.food)||!integer(s.wood)||!integer(s.dam,2)||!integer(s.damWood)||!integer(s.entrance,1)||!integer(s.nights))return null;
  if(!CHANNELS.every(p=>integer(s.channels?.[p.id],2))||!PATCHES.every(p=>integer(s.patches?.[p.id]?.stock,p.max)&&integer(s.patches[p.id].recovery)))return null;
  const load=p=>p&&integer(p.wood,2)&&integer(p.food,2)&&integer(p.mud??0,2)&&p.wood+(p.mud||0)<=2&&p.wood+p.food+(p.mud||0)>0;
  if(s.cargo!==null&&!load(s.cargo))return null;
  if(!Array.isArray(s.loose)||s.loose.length>MAX_LOOSE||!s.loose.every(p=>load(p)&&[p.x,p.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=24)))return null;
  if(!['woodHarvested','foodHarvested','woodUsed','foodEaten'].every(k=>integer(s.ledger?.[k])))return null;
  if(s.flexible!==undefined&&typeof s.flexible!=='boolean'||s.lab!==undefined&&typeof s.lab!=='boolean'||!validPlacedDam(s.placedDam??null))return null;
  if(s.wood+s.damWood+(s.placedDam?.sections.reduce((n,p)=>n+p.wood,0)||0)+(s.cargo?.wood||0)+s.loose.reduce((n,p)=>n+p.wood,0)+siteDeposits(s,'wood')+s.ledger.woodUsed!==s.ledger.woodHarvested)return null;
  if(s.food+(s.cargo?.food||0)+s.loose.reduce((n,p)=>n+p.food,0)+s.ledger.foodEaten!==6+s.ledger.foodHarvested)return null;
  if(!s.explored||!s.known||!Array.isArray(s.history)||!['walking','swimming','distance'].every(k=>Number.isFinite(s[k])&&s[k]>=0))return null;
  if(s.construction!==undefined&&s.construction!==1)return null;
  if(s.construction){
   if(!integer(s.mud)||!integer(s.damMud)||!integer(s.familyFrame,2)||s.familyFrame<s.dam||s.familyFrame>s.dam+1||!integer(s.ledger.mudGathered)||!integer(s.ledger.mudUsed))return null;
   if(!MUD_BANKS.every(p=>integer(s.mudBanks?.[p.id],p.stock))||s.ledger.mudGathered+MUD_BANKS.reduce((n,p)=>n+s.mudBanks[p.id],0)!==52)return null;
   if(s.placedDam&&!s.placedDam.sections.every(validMaterialSection))return null;
    if(s.mud+s.damMud+(s.cargo?.mud||0)+s.loose.reduce((n,p)=>n+(p.mud||0),0)+(s.placedDam?.sections.reduce((n,p)=>n+p.mud,0)||0)+siteDeposits(s,'mud')+s.ledger.mudUsed!==s.ledger.mudGathered)return null;
   }else if((s.cargo?.mud||0)||s.loose.some(p=>p.mud)||s.placedDam?.sections.some(p=>p.mud)||siteDeposits(s,'mud'))return null;
   if(s.founding!==undefined&&!validFounding(s.founding,s))return null;
   if(s.journey!==undefined&&!validJourney(s.journey,s))return null;
   if(s.story===undefined)s.story=initialStory({legacy:true});
   if(!validStory(s.story))return null;
   s.journey??=initialJourney(s);s.journey.firstNight??=null;s.journey.dryRun??=null;s.journey.holds??={};s.founding??=freshFounding();
   s.knowledge=cleanKnowledge(s.knowledge,s)||migrateKnowledge(s,knowledgePlaces(s));
  s.carrying=!!s.cargo;s.stored=s.wood;s.groveStock=s.patches.aspen.stock;return s;
  }catch{return null;}
 }
export function restoreHabitat(text,fresh){
 if(text===null||text===undefined)return {state:fresh(),status:'new',reason:null};
 let state=null;try{state=loadHabitat(text);}catch{}
 if(state)return {state,status:'restored',reason:null};
 let reason='Its records do not balance, so loading it could duplicate or lose supplies.';
 try{const saved=JSON.parse(text);if(!saved||typeof saved!=='object'||saved.version!==2)reason='It was saved by an earlier version of this playtest.';}catch{reason='It could not be read.';}
 return {state:fresh(),status:'rejected',reason};
}

