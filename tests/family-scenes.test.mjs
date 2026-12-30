import test from 'node:test';
import assert from 'node:assert/strict';
import {SCENES,SCENE_TABLE,SCENE_SECONDS,familyScene,scene} from '../playtest/family-scenes.mjs';
import * as habitat from '../playtest/habitat-rules.mjs';
import * as rules from '../playtest/explore-rules.mjs';
import {familyOutlook} from '../playtest/journey-rules.mjs';
import {floodStatus} from '../playtest/flood-rules.mjs';

// Every scene is reached through an action the rules accept. No row is checked against a hand-made transition.
const fresh=()=>habitat.freshHabitat({flexible:true,construction:true});
const at=(s,x,z)=>({...s,x,z}),HOME={x:rules.LODGE.x,z:4.4},WILLOW=habitat.PATCHES[0],BEND=rules.SITES[1];
function act(s,id){
  const result=habitat.habitatAction(s,id);
  assert.notEqual(result.state,s,result.message);
  return result;
}
function take(s,id){
  const before=s,{state:after}=act(before,id),found=familyScene(before,after,id),snapshot=JSON.stringify([before,after]);
  assert.ok(found,'resting, storing or moving raises a scene for "'+id+'" on day '+before.day);
  assert.equal(JSON.stringify([before,after]),snapshot,'asking for a scene changes no state');
  assert.ok(familyOutlook(after).text&&familyOutlook(after).text!==found.text,'the family indicator stays a separate sentence');
  return {after,found};
}
function den({raised=false,day,food=6,eaten=0}){
  const s=fresh();
  s.ledger.woodHarvested=raised?6:4;s.ledger.woodUsed=raised?6:4;s.ledger.mudGathered=raised?3:2;s.ledger.mudUsed=raised?3:2;s.mudBanks.near-=s.ledger.mudGathered;
  s.founding.sites.bend={dug:1,stage:2,wood:0,mud:0,raised:raised?1:0};s.founding.home='bend';s.founding.movedDay=1;s.journey.broughtHome=1;s.day=day;s.food=food;s.ledger.foodEaten=eaten;
  s.x=BEND.x;s.z=BEND.z+2.2;
  assert.ok(habitat.loadHabitat(JSON.stringify(s)),'the seeded den is a loadable save');
  return s;
}

test('every scene is reached by an action a player can take, in the state the rules produce',()=>{
  const reached={};
  let s=act(at(fresh(),WILLOW.x,WILLOW.z),'browse').state;
  let r=take(at(s,HOME.x,HOME.z),'store');reached.supper=r.found;
  assert.equal(r.after.food,8,'a fed family receives a supper');
  s=fresh();
  let quiet=act(at(s,HOME.x,HOME.z),'rest');
  assert.equal(familyScene(s,quiet.state,'rest'),null,'an ordinary fed night raises no scene');
  s=act(at(quiet.state,HOME.x,HOME.z),'rest').state;
  r=take(at(s,HOME.x,HOME.z),'rest');reached.worry=r.found;
  assert.equal(r.after.food,0,'the pile ran from 2 to 0');
  r=take(at(r.after,HOME.x,HOME.z),'rest');reached.shortage=r.found;
  assert.equal(r.after.shortage,true,'the family went hungry');
  s=act(at(r.after,WILLOW.x,WILLOW.z),'browse').state;
  r=take(at(s,HOME.x,HOME.z),'store');reached.relief=r.found;
  assert.equal(familyOutlook(s).mood,'hungry');assert.equal(familyOutlook(r.after).mood,'shallow');
  r=take(at(fresh(),HOME.x,HOME.z),'entrance');reached.wayHome=r.found;
  assert.equal(familyOutlook(at(fresh(),HOME.x,HOME.z)).accessible,false);assert.equal(familyOutlook(r.after).accessible,true);
  s=fresh();
  s=act(at(s,-4,4.8),'gatherMud').state;
  s=act(at(s,BEND.x,BEND.z+2.2),'siteDeposit').state;
  s=act(s,'siteDig').state;
  s.founding.sites.bend.wood=4;s.ledger.woodHarvested+=4;s.founding.sites.bend.stage=1;
  s=act(s,'sitePack').state;
  r=take(s,'moveIn');reached.newHome=r.found;
  assert.equal(r.after.founding.home,'bend');
  r=take(den({day:7}),'rest');reached.wetChamber=r.found;
  assert.equal(floodStatus(r.after).flooded,true);
  r=take(den({day:8}),'rest');reached.dryChamber=r.found;
  assert.equal(floodStatus(r.after).flooded,false);
  assert.deepEqual(Object.keys(reached).sort(),Object.keys(SCENES).sort(),'each authored scene was reached once');
  for(const [id,found] of Object.entries(reached))assert.deepEqual(found,{...SCENES[id],id,seconds:SCENE_SECONDS});
});

