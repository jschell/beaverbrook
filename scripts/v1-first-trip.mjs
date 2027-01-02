// Scripted first-use baseline, not human usability or physical-device evidence.
// Run against an archived baseline and revised build with the same input sequence.
import assert from 'node:assert/strict';
import {freshHabitat,habitatMove,habitatAction,loadHabitat,habitatOptions} from '../playtest/habitat-rules.mjs';
let s=freshHabitat({flexible:true,construction:true}),ticks=0;const observations=[];
function approach(z){while(Math.abs(s.z-z)>.08){const before=s;s=habitatMove(s,{x:0,z:Math.sign(z-s.z)},.05);ticks++;assert.ok(ticks<1000&&s.z!==before.z,'route blocked');}}
function perform(id){assert.ok(habitatOptions(s).some(a=>a.id===id&&a.enabled));const r=habitatAction(s,id);assert.notEqual(r.state,s,r.message);s=r.state;observations.push({action:id,seconds:+(ticks*.05).toFixed(2),day:s.day,effort:s.effort,food:s.food,cargo:s.cargo,foodGiven:s.journey.foodGiven});}
approach(1.8);perform('prune');approach(4.4);perform('store');perform('entrance');perform('rest');
assert.ok(loadHabitat(JSON.stringify(s)));assert.equal(s.journey.foodGiven,1);assert.equal(s.day,2);
console.log(JSON.stringify({input:'fixed 50ms movement/action replay; no player timing',observations,distance:+s.distance.toFixed(2)},null,2));
