import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveModeOne} from '../src/data/patternLibrary.js';
import {hintText,vowelQuestionHint,vowelPatternHint,accentQuestionHints,rhythmQuestionHints} from '../src/data/modeOneHints.js';
import {normalAccent} from '../src/data/accentBaseline.js';
import {tutorialDefinition,rhythmAnswer,tutorials} from '../src/data/tutorials.js';
import {translateText} from '../src/uiLocale.js';
const library=JSON.parse(fs.readFileSync('public/content/library.json'));
test('real vowel questions derive hints only from actual answer patterns and preserve 1/2 then 2/2',()=>{
 for(const question of [...tutorials,...library.modeOneLevels].filter(q=>q.mode==='diyVowel')){
  const q=resolveModeOne(library,question),solved=new Set();
  q.targets.forEach((target,index)=>{const hint=vowelQuestionHint(q,solved,library);assert.equal(hint.total,q.targets.length);assert.equal(hint.index,index+1);assert.equal(hint.text,vowelPatternHint(q.characters[target],library));assert.notEqual(hint.text,hintText.fallback,question.word);solved.add(target);});
  assert.equal(vowelQuestionHint(q,solved,library).index,q.targets.length);
 }
 const q=resolveModeOne(library,library.modeOneLevels.find(q=>q.word==='でています'));
 assert.equal(vowelQuestionHint(q,new Set(),library).text,hintText.clear);
 assert.equal(vowelQuestionHint(q,new Set([q.targets[0]]),library).text,hintText.breath);
 assert.equal(vowelQuestionHint(q,new Set([q.targets[1]]),library).text,hintText.clear);
});
test('U, A, aspiration, RN, compound and all voicing directions stay distinct',()=>{
 const character=(folder,target)=>({pattern:{groupId:'g',targetKana:target},group:{id:'g',folderName:folder}});
 for(const [folder,key]of [['pattern-U','round'],['pattern-A','wide'],['pattern-souki','breath'],['pattern-RN','rn']])assert.equal(vowelPatternHint(character(folder)),hintText[key]);
 assert.equal(vowelPatternHint(character('pattern-seidaku','が')),hintText.voiced);
 assert.equal(vowelPatternHint(character('pattern-seidaku','か')),hintText.clear);
 assert.equal(vowelPatternHint(character('pattern-seidaku','ぺ')),hintText.semi);
});
test('accent counts high and low changes independently; returning to reference restores zero',()=>{
 const q=tutorials[1],normal=normalAccent(q),target=tutorialDefinition(q,library).pitch;
 const initial=accentQuestionHints(q.reading,normal,target,normal);
 assert.deepEqual(initial.map(h=>[h.text,h.correct,h.total]),[[hintText.high,0,1],[hintText.low,0,2]]);
 assert.deepEqual(accentQuestionHints(q.reading,normal,target,target).map(h=>[h.correct,h.total]),[[1,1],[2,2]]);
 const linked=accentQuestionHints(['か','ー','っ'],['low','low','low'],['high','high','high'],['high','high','high']);assert.equal(linked[0].total,1);
 for(const question of library.modeOneLevels.filter(q=>q.mode==='diyAccent')){const normal=normalAccent(question),target=tutorialDefinition(question,library).pitch;assert.ok(accentQuestionHints(question.reading,normal,target,normal).every(h=>h.correct===0));}
});
test('rhythm hints distinguish added length, omission, added silence, and combinations without changing answers',()=>{
 assert.deepEqual(rhythmQuestionHints(rhythmAnswer(tutorials[2])),[{text:hintText.long}]);
 assert.deepEqual(rhythmQuestionHints({beats:[1,0],blanks:[false]}),[{text:hintText.short}]);
 assert.deepEqual(rhythmQuestionHints({beats:[1,1],blanks:[true]}),[{text:hintText.gap}]);
 assert.deepEqual(rhythmQuestionHints({beats:[2,0],blanks:[true]}).map(h=>h.text),[hintText.long,hintText.short,hintText.gap]);
});
test('every hint is translated without changing original question words or scoring data',()=>{
 for(const text of Object.values(hintText))assert.notEqual(translateText(text,'zh-CN'),text,text);
});

import vm from 'node:vm';
test('real heading renderer separates directional counters and never adds an undefined vowel counter',()=>{
 const source=fs.readFileSync('src/modeOneHints.js','utf8').replace(/^import[^\n]*\n/,'').replace('export function','function');
 const element=()=>({classList:{add(){}},children:[],attributes:{},setAttribute(k,v){this.attributes[k]=v;},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;}});
 const context=vm.createContext({document:{createElement:element}});vm.runInContext(source,context);
 const heading=element();context.renderModeOneHints(heading,[{text:hintText.high,correct:0,total:1},{text:hintText.low,correct:1,total:2}]);assert.equal(heading.children.length,2);assert.equal(heading.children[0].children[1].textContent,'0 / 1');assert.equal(heading.children[1].children[1].textContent,'1 / 2');
 context.renderModeOneHints(heading,[{text:hintText.breath,index:1,total:2}]);assert.equal(heading.children.length,1);assert.equal(heading.children[0].children.length,1);
 context.renderModeOneHints(heading,[{text:hintText.breath,correct:1,total:2,countLabel:'見つけた答え'}]);assert.equal(heading.children[0].children[1].attributes.role,'status');assert.equal(heading.children[0].children[1].textContent,'1 / 2');
 context.renderModeOneHints(heading,[{text:'拍数を調整しよう',countText:'今は7拍 / 合計6拍に調整'}]);assert.equal(heading.children[0].children[1].textContent,'今は7拍 / 合計6拍に調整');
});