test('the first matching row wins: the chamber outranks hunger, and relief outranks supper',()=>{
  const {after,found}=take(den({day:7,food:1,eaten:5}),'rest');
  assert.equal(found.id,'wetChamber','a wet chamber is reported before the hungry night');
  assert.equal(after.shortage,true,'both facts are still recorded by the rules');
  let s=fresh();
  for(let i=0;i<3;i++)s=act(at(s,HOME.x,HOME.z),'rest').state;
  s=act(at(s,WILLOW.x,WILLOW.z),'browse').state;
  assert.equal(take(at(s,HOME.x,HOME.z),'store').found.id,'relief');
});

test('actions that change nothing for the family raise no scene',()=>{
  let s=fresh();
  for(const [id,where] of [['browse',WILLOW],['prune',WILLOW]]){
    const before=at(s,where.x,where.z);
    assert.equal(familyScene(before,act(before,id).state,id),null,id+' raises no scene');
  }
  const loaded=act(at(fresh(),WILLOW.x,WILLOW.z),'prune').state,cargo=loaded.cargo;
  s=act(at(loaded,HOME.x,HOME.z),'store').state;
  assert.equal(familyScene(loaded,s,'store').id,'supper');
  const taken=act(at(s,HOME.x,HOME.z),'takeWood').state;
  assert.equal(familyScene(s,taken,'takeWood'),null,'taking wood out raises no scene');
  assert.equal(cargo.wood,1);
  const mud=act(at(fresh(),-4,4.8),'gatherMud').state;
  assert.equal(familyScene(fresh(),mud,'gatherMud'),null);
  const dropped=act(at(mud,HOME.x,HOME.z),'drop').state;
  assert.equal(familyScene(mud,dropped,'drop'),null);
  assert.equal(familyScene(fresh(),fresh(),'rest'),null,'an unchanged state has no scene');
});

test('every scene carries an icon, short text and a motion cue; unknown ids return null',()=>{
  for(const [id,s] of Object.entries(SCENES)){
    assert.ok(s.icon&&s.icon.trim(),id+' has an icon');
    assert.ok(s.text&&/[a-z]{3}/.test(s.text),id+' has text');
    for(const sentence of s.text.split(/(?<=[.!?])\s+/))assert.ok(sentence.split(' ').length<=12,id+' keeps sentences to 12 words or fewer: '+sentence);
    assert.ok(['follow','highBank','swim','explore','wait'].includes(s.motion),id+' has a known motion cue');
    assert.deepEqual(scene(id),{id,icon:s.icon,text:s.text,motion:s.motion,seconds:SCENE_SECONDS});
  }
  assert.equal(scene('nope'),null);assert.equal(scene(),null);assert.equal(scene('relief').id,'relief');
  assert.deepEqual(SCENE_TABLE.map(r=>r.id),['relief','wetChamber','dryChamber','newHome','shortage','worry','supper','wayHome'],'the table order is the priority');
  assert.deepEqual(SCENE_TABLE.map(r=>r.id).sort(),Object.keys(SCENES).sort(),'every scene has exactly one row');
});
