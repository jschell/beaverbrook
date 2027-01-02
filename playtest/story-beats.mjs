// Optional, bounded chapter state. Prose is deliberately never saved.
import {transitionFacts,familyOutlook} from './journey-rules.mjs';
export const STORY_IDS=['opening','firstFood','shallowReturn','routeImproved'];
export const STORY_INTENTS=['stay','food','water','later'];
export const initialStory=({legacy=false}={})=>({version:1,seen:legacy?[...STORY_IDS]:[],intent:null,tutorialComplete:legacy});
export function validStory(record){
 return !!record&&typeof record==='object'&&!Array.isArray(record)&&record.version===1&&Array.isArray(record.seen)&&record.seen.length<=STORY_IDS.length&&new Set(record.seen).size===record.seen.length&&record.seen.every(id=>STORY_IDS.includes(id))&&(record.intent===null||STORY_INTENTS.includes(record.intent))&&typeof record.tutorialComplete==='boolean'&&Object.keys(record).every(k=>['version','seen','intent','tutorialComplete'].includes(k));
}
export function setStoryIntent(record,intent){
 if(!validStory(record)||!(intent===null||STORY_INTENTS.includes(intent)))return null;
 return {...record,seen:[...record.seen],intent};
}
const beats={
 opening:{speaker:'Adult',text:'The creek falls soon. Can we still swim home?',cue:'home',fallback:'The creek falls soon. Can we still swim home?',priority:1},
 firstFood:{speaker:'Kit',text:'You found supper! Can I show you my swimming spot?',cue:'home',fallback:'You found supper!',priority:2},
 shallowReturn:{speaker:'Kit',text:'My paws touch bottom here.',cue:'home',fallback:'The way home is shallow.',priority:2},
 routeImproved:{speaker:'Adult',text:'Now I can swim home.',cue:'swim',fallback:'The way home is deep enough to swim.',priority:2}
};
export function storyBeat(id,{visibleMark=false}={}){
 const beat=beats[id];if(!beat)return null;
 return {id,...beat,text:id==='opening'&&visibleMark?'See that pale stripe? Water once reached this high.':beat.text};
}
// Safety notices have precedence; callers may display opening separately on a fresh start.
export function selectStoryBeat(before,after,action,options={}){
 if(before===after||after.shortage||familyOutlook(after).mood==='flooded')return null;
 const seen=new Set((before.story||initialStory({legacy:true})).seen),facts=transitionFacts(before,after,action);
 let id=null;
 if(facts.foodDelivered>0&&!seen.has('firstFood'))id='firstFood';
 else if(action==='rest'&&!familyOutlook(after).accessible&&!seen.has('shallowReturn'))id='shallowReturn';
 else if(action!=='rest'&&action!=='moveIn'&&!familyOutlook(before).accessible&&familyOutlook(after).accessible&&!seen.has('routeImproved'))id='routeImproved';
 return id?storyBeat(id,options):null;
}
export function markStorySeen(record,id){
 if(!validStory(record)||!STORY_IDS.includes(id))return null;
 return {...record,seen:record.seen.includes(id)?[...record.seen]:[...record.seen,id]};
}

// Completion is witnessed only by a rest after a real food delivery. Skip is explicit.
export function advanceStory(before,after,action){
 const record=before.story||initialStory({legacy:true});
 if(!validStory(record))return null;
 return {...record,seen:[...record.seen],tutorialComplete:record.tutorialComplete||!!(action==='rest'&&after.day===before.day+1&&(before.journey?.foodGiven||0)>0)};
}
export function skipFirstTrip(record){return validStory(record)?{...record,seen:[...record.seen],tutorialComplete:true}:null;}
