import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {channelForRecord,currentCollectionContext,channelKey,selectCollectionConfig} from '../src/data/collectionChannel.js';
import {boundedSubmission} from '../src/submissionNotice.js';
function transport(receipt){
 const data=new Map(),posts=[],remembered=[];
 const localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const context=vm.createContext({channelForRecord,currentCollectionContext,channelKey,selectCollectionConfig,URL,URLSearchParams,TextEncoder,AbortController,crypto:crypto.webcrypto,localStorage,setTimeout,clearTimeout,console,assertResearchUpload:async()=>{},directoryConnected:()=>false,rememberDelivery:(r,s)=>remembered.push([r.id,s]),fetch:async(url,options)=>{if(options?.method==='POST'){posts.push(JSON.parse(options.body));return {};}return {ok:true,json:async()=>({enabled:true,endpoint:'https://script.google.com/macros/s/test/exec',timeoutMs:5000})};}});
 const source=fs.readFileSync('src/data/legacySheetsTransport.js','utf8').split('\n').filter(l=>!l.startsWith('import ')).join('\n').replaceAll('export ','').replaceAll('import.meta.env?.BASE_URL',"'/NAMARI-app/'").replaceAll('import.meta.env?.DEV','false');
 vm.runInContext(source,context);context.jsonp=receipt;
 const record={schemaType:'study_event',id:crypto.randomUUID(),participantId:crypto.randomUUID(),gameMode:'mode1',event_type:'survey',studyMode:'test',app_version:'test-app'};
 return {context,record,posts,remembered,data};
}
test('UI deadline means awaiting receipt, not rejected or cancelled; the original request can still finish',async()=>{
 let finish;const saving=new Promise(resolve=>finish=resolve);
 await assert.rejects(boundedSubmission(saving,1),e=>e.code==='SUBMISSION_PENDING');
 finish({sync:{status:'synced'}});assert.equal((await saving).sync.status,'synced');
});
test('bulk retry reconciles a saved survey receipt without another POST and removes its outbox entry',async()=>{
 const t=transport(async()=>({ok:true,received:true}));
 t.data.set('kotoba-cloud-outbox-v1',JSON.stringify([{...t.record,levelVersion:'test-app'}]));
 assert.equal((await t.context.retryPending(t.record,{id:'study-event'})).status,'synced');
 assert.equal(t.posts.length,0);assert.deepEqual(JSON.parse(t.data.get('kotoba-cloud-outbox-v1')),[]);assert.deepEqual(t.remembered,[[t.record.id,'synced']]);
});
test('a missing receipt retries the original survey once, keeping its ID and test lane',async()=>{
 let calls=0;const t=transport(async()=>({ok:true,received:++calls>1}));
 const answer=await t.context.retryPending(t.record,{id:'study-event'});
 assert.equal(answer.status,'synced');assert.equal(t.posts.length,1);assert.equal(t.posts[0].response.id,t.record.id);assert.equal(t.posts[0].response.studyMode,'test');assert.equal(t.posts[0].action,'submit_study_event');
});
test('resending while the same survey is awaiting a receipt shares the existing request',async()=>{
 let acknowledge;const gate=new Promise(resolve=>acknowledge=resolve),t=transport(()=>gate);
 t.data.set('kotoba-cloud-outbox-v1',JSON.stringify([{...t.record,levelVersion:'test-app'}]));
 const first=t.context.sendPending(t.record.id),retry=t.context.sendPending(t.record.id,{checkReceiptFirst:true});
 assert.equal(first,retry);acknowledge({ok:true,received:true});await first;assert.equal(t.posts.length,1);
});

test('Mode2 saves the raw answer and returns its preview before the receipt; personal data is unchanged',async()=>{
 const memory=new Map(),localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
 let acknowledge;const gate=new Promise(resolve=>acknowledge=resolve);
 const rules={version:'test',minResponseMs:1,maxResponseMs:999999,minListenedMs:1,excludeFlags:[]};
 const c=vm.createContext({localStorage,structuredClone,URLSearchParams,location:{search:''},studyMetadata:()=>({}),studyConfig:{qualityRules:rules},recordingIdFor:l=>l.recordingId,qualityCheckFor:()=>null,queueAndSend:()=>gate,rememberDelivery(){}});
 const source=fs.readFileSync('src/data/explorationStore.js','utf8').split(String.fromCharCode(10)).filter(l=>!l.startsWith('import ')&&!l.startsWith('export {')).join(String.fromCharCode(10)).replaceAll('export ','').replaceAll('import.meta.env?.DEV','false');
 vm.runInContext(source,c);
 const record={id:crypto.randomUUID(),studyMode:'test',noticed:[true],pattern:['pattern-a'],audioPlayed:true,responseDurationMs:5000,listenedMs:1000};
 const result=await c.saveExploration(record,{id:'test',recordingId:'test-recording',characters:[{text:'か'}]},{waitForSync:false});
 assert.equal(result.sync.status,'pending');assert.equal(c.readRawResponses().length,1);assert.equal(result.pattern[0],'pattern-a');assert.ok(!JSON.stringify(result).includes('deliveryPromise'));
 acknowledge({status:'synced'});await result.deliveryPromise;assert.equal(result.sync.status,'synced');assert.equal(result.pattern[0],'pattern-a');
});

test('batched acknowledgement prunes received and owner-reset records with no duplicate POST',async()=>{
 const t=transport(async(_endpoint,q)=>({ok:true,receipts:Object.fromEntries(JSON.parse(q.items).map((r,i)=>[r.id,i?{received:false,deleted:true}:{received:true}]))}));
 const second={...t.record,id:crypto.randomUUID()},rows=[t.record,second];t.data.set('kotoba-cloud-outbox-v1',JSON.stringify(rows));await t.context.checkReceipts(rows);
 assert.equal(t.posts.length,0);assert.deepEqual(JSON.parse(t.data.get('kotoba-cloud-outbox-v1')),[]);assert.deepEqual(t.remembered,[[t.record.id,'synced'],[second.id,'discarded']]);
});
test('concurrent delivery is bounded to two active submissions',async()=>{
 let release;const gate=new Promise(r=>release=r),t=transport(()=>gate),rows=Array.from({length:5},()=>({...t.record,id:crypto.randomUUID(),levelVersion:'test-app'}));t.data.set('kotoba-cloud-outbox-v1',JSON.stringify(rows));
 const work=rows.map(r=>t.context.sendPending(r.id));await new Promise(r=>setTimeout(r,10));assert.equal(t.posts.length,2);release({ok:true,received:true});await Promise.all(work);assert.equal(t.posts.length,5);
});
