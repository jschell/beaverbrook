import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatAction,PATCHES} from '../playtest/habitat-rules.mjs';
import {LODGE} from '../playtest/explore-rules.mjs';
import {firstTrip,intentGuidance} from '../playtest/journey-rules.mjs';
import {initialStory,validStory,setStoryIntent,markStorySeen,selectStoryBeat,storyBeat} from '../playtest/story-beats.mjs';
import {storyFamilyScene} from '../playtest/family-scenes.mjs';
const at=(s,p)=>({...s,x:p.x,z:p===LODGE?4.4:p.z});
const act=(s,id)=>{const r=habitatAction(s,id);assert.notEqual(r.state,s,r.message);return r.state;};
test('trip tracks food delivery rather than wood or first night',()=>{
 let s=freshHabitat({flexible:true});
 assert.equal(firstTrip(s,PATCHES).step,'gather');
 s=act(at(s,PATCHES[0]),'browse');assert.equal(firstTrip(s,PATCHES).step,'home');
 s=act(s,'drop');assert.notEqual(firstTrip(s,PATCHES).step,'home');
 s=act(s,'pickup');s=act(at(s,LODGE),'store');assert.equal(firstTrip(s,PATCHES).step,'rest');
 assert.match(firstTrip(s,PATCHES).text,/2 food/);
});
test('trip uses known observations and never reveals hidden stock',()=>{
 const s=freshHabitat({flexible:true});s.patches.willow.stock=0;s.knowledge.stock.willow=[0,s.day];
 assert.equal(firstTrip(s,PATCHES).step,'explore');
 s.known.alder=true;s.knowledge.stock.alder=[2,s.day];
 const trip=firstTrip(s,PATCHES);assert.equal(trip.target.id,'alder');assert.equal(trip.remembered,true);assert.match(trip.text,/last seen/);
 delete s.knowledge.stock.alder;assert.equal(firstTrip(s,PATCHES).step,'explore');
});
test('story record is bounded, legacy migration is conservative and intent spends nothing',()=>{
 const legacy=initialStory({legacy:true});assert.ok(validStory(legacy));assert.equal(legacy.seen.length,new Set(legacy.seen).size);
 assert.equal(validStory({...legacy,seen:['bogus']}),false);assert.equal(validStory({...legacy,intent:'bogus'}),false);
 for(const intent of ['stay','food','water','later']){
  const s=freshHabitat({flexible:true});const original=structuredClone(s);delete original.story;const before=JSON.stringify(original);s.story=setStoryIntent(initialStory(),intent);
  const without=structuredClone(s);delete without.story;assert.equal(JSON.stringify(without),before);
  assert.equal(intentGuidance(s).intent,intent);
 }
 assert.equal(setStoryIntent(initialStory(),'bad'),null);
});
test('delivery and route beats follow transitions, are one-off and yield to danger',()=>{
 let s=freshHabitat({flexible:true});s.story=initialStory();s=act(at(s,PATCHES[0]),'browse');const before=at(s,LODGE);const after=act(before,'store');
 const beat=selectStoryBeat(before,after,'store');assert.equal(beat.id,'firstFood');assert.match(storyFamilyScene(beat).text,/Kit:/);
 const marked=markStorySeen(before.story,beat.id);assert.equal(selectStoryBeat({...before,story:marked},after,'store'),null);
 assert.equal(selectStoryBeat(before,{...after,shortage:true},'store'),null);
 assert.match(storyBeat('opening').text,/creek falls/);assert.match(storyBeat('opening',{visibleMark:true}).text,/pale stripe/);
});

test('trip completes only after delivery then rest, can be skipped, and handles full paws',async()=>{
 const {advanceStory,skipFirstTrip}=await import('../playtest/story-beats.mjs');
 let s=freshHabitat({flexible:true});s.story=initialStory();
 let b=at(s,LODGE);s=act(b,'rest');s.story=advanceStory(b,s,'rest');assert.equal(s.story.tutorialComplete,false);
 s.cargo={wood:1,food:0};assert.equal(firstTrip(s,PATCHES).step,'clear');s.cargo=null;
 s=act(at(s,PATCHES[0]),'browse');s=act(at(s,LODGE),'store');b=s;s=act(s,'rest');s.story=advanceStory(b,s,'rest');assert.equal(firstTrip(s,PATCHES),null);
 assert.equal(firstTrip({...s,story:skipFirstTrip(initialStory())},PATCHES),null);
 assert.equal(firstTrip({...s,story:initialStory({legacy:true})},PATCHES),null);
});
