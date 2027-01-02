import test from 'node:test';
import assert from 'node:assert/strict';
import {freshHabitat,habitatMove} from '../playtest/habitat-rules.mjs';
import {trialMoveAllowed,trialSealCheck,crossingCandidates,solvedWaterChanges} from '../playtest/dam-crossing-trial.mjs';
const section=(level,frame=level,a={x:-1,z:0},b={x:1,z:0})=>({a,b,level,frame,target:1,wood:0,mud:0});
const from={x:0,z:-1},to={x:0,z:1};

test('trial distinguishes stakes, open frame, packed crest, notch and bank end',()=>{
 assert.equal(trialMoveAllowed(from,to,[section(0,0)]),true);
 assert.equal(trialMoveAllowed(from,to,[section(0,1)]),true);
 assert.equal(trialMoveAllowed(from,to,[section(1)]),false);
 assert.equal(trialMoveAllowed(from,to,[section(0)]),true);
 assert.equal(trialMoveAllowed({x:1.5,z:-1},{x:1.5,z:1},[section(1)]),true);
 assert.deepEqual(crossingCandidates([section(0)]).map(p=>p.kind),['gap','bank-end','bank-end']);
});
test('legacy intersecting positions can move out but not deeper or through a solid',()=>{
 const p=[section(1)];assert.equal(trialMoveAllowed({x:0,z:.1},{x:0,z:.2},p),true);
 assert.equal(trialMoveAllowed({x:0,z:.1},{x:0,z:.05},p),false);
 assert.equal(trialMoveAllowed({x:0,z:.1},{x:0,z:-1},p),false);
 assert.equal(trialMoveAllowed(from,to,p),false);
});
test('packing guard rejects building around player and crossing the supplied path',()=>{
 const p=[section(0)];assert.equal(trialSealCheck({x:0,z:0},p,0,[{x:0,z:0},{x:0,z:-1}]).allowed,false);
 assert.equal(trialSealCheck(from,p,0,[from,to]).allowed,false);
 assert.equal(trialSealCheck(from,p,0,[from,{x:2,z:-1}]).allowed,true);
 assert.equal(trialSealCheck(from,p,0,[]).allowed,false);
});
test('shipped movement remains independent of stakes and packed dam geometry',()=>{
 const base=freshHabitat({flexible:true,construction:true,lab:true});base.x=0;base.z=-2;
 const outputs=[];
 for(const [level,frame] of [[0,0],[0,1],[1,1]]){
  let s=structuredClone(base);s.placedDam={sections:[section(level,frame,{x:-1,z:-1},{x:1,z:-1})]};
  for(let i=0;i<30;i++)s=habitatMove(s,{x:0,z:1},.1);
  outputs.push({x:s.x,z:s.z});
 }
 assert.deepEqual(outputs[0],outputs[1]);assert.deepEqual(outputs[1],outputs[2]);assert.ok(outputs[2].z>-1);
});
test('water changes are read directly from the solver and are reversible',()=>{
 const a=freshHabitat({flexible:true,construction:true,lab:true}),b=structuredClone(a);b.dam=1;b.familyFrame=1;
 const forward=solvedWaterChanges(a,b),reverse=solvedWaterChanges(b,a);assert.ok(forward.length>0);
 assert.deepEqual(new Map(forward.map(c=>[c.cell,[c.before,c.after]])),new Map(reverse.map(c=>[c.cell,[c.after,c.before]])));
 assert.deepEqual(solvedWaterChanges(a,a),[]);
});


test('natural bank section has no trial solid; terrain remains a separate gate',()=>{
 const natural=section(0,0,{x:4,z:0},{x:6,z:0});natural.costs=[{wood:0,mud:0},{wood:0,mud:0}];
 assert.equal(trialMoveAllowed({x:5,z:-1},{x:5,z:1},[natural]),true);
});


test('baseline probes cross bare, notch, bank-end and natural fixtures with real movement',()=>{
 const base=freshHabitat({flexible:true,construction:true,lab:true});
 for(const fixture of [
  {name:'bare',parts:[],x:0},
  {name:'notch',parts:[section(0,0,{x:-1,z:-1},{x:1,z:-1})],x:0},
  {name:'bank end',parts:[section(1,1,{x:-1,z:-1},{x:1,z:-1})],x:1.5},
  {name:'natural',parts:[section(0,0,{x:-1,z:-1},{x:1,z:-1})],x:0}
 ]){
  let s=structuredClone(base);s.x=fixture.x;s.z=-2;s.placedDam={sections:fixture.parts};
  for(let i=0;i<30;i++)s=habitatMove(s,{x:0,z:1},.1);
  assert.ok(s.z>-1,fixture.name+' baseline crossed the probe line');
 }
});

test('opt-in habitat movement blocks a packed crest but default movement stays compatible',async()=>{
 const {freshHabitat,habitatMove,loadHabitat}=await import('../playtest/habitat-rules.mjs');
 const s=freshHabitat({flexible:true,construction:true});s.dam=1;s.familyFrame=1;s.ledger.woodHarvested=s.ledger.woodUsed=2;s.ledger.mudGathered=s.ledger.mudUsed=1;s.mudBanks.near--;
 s.x=0;s.z=9;assert.ok(loadHabitat(JSON.stringify(s)));
 let baseline=structuredClone(s),trial=structuredClone(s);
 for(let i=0;i<30;i++){baseline=habitatMove(baseline,{x:0,z:1},.05);trial=habitatMove(trial,{x:0,z:1},.05,{crossingTrial:true});}
 assert.ok(baseline.z>10.4);assert.ok(trial.z<10);assert.ok(loadHabitat(JSON.stringify(trial)));
 // An already intersecting save can move away on its own side, not teleport.
 const overlap={...s,z:9.9};assert.ok(loadHabitat(JSON.stringify(overlap)));
 const away=habitatMove(overlap,{x:0,z:-1},.05,{crossingTrial:true});assert.ok(away.z<overlap.z);
});
