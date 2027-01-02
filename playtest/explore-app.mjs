import {lodgeSection} from './lodge-section.mjs';
import {MUD_BANKS,enableConstruction,sectionStep} from './construction-rules.mjs';
import {familyOutlook,familyActivity,journeyStatus,journeyHint,journeyFeedback,transitionFacts,firstTrip,intentGuidance} from './journey-rules.mjs';
import {damWorkSites,nextDamWork} from './dam-work.mjs';
import {createDamPlanner} from './dam-planner.mjs';
import {CRESTS} from './dam-placement.mjs';
import {solvedWaterChanges,crossingCandidates} from './dam-crossing-trial.mjs';
import {createExploreScene} from './explore-scene.mjs';
import {familyScene,storyFamilyScene} from './family-scenes.mjs';
import {isLive,knownWater,waterObservation,waterRecord,waterSeen,placeKnowledge,mapLegend,arrivalNotes} from './knowledge-rules.mjs';
import {STORY_INTENTS,setStoryIntent,storyBeat,markStorySeen,selectStoryBeat,skipFirstTrip} from './story-beats.mjs';
import {BOUNDS,CHANNELS,SITES,movementMode,groundHeight,waterDepth,activeHome} from './explore-rules.mjs';
import {siteStatus,siteCard,siteDecisionSummary} from './founding-rules.mjs';
import {flowName,regimeOfDay} from './flow-rules.mjs';
import {floodStatus,urgentWater} from './flood-rules.mjs';
import {freshHabitat,freshDamLab,habitatMove,habitatOptions,primaryHabitatAction,habitatAction,restoreHabitat,PATCHES,DAM,localPlace,homeStatus,channelStatus,DAY_WORK,knowledgePlaces} from './habitat-rules.mjs';

const el=id=>document.getElementById(id),lab=new URLSearchParams(location.search).get('mode')==='dam-lab',saveKey=lab?'beaverbrook-dam-lab-v1':'beaverbrook-creekside-habitat-v2';
const newRun=()=>lab?freshDamLab({construction:true}):freshHabitat({flexible:true,construction:true});
let state,storage=true,slotStatus='unread',rawSlot=null,restoreNote=null,temporary=false;
function readSlot(){
 try{
  rawSlot=localStorage.getItem(saveKey);
  const restored=restoreHabitat(rawSlot,newRun);state=restored.state;
  slotStatus=restored.status==='rejected'?'rejected':rawSlot===null?'empty':'restored';
  restoreNote=slotStatus==='rejected'?'Your saved creek could not be loaded. '+restored.reason+' Retry reading, download it, or choose Start fresh to replace it.':null;
  storage=true;
 }catch{state=newRun();slotStatus='unread';storage=false;restoreNote='The saved creek could not be read. Retry reading or play temporarily without saving.';}
}
function backupRaw(raw){
 if(raw===null)return true;
 try{const key=saveKey+'-rejected',existing=localStorage.getItem(key);if(existing!==null&&existing!==raw)return false;if(existing===null)localStorage.setItem(key,raw);return localStorage.getItem(key)===raw;}catch{return false;}
}
readSlot();
if(slotStatus==='rejected'&&backupRaw(rawSlot))restoreNote+=' A verified copy is kept on this device.';
state=enableConstruction(state);state.flexible=true;state.placedDam??=null;
let messageExpires=Infinity,pausedAt=0;
let selectedWork=null,workSites=[],markerButtons=new Map();
let planning=false,paused=true,mapOpen=false,yaw=0,distance=6.5,lastTime=0,lastSave=0,lastHud=0,mapDirty=true;
let stick={x:0,y:0},stickPointer=null,lookPointer=null,lookStart=null,lookDirection=0;
// An authored family scene comments on one rules change; it never replaces the indicators.
let activeScene=null,sceneUntil=0,guideTarget=null,guideKey=null,pinnedPlace=null,haulStart=null,lastTrip=null,changedWater=new Set();
// Use actual panel/control heights so browser chrome, wrapping and rotation do
// not put help underneath the touch controls. User disclosure choices survive resize.
const compactLayout=matchMedia('(max-width: 950px), (max-height: 720px)');
const panelChoices=new Map();
for(const id of ['home-panel','work-panel']){
 const panel=el(id);panel.open=!compactLayout.matches;
 panel.querySelector('summary').addEventListener('click',()=>panelChoices.set(id,!panel.open));
}
compactLayout.addEventListener('change',()=>{for(const id of ['home-panel','work-panel'])if(!panelChoices.has(id))el(id).open=!compactLayout.matches;});
function fitOverlay(){
 const play=el('play'),header=play.querySelector('header'),footer=play.querySelector('footer');
 const action=play.querySelector('.interactions'),stick=el('stick'),look=play.querySelector('.look-buttons');
 play.style.setProperty('--header-height',Math.ceil(header.getBoundingClientRect().height)+'px');
 play.style.setProperty('--footer-height',Math.ceil(footer.getBoundingClientRect().height)+'px');
 const bottom=Math.min(...[action,stick,look].map(e=>e.getBoundingClientRect().top));
 play.style.setProperty('--controls-clearance',Math.ceil(play.getBoundingClientRect().bottom-bottom+14)+'px');
}
const overlayResize=new ResizeObserver(fitOverlay);
for(const e of [el('play'),el('play').querySelector('header'),el('play').querySelector('footer'),el('play').querySelector('.interactions'),el('stick')])overlayResize.observe(e);
window.visualViewport?.addEventListener('resize',fitOverlay);
window.addEventListener('resize',fitOverlay);fitOverlay();
const keys=new Set(),scene=createExploreScene(el('view'));
el('renderer').textContent=scene.mode;
const planner=createDamPlanner({getState:()=>state,setState:next=>{const justPlaced=!state.placedDam&&next.placedDam;state=next;if(justPlaced)selectedWork=nextDamWork(state)?.id||null;mapDirty=true;persist();try{updateHud();}catch(error){showError(error);}},notify:message,onToggle:value=>{planning=value;stopInput();for(const child of el('play').children)if(!['dam-planner','menu'].includes(child.id))child.inert=value;if(!value)el('view').focus();}});
el('dam-button').onclick=()=>{if(!paused){toggleMap(false);planner.toggle();}};
function stopInput(){keys.clear();stick={x:0,y:0};stickPointer=null;lookPointer=null;lookDirection=0;el('stick-knob').style.transform='';}
// Only a changed state object is serialized: the rules clone state on every move and action, so
// identity marks dirt and the two-second tick no longer rewrites an unchanged creek.
let persistedState=null;
function persist(){if(temporary||slotStatus==='unread'||slotStatus==='rejected')return;if(state===persistedState)return;try{const serialized=JSON.stringify(state);localStorage.setItem(saveKey,serialized);rawSlot=serialized;slotStatus='restored';storage=true;persistedState=state;}catch{storage=false;}el('save-state').textContent=storage?'':'Progress is not saving in this browser.';}
function message(text,{persistent=false}={}){el('hint-panel').hidden=false;el('message').hidden=false;el('message').textContent=text;messageExpires=!persistent&&!lab&&state.journey.broughtHome?performance.now()+22000:Infinity;}
function setPause(value){
  if(value&&pendingAction)closeActionConfirmation();
  if(value&&!paused)pausedAt=performance.now();
  if(!value&&!el('restart-confirmation').hidden)return;
  if(!value&&(slotStatus==='unread'||slotStatus==='rejected')&&!temporary)return;
  if(!value&&paused){const held=performance.now()-pausedAt;if(Number.isFinite(messageExpires))messageExpires+=held;if(activeScene)sceneUntil+=held;}
  if(value&&planning)planner.toggle(false);paused=value;stopInput();for(const child of el('play').children)if(child.id!=='menu')child.inert=paused;el('menu').hidden=!paused;el('menu-title').textContent=lab?'Placement lab':journeyStatus(state).title;el('resume').textContent='Return to the creek';if(!paused)el('view').focus();else (el('resume').disabled?el('restart'):el('resume')).focus();persist();}
