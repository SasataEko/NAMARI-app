import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
test('play exit follows the originating list, including DIY, after confirmation',async()=>{
 const source=fs.readFileSync('src/gameExit.js','utf8').split('\n').filter(l=>!l.startsWith('import ')).join('\n').replaceAll('export ','');
 for(const [mode,target] of [['mode1','chapterLevels'],['mode1','diy'],['mode2','exploration']]){
  let handler;const calls=[],app={addEventListener:(name,fn)=>handler=fn,querySelector:sel=>mode==='mode1'?sel.includes('[data-mode-one]'):sel.includes('.m3-canvas')};
  const context=vm.createContext({app,onExit:(...args)=>calls.push(args)});vm.runInContext(source+';confirmGameExit=async()=>true;installGameExitGuard(app,onExit);',context);
  await handler({target:{closest:()=>({dataset:{back:target}})},preventDefault(){},stopImmediatePropagation(){}});
  assert.deepEqual(calls,[[mode,target]]);
 }
});
test('selection menus return through the immediate parent',()=>{
 const source=fs.readFileSync('src/main.js','utf8');
 const chapter=source.slice(source.indexOf('async function renderChapterLevels()'),source.indexOf('function renderAccentChallenge'));
 assert.ok(chapter.includes('data-back="challenges"'));
 assert.ok(source.includes("titleReturn('modes')}<div data-exploration>"));
 const fn=source.slice(source.indexOf('function titleReturn('),source.indexOf('function bottomNav(')),c=vm.createContext({});vm.runInContext(fn,c);
 assert.ok(c.titleReturn().includes('data-back="home"'));assert.ok(c.titleReturn('modes').includes('data-back="modes"'));
});
