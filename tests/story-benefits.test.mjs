import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatAction,loadHabitat,PATCHES} from '../playtest/habitat-rules.mjs';
import {LODGE,SITES} from '../playtest/explore-rules.mjs';
import {initialStory,markStorySeen,selectStoryBeat,validStory} from '../playtest/story-beats.mjs';
import {storyFamilyScene} from '../playtest/family-scenes.mjs';
const at=(s,p)=>({...s,x:p.x,z:p===LODGE?4.4:p.z+2.2});
const act=(s,id)=>{const r=habitatAction(s,id);assert.notEqual(r.state,s,r.message);return r.state;};
function fixture(home){
 let s=freshHabitat({flexible:true,construction:true});s.story=markStorySeen(initialStory(),'firstFood');
 if(home!=='lodge'){
  s.ledger.woodHarvested=4;s.ledger.woodUsed=4;s.ledger.mudGathered=2;s.ledger.mudUsed=2;s.mudBanks.near-=2;
  s.founding.sites[home]={dug:home==='bend'?1:0,stage:2,wood:0,mud:0,raised:0};s.founding.home=home;s.founding.movedDay=1;
 }
 s=act({...s,x:PATCHES[0].x,z:PATCHES[0].z},'browse');
 return at(s,home==='lodge'?LODGE:SITES.find(x=>x.id===home));
}
function delivery(s,home){return act(s,home==='lodge'?'store':'siteDeposit');}
test('home moments use actual food delivery and safe conservative wording',()=>{
 for(const home of ['meadow','bend']){
  const before=fixture(home),after=delivery(before,home),beat=selectStoryBeat(before,after,'siteDeposit');
  assert.equal(beat.id,home+'Benefit');assert.match(beat.text,/Supper made it/);assert.doesNotMatch(beat.text,/swim|see|patch/i);
  assert.equal(storyFamilyScene(beat).speaker,'Kit');
  const seen=markStorySeen(after.story,beat.id);assert.ok(validStory(JSON.parse(JSON.stringify(seen))));
  assert.equal(selectStoryBeat({...before,story:seen},after,'siteDeposit'),null);
 }
});
test('lodge moment needs low water, a passable route, improvement and delivery',()=>{
 let before=fixture('lodge');let after=delivery(before,'lodge');assert.equal(selectStoryBeat(before,after,'store'),null);
 before.day=4;before.entrance=1;before.journey.improvements=['entrance'];after=delivery(before,'lodge');
 assert.equal(selectStoryBeat(before,after,'store').id,'lodgeBenefit');
 before.journey.improvements=[];assert.equal(selectStoryBeat(before,after,'store'),null);
});
test('flood, shortage, movement and legacy records never manufacture benefit moments',()=>{
 const before=fixture('bend'),after=delivery(before,'bend');
 assert.equal(selectStoryBeat(before,{...after,shortage:true},'siteDeposit'),null);
 assert.equal(selectStoryBeat(before,{...after,day:7},'siteDeposit'),null);
 assert.equal(selectStoryBeat(before,after,'moveIn'),null);
 const legacy={...before,story:initialStory({legacy:true})};assert.equal(selectStoryBeat(legacy,after,'siteDeposit'),null);
 assert.ok(loadHabitat(JSON.stringify(after)));
});