function toggleMap(value=!mapOpen){mapOpen=value;stopInput();el('map-panel').hidden=!value;el('map-button').setAttribute('aria-expanded',value);if(value)drawMap();else el('view').focus();}
function recenter(){yaw=-state.yaw;}
function faceWork(kind){const target=nextDamWork(state,kind);if(!target)return;selectedWork=target.id;yaw=Math.atan2(state.x-target.x,state.z-target.z);message(target.name+': '+target.detail);updateHud();}
el('face-family').onclick=()=>faceWork('family');el('face-new').onclick=()=>faceWork('new');
function updateWorkMarkers(){
 el('work-markers').hidden=paused||mapOpen||planning;
 const guide=guideTarget&&!paused&&!mapOpen&&!planning?scene.projectWorkSites([guideTarget],state)[0]:null;
 const marker=el('guide-marker');marker.hidden=!guide;if(guide){marker.textContent=guideTarget.name;marker.style.left=guide.screenX+'%';marker.style.top=guide.screenY+'%';}
 const projected=scene.projectWorkSites(workSites,state),ids=new Set(projected.map(p=>p.id));
 for(const [id,button]of markerButtons)if(!ids.has(id)){button.remove();markerButtons.delete(id);}
 const expanded=projected.find(p=>p.id===selectedWork)||projected.find(p=>p.local)||projected.filter(p=>p.needsWork).sort((a,b)=>a.distance-b.distance)[0];
 for(const site of projected){
  if(!site.needsWork&&site.id!==expanded?.id){markerButtons.get(site.id)?.remove();markerButtons.delete(site.id);continue;}let button=markerButtons.get(site.id);
  if(!button){button=document.createElement('button');button.dataset.siteId=site.id;button.onclick=()=>{const current=damWorkSites(state).find(p=>p.id===site.id);if(!current)return;selectedWork=site.id;if(current.action)interact(current.action);else{message(current.name+': '+current.detail);yaw=Math.atan2(state.x-current.x,state.z-current.z);updateHud();}};el('work-markers').append(button);markerButtons.set(site.id,button);}
  const full=site.id===expanded?.id;button.className='work-marker '+(full?'expanded ':'')+(site.phase==='complete'?'complete':site.phase==='build'||site.phase==='deliver'?'ready':'');
  button.textContent=full?site.name+' · '+site.prompt:site.index===undefined?'Family dam':String(site.index+1);
  button.setAttribute('aria-label',site.name+' — '+site.prompt);button.title=site.detail;button.style.left=site.screenX+'%';button.style.top=site.screenY+'%';
 }
}
function drawMap(){
  const canvas=el('map'),ctx=canvas.getContext('2d'),size=canvas.width,scale=size/(BOUNDS*2),water=knownWater(state);
  ctx.fillStyle='#253f39';ctx.fillRect(0,0,size,size);
  // Nearby ground shows the creek as it is now; remembered ground shows the water last seen there, hatched when it may have changed.
  for(const [cell,explored] of Object.entries(state.explored)){
   if(!explored)continue;
   const [x,z]=cell.split(',').map(Number),h=groundHeight(x+.5,z+.5,state),live=isLive(state,x+.5,z+.5),level=water.get(cell),rec=waterRecord(state,cell);
   const wet=level!==null&&level!==undefined&&level-h>.02,stale=!live&&!!rec&&waterSeen(state,rec).stale,px=(x+BOUNDS)*scale,pz=(z+BOUNDS)*scale;
   ctx.fillStyle=level===undefined?'#697b78':wet?(live?'#68a6af':'#446b70'):h>1.5?(live?'#86916c':'#53634e'):(live?'#b3bb8c':'#778465');
   ctx.fillRect(px,pz,scale+.2,scale+.2);
   if(level===undefined){ctx.strokeStyle='#a5b1ab';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px,pz+scale);ctx.lineTo(px+scale,pz);ctx.stroke();}
   if(changedWater.has(cell)){ctx.strokeStyle='#f0ce83';ctx.lineWidth=1;ctx.strokeRect(px+.5,pz+.5,scale-1,scale-1);}
   if(wet&&stale){ctx.strokeStyle='#d5e4de';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px+scale*.72,pz+scale*.12);ctx.lineTo(px+scale*.12,pz+scale*.72);ctx.stroke();}
  }
  function mark(point,color,label,dx=10,dy=-10){const x=(point.x+BOUNDS)*scale,z=(point.z+BOUNDS)*scale;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,z,5,0,Math.PI*2);ctx.fill();ctx.font='bold 18px system-ui';ctx.fillText(label,x+dx,z+dy);}
  function remembered(p,color,dx=10,dy=-10){
   const k=placeKnowledge(state,p),x=(p.x+BOUNDS)*scale,z=(p.z+BOUNDS)*scale;
   mark(p,color,p.name.replace('Bank ','').replace(' stand','')+(k.stale?' '+k.icon:''),dx,dy);
   ctx.font='12px system-ui';ctx.fillStyle=k.stale?'#ffe6a8':'#eef0e0';ctx.fillText(k.status+(k.stale&&k.status!==k.text?' · '+k.text:''),x+dx,z+dy+16);
  }
   const home=activeHome(state),places=knowledgePlaces(state).filter(p=>state.known[p.id]);
  mark(home,'#f4ddb1',home.id==='lodge'?'Lodge':'Home');for(const p of places)if(p.kind==='site'&&p.id!==home.id)remembered(p,'#e6d6a3');
  mark(DAM,'#d6b585','Family dam');
  if(state.placedDam)for(const p of state.placedDam.sections){ctx.strokeStyle=p.level?'#e6c191':'#d18970';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo((p.a.x+24)*scale,(p.a.z+24)*scale);ctx.lineTo((p.b.x+24)*scale,(p.b.z+24)*scale);ctx.stroke();}
  for(const p of places)if(p.kind!=='site'&&p.kind!=='channel')remembered(p,p.unit==='mud'?'#bd9474':'#e6d6a3');
  for(const p of places)if(p.kind==='channel')remembered(p,'#bde2e0',10,32);
  for(const point of state.loose)if(Math.hypot(point.x-state.x,point.z-state.z)<7)mark(point,'#d9b080','Branch');
  if(guideTarget)mark(guideTarget,'#ffe69c','Your cue',12,-20);
  const intentTarget=targetPoint(intentGuidance(state)?.target);if(state.journey.completedDay&&intentTarget&&(!guideTarget||guideTarget.id!==intentTarget.id))mark(intentTarget,'#e9c785','Plan',12,-28);
  updateMapPlaces(places,home);const pinned=mapPlaceList.find(p=>p.id===pinnedPlace);if(pinned)mark(pinned,'#fff1a7','Pinned',12,-30);
  mark(state,'#ffffff','You');
  ctx.strokeStyle='#fff';ctx.beginPath();const px=(state.x+BOUNDS)*scale,pz=(state.z+BOUNDS)*scale;ctx.moveTo(px,pz);ctx.lineTo(px+Math.sin(state.yaw)*12,pz-Math.cos(state.yaw)*12);ctx.stroke();
  el('map-legend').textContent=mapLegend(state)+(changedWater.size?' Gold edges show nearby water changed by the last water-changing work.':'');
  mapDirty=false;
 }
