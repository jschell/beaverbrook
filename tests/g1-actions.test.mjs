import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatOptions,primaryHabitatAction,habitatAction,PATCHES} from '../playtest/habitat-rules.mjs';
import {LODGE} from '../playtest/explore-rules.mjs';

test('action descriptors explain effort, time, cargo and confirmation',()=>{
 const s=freshHabitat({construction:true});s.x=PATCHES[1].x;s.z=PATCHES[1].z;
 const options=habitatOptions(s),fell=options.find(a=>a.id==='fell');
 assert.equal(fell.kind,'habitat');assert.equal(fell.effort,3);assert.equal(fell.timeAdvance,'none');assert.match(fell.cargoOutcome,/ground/);assert.equal(fell.requiresConfirmation,true);
 assert.equal(options.find(a=>a.id==='prune').requiresConfirmation,false);
});
test('a displayed action is rejected when its target changes',()=>{
 const s=freshHabitat({construction:true});s.x=PATCHES[1].x;s.z=PATCHES[1].z;
 const shown=habitatOptions(s).find(a=>a.id==='fell');const next={...s,x:PATCHES[2].x,z:PATCHES[2].z};
 const result=habitatAction(next,'fell',shown);assert.equal(result.state,next);assert.match(result.message,/changed/);
});
test('rest is primary ahead of permanent work at home',()=>{
 const s=freshHabitat({construction:true});s.x=LODGE.x;s.z=4.4;
 assert.equal(primaryHabitatAction(s).id,'rest');assert.equal(primaryHabitatAction(s).timeAdvance,'one day');
});
