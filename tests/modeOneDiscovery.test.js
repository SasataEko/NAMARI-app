import test from 'node:test';
import assert from 'node:assert/strict';
import {discoveryProgress} from '../src/data/modeOneDiscovery.js';
import {translateText} from '../src/uiLocale.js';
import {hintText} from '../src/data/modeOneHints.js';
test('multi-answer progress counts discoveries, not the next question index',()=>{
 const targets=[0,2];assert.deepEqual(discoveryProgress(targets,new Set()),{found:0,total:2,remaining:2,text:'答え：0/2 発見',note:''});
 assert.deepEqual(discoveryProgress(targets,new Set([0])),{found:1,total:2,remaining:1,text:'答え：1/2 発見',note:'もう1か所あるよ。'});
 assert.equal(discoveryProgress(targets,new Set([0,2])).text,'答え：2/2 発見');assert.equal(discoveryProgress(targets,new Set([0,2])).note,'');
 assert.equal(discoveryProgress(targets,new Set([0,1])).found,1);
});
test('requested wording has complete Chinese display equivalents',()=>{
 assert.equal(hintText.accentAdjust,'聞こえた音声のアクセントに調整しよう');
 for(const text of [hintText.accentAdjust,'答え：1/2 発見','もう1か所あるよ。'])assert.notEqual(translateText(text,'zh-CN'),text);
});

import fs from 'node:fs';
import {lessonQuestionHints} from '../src/data/modeOneHints.js';
import {tutorialDefinition,rhythmAnswer,tutorials} from '../src/data/tutorials.js';
import {normalAccent} from '../src/data/accentBaseline.js';
test('all real accent and mora headings read only their own reference state',()=>{
 const library=JSON.parse(fs.readFileSync('public/content/library.json','utf8'));
 for(const q of [...tutorials,...library.modeOneLevels].filter(q=>['diyMora','diyAccent'].includes(q.mode))){
  const definition=q.mode==='diyMora'?rhythmAnswer(q):tutorialDefinition(q,library),normal=normalAccent(q),hints=lessonQuestionHints(q,definition,normal,normal);
  assert.ok(hints.length);if(q.mode==='diyAccent')assert.equal(hints[0].text,'聞こえた音声のアクセントに調整しよう');else assert.ok(hints.every(h=>h.text!==hintText.accentAdjust));
 }
});
