import * as construction from '../playtest/construction-rules.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as Three from 'three';
import * as rules from '../playtest/explore-rules.mjs';
import * as habitat from '../playtest/habitat-rules.mjs';
import * as placement from '../playtest/dam-placement.mjs';
import * as journey from '../playtest/journey-rules.mjs';
import * as flow from '../playtest/flow-rules.mjs';

test('occluding lodge fades independently, camera stays put, and scenery recovers',async()=>{
 let scene,camera;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s,c){scene=s;camera=c;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);
 const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}}),s={...rules.freshExplore(),z:4.5};
 const update=(yaw,time)=>view.update(s,{yaw,distance:6.5,moving:false},time);
 for(let i=1;i<=60;i++)update(0,i*16.667);
 let lodge,body;const banks=[];
 scene.traverse(o=>{if(!o.isMesh)return;if(o.material.color.getHexString()==='826346')lodge=o;if(o.material.color.getHexString()==='795437')body=o;if(o.material.vertexColors)banks.push(o);});
 assert.ok(lodge.material.opacity<.3,'lodge blocking the view becomes translucent');
 assert.equal(body.material.opacity,1,'beaver remains solid');
 assert.equal(banks.length,36,'terrain is divided into local patches');
 assert.ok(banks.some(o=>o.material.opacity===1),'distant terrain remains solid');
 const height=camera.position.y;
 assert.ok(Math.abs(camera.position.z-s.z-6.5)<1e-9);
 for(let i=61;i<=180;i++)update(Math.PI,i*16.667);
 assert.equal(camera.position.y,height,'orbiting through scenery never changes camera height');
 assert.equal(lodge.material.opacity,1,'lodge restores after leaving the sightline');
 assert.equal(rules.canStand(rules.LODGE.x,rules.LODGE.z),false,'transparent objects retain collision');
 view.dispose();
});

test('terrain stays opaque through false bounding-box and real hillside obstruction; player marker follows visibility',async()=>{
 let scene,camera;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s,c){scene=s;camera=c;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}});
 let time=0;const s={...habitat.freshHabitat(),x:12,z:5};
 const frame=(state,yaw)=>view.update(state,{yaw,distance:9},time+=17);
 for(let i=0;i<80;i++)frame(s,0);
 const banks=[];scene.traverse(o=>{if(o.isMesh&&o.material.vertexColors)banks.push(o);});
 assert.ok(camera.position.y>rules.groundHeight(camera.position.x,camera.position.z,s)+3,'camera is above the actual surface');
 assert.ok(banks.some(o=>new Three.Box3().setFromObject(o).expandByScalar(.2).containsPoint(camera.position)),'reproduces misleading tile bounding-box containment');
 assert.ok(banks.every(o=>o.material.opacity===1&&!o.material.transparent&&o.material.depthWrite),'unobstructing terrain stays opaque instead of flashing pale');
 const colors=banks.map(o=>Array.from(o.geometry.getAttribute('color').array));
 const obstructed={...s,x:10,z:8};for(let i=0;i<100;i++)frame(obstructed,Math.PI/2);
 assert.ok(camera.position.y<rules.groundHeight(camera.position.x,camera.position.z,obstructed),'camera lies inside a real hillside');
 assert.ok(banks.every(o=>o.material.opacity===1&&!o.material.transparent&&o.material.depthWrite),'even real intersecting terrain remains solid');
 let outline;scene.traverse(o=>{if(o.userData.kind==='terrain-player-marker')outline=o;});assert.ok(outline.visible,'player marker supplies visibility through the hillside');
 for(let i=0;i<140;i++)frame(s,0);
 assert.ok(banks.every(o=>o.material.opacity===1&&o.material.depthWrite),'terrain restores after the real obstruction');
 assert.equal(outline.visible,false,'marker disappears with clear terrain sightlines');
 assert.deepEqual(banks.map(o=>Array.from(o.geometry.getAttribute('color').array)),colors,'orbit does not recolor ground');
 view.dispose();
});