let mapPlaceList=[],mapPlaceSignature='';
function updateMapPlaces(places,home){
 mapPlaceList=[home,...places.filter(p=>p.id!==home.id),DAM];
 const signature=mapPlaceList.map(p=>p.id).join('|');
 if(signature!==mapPlaceSignature){
  mapPlaceSignature=signature;const select=el('map-place-list');select.replaceChildren();
  const empty=document.createElement('option');empty.value='';empty.textContent='Choose a known place';select.append(empty);
  for(const p of mapPlaceList){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  if(!mapPlaceList.some(p=>p.id===pinnedPlace))pinnedPlace=null;select.value=pinnedPlace||'';
 }
 const pinned=mapPlaceList.find(p=>p.id===pinnedPlace);
 el('map-pin-detail').textContent=pinned?(pinned.id===home.id?'Occupied home. Safety is current.':pinned.id===DAM.id?'Family dam. Visit to check its crossing.':pinned.name+': '+placeKnowledge(state,pinned).status+'. '+placeKnowledge(state,pinned).text+'.')+' A pin is not a tested route.':'Select a known place to pin it.';
 el('map-face-pin').disabled=!pinned;
}
el('map-place-list').onchange=()=>{pinnedPlace=mapPlaceList.some(p=>p.id===el('map-place-list').value)?el('map-place-list').value:null;drawMap();};
el('map-face-pin').onclick=()=>{const pinned=mapPlaceList.find(p=>p.id===pinnedPlace);if(!pinned)return;yaw=Math.atan2(state.x-pinned.x,state.z-pinned.z);toggleMap(false);message(pinned.name+' is ahead. Check the route as you travel.');};
function recordTrip(before,after,action){
 if(before===after)return;
 if(!before.cargo&&after.cargo)haulStart={distance:after.distance,swimming:after.swimming,source:localPlace(before)?.type==='patch'?localPlace(before).point.id:null};
 if(before.cargo&&!after.cargo){
  if(haulStart&&(action==='store'||action==='siteDeposit'&&activeHome(after).id===localPlace(before)?.point.id)){
   const distance=after.distance-haulStart.distance,swim=after.swimming-haulStart.swimming;
   if(distance>.1){lastTrip={distance,swim,source:haulStart.source,home:action==='store'?'lodge':activeHome(after).id};haulStart=null;return lastTrip;}
  }
  haulStart=null;
 }
}
function packFeedback(before,after,action){
 if(before===after)return '';
 if(before.day!==after.day){changedWater.clear();return '';}
 if(!['pack','build','customPack','customBuild','lower','customLower','customRemove','dig','entrance','siteDig'].includes(action))return '';
 changedWater=new Set(solvedWaterChanges(before,after).filter(p=>{const [x,z]=p.cell.split(',').map(Number);return isLive(after,x+.5,z+.5);}).map(p=>p.cell));
 return changedWater.size?' Water changed nearby. Open the map to see gold edges.':'';
}
let actionSignature='',lodgeSignature='',supplyNoted=false,noteHeld=0,renderedPrimary=null;
function targetPoint(target){
 if(!target)return null;
 if(target.type==='home')return activeHome(state);
 if(target.type==='site')return state.known[target.id]?SITES.find(p=>p.id===target.id):null;
 return state.known[target.id]?PATCHES.find(p=>p.id===target.id):null;
}
function currentGuide(){
 if(lab||urgentWater(state)||state.food<2)return null;
 const trip=firstTrip(state,PATCHES);
 if(trip&&!state.journey.completedDay)return {...trip,key:trip.step+':'+(trip.target?.id||'')};
 const intent=state.journey.completedDay?intentGuidance(state):null;
 return intent?{...intent,text:intent.hint,key:'intent:'+intent.intent+':'+(intent.target?.id||'')}:null;
}
function clearGuide(){guideKey=null;guideTarget=null;el('guide-marker').hidden=true;mapDirty=true;}
function showGuide(){
 const guidance=currentGuide();if(!guidance)return;
 const point=targetPoint(guidance.target);
 clearGuide();message(guidance.text,{persistent:true});
 if(point){guideTarget=point;guideKey=guidance.key;yaw=Math.atan2(state.x-point.x,state.z-point.z);el('view').focus();}
 updateHud();
}
function updateOptionalGuidance(){
 const guide=currentGuide(),point=targetPoint(guide?.target);
 if(guideKey&&(!guide||guide.key!==guideKey||!point||Math.hypot(state.x-point.x,state.z-point.z)<2.3))clearGuide();
 el('show-guide').hidden=!point;el('skip-trip').hidden=lab||!!state.story?.tutorialComplete||!!state.journey.completedDay;
 const choices=!lab&&!!state.journey.completedDay;
 el('home-choice').hidden=!choices;
 const intent=state.story?.intent;
 el('intent-note').textContent=choices?(intentGuidance(state)?.hint||'Choose a home direction when you are ready.'):'';
 for(const id of STORY_INTENTS)for(const prefix of ['intent-','moment-'])el(prefix+id).setAttribute('aria-pressed',String(intent===id));
}
function chooseIntent(intent){
 if(lab||paused||pendingAction||!state.journey.completedDay)return;
 const story=setStoryIntent(state.story,intent);if(!story)return;
 state={...state,story};clearGuide();persist();el('moment-choices').hidden=true;el('chapter-moment').hidden=true;
 message(journeyHint(state),{persistent:true});updateHud();el('view').focus();
}
function displayScene(found){
 if(!found)return;
 activeScene=found;sceneUntil=performance.now()+found.seconds*1000;el('family-scene').textContent=found.icon+' '+found.text;el('family-scene').dataset.scene=found.id;el('family-scene').hidden=false;
}
function presentStory(beat){
 const story=markStorySeen(state.story,beat.id);if(!story)return;
 displayScene(storyFamilyScene(beat));state={...state,story};persist();
}
function openingBeat(){
 if(!paused&&!lab&&state.day===1&&!state.history.length&&!state.story.seen.includes('opening')&&!urgentWater(state)&&state.food>=2)presentStory(storyBeat('opening'));
}
function showFirstDry(before){
 const home=activeHome(before),how=home.id==='bend'&&before.founding.sites.bend.dug?'The dug doorway let the family swim home.':home.id==='lodge'&&before.entrance?'The deeper doorway let the family swim home.':'The family swam home through low water.';
 celebrate('A home through low water',how+' Food is left for tomorrow. Adult: Where should we spend the next dry spell?');
 el('moment-choices').hidden=false;
}
function updateHud(){
  const mode=movementMode(state.x,state.z,state),home=homeStatus(state),place=localPlace(state),family=familyOutlook(state),chapter=journeyStatus(state);
  // The pulse telegraph must survive a collapsed home panel, so the goal line carries a short urgent clause.
  const urgent=urgentWater(state),goal=chapter.goal+(urgent?' · '+urgent:'');
  el('immediate-safety').textContent=urgent||'';el('immediate-safety').hidden=!urgent;
  el('chapter-title').textContent=chapter.title;el('goal-line').textContent=goal;el('chapter-goal').textContent=goal;el('forecast').textContent=chapter.forecast;el('family-state').textContent=family.text+' '+home.foodNights+(home.foodNights===1?' supper stored.':' suppers stored.');el('family-state').dataset.mood=family.mood;
  el('family-activity').textContent=familyActivity(state);
  const sectionKey=JSON.stringify([state.entrance,state.day,state.dam,state.placedDam,state.channels,state.founding?.home]);if(sectionKey!==lodgeSignature){lodgeSignature=sectionKey;const section=lodgeSection(state);el('lodge-section').innerHTML=section.svg;el('lodge-access').textContent=section.text;}
  el('energy').value=DAY_WORK-state.effort;el('energy').setAttribute('aria-valuetext',(DAY_WORK-state.effort)+' of '+DAY_WORK+' energy remaining');
  el('mode').textContent=mode[0].toUpperCase()+mode.slice(1);
  el('load').textContent=state.cargo?[state.cargo.wood?state.cargo.wood+' wood':'',state.cargo.mud?state.cargo.mud+' mud':'',state.cargo.food?state.cargo.food+' food':''].filter(Boolean).join(' + ')+' in tow':'Free paws';
   const flood=floodStatus(state);
   el('stock').textContent=`Day ${state.day} · ${flowName(state.day)}`;
   el('last-trip').hidden=!lastTrip;el('last-trip').textContent=lastTrip?'Last carried trip to '+(lastTrip.home==='lodge'?'the lodge':lastTrip.home)+': '+lastTrip.distance.toFixed(1)+' units. '+lastTrip.swim.toFixed(1)+' were swimming.':'';
  el('colony').textContent=`Shared food: ${home.sharedFood} (${home.foodNights} nights) · Home: ${home.name}, ${home.localWood} wood + ${home.localMud} mud`+(home.id==='lodge'?'':` · Old lodge: ${home.lodgeWood} wood + ${home.lodgeMud} mud`)+` · Dam: ${state.damWood} wood + ${state.damMud} mud delivered`;
   el('home-state').textContent=flood.flooded?'Chamber wet · family on the high bank · today costs 2 effort':flood.regime==='flood'?'High water · the chamber stays dry':home.protected?'Way home is deep enough to swim':'Shallow way home · costs 2 effort after rest';
  if(flood.flooded&&!supplyNoted){el('supply-notes').open=true;supplyNoted=true;}
  if(!flood.flooded)supplyNoted=false;
 workSites=damWorkSites(state);const workHere=workSites.find(p=>p.local),target=workSites.find(p=>p.id===selectedWork);
 el('play').classList.toggle('has-work-goal',!!target);el('face-new').hidden=!state.placedDam;el('face-new').textContent=workSites.some(p=>p.id!=='family'&&p.needsWork)?'Find next section':'Inspect new dam';el('work-direction').hidden=!target;el('work-direction').textContent=target?target.name+' · '+Math.ceil(target.distance)+' units away · '+target.prompt:'';
 el('work-help').hidden=!workHere;el('work-help').textContent=workHere?workHere.prompt+' — '+workHere.detail:'';
 updateOptionalGuidance();
 const options=habitatOptions(state),primary=primaryHabitatAction(state);renderedPrimary=primary;
 el('interact').disabled=!primary||paused||mapOpen||planning;el('interact').textContent=primary?primary.label+(primary.effort?' · '+primary.effort+' effort':'')+(primary.timeAdvance!=='none'?' · '+primary.timeAdvance:'')+(primary.cargoOutcome==='Cargo remains unchanged.'?'':' · '+primary.cargoOutcome)+' · E':workHere?.needsWork?workHere.prompt:options.length?'Choose nearby work':'Explore the creek';
 el('drop').hidden=!state.cargo;const drop=options.find(a=>a.id==='drop');el('drop').title=drop?.reason||'';el('drop').textContent=drop&&!drop.enabled?'Cannot set down · X':'Set down · X';
 const signature=JSON.stringify([place?.point.id,options]);
 if(signature!==actionSignature){
  actionSignature=signature;el('local-actions').replaceChildren();
  for(const a of options.filter(a=>a.id!=='drop')){
   const button=document.createElement('button');button.textContent=a.label+(a.cost?` · ${a.cost} effort`:'');button.disabled=!a.enabled;button.title=a.reason;
   button.onclick=()=>interact(a.id,a);el('local-actions').append(button);
  }
 }
 el('nearby').hidden=!place&&!options.some(a=>a.id==='pickup')||mapOpen;
 el('place-name').textContent=place?.point.name||'Supplies on the bank';
 let detail='';
  if(place?.type==='mud')detail=state.mudBanks[place.point.id]+' sealing mud available. Gather a load, haul it to a framework and pack it. This deposit can run out.';
 if(place?.type==='patch'){const p=place.point;detail=`${state.patches[p.id].stock}/${p.max} growth · ${p.description}${waterDepth(p.x,p.z,state)>.25?' Roots submerged: regrowth pauses.':''}`;}
  if(place?.type==='lodge')detail=home.id==='lodge'?'Store mixed loads, or carry stored wood onward. Rest to advance growth and weather. Rest consumes 2 food. A shortage uses 4 effort tomorrow.':'The lodge keeps stored materials. Food joins the shared supply. Return to the occupied home to rest.';
 if(place?.type==='dam')detail=`${['Leaky established dam','Sealed low dam','Raised dam'][state.dam]}. Retaining water can turn shallow cuts into swimming routes. Opening a notch returns no wood.`;
 if(place?.type==='customDam'){const section=state.placedDam.sections[place.index],step=state.construction?sectionStep(section):null;detail=step&&step.natural?'The natural bank already contains water to this target; no construction is needed here.':`Packed crest: ${section.level?CRESTS[section.level].toFixed(2):'open gap'} · frame ${section.frame?CRESTS[section.frame].toFixed(2):'stakes'}${step?` · next ${step.packing?step.mud+' mud to pack':step.wood+' wood for framework'}`:''} · target ${CRESTS[section.target].toFixed(2)} · ${section.wood} wood delivered here. Plan dam opens heights and extension controls. Work affects only this nearby section.`;}
 if(place?.type==='channel'){const c=channelStatus(state,place.point.id);detail=`Depth ${c.depth.toFixed(2)} · ${c.swimmable?'swimmable with a load':'too shallow for swimming'}. Digging changes this route; dry flow can expose a shallow cut.`;}
 let story='';
 if(place?.type==='mud')story='Soft sealing material is exposed here. Mud packs the gaps in a wooden framework; it does not replace structural wood.';
 if(place?.type==='patch'){const p=place.point;story=state.patches[p.id].stock===0?'Only cut stems remain here. Leave time for new growth, or try another stand.':p.description;}
  if(place?.type==='lodge')story=home.id==='lodge'?'This bank lodge has a chamber and a passage to the creek. Open the lodge view in Home and creek. Rest here when you are ready for tomorrow.':'This is the old lodge. You can still store food and materials here. The family rests at the occupied home.';
 if(place?.type==='dam')story=state.dam===0?'Water slips through the gaps. Holding more water could help the lodge and your hauling routes.':'The pond reaches farther along the banks. Consider what a higher or lower pond would change.';
   if(place?.type==='site'){const site=siteStatus(state,place.site.id,DAY_WORK);detail=`Entrance depth ${site.depth.toFixed(2)}, ${site.protected?'deep enough to swim now':'too shallow to swim'}. ${site.stage===0?'Framework needs 4 wood delivered here.':site.stage===1?'Packing needs 2 mud delivered here.':'The shelter is finished.'}${site.stage===2?` The chamber floor is ${Math.abs(site.chamber.clearance).toFixed(2)} ${site.chamber.clearance<0?'below':'above'} the water. ${site.chamber.safe?'It stays dry through high water.':'High water on day '+(state.day+floodStatus(state).peakIn)+' would reach it.'}`:''} ${site.move||''}`;story=site.dig?(site.dug?'The entrance is open to deep water. Build a shelter here; then the family can move in.':'A low bank at a bend of the creek. Digging here opens a deeper entrance without a dam.'):'A meadow bank beside the creek. Without a dam its entrance stays too shallow; with one, this is a home near the alder.';}
 if(place?.type==='customDam'){const gaps=crossingCandidates(state.placedDam.sections).filter(p=>p.kind==='gap'&&(!state.construction||!sectionStep(state.placedDam.sections[p.index]).natural));story='Wood builds the framework; mud packs it. Only a packed crest holds the target water. '+(gaps.length?'Unpacked sections: '+gaps.length+'. Check the banks and gaps as you travel.':'Check the banks or open a notch. Crossings are not guaranteed.');}
 if(place?.type==='channel')story=channelStatus(state,place.point.id).swimmable?'This cut now floats a load. Try it on your next supply trip.':state.channels[place.point.id]?'The cut is too shallow to float a load now. You could deepen it or retain more water.':'A low strip leads toward useful growth. Digging here could bring water closer to it.';
 el('place-story').textContent=story;
 if(place?.type==='site'){const summary=siteDecisionSummary(state,place.site.id,DAY_WORK);el('place-story').textContent=summary.join(' ');el('site-evidence').hidden=false;el('site-evidence-body').textContent=siteCard(state,place.site.id,DAY_WORK).join(' ');}else el('site-evidence').hidden=true;
 const reason=options.filter(a=>!a.enabled&&a.reason).map(a=>a.reason);el('place-detail').textContent=detail+(reason.length?' '+[...new Set(reason)].join(' '):'');
 if(mapOpen&&mapDirty)drawMap();
}
function celebrate(title,detail){el('moment-choices').hidden=true;el('chapter-moment').hidden=false;el('moment-title').textContent=title;el('moment-detail').textContent=detail;}
let pendingAction=null, actionFocus=null;
function closeActionConfirmation(){
 pendingAction=null;el('action-confirmation').hidden=true;for(const child of el('play').children)if(child.id!=='menu')child.inert=false;stopInput();(actionFocus||el('view')).focus();actionFocus=null;
}
function interact(action,shown=null,confirmed=false){
 if(paused||mapOpen||planning||pendingAction&&!confirmed)return;
 const descriptor=shown||(action==='interact'?renderedPrimary:habitatOptions(state).find(a=>a.id===action));
 if(!descriptor)return;
 if(!descriptor.enabled){message(descriptor.reason);return;}
 action=descriptor.id;
 if(descriptor.requiresConfirmation&&!confirmed){
  pendingAction=descriptor;actionFocus=document.activeElement;stopInput();for(const child of el('play').children)if(child.id!=='action-confirmation')child.inert=true;
  el('action-confirm-title').textContent=descriptor.label;el('action-confirm-detail').textContent=descriptor.effort+' effort · '+(descriptor.timeAdvance==='none'?'No day change':descriptor.timeAdvance)+' · '+descriptor.cargoOutcome;el('action-confirmation').hidden=false;el('action-cancel').focus();return;
 }
 const before=state;let result;try{result=habitatAction(state,action,descriptor);}catch(error){stopInput();setPause(true);showError(error,'simulation');return;}state=result.state;mapDirty=true;persist();
 try{const trip=recordTrip(before,state,action);const waterNote=packFeedback(before,state,action);const feedback=state===before?null:journeyFeedback(before,state,action);message([result.message,feedback,waterNote].filter(Boolean).join(' '));
 const facts=transitionFacts(before,state,action);
 const finishedShelter=!lab&&facts.finishedShelter;
 const movedIn=!lab&&facts.movedHome&&state.founding?.home;
  if(movedIn)celebrate('A new home','The family moved into the '+ (state.founding.home==='meadow'?'meadow bank':'deep bend')+' shelter. Building materials stay where you stored them. Food is shared. Rest here when you are ready for tomorrow.');
   else if(finishedShelter)celebrate('A shelter is finished','Packing is done. The family can move in soon. The way in must be deep enough to swim.');
   else if(!lab&&facts.dryThroughHighWater)celebrate('Dry through high water','The water fell. The chamber stayed dry. The family is settled in their own home.');
   else if(!lab&&facts.firstHold)celebrate('A home through the dry spell','Three low-water nights, fed, with a swimmable way home. This home holds through a dry spell. The next one can be held the same way.');
 else if(!lab&&facts.firstDry)showFirstDry(before);
 else if(!lab&&facts.firstNight)celebrate('A good first night','The family swam home and ate well. Food is left for tomorrow. Low water is still coming. Keep bringing food, or make the way home deeper.');
     const found=lab?null:familyScene(before,state,action),beat=lab?null:selectStoryBeat(before,state,action,{nearbySupper:trip?.home==='meadow'&&PATCHES.some(p=>p.id===trip.source&&Math.hypot(p.x-activeHome(state).x,p.z-activeHome(state).z)<=5.5&&state.patches[p.id].stock>0),continuousSwim:trip?.home==='bend'&&trip.distance>1&&trip.distance-trip.swim<.02});
     if(beat&&(!found||['supper','wayHome'].includes(found.id))&&!urgentWater(state)&&state.food>=2)presentStory(beat);else displayScene(found);
  updateHud();}catch(error){showError(error);}
}
el('action-cancel').onclick=closeActionConfirmation;
el('action-confirm').onclick=()=>{const action=pendingAction;if(!action)return;closeActionConfirmation();interact(action.id,action,true);el('view').focus();};
el('nudge').onclick=()=>message(currentGuide()?.text||journeyHint(state),{persistent:true});
el('show-guide').onclick=showGuide;
el('skip-trip').onclick=()=>{const story=skipFirstTrip(state.story);if(!story)return;state={...state,story};clearGuide();persist();message(journeyHint(state));updateHud();};
for(const id of STORY_INTENTS){el('intent-'+id).onclick=()=>chooseIntent(id);el('moment-'+id).onclick=()=>chooseIntent(id);}
el('hint-close').onclick=()=>{clearGuide();el('hint-panel').hidden=true;el('nudge').focus();};
el('face-home').onclick=()=>{const home=activeHome(state);yaw=Math.atan2(state.x-home.x,state.z-home.z);message('The family home is ahead. Approach it to leave supplies or rest.');};
el('moment-close').onclick=()=>{el('moment-choices').hidden=true;el('chapter-moment').hidden=true;el('view').focus();};
el('resume').onclick=()=>{setPause(false);openingBeat();};
function refreshRestore(){
 const locked=slotStatus==='unread'||slotStatus==='rejected';
 el('resume').disabled=locked&&!temporary;el('restore-note').hidden=!restoreNote;el('restore-note').textContent=restoreNote||'';
 el('retry-save').hidden=!locked;el('temporary').hidden=!locked;
 el('save-state').textContent=temporary?'Temporary session — progress is not saving.':locked?'Progress is not saving in this browser.':'';
}
el('retry-save').onclick=()=>{readSlot();haulStart=null;lastTrip=null;changedWater.clear();clearGuide();temporary=false;state=enableConstruction(state);state.flexible=true;state.placedDam??=null;refreshRestore();if(slotStatus==='restored'||slotStatus==='empty'){persistedState=state;try{updateHud();}catch(error){showError(error);}el('resume').focus();}else el('retry-save').focus();};
el('temporary').onclick=()=>{temporary=true;refreshRestore();setPause(false);};
el('restart').onclick=()=>{
 el('restart-confirmation').hidden=false;el('restart-cancel').focus();
 const download=el('save-download');download.hidden=rawSlot===null;
 if(rawSlot!==null&&typeof Blob!=='undefined'&&typeof URL.createObjectURL==='function')download.href=URL.createObjectURL(new Blob([rawSlot],{type:'application/json'}));
 el('backup-note').textContent=rawSlot===null?'No readable save is available to copy.':backupRaw(rawSlot)?'A verified local copy is available.':'A separate local backup could not be made. Download the current save before replacing it.';
};
el('restart-cancel').onclick=()=>{el('restart-confirmation').hidden=true;el('restart').focus();};
el('restart-confirm').onclick=()=>{
 // Never replace a slot that could not be read, or one changed by another tab.
 try{if(slotStatus==='unread'||localStorage.getItem(saveKey)!==rawSlot){restoreNote='The saved creek could not be verified. Retry reading before replacing it.';refreshRestore();return;}}catch{slotStatus='unread';restoreNote='The saved creek could not be read. Retry before replacing it.';refreshRestore();return;}
 slotStatus='empty';temporary=false;rawSlot=null;restoreNote=null;el('restart-confirmation').hidden=true;refreshRestore();state=newRun();clearGuide();pinnedPlace=null;mapPlaceSignature='';haulStart=null;lastTrip=null;changedWater.clear();el('chapter-moment').hidden=true;activeScene=null;el('family-scene').hidden=true;selectedWork=null;yaw=0;distance=6.5;toggleMap(false);setPause(false);openingBeat();mapDirty=true;message(lab?'Pick up the timber beside you, or open Plan dam to experiment.':journeyHint(state));try{updateHud();}catch(error){showError(error);}
};
el('pause-button').onclick=()=>setPause(!paused);
el('map-button').onclick=()=>{if(!paused)toggleMap();};el('close-map').onclick=()=>toggleMap(false);
el('center-button').onclick=recenter;
el('interact').onclick=()=>interact('interact');el('drop').onclick=()=>interact('drop');
window.addEventListener('keydown',event=>{
 const key=event.key.toLowerCase();
 if(event.repeat){if(['enter',' ','escape','e','x'].includes(key))event.preventDefault();return;}
 if(pendingAction){if(key==='escape'){event.preventDefault();closeActionConfirmation();}else if(key==='tab'){event.preventDefault();(document.activeElement===el('action-cancel')?el('action-confirm'):el('action-cancel')).focus();}return;}
 if(key==='tab'&&paused){
  const controls=[...el('menu').querySelectorAll('button,a,summary')].filter(control=>!control.disabled&&!control.hidden&&!control.closest('[hidden]')),first=controls[0],last=controls.at(-1);
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  return;
 }
 if(event.target.closest('input,select,textarea'))return;
 if([' ','enter'].includes(key)&&event.target.closest('button,summary'))return;
 if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(key))event.preventDefault();
 if(event.repeat)return;
 if(key==='escape'){if(!el('restart-confirmation').hidden){el('restart-cancel').onclick();return;}if(planning){planner.toggle(false);return;}if(mapOpen)toggleMap(false);else setPause(!paused);return;}
 if(key==='b'&&!paused){toggleMap(false);planner.toggle();return;}
 if(key==='m'&&!paused&&!planning){toggleMap();return;}
 if(key==='c'){recenter();return;}
 if(paused||mapOpen||planning||pendingAction)return;
 if(key==='e'){interact('interact');return;}
 if(key==='x'){interact('drop');return;}
 keys.add(key);
});
window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));
window.addEventListener('blur',()=>{if(!paused)setPause(true);else stopInput();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){setPause(true);persist();}});
const view=el('view');
view.addEventListener('contextmenu',event=>event.preventDefault());
view.addEventListener('pointerdown',event=>{
 if(paused||mapOpen||planning||pendingAction||lookPointer!==null)return;
 lookPointer=event.pointerId;lookStart={x:event.clientX,y:event.clientY};view.setPointerCapture(event.pointerId);
});
view.addEventListener('pointermove',event=>{
 if(event.pointerId!==lookPointer||!lookStart)return;
 yaw-=(event.clientX-lookStart.x)*.006;lookStart={x:event.clientX,y:event.clientY};
});
function releaseLook(event){if(event.pointerId===lookPointer){lookPointer=null;lookStart=null;}}
for(const name of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(name,releaseLook);
view.addEventListener('wheel',event=>{if(paused||mapOpen||planning||pendingAction)return;event.preventDefault();distance=Math.max(4.5,Math.min(9,distance+event.deltaY*.007));},{passive:false});
const joystick=el('stick');
function moveStick(event){
 const bounds=joystick.getBoundingClientRect(),x=(event.clientX-bounds.left-bounds.width/2)/35,y=(bounds.top+bounds.height/2-event.clientY)/35,length=Math.max(1,Math.hypot(x,y));
 stick={x:x/length,y:y/length};el('stick-knob').style.transform='translate('+stick.x*29+'px,'+(-stick.y*29)+'px)';
}
joystick.addEventListener('pointerdown',event=>{if(paused||mapOpen||planning||pendingAction||stickPointer!==null)return;event.preventDefault();stickPointer=event.pointerId;joystick.setPointerCapture(event.pointerId);moveStick(event);});
joystick.addEventListener('pointermove',event=>{if(event.pointerId===stickPointer)moveStick(event);});
function releaseStick(event){if(event.pointerId===stickPointer){stickPointer=null;stick={x:0,y:0};el('stick-knob').style.transform='';}}
for(const name of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(name,releaseStick);
for(const [id,turn] of [['look-left',1],['look-right',-1]]){
 const button=el(id);button.addEventListener('pointerdown',event=>{if(paused||mapOpen||planning||pendingAction)return;lookDirection=turn;button.setPointerCapture(event.pointerId);});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>lookDirection=0);
 button.onclick=()=>{if(!paused&&!mapOpen&&!planning&&!pendingAction)yaw+=turn*.2;};
}
function drawFrame(time){
  const dt=Math.min(.4,Math.max(0,(time-lastTime)/1000));lastTime=time;
  let moving=false;
 if(!paused&&!mapOpen&&!planning&&!pendingAction){
  yaw+=lookDirection*dt*1.7;
  const x=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+stick.x;
  const forward=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0)+stick.y;
  if(Math.hypot(x,forward)>.08){
   const old=state,oldMode=movementMode(old.x,old.z,old);
   const steps=Math.max(1,Math.ceil(dt/.05));
   try{let next=state;for(let step=0;step<steps;step++)next=habitatMove(next,{x:x*Math.cos(yaw)-forward*Math.sin(yaw),z:-x*Math.sin(yaw)-forward*Math.cos(yaw)},dt/steps);state=next;}catch(error){state=old;stopInput();setPause(true);showError(error,'simulation');return;}
   moving=Math.hypot(state.x-old.x,state.z-old.z)>.001;mapDirty=true;
     const found=[...PATCHES,...CHANNELS,...MUD_BANKS].find(p=>!old.known[p.id]&&state.known[p.id]),enteredPool=oldMode!=='swimming'&&movementMode(state.x,state.z,state)==='swimming'&&!state.known.swimming;
     const note=arrivalNotes(old,state,knowledgePlaces(state));
     const canNotice=!urgentWater(state)&&state.food>=2&&!state.cargo?.food&&!guideTarget;
     if(note&&canNotice){noteHeld=time;message(note);}
     else if(found&&canNotice&&time-noteHeld>4000)message(found.name+' is nearby. Approach to inspect its possibilities.');
     else if(enteredPool&&canNotice){state.known.swimming=true;message('You are swimming. Hauling is faster here than over land.');}
  }
 }
  // Pausing freezes timed text: nothing expires while the menu is open, and resuming shifts the
  // deadlines by the paused duration so the remaining life is preserved.
  if(!paused){
   if(!lab&&state.journey.broughtHome&&time>messageExpires)el('hint-panel').hidden=true;
   if(activeScene&&performance.now()>sceneUntil){activeScene=null;el('family-scene').hidden=true;}
  }
  if(time-lastSave>2000){persist();lastSave=time;}
  scene.update(state,{yaw,distance,moving,active:!paused&&!mapOpen&&!planning&&!pendingAction,previewState:planner.previewState,scene:activeScene},time);updateWorkMarkers();
  if(time-lastHud>160){updateHud();lastHud=time;}
 }
