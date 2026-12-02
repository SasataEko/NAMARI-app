import test from 'node:test';
import assert from 'node:assert/strict';
import {registries,validateRecord} from '../src/legacyContract.js';
import {destination,sumTree,meanTree} from '../src/contract.js';
test('server has all current Mode1/Mode2 registry versions',()=>{assert.ok(registries.mode1.length>=20);assert.ok(registries.mode2.length>=8);});
test('URL-provided research or pilot source never grants authorization',()=>{const p={collectionChannel:'research',participantId:'x',app_version:'v',studyMode:'research'},c={enabled:true,studyVersions:['v'],publicVersions:['v']};assert.throws(()=>destination(p,{},c),/RESEARCH_ENROLLMENT/);assert.equal(destination({...p,collectionChannel:'public',studyMode:'test',source:'pilot'},{},c).source,'public');});
test('counter deltas reverse exactly and preserve independent denominators',()=>{const a={noticed:[1,1],pattern:[{a:1,b:0},{c:0}]},b={noticed:[1,0],pattern:[{a:0,b:1},{c:0}]};assert.deepEqual(sumTree(sumTree(a,b),b,-1),a);assert.deepEqual(meanTree(sumTree(a,b),2),{noticed:[1,.5],pattern:[{a:.5,b:.5},{c:0}]});});