test('habitat renderer uses the same changing pond and cut bed as movement rules',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}});
 let s=habitat.freshHabitat();s.x=-4;s.z=0;view.update(s,{yaw:0,distance:6.5},10);
 function water(){const tiles=[];scene.traverse(o=>{if(o.isMesh&&o.visible&&o.material.color.getHexString()==='448f9f')tiles.push(o);});return tiles;}
 assert.ok(water().every(o=>o.position.y===.12||o.position.y===0));
 const old=water().length;
 // Renderer assertions isolate geometry from economy; rule tests cover valid construction costs.
 s={...s,dam:1,channels:{west:1,east:0}};view.update(s,{yaw:0,distance:6.5},30);
 assert.ok(water().length>old,'pond/cut changes visible water meshes');
 const tile=water().find(o=>o.position.x===-3.5&&o.position.z===.5);assert.ok(tile);assert.equal(tile.position.y,rules.waterLevel(-3.5,.5,s));
 let cut=false;scene.traverse(o=>{if(!o.isMesh||!o.material.vertexColors)return;const p=o.geometry.getAttribute('position');for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)+4)<.01&&Math.abs(p.getZ(i))<.01&&Math.abs(p.getY(i)+.08)<.01)cut=true;});assert.ok(cut,'rendered terrain is excavated, not just recolored');
 s={...s,day:4};view.update(s,{yaw:0,distance:6.5},50);assert.ok(water().some(o=>Math.abs(o.position.y-.15)<1e-9));view.dispose();
});

test('placed dam meshes and preview water reflect arbitrary geometry without committing the preview',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}});
 let s=habitat.freshDamLab();s=placement.commitDam(s,placement.makeDamPlan(s,{x:-6,z:-3},{x:6,z:0},2).dam).state;s.x=0;s.z=-5;
 const read=()=>{let level;scene.traverse(o=>{if(o.isMesh&&o.visible&&o.material.roughness===.3&&o.position.x===.5&&o.position.z===-7.5)level=o.position.y;});return level;};
 view.update(s,{yaw:0,distance:6.5},10);assert.equal(read(),.12);
 const before=JSON.stringify(s),preview=placement.previewDam(s,s.placedDam).state;view.update(s,{yaw:0,distance:6.5,previewState:preview},30);assert.equal(read(),.68);assert.equal(JSON.stringify(s),before);
 let group;scene.traverse(o=>{if(o.userData.kind==='placed-dam')group=o;});assert.equal(group.children.length,7,'angled sections rendered at their own coordinates');
 view.update(s,{yaw:0,distance:6.5},50);assert.equal(read(),.12,'closing preview restores actual water');
 for(const p of s.placedDam.sections)p.level=2;view.update(s,{yaw:0,distance:6.5},70);assert.equal(read(),.68);
 s.placedDam.sections[3].level=0;view.update(s,{yaw:0,distance:6.5},90);assert.equal(read(),.12,'visible water responds to an actual gap');view.dispose();
});

test('family uses improved water access, pauses with play, and the old water mark reflects a witnessed drop',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:false})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}}),s=habitat.freshHabitat({flexible:true});
 view.update(s,{yaw:0,distance:6.5,active:true},10);let family,memory;scene.traverse(o=>{if(o.userData.kind==='family-response')family=o;if(o.userData.kind==='water-memory')memory=o;});
 assert.ok(family.visible);assert.equal(family.userData.route,'bank');s.entrance=1;const snapshot=JSON.stringify(s);
 for(let i=1;i<=40;i++)view.update(s,{yaw:0,distance:6.5,active:true},10+i*100);
 assert.equal(family.userData.route,'water');assert.equal(family.userData.mood,'settled');assert.ok(family.children[0].position.x> -4,'adult visibly uses the improved approach');
 const position=family.children[0].position.clone();view.update(s,{yaw:0,distance:6.5,active:false},4110);assert.ok(family.children[0].position.equals(position),'ambient activity pauses');assert.equal(JSON.stringify(s),snapshot,'family visuals never generate/consume supplies');
 s.day=4;s.journey.normalWater=.12;view.update(s,{yaw:0,distance:6.5,active:true},4210);assert.ok(memory.visible);assert.equal(memory.children[1].position.y,.12);
 s.food=0;view.update(s,{yaw:0,distance:6.5},4310);assert.equal(family.userData.mood,'hungry');view.dispose();
});

