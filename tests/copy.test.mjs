import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as habitat from '../playtest/habitat-rules.mjs';
import * as rules from '../playtest/explore-rules.mjs';
import * as journey from '../playtest/journey-rules.mjs';
import * as founding from '../playtest/founding-rules.mjs';
import * as flood from '../playtest/flood-rules.mjs';
import * as knowledge from '../playtest/knowledge-rules.mjs';
import * as construction from '../playtest/construction-rules.mjs';
import {buildSurvey} from '../playtest/survey-view.mjs';
import {makeDamPlan,previewDam,commitDam} from '../playtest/dam-placement.mjs';
import {damWorkSites} from '../playtest/dam-work.mjs';

// The project's own copy rule for player-facing decision text: sentences of 12 words or fewer
// (engagement-roadmap phase 0.5). This collects the copy the pure rules emit and the static page
// text, and fails on any sentence that runs long, so later copy cannot quietly regress.
const K=knowledge,{PATCHES}=habitat,{CHANNELS,SITES}=rules,{LODGE}=rules;
const fresh=()=>habitat.freshHabitat({flexible:true,construction:true});
const at=(s,x,z)=>({...s,x,z}),LODGE_SPOT={x:-7,z:4.4},WILLOW=PATCHES[0],BEND=SITES.find(p=>p.id==='bend');
function travel(s,p,threshold=.6){for(let i=0;i<2400&&Math.hypot(s.x-p.x,s.z-p.z)>threshold;i++)s=habitat.habitatMove(s,{x:p.x-s.x,z:p.z-s.z},.05);return s;}
function act(s,id){const result=habitat.habitatAction(s,id);assert.notEqual(result.state,s,result.message);return result.state;}
const words=sentence=>sentence.split(/\s+/).filter(word=>/[a-z0-9]/i.test(word)).length;

test('rules copy keeps sentences to twelve words or fewer',()=>{
  const strings=[];
  for(let day=1;day<=13;day++){
    const s={...fresh(),day};
    strings.push(flood.floodForecast(s),flood.urgentWater(s),journey.journeyStatus(s).forecast,journey.journeyStatus(s).goal,journey.journeyHint(s),journey.familyOutlook(s).text,journey.familyActivity(s));
  }
  for(const p of PATCHES)strings.push(p.description);
  // Option labels and disabled reasons appear on buttons and in the nearby detail line.
  const spots=[LODGE_SPOT,{x:WILLOW.x,z:WILLOW.z},{x:CHANNELS[0].x,z:CHANNELS[0].z},{x:BEND.x,z:BEND.z+2.2},{x:2,z:10}];
  for(const spot of spots)for(const option of habitat.habitatOptions(travel(fresh(),spot)))strings.push(option.label,option.reason);
  // Founding cards at each stage, before and through the pulse.
  let s=travel(fresh(),{x:-4,z:4.8});s=act(s,'gatherMud');s=act(travel(s,{x:BEND.x,z:BEND.z+2.2}),'siteDeposit');s=act(s,'siteDig');
  s.founding.sites.bend.wood=4;s.ledger.woodHarvested+=4;s.founding.sites.bend.stage=1;s=act(s,'sitePack');
  for(const day of [1,6,7,8])for(const id of ['meadow','bend'])strings.push(...founding.siteCard({...s,day},id,12));
  const home=act(s,'moveIn');
  for(const day of [6,7,8])strings.push(...founding.siteCard({...home,day},'bend',12),founding.moveIssue({...home,day},'lodge'));
  // Remembered-condition copy.
  let k=fresh();k=travel(k,{x:-12,z:-2},.8);k=travel(k,{x:-5,z:1});k=travel(k,LODGE_SPOT);
  for(let i=0;i<7;i++)k=act(k,'rest');
  for(const state of [fresh(),{...k,day:k.day-1},{...k,day:9}])strings.push(knowledge.mapLegend(state),knowledge.baselineNote(state));
  for(const p of habitat.knowledgePlaces(k))strings.push(knowledge.placeKnowledge(k,p).status,knowledge.placeKnowledge(k,p).text);
  strings.push(knowledge.arrivalNotes({...k,x:-4.9,z:1},travel({...k,x:-4.9,z:1},SITES[0],2.2),habitat.knowledgePlaces(k)));
  // Survey and dam-work copy.
  strings.push(buildSurvey(k).summary,buildSurvey(k).summary,buildSurvey(fresh(),null).summary);
  let lab=habitat.freshDamLab({construction:true});
  const plan=makeDamPlan(lab,{x:-6,z:-3},{x:6,z:-3},2);strings.push(buildSurvey(lab,previewDam(lab,plan.dam).state).summary);
  for(const state of [lab,{...k,day:6}])for(const work of damWorkSites(state))strings.push(work.prompt,work.detail);
  const strings2=[...new Set(strings.filter(text=>typeof text==='string'&&/[a-z]/i.test(text)))];
  assert.ok(strings2.length>60,'the copy sweep covers the emitted strings ('+strings2.length+')');
  for(const text of strings2)for(const sentence of text.split(/(?<=[.!?])\s+/).flatMap(part=>part.split('·'))){
    if(!/[a-z]{2}/i.test(sentence))continue;
    assert.ok(words(sentence)<=12,'a sentence runs past twelve words: "'+sentence.trim()+'"');
  }
});

test('the static page keeps its text to twelve words or fewer per sentence',async()=>{
  const html=(await readFile(new URL('../playtest/explore.html',import.meta.url),'utf8')).replace(/<script[\s\S]*<\/script>/g,'');
  const fragments=html.split(/<[^>]+>/).flatMap(fragment=>fragment.split(/(?<=[.!?])\s+/)).flatMap(part=>part.split('·')).map(part=>part.replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim()).filter(part=>/[a-z]{2}/i.test(part)&&!/^\d/.test(part));
  assert.ok(fragments.length>40,'page text is covered ('+fragments.length+' fragments)');
  for(const fragment of fragments)assert.ok(words(fragment)<=12,'page text runs past twelve words: "'+fragment+'"');
});
