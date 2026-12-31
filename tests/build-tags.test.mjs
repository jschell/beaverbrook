import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';

// The build stamps one release tag across the whole module graph: a returning browser either keeps
// the previous release together or fetches this one whole, so mixed old and new modules cannot
// assemble, and every module keeps exactly one URL — and therefore one instance, water cache
// included. Source imports stay canonical plain URLs; only the built output is tagged.
test('the build stamps one release tag across the whole module graph',async()=>{
  const output=execFileSync(process.execPath,['scripts/build.mjs'],{encoding:'utf8'});
  const release=/release (\S+) /.exec(output);assert.ok(release,'the build reports its release id');
  const id=release[1];
  const html=await readFile('dist/playtest/explore.html','utf8');
  assert.ok(html.includes(`src="explore-app.mjs?v=${id}"`),'the entry module carries the release tag');
  assert.ok(html.includes(`href="explore.css?v=${id}"`),'the stylesheet carries the release tag');
  const files=(await readdir('dist/playtest',{recursive:true})).filter(f=>f.endsWith('.mjs'));
  const urls=new Map();let stamped=0,vendored=0;
  for(const file of files){
    const text=await readFile(join('dist/playtest',file),'utf8');
    for(const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*)(['"])(\.\.?\/[^' "?]+)(\?[^'"]*)?\1/g)){
      const spec=m[2],query=m[3]||'';
      if(spec.startsWith('./vendor/')){assert.equal(query,'',file+' leaves the vendored three build cached');vendored++;continue;}
      assert.equal(query,'?v='+id,file+' stamps '+spec);
      const set=urls.get(spec)??new Set();set.add(spec+query);urls.set(spec,set);stamped++;
    }
  }
  assert.ok(stamped>40,'the module graph is stamped');assert.ok(vendored>=3,'the vendored three imports are untouched');
  for(const [spec,set]of urls)assert.equal(set.size,1,spec+' is imported under '+[...set].join(' and '));
  assert.ok(urls.has('./explore-rules.mjs')&&urls.has('./habitat-rules.mjs'),'the live rules modules are covered');
});

test('source imports stay canonical: no cache-busting tags outside the build',async()=>{
  for(const file of (await readdir('playtest',{recursive:true})).filter(f=>f.endsWith('.mjs'))){
    const text=await readFile(join('playtest',file),'utf8');
    assert.doesNotMatch(text,/(?:\bfrom|\bimport)\s*['"][^'"]+\.mjs\?v=/,'playtest/'+file+' imports a tagged module URL');
  }
});