test('M1 renderer distinguishes stakes, open framework, packed faces and sealing mud without changing water rules',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}});
 let s=habitat.freshDamLab({construction:true});s=placement.commitDam(s,placement.makeDamPlan(s,{x:-6,z:-3},{x:6,z:-3},1).dam).state;
 const update=()=>view.update(s,{yaw:0,distance:6.5,active:true},100);update();let group;scene.traverse(o=>{if(o.userData.kind==='placed-dam')group=o;});assert.equal(group.children[2].userData.stage,'stakes');
 const water=()=>{const out=[];scene.traverse(o=>{if(o.isMesh&&o.visible&&o.material.color.getHexString()==='448f9f')out.push([o.position.x,o.position.y,o.position.z]);});return out;};const initial=water();
 s.placedDam.sections[2].frame=1;s.cargo={wood:0,food:0,mud:2};update();assert.equal(group.children[2].userData.stage,'framework');assert.equal(group.children[2].children.some(o=>o.userData.kind==='packed-face'),false);assert.deepEqual(water(),initial);let cargo;scene.traverse(o=>{if(o.name==='carried-mud'&&o.parent?.parent?.type==='Group')cargo??=o;});assert.ok(cargo);assert.equal(cargo.visible,true);
 s.placedDam.sections[2].level=1;s.cargo=null;const before=JSON.stringify(s);update();assert.equal(group.children[2].userData.stage,'packed');assert.ok(group.children[2].children.some(o=>o.userData.kind==='packed-face'));assert.equal(JSON.stringify(s),before,'rendering cannot consume sealing stock');view.dispose();
});


test('deep Willow cut camera reproduction never fades whole ground tiles or changes the saved world',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:1024,clientHeight:620,append(){}});
 const s={...habitat.freshHabitat(),x:-7,z:1,channels:{west:2,east:0}},before=JSON.stringify(s);let time=0;
 for(let i=0;i<50;i++)view.update(s,{yaw:0,distance:6.5},time+=17);
 let outline;const banks=[];scene.traverse(o=>{if(o.userData.kind==='terrain-player-marker')outline=o;if(o.isMesh&&o.material.vertexColors)banks.push(o);});
 assert.ok(outline.visible,'reproduces the bank intersecting camera sightlines at the deep cut');
 const bodies=[];scene.traverse(o=>{if(o.name==='beaver-body')bodies.push(o);if(o.isMesh)assert.notEqual(o.material.wireframe,true,'no player, cargo or family wireframe overlay');});
 assert.equal(bodies.length,3,'only player, adult and kit exist; no duplicate character');
 assert.ok(bodies.every(o=>o.material.opacity===1&&!o.material.transparent),'character bodies retain solid shaded materials');
 const playerBody=bodies.find(o=>!o.parent.userData.kind),player=playerBody.parent;
 assert.equal(outline.position.x,player.position.x);assert.equal(outline.position.z,player.position.z);assert.ok(Math.abs(outline.position.y-player.position.y-.04)<1e-9,'ring follows player feet instead of a floating duplicate');
 assert.equal(outline.geometry.type,'RingGeometry');

 assert.ok(banks.every(o=>o.material.opacity===1&&!o.material.transparent&&o.material.depthWrite),'no pale 8×8 patch or transparent terrain/water sorting');
 outline.traverse(o=>{if(o.isMesh){assert.equal(o.material.depthTest,false);assert.equal(o.material.depthWrite,false);}});
 const colors=banks.map(o=>Array.from(o.geometry.getAttribute('color').array));
 for(let i=0;i<60;i++)view.update(s,{yaw:Math.PI,distance:6.5},time+=17);
 assert.equal(outline.visible,false,'rotating away from the bank clears the marker');
 assert.deepEqual(banks.map(o=>Array.from(o.geometry.getAttribute('color').array)),colors);
 assert.equal(JSON.stringify(s),before,'camera movement does not modify water, resources or terrain state');view.dispose();
});

