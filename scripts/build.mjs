import {mkdir,copyFile,cp,readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const out=process.argv[2]||'dist';
await mkdir(out+'/playtest/vendor',{recursive:true});
await cp('playtest',out+'/playtest',{recursive:true});
await copyFile('playtest/index.html',out+'/index.html');
for(const name of ['three.module.js','three.core.js'])await copyFile('node_modules/three/build/'+name,out+'/playtest/vendor/'+name);
await copyFile('node_modules/three/LICENSE',out+'/playtest/vendor/THREE-LICENSE.txt');
await copyFile('playtest/redirect.html',out+'/index.html');

// One release tag for the whole module graph, derived from the source contents. A returning
// browser keeps the previous release together or fetches this one whole; mixed old and new
// modules cannot assemble. Source imports stay canonical plain URLs, so each module has exactly
// one URL and one instance (the water cache included); only the built output carries the tag.
// The vendored three build keeps its plain URL so it stays cached across releases.
const release=createHash('sha256');
// Line endings are normalized into the hash so a CRLF worktree and an LF checkout of the same
// content produce the same release id and returning browsers keep their cache.
for(const file of (await readdir('playtest',{recursive:true})).filter(f=>/\.(mjs|html|css)$/.test(f)).sort())release.update(file).update((await readFile(join('playtest',file))).toString('utf8').replace(/\r/g,''));
for(const name of ['three.module.js','three.core.js'])release.update(name).update((await readFile('node_modules/three/build/'+name)).toString('utf8').replace(/\r/g,''));
const id=release.digest('base64url').slice(0,10);
const files=(await readdir(out+'/playtest',{recursive:true})).filter(f=>/\.(mjs|html)$/.test(f));
const importSpec=/((?:\bfrom|\bimport)\s*)(['"])(\.\.?\/(?!vendor\/)[^'"]+\.mjs)(?:\?v=[^'"]*)?\2/g;
const assetSpec=/((?:src|href)\s*=\s*)(["'])([^"']*?\.(?:mjs|css))(?:\?v=[^"']*)?\2/g;
for(const file of files){
  const path=join(out,'playtest',file),text=await readFile(path,'utf8');
  const stamped=file.endsWith('.html')?text.replace(assetSpec,`$1$2$3?v=${id}$2`):text.replace(importSpec,`$1$2$3?v=${id}$2`);
  if(stamped!==text)await writeFile(path,stamped);
}
const seen=new Map(),problems=[];let tagged=0,vendored=0;
for(const file of files.filter(f=>f.endsWith('.mjs'))){
  const text=await readFile(join(out,'playtest',file),'utf8');
  for(const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*)(['"])(\.\.?\/[^' "?]+)(\?[^'"]*)?\1/g)){
    const spec=m[2],query=m[3]||'';
    if(spec.startsWith('./vendor/')){if(query)problems.push(file+' tags the vendored '+spec);else vendored++;continue;}
    if(!spec.endsWith('.mjs'))continue;
    if(query!=='?v='+id)problems.push(file+' imports '+spec+(query?' as '+query:' untagged'));
    const urls=seen.get(spec)??new Set();urls.add(spec+query);seen.set(spec,urls);tagged++;
  }
}
for(const [spec,urls]of seen)if(urls.size>1)problems.push(spec+' is imported under '+[...urls].join(' and '));
const html=await readFile(join(out,'playtest/explore.html'),'utf8');
if(!html.includes(`src="explore-app.mjs?v=${id}"`))problems.push('the explore entry module is not stamped');
if(!html.includes(`href="explore.css?v=${id}"`))problems.push('the explore stylesheet is not stamped');
if(!tagged)problems.push('no module import was stamped at all');
if(problems.length)throw new Error('module graph check failed:\n'+problems.join('\n'));
console.log('release '+id+' · '+tagged+' imports stamped · '+vendored+' vendor imports left cached');
