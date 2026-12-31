import test from 'node:test';
import assert from 'node:assert/strict';
import {registries,validateRecord} from '../src/legacyContract.js';
import {destination,sumTree,meanTree} from '../src/contract.js';
test('server has all current Mode1/Mode2 registry versions',()=>{assert.ok(registries.mode1.length>=20);assert.ok(registries.mode2.length>=8);});
test('URL-provided research or pilot source never grants authorization',()=>{const p={collectionChannel:'research',participantId:'x',app_version:'v',studyMode:'research'},c={enabled:true,studyVersions:['v'],publicVersions:['v']};assert.throws(()=>destination(p,{},c),/RESEARCH_ENROLLMENT/);assert.equal(destination({...p,collectionChannel:'public',studyMode:'test',source:'pilot'},{},c).source,'public');});
test('counter deltas reverse exactly and preserve independent denominators',()=>{const a={noticed:[1,1],pattern:[{a:1,b:0},{c:0}]},b={noticed:[1,0],pattern:[{a:0,b:1},{c:0}]};assert.deepEqual(sumTree(sumTree(a,b),b,-1),a);assert.deepEqual(meanTree(sumTree(a,b),2),{noticed:[1,.5],pattern:[{a:.5,b:.5},{c:0}]});});

test('all continuous accent references accept finished responses without binary correctness',()=>{
 const rows=registries.mode1.filter(r=>r.definition.interactionVersion==='accent-reproduction-v1');assert.equal(new Set(rows.map(r=>r.levelId)).size,6);
 for(const row of rows){const values=row.definition.pitchReproduction.referenceSemitones,p={id:'00000000-0000-4000-8000-000000000001',participantId:'00000000-0000-4000-8000-000000000002',attemptId:'00000000-0000-4000-8000-000000000003',gameMode:'mode1',studyMode:'test',levelId:row.levelId,recordingId:row.recordingId,levelVersion:row.levelVersion,mode1Definition:row.definition,createdAt:'2026-12-25T16:00:05.000Z',startedAt:'2026-12-25T16:00:00.000Z',responseDurationMs:5000,totalDurationMs:5000,listenedMs:2000,audioPlayed:true,audioPlayCount:2,audioReplayCount:1,completed:true,feedbackUnclear:null,feedbackClickedAt:null,feedbackSource:null,events:[{kind:'finish',atMs:5000,relativeSemitones:values,referenceSemitones:values,reproductionScore:100}]};
 const result=validateRecord(p);assert.equal(result.type,'mode1');assert.equal(result.analysis.completed,true);assert.equal(result.analysis.accuracy,null);assert.equal(result.analysis.errorCount,null);
 }
});