test('compatibility terrain obstruction uses a local player marker rather than transparent ground',async()=>{
 class UnavailableRenderer{constructor(){throw new Error('No WebGL');}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:UnavailableRenderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const container={clientWidth:900,clientHeight:760,append(){},innerHTML:''},view=context.createExploreScene(container);
 const s={...habitat.freshHabitat(),x:10,z:8};let time=0;
 for(let i=0;i<40;i++)view.update(s,{yaw:Math.PI/2,distance:9,force:true},time+=17);
 assert.match(container.innerHTML,/<ellipse/,'fallback can locate the player through a hillside');
 for(let i=0;i<60;i++)view.update({...s,x:12,z:5},{yaw:0,distance:9,force:true},time+=17);
 assert.doesNotMatch(container.innerHTML,/<ellipse/,'clear terrain sightline removes fallback marker');view.dispose();
});


test('unchanged loose supplies resettle after excavation and water changes without rebuilding or spending stock',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:1024,clientHeight:620,append(){}});
 const s=habitat.freshHabitat({construction:true});s.loose=[{x:-6,z:0,wood:2,food:0,mud:0},{x:-5,z:0,wood:0,food:0,mud:2},{x:-6,z:1,wood:1,food:1,mud:0}];
 let time=0;const update=()=>view.update(s,{yaw:0,distance:6.5},time+=17);update();
 const piles=[];scene.traverse(o=>{if(o.userData.kind==='loose-supplies')piles.push(o);});assert.equal(piles.length,3);
 const wood=piles[0],mud=piles[1],oldY=wood.position.y,geometry=wood.children[0].geometry,inventory=JSON.stringify([s.loose,s.ledger]);
 s.channels.west=2;update();
 assert.ok(wood.position.y<oldY-.3,'wood drops from its old bank height after digging');
 assert.equal(wood.position.y,Math.max(rules.groundHeight(-6,0,s),rules.waterLevel(-6,0,s))+.05,'wood floats at the actual water surface');
 assert.equal(mud.position.y,rules.groundHeight(-5,0,s)+.05,'mud-only loads settle on the excavated bed');
 assert.equal(wood.children[0].geometry,geometry,'surface updates do not rebuild inventory geometry');
 const normalY=wood.position.y;s.day=4;update();assert.ok(wood.position.y<normalY,'unchanged wood follows a low-water day');
 s.day=1;s.dam=2;update();assert.equal(wood.position.y,Math.max(rules.groundHeight(-6,0,s),rules.waterLevel(-6,0,s))+.05);
 const positions=piles.map(p=>p.position.clone());update();assert.ok(piles.every((p,i)=>p.position.equals(positions[i])),'support is stable across identical frames');
 assert.equal(JSON.stringify([s.loose,s.ledger]),inventory,'visual settling never changes counts or accounting');view.dispose();
});


test('packed mud caps are separated from water and the family mud face shares log fading',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:1024,clientHeight:620,append(){}});
 let s=habitat.freshHabitat({construction:true});s.x=0;s.z=8;let time=0;
 for(const level of [1,2]){
  s.dam=level;s.familyFrame=2;const before=JSON.stringify(s);view.update(s,{yaw:0,distance:6.5},time+=100);scene.updateMatrixWorld(true);
  let face;const water=[];scene.traverse(o=>{if(o.userData.kind==='family-packed-face')face=o;if(o.isMesh&&o.material.roughness===.3)water.push(o);});
  assert.ok(face.visible);const bounds=new Three.Box3().setFromObject(face),crest=rules.waterLevel(0,8,s);
  assert.ok(Math.abs(bounds.max.y-crest-.012)<1e-7,'visible mud cap has a small clearance above normal retained water');
  assert.ok(water.every(o=>o.geometry.parameters.width===1&&o.geometry.parameters.height===1),'adjacent water tiles meet without double-blended strips');
  assert.ok(face.parent.children.some(o=>o.geometry?.type==='CylinderGeometry'),'mud and family logs belong to one fading group');
  for(let i=0;i<20;i++)view.update(s,{yaw:0,distance:6.5},time+=17);
  assert.ok(face.parent.children.filter(o=>o.isMesh).every(o=>o.material.opacity===face.material.opacity),'mud and logs fade together');
  assert.equal(JSON.stringify(s),before,'visual cap clearance never raises hydraulic crest or changes stock');
 }
 s=habitat.freshDamLab({construction:true});s=placement.commitDam(s,placement.makeDamPlan(s,{x:-6,z:-3},{x:6,z:-3},1).dam).state;
 for(const section of s.placedDam.sections){section.frame=1;section.level=1;}
 const before=JSON.stringify(s);view.update(s,{yaw:0,distance:6.5},time+=100);scene.updateMatrixWorld(true);
 const faces=[];scene.traverse(o=>{if(o.userData.kind==='packed-face')faces.push(o);});assert.ok(faces.length);
 for(const face of faces){const bounds=new Three.Box3().setFromObject(face);assert.ok(Math.abs(bounds.max.y-.412)<1e-7,'placed dam caps also avoid exact water coplanarity');}
assert.equal(JSON.stringify(s),before);view.dispose();
});

