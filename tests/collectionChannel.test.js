import test from 'node:test';
import assert from 'node:assert/strict';
import {deploymentContext,selectCollectionConfig,channelForRecord} from '../src/data/collectionChannel.js';
test('public source links capture only explicit allowed sources; formal cannot be enabled by a URL',()=>{
 for(const source of ['pilot','speaker','public','dev']){const c=deploymentContext({search:'?source='+source});assert.equal(c.source,source);assert.equal(c.collectionChannel,'public');assert.equal(c.studyMode,'test');assert.ok(c.appVersion);}
 assert.equal(deploymentContext({search:'?source=research'}).source,'public');assert.equal(deploymentContext({development:true}).source,'dev');assert.equal(deploymentContext({search:'?edition=research'}).reservedResearchLink,true);
 const formal=deploymentContext({edition:'research',appVersion:'frozen-v1',search:'?source=dev'});assert.equal(formal.source,'research');assert.equal(formal.studyMode,'research');assert.equal(formal.appVersion,'frozen-v1');
});
test('missing or disabled formal endpoint never falls back to the existing public endpoint; retries retain captured channel',()=>{
 const config={endpoint:'public-old',channels:{public:{enabled:true,endpoint:'public'},research:{enabled:false,endpoint:null}}};
 assert.equal(selectCollectionConfig(config,'public').endpoint,'public');assert.throws(()=>selectCollectionConfig(config,'research'));assert.throws(()=>selectCollectionConfig({endpoint:'legacy'},'research'));
 assert.equal(channelForRecord({source:'pilot'}),'public');assert.equal(channelForRecord({collectionChannel:'research'}),'research');
 const ready={channels:{public:{enabled:true,endpoint:'one'},research:{enabled:true,endpoint:'two'}}};assert.equal(selectCollectionConfig(ready,channelForRecord({collectionChannel:'public'})).endpoint,'one');assert.equal(selectCollectionConfig(ready,channelForRecord({collectionChannel:'research'})).endpoint,'two');
});

test('formal and public cannot share an endpoint even when both flags are enabled',()=>{assert.throws(()=>selectCollectionConfig({channels:{public:{enabled:true,endpoint:'same'},research:{enabled:true,endpoint:'same'}}},'research'));});
