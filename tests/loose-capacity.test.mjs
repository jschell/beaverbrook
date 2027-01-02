import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatAction,habitatOptions,loadHabitat,MAX_LOOSE,PATCHES} from '../playtest/habitat-rules.mjs';
import {LODGE} from '../playtest/explore-rules.mjs';

const at=(s,p)=>({...s,x:p.x,z:p.z});
const capacityState=(count)=>{
 const s=freshHabitat();
 s.loose=Array.from({length:count},(_,i)=>({x:-20+(i%20)*.01,z:-20+Math.floor(i/20)*.01,wood:1,food:0}));
 s.ledger.woodHarvested=count;
 return s;
};
const act=(s,id)=>habitatAction(s,id);

test('loose capacity is shared with save validation at 499 and 500 piles',()=>{
 assert.equal(MAX_LOOSE,500);
 for(const count of [499,500]){
  const s=capacityState(count);
  assert.ok(loadHabitat(JSON.stringify(s)),`${count} loose piles round-trip`);
 }
 const tooMany=capacityState(501);
 assert.equal(loadHabitat(JSON.stringify(tooMany)),null,'loader rejects more than the shared limit');
});

test('felling accepts an exact fit and refuses one short without changing state',()=>{
 const patch=PATCHES.find(p=>p.id==='willow');
 const exact=capacityState(MAX_LOOSE-5);
 exact.x=patch.x;exact.z=patch.z;
 assert.equal(habitatOptions(exact).find(a=>a.id==='fell').enabled,true,'five growth units produce five loose loads');
 const felled=act(exact,'fell');
 assert.notEqual(felled.state,exact);
 assert.equal(felled.state.loose.length,MAX_LOOSE);
 assert.ok(loadHabitat(JSON.stringify(felled.state)),'the exact-fit result saves and reloads');

 const short=capacityState(MAX_LOOSE-4);
 short.x=patch.x;short.z=patch.z;
 const before=structuredClone(short);
 const option=habitatOptions(short).find(a=>a.id==='fell');
 assert.equal(option.enabled,false,'the action is blocked when its five loads do not fit');
 assert.match(option.reason,/capacity|full|pick up/i);
 const refused=act(short,'fell');
 assert.equal(refused.state,short,'refusal returns the original state');
 assert.deepEqual(short,before,'refusal leaves the full state unchanged');
});

test('dropping a carried load uses one slot and refuses cleanly at capacity',()=>{
 const full=capacityState(MAX_LOOSE);
 full.cargo={wood:1,food:0};
 full.ledger.woodHarvested++;
 const before=structuredClone(full);
 const option=habitatOptions(full).find(a=>a.id==='drop');
 assert.equal(option.enabled,false);
 assert.match(option.reason,/capacity|full|pick up/i);
 const refused=act(full,'drop');
 assert.equal(refused.state,full);
 assert.deepEqual(full,before);

 const oneSlot=capacityState(MAX_LOOSE-1);
 oneSlot.cargo={wood:1,food:0};
 oneSlot.ledger.woodHarvested++;
 const dropped=act(oneSlot,'drop').state;
 assert.equal(dropped.loose.length,MAX_LOOSE);
 assert.equal(dropped.cargo,null);
 assert.ok(loadHabitat(JSON.stringify(dropped)),'dropping into the final slot remains saveable');
});

test('picking up and storing one loose pile frees capacity for a blocked fell',()=>{
 const patch=PATCHES.find(p=>p.id==='willow');
 const s=capacityState(MAX_LOOSE-4);
 s.x=s.loose[0].x;s.z=s.loose[0].z;
 assert.equal(habitatOptions({...s,x:patch.x,z:patch.z}).find(a=>a.id==='fell').enabled,false);

 const carried=act(s,'pickup').state;
 assert.equal(carried.loose.length,MAX_LOOSE-5);
 const stored=act({...carried,x:LODGE.x,z:4.4},'store').state;
 assert.equal(stored.wood,1);
 const ready={...stored,x:patch.x,z:patch.z};
 assert.equal(habitatOptions(ready).find(a=>a.id==='fell').enabled,true);
 const felled=act(ready,'fell').state;
 assert.equal(felled.loose.length,MAX_LOOSE);
 assert.ok(loadHabitat(JSON.stringify(felled)),'recovery followed by retry remains saveable');
});