test('a reduced-motion preference change applies live: body bob stops and resumes without recreating the scene',async()=>{
 let scene,reduce=false;const changes=[];
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({get matches(){return reduce;},addEventListener:(type,fn)=>changes.push(fn)})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}}),s={...habitat.freshHabitat()};
 const step=time=>{view.update(s,{yaw:0,distance:6.5,moving:true},time);let body;scene.traverse(o=>{if(o.name==='beaver-body'&&!o.parent.userData.kind)body=o;});return body.position.y;};
 assert.notEqual(step(100),.36,'ordinary play bobs the walking body');
 reduce=true;for(const fn of changes)fn({matches:true});assert.equal(step(200),.36,'a preference change after load stops the bob');
 reduce=false;for(const fn of changes)fn({matches:false});assert.notEqual(step(300),.36,'turning the preference off restores motion');
 assert.equal(changes.length,1,'the scene subscribes once and reads the preference live');view.dispose();
});

async function foundingScene(){
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}}),[meadow,bend]=rules.SITES;
 const s={...habitat.freshHabitat({flexible:true,construction:true}),x:bend.x,z:bend.z+2};view.update(s,{yaw:0,distance:6.5,moving:false},16.667);
 const kinds={};scene.traverse(o=>{if(o.userData?.kind)kinds[o.userData.kind]??=[],kinds[o.userData.kind].push(o);});
 const site=id=>kinds['shelter-site'].find(o=>o.userData.site===id);
 const part=(id,kind)=>{let found;site(id).traverse(o=>{if(o.userData.kind===kind)found=o;});return found;};
 const tick=(state,time)=>view.update(state,{yaw:0,distance:6.5,moving:false},time);
 return {view,meadow,bend,s,kinds,site,part,tick};
}

test('shelter sites follow the rules stage, and the family follows the occupied home',async()=>{
 const {view,meadow,bend,s,kinds,site,part,tick}=await foundingScene();
 assert.equal(kinds['shelter-site'].length,2,'both shelter sites exist in the scene');
 assert.equal(site('bend').visible,true,'a nearby site is shown');assert.equal(part('bend','shelter-marker').visible,false,'nothing is marked before it is known');
 let next=structuredClone(s);next.known.bend=true;tick(next,33);
 assert.equal(part('bend','shelter-marker').visible,true,'a discovered site shows its marker');
 next=structuredClone(next);next.founding.sites.bend.wood=4;next.founding.sites.bend.stage=1;tick(next,50);
 assert.equal(part('bend','shelter-frame').visible,true,'stage 1 shows the framework');assert.equal(part('bend','shelter-shell').visible,false,'the shell waits for packing');
 next=structuredClone(next);next.founding.sites.bend.stage=2;next.founding.home='bend';next.founding.movedDay=next.day;tick(next,66);
 assert.equal(part('bend','shelter-shell').visible,true,'stage 2 shows the packed shelter');assert.equal(part('bend','shelter-flowers').visible,true,'a finished shelter shows its cosmetic reward');
 assert.equal(site('bend').userData.occupied,true);
 assert.equal(kinds['family-response'][0].userData.home,'bend','the family is drawn at the occupied home');
 const adult=kinds['family-adult'][0];assert.ok(Math.hypot(adult.position.x-bend.x,adult.position.z-bend.z)<5,'the adult stays near the new home');
 next=structuredClone(next);next.x=meadow.x;next.z=meadow.z+2;tick(next,83);
 const kit=kinds['family-kit'][0];assert.equal(kit.userData.surveying,true,'the kit comes along to a surveyed site');assert.ok(Math.hypot(kit.position.x-meadow.x,kit.position.z-meadow.z)<3,'the kit stands beside the surveyed site');
 assert.equal(site('meadow').userData.occupied,false);assert.equal(part('meadow','shelter-marker').visible,false,'an unknown site stays unmarked');
 view.dispose();
});

test('digging the bend shows its entrance mouth at the approach',async()=>{
 const {view,bend,s,kinds,tick}=await foundingScene();
 const mouth=kinds['site-entrance'][0];assert.equal(mouth.visible,false,'no mouth before digging');
 const dug=structuredClone(s);dug.founding.sites.bend.dug=1;tick(dug,33);
 assert.equal(mouth.visible,true);assert.ok(Math.hypot(mouth.position.x-bend.approach.x,mouth.position.z-bend.approach.z)<.01,'the mouth sits on the dug approach');
 view.dispose();
});


