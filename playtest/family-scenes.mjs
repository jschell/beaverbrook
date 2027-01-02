// Authored family reactions to state changes. Not family AI, autonomy or workers: a fixed table of
// transitions, each with an icon, a short text and a motion cue. A scene never replaces the safety
// and food indicators; it only comments on a change the rules already recorded.
import {familyOutlook,transitionFacts} from './journey-rules.mjs';
import {floodStatus} from './flood-rules.mjs';
export const SCENE_SECONDS=12;
export const SCENES={
  relief:{icon:'✦',text:'Supper is back. The family eats, and the kit trots after you for a while.',motion:'follow'},
  wetChamber:{icon:'!',text:'Water reached the chamber. The family waits on the high bank until it falls.',motion:'highBank'},
  dryChamber:{icon:'✦',text:'The chamber is dry again. The family swims off the high bank.',motion:'swim'},
  newHome:{icon:'⌂',text:'The family explores the home it just moved to. The kit sniffs every corner.',motion:'explore'},
  shortage:{icon:'!!',text:'The family went hungry last night. They need food before the next rest.',motion:'wait'},
  worry:{icon:'!',text:'The food pile is low. The kit waits beside it. Bring supper home before you rest.',motion:'wait'},
  supper:{icon:'✦',text:'Food is home. The kit eats, then trots after you for a while.',motion:'follow'},
  wayHome:{icon:'✦',text:'The way home is deep enough to swim. The adult swims a happy loop.',motion:'swim'}
};
const storedFood=(before,after,action,facts)=>facts.foodDelivered>0;
// The first matching row wins, so the order is the priority: relief, the chamber, a move, hunger, supper, the way home.
export const SCENE_TABLE=[
  {id:'relief',when:(b,a,action,family,facts)=>storedFood(b,a,action,facts)&&!floodStatus(a).flooded&&family(b).mood==='hungry'&&family(a).mood!=='hungry'},
  {id:'wetChamber',when:(b,a,action,family,facts)=>facts.becameWet},
  {id:'dryChamber',when:(b,a,action,family,facts)=>facts.becameDry},
  {id:'newHome',when:(b,a,action,family,facts)=>facts.movedHome},
  {id:'shortage',when:(b,a,action,family,facts)=>facts.shortage},
  {id:'worry',when:(b,a)=>b.food>=2&&a.food<2},
  {id:'supper',when:(b,a,action,family,facts)=>storedFood(b,a,action,facts)&&!floodStatus(a).flooded},
  {id:'wayHome',when:(b,a,action,family)=>!family(b).accessible&&family(a).accessible}
];
export function familyScene(before,after,action){
 if(before===after)return null;
 const facts=transitionFacts(before,after,action);
 for(const row of SCENE_TABLE)if(row.when(before,after,action,familyOutlook,facts))return scene(row.id);
 return null;
}
export function scene(id){
 const s=SCENES[id];
 return s?{id,icon:s.icon,text:s.text,motion:s.motion,seconds:SCENE_SECONDS}:null;
}


// Optional dialogue uses the same scene presentation without overriding urgent scenes.
export function storyFamilyScene(beat){
 if(!beat)return null;
 return {id:beat.id,icon:'✦',speaker:beat.speaker,text:beat.speaker+': '+beat.text,motion:beat.cue==='swim'?'swim':'wait',seconds:SCENE_SECONDS};
}
