import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,loadHabitat,restoreHabitat} from '../playtest/habitat-rules.mjs';

test('restore distinguishes a missing save from a valid one and never builds a fresh run for a valid save',()=>{
 let created=0;const fresh=()=>{created++;return freshHabitat({flexible:true,construction:true});};
 assert.equal(restoreHabitat(null,fresh).status,'new');assert.equal(restoreHabitat(undefined,fresh).status,'new');assert.equal(created,2);
 const saved=freshHabitat({flexible:true,construction:true}),restored=restoreHabitat(JSON.stringify(saved),fresh);
 assert.equal(restored.status,'restored');assert.equal(restored.reason,null);assert.equal(created,2,'a valid save never asks for a fresh run');
 assert.equal(restored.state.day,saved.day);assert.ok(loadHabitat(JSON.stringify(restored.state)));
});

test('a rejected save explains why and yields a fresh, valid, different run',()=>{
 const fresh=()=>freshHabitat({flexible:true,construction:true});
 const duplicated=freshHabitat({flexible:true,construction:true});duplicated.food+=1;
 const tampered=restoreHabitat(JSON.stringify(duplicated),fresh);
 assert.equal(tampered.status,'rejected');assert.match(tampered.reason,/do not balance/);
 assert.equal(tampered.state.day,1);assert.equal(tampered.state.food,6);assert.ok(loadHabitat(JSON.stringify(tampered.state)));
 const unreadable=restoreHabitat('{not json',fresh);assert.equal(unreadable.status,'rejected');assert.match(unreadable.reason,/could not be read/);
 const earlier=restoreHabitat(JSON.stringify({version:1,day:1}),fresh);assert.equal(earlier.status,'rejected');assert.match(earlier.reason,/earlier version/);
 for(const result of [tampered,unreadable,earlier])assert.equal(result.state.journey.completedDay,null,'a rejected save grants no earned outcome');
});