test('elevation cues follow actual excavation and water while dry-bank geometry stays fixed',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:1024,clientHeight:620,append(){}}),s=habitat.freshHabitat();let time=0;
 view.update(s,{yaw:0,distance:6.5},time+=17);const banks=[];scene.traverse(o=>{if(o.isMesh&&o.material.vertexColors)banks.push(o);});
 const sample=(x,z)=>{for(const bank of banks){const p=bank.geometry.getAttribute('position');for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)-x)<1e-5&&Math.abs(p.getZ(i)-z)<1e-5){const c=bank.geometry.getAttribute('color');return {height:p.getY(i),color:[c.getX(i),c.getY(i),c.getZ(i)],segments:bank.geometry.parameters.widthSegments};}}};
 const bank=sample(-6,1),bed=sample(-6,0);assert.equal(bed.segments,16,'cuts have half-unit visual sampling');
 s.channels.west=2;const before=JSON.stringify(s);view.update(s,{yaw:0,distance:6.5},time+=17);
 assert.ok(sample(-6,0).height<bed.height-.3);assert.ok(Math.abs(sample(-6,0).height-rules.groundHeight(-6,0,s))<1e-6);assert.notDeepEqual(sample(-6,0).color,bed.color,'dug bed gets a distinct soil treatment');
 assert.ok(sample(-6,1).height<bank.height,'actual sloping shoulder is sampled instead of an overlay wall');
 const positions=banks.map(b=>Array.from(b.geometry.getAttribute('position').array)),colors=banks.map(b=>Array.from(b.geometry.getAttribute('color').array));
 s.day=4;view.update(s,{yaw:0,distance:6.5},time+=17);
 assert.deepEqual(banks.map(b=>Array.from(b.geometry.getAttribute('position').array)),positions,'water-stage shading never moves ground');
 assert.notDeepEqual(banks.map(b=>Array.from(b.geometry.getAttribute('color').array)),colors,'wet shore updates with actual water');
 const alphas=new Set();scene.traverse(o=>{if(o.isMesh&&o.visible&&o.material.roughness===.3)alphas.add(o.material.opacity);});assert.ok(alphas.has(.48)&&alphas.has(.85),'shallow water reveals more bed than deep water');
 s.day=1;assert.equal(JSON.stringify(s),before,'appearance does not spend resources or alter state');view.dispose();
});

test('creek-facing lodge mouth follows the shared access probe and excavated bed without relocating the lodge',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:1024,clientHeight:620,append(){}}),s=habitat.freshHabitat();let time=0;
 view.update(s,{yaw:0,distance:6.5},time+=17);let entrance;scene.traverse(o=>{if(o.userData.kind==='lodge-entrance')entrance=o;});assert.ok(entrance.visible);
 assert.equal(entrance.position.x,rules.LODGE_APPROACH.x);assert.equal(entrance.position.z,rules.LODGE_APPROACH.z);const dryHeight=entrance.position.y;
 s.entrance=1;const before=JSON.stringify(s);view.update(s,{yaw:0,distance:6.5},time+=17);scene.updateMatrixWorld(true);
 assert.ok(entrance.position.y<dryHeight);assert.equal(entrance.position.y,rules.groundHeight(rules.LODGE_APPROACH.x,rules.LODGE_APPROACH.z,s));
 const bounds=new Three.Box3().setFromObject(entrance);assert.ok(bounds.max.y<rules.waterLevel(rules.LODGE_APPROACH.x,rules.LODGE_APPROACH.z,s),'protected entrance mouth is submerged');assert.equal(JSON.stringify(s),before);view.dispose();
});

test('high water is drawn as a murkier, wider surface and returns to the normal creek color when it falls',async()=>{
 let scene;
 class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
 const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:true})},ResizeObserver:class{observe(){}}});
 const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
 vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}});
 const s=habitat.freshHabitat({flexible:true,construction:true});s.x=-4;s.z=0;
 const tiles=()=>{const out=[];scene.traverse(o=>{if(o.isMesh&&o.visible&&o.geometry.type==='PlaneGeometry'&&o.geometry.parameters.width===1)out.push(o);});return out;};
 view.update(s,{yaw:0,distance:6.5},10);const normal=tiles();
 assert.ok(normal.length>0);assert.ok(normal.every(o=>o.material.color.getHexString()==='448f9f'),'normal creek color');
 const count=normal.length;
 view.update({...s,day:8},{yaw:0,distance:6.5},30);const high=tiles();
 assert.ok(high.every(o=>o.material.color.getHexString()==='7b8f66'),'high water is tinted');assert.ok(high.length>count,'high water covers more tiles near the player');
 assert.ok(high.some(o=>Math.abs(o.position.y-1.22)<1e-6||Math.abs(o.position.y-1.1)<1e-6),'tiles sit at the staged peak');
 view.update({...s,day:9},{yaw:0,distance:6.5},50);
  assert.equal(tiles().length,count);assert.ok(tiles().every(o=>o.material.color.getHexString()==='448f9f'),'the color returns with normal flow');view.dispose();
});