// One thrown exception must never freeze the creek: the loop re-registers itself outside the
// guarded body, and a visible line reports the fault so a device can diagnose itself.
let drawingFaultSince=null,lastError='';
function frame(time){
 try{drawFrame(time);drawingFaultSince=null;if(lastError.startsWith('drawing:')){lastError='';el('error-state').hidden=true;}}
 catch(error){
  showError(error,'drawing');drawingFaultSince??=time;
  if(time-drawingFaultSince>=3000&&!paused){persist();setPause(true);}
 }finally{requestAnimationFrame(frame);}
}
function showError(error,kind='drawing'){
 const detail=String(error&&error.message||error),signature=kind+':'+detail;
 if(signature!==lastError)console.error(error);lastError=signature;
 const line=el('error-state');
 line.textContent=kind==='simulation'?'Movement stopped. Your last coherent creek is saved if storage is available. Pause or reload.':'Something stopped drawing. Pause or reload if the view does not recover.';
 line.title=detail;line.hidden=false;
}
if(state.cargo)message(state.cargo.mud?'Your sealing mud is still in tow. Deliver it at a framework and pack it, or store it at home.':'Your load is still in tow. Deliver wood at the dam or bring supplies home.');
else message(lab?'Pick up the timber beside you, or open Plan dam to experiment.':currentGuide()?.text||journeyHint(state));
if(lab){el('lab-link').href='explore.html';el('lab-link').textContent='Return to the living creek sandbox';el('menu-note').textContent='Placement lab: the terrain is surveyed and 48 wood and 12 sealing mud are in piles beside you. Open Plan dam, choose two bank endpoints and a target crest. Then place stakes. Deliver wood and build the framework. Then deliver mud and pack it. Deep sections need more material. Compare the completed preview with gaps, notches and different heights.';}
refreshRestore();
setPause(true);try{updateHud();}catch(error){showError(error);}requestAnimationFrame(frame);

