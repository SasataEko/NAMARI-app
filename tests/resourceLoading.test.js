import test from 'node:test';import assert from 'node:assert/strict';
import {readLibrary,writeLibrary} from '../src/data/projectLibrary.js';
test('library reads share requests but return separate editable drafts; save invalidates',async()=>{
 const original=globalThis.fetch;let reads=0;globalThis.fetch=async(url,opts)=>({ok:true,json:async()=>opts?.method?{ok:true}:{revision:++reads,glyphs:[{kana:'く'}]}});
 try{const [a,b]=await Promise.all([readLibrary(),readLibrary()]);assert.equal(reads,1);a.glyphs[0].kana='changed';assert.equal(b.glyphs[0].kana,'く');assert.equal((await readLibrary()).glyphs[0].kana,'く');await writeLibrary({});assert.equal((await readLibrary()).revision,2);}finally{globalThis.fetch=original;}
});
import {titleCover} from '../src/titleCover.js';
test('lossless WebP title art retains PNG fallback and eight animated layer wrappers',()=>{const html=titleCover();assert.equal((html.match(/type="image\/webp"/g)||[]).length,9);assert.equal((html.match(/<picture class="title-layer/g)||[]).length,8);assert.equal((html.match(/\.png/g)||[]).length,11);assert.ok(html.includes('style="--layer:10"'));});