async function familySceneView(reduce){
  let scene;
  class Renderer{constructor(){this.domElement={};}setPixelRatio(){}setSize(){}render(s){scene=s;}dispose(){}}
  const context=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},...rules,...habitat,...placement,...journey,...construction,...flow,devicePixelRatio:1,window:{matchMedia:()=>({matches:reduce})},ResizeObserver:class{observe(){}}});
  const code=(await readFile(new URL('../playtest/explore-scene.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n').replace(/^import .*;\n/gm,'').replace('export function createExploreScene','function createExploreScene');
  vm.runInContext(code,context);const view=context.createExploreScene({clientWidth:900,clientHeight:760,append(){}}),kinds={};
  view.update(habitat.freshHabitat({flexible:true,construction:true}),{yaw:0,distance:6.5},16.667);
  scene.traverse(o=>{if(o.userData?.kind)kinds[o.userData.kind]??=[],kinds[o.userData.kind].push(o);});
  return {view,family:kinds['family-response'][0],adult:kinds['family-adult'][0],kit:kinds['family-kit'][0]};
}
const HOME_STATE=()=>({...habitat.freshHabitat({flexible:true,construction:true}),x:rules.LODGE.x,z:4.4}),FOLLOW={id:'supper',icon:'✦',text:'Food is home.',motion:'follow',seconds:12};

test('a follow scene brings the kit to the player, afloat in deep water, and ends without a trace',async()=>{
  const {view,family,adult,kit}=await familySceneView(false),home=HOME_STATE(),away={...home,x:7,z:-4,yaw:1.2};
  assert.ok(Math.hypot(away.x-rules.LODGE.x,away.z-rules.LODGE.z)>16,'the player is far from home');
  view.update(home,{yaw:0,distance:6.5,active:true,scene:FOLLOW},100);assert.equal(family.userData.scene,'supper');
  view.update(away,{yaw:0,distance:6.5,active:true,scene:FOLLOW},200);
  assert.equal(family.visible,true,'the family stays on screen away from home during the scene');assert.equal(adult.visible,false,'only the kit comes along');
  const gap=Math.hypot(kit.position.x-away.x,kit.position.z-away.z);
  assert.ok(gap>1.1&&gap<1.3,'the kit trots beside the player ('+gap.toFixed(2)+' units)');
  assert.ok(Math.abs(kit.position.x-away.x-Math.cos(away.yaw)*1.1+Math.sin(away.yaw)*.6)<1e-9&&Math.abs(kit.position.z-away.z-Math.sin(away.yaw)*1.1-Math.cos(away.yaw)*.6)<1e-9,'at the player\'s right hand');
  assert.equal(kit.rotation.y,Math.atan2(-(away.x-kit.position.x),-(away.z-kit.position.z)),'a still player is looked at');
  view.update(away,{yaw:0,distance:6.5,active:true,moving:true,scene:FOLLOW},300);assert.equal(kit.rotation.y,-away.yaw,'a moving player sets the heading');
  const deep={...home,x:0,z:6};
  view.update(deep,{yaw:0,distance:6.5,active:true,scene:FOLLOW},400);
  assert.equal(rules.movementMode(kit.position.x,kit.position.z,deep),'swimming','the kit\'s place is deep water');
  assert.ok(Math.abs(kit.position.y-(rules.waterLevel(kit.position.x,kit.position.z,deep)-.1))<1e-9,'the kit floats instead of walking the bed');assert.equal(kit.getObjectByName('beaver-body').scale.y,.8);
  view.update(deep,{yaw:0,distance:6.5,active:true},500);
  assert.equal(family.userData.scene,null,'the scene cue is dropped');assert.equal(kit.getObjectByName('beaver-body').scale.y,1);
  view.update(away,{yaw:0,distance:6.5,active:true},600);assert.equal(family.visible,false,'away from home and without a scene the family is not drawn');view.dispose();
});

test('reduced motion keeps the family still while a scene is shown',async()=>{
  const {view,adult,kit}=await familySceneView(true),kitBefore=kit.position.clone(),adultBefore=adult.position.clone();
  for(const [i,s] of [HOME_STATE(),{...HOME_STATE(),x:7,z:-4,yaw:1.2}].entries()){
    view.update(s,{yaw:0,distance:6.5,active:true,moving:true,scene:FOLLOW},100+i*100);
    assert.ok(kit.position.equals(kitBefore),'the kit keeps its place under a follow cue');
  }
  assert.ok(adult.position.equals(adultBefore),'the adult keeps its place');
  for(const motion of ['explore','swim','highBank','wait'])view.update(HOME_STATE(),{yaw:0,distance:6.5,active:true,scene:{...FOLLOW,id:'newHome',motion}},300);
  assert.ok(kit.position.equals(kitBefore)&&adult.position.equals(adultBefore),'no cue moves the family');view.dispose();
});

test('the new-home and wet-chamber cues circle the shelter and wait on the bank',async()=>{
  const {view,family,adult,kit}=await familySceneView(false),home=HOME_STATE(),explore={...FOLLOW,id:'newHome',motion:'explore'};
  const radius=()=>Math.hypot(kit.position.x-rules.LODGE.x,kit.position.z-rules.LODGE.z);
  view.update(home,{yaw:0,distance:6.5,active:true,scene:explore},100);
  assert.ok(Math.abs(radius()-1.6)<1e-9,'the kit circles the shelter clear of its shell');
  const first=kit.position.clone(),heading=[-Math.sin(kit.rotation.y),-Math.cos(kit.rotation.y)];
  view.update(home,{yaw:0,distance:6.5,active:true,scene:explore},200);
  const moved=kit.position.clone().sub(first);
  assert.ok(Math.hypot(moved.x,moved.z)>.05&&Math.abs(radius()-1.6)<1e-9,'the kit travels around the shelter');
  assert.ok(Math.abs(moved.x*heading[0]+moved.z*heading[1])/Math.hypot(moved.x,moved.z)>.99,'facing the way it travels');
  const den=habitat.freshHabitat({flexible:true,construction:true}),bend=rules.SITES[1];
  den.ledger.woodHarvested=den.ledger.woodUsed=4;den.ledger.mudGathered=den.ledger.mudUsed=2;den.mudBanks.near-=2;
  den.founding.sites.bend={dug:1,stage:2,wood:0,mud:0,raised:0};den.founding.home='bend';den.founding.movedDay=1;den.journey.broughtHome=1;den.day=8;den.x=bend.x;den.z=bend.z+2.2;
  assert.equal(journey.familyOutlook(den).mood,'flooded','the den chamber is wet on the peak day');
  const homeGap=Math.hypot(bend.x-bend.approach.x,bend.z-bend.approach.z);
  view.update(den,{yaw:0,distance:6.5,active:true,scene:{...FOLLOW,id:'wetChamber',motion:'highBank'}},300);
  assert.equal(family.userData.home,'bend');assert.equal(adult.visible,true);
  for(const beaver of [adult,kit]){
    assert.ok(Math.hypot(beaver.position.x-bend.approach.x,beaver.position.z-bend.approach.z)>homeGap,'the family waits farther from the creek than the chamber');
    assert.equal(beaver.position.y,rules.groundHeight(beaver.position.x,beaver.position.z,den),'on the bank instead of swimming');
  }
  view.update(den,{yaw:0,distance:6.5,active:true,scene:{...FOLLOW,id:'worry',motion:'wait'}},400);
  assert.equal(adult.position.y,rules.groundHeight(adult.position.x,adult.position.z,den),'the wait cue keeps the adult out of the water');
  for(const beaver of [adult,kit]){
    assert.ok(Math.hypot(beaver.position.x-bend.approach.x,beaver.position.z-bend.approach.z)>homeGap,'the wait cue keeps the '+beaver.userData.kind+' behind the home');
    assert.equal(beaver.position.y,rules.groundHeight(beaver.position.x,beaver.position.z,den),'standing, not submerged');
  }
  view.update(den,{yaw:0,distance:6.5,active:true},500);
  assert.equal(adult.position.y,rules.waterLevel(adult.position.x,adult.position.z,den)-.1,'without a cue the adult swims on the flooded approach');view.dispose();
});
