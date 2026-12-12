import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/data/firestoreTransport.js',import.meta.url),'utf8');
function harness(storage,send,{online=true,uploadsEnabled=true}={}){
 let s=source.replace(/^import .*;\r?\n/gm,'').replace(/export /g,'').replaceAll('import.meta.env','({DEV:false})');
 const start=s.indexOf('async function recordsClient()'),end=s.indexOf('async function api(',start);
 s=s.slice(0,start)+`async function recordsClient(){return {call: async data=>({data:data.action==='accessPolicy'?{uploadsEnabled:${uploadsEnabled},source:'${uploadsEnabled?'public':'pilot'}'}:await send(data)})};}\n`+s.slice(end);
 const ledger=[],context=vm.createContext({localStorage:storage,navigator:{onLine:online},send,participantId:()=>record.participantId,rememberDelivery:(r,status)=>ledger.push({id:r.id,status}),currentCollectionContext:()=>({collectionChannel:'public'}),channelForRecord:r=>r.collectionChannel||'public',attachLevelVersion:async r=>({...r,levelVersion:'fixture'}),setTimeout:()=>1,clearTimeout:()=>{},console});
 vm.runInContext(s+'\nglobalThis.apiUnderTest={queueFirestore,sendFirestore,readQueue,retryFirestorePending};',context);return {...context.apiUnderTest,ledger};
}
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};};
const record={id:'record-fixed-00000001',participantId:'person-fixed-00000001',storageBackend:'firestore',levelVersion:'fixture',collectionChannel:'public',gameMode:'mode2'};
test('offline durable queue survives module/page reload and syncs original ID after network recovery',async()=>{
 const storage=memory(),offline=harness(storage,()=>assert.fail('offline must not send'),{online:false});
 await assert.rejects(()=>offline.queueFirestore(record,{id:'fixture'}),/OFFLINE/);assert.equal(offline.readQueue().length,1);assert.equal(offline.ledger.at(-1).status,'pending');
 const sent=[],restored=harness(storage,async data=>{sent.push(data.record);return {status:'synced',recordId:record.id};});
 assert.equal(await restored.retryFirestorePending(),1);assert.equal(sent[0].id,record.id);assert.equal(restored.readQueue().length,0);assert.equal(restored.ledger.at(-1).status,'synced');
});
test('local save occurs before request finishes; duplicate requests reuse in-flight work',async()=>{
 const storage=memory();let release,calls=0;const h=harness(storage,async()=>{calls++;await new Promise(r=>release=r);return {status:'synced',recordId:record.id};});
 const a=h.queueFirestore(record,{}),b=h.sendFirestore(record.id);assert.equal(h.readQueue().length,1);await new Promise(r=>setImmediate(r));assert.equal(calls,1);release();await Promise.all([a,b]);assert.equal(h.readQueue().length,0);
});
test('ambiguous server error retains payload and same ID for safe retry; missing acknowledgement is never synced',async()=>{
 const storage=memory(),h=harness(storage,async()=>({status:'accepted'}));await assert.rejects(()=>h.queueFirestore(record,{}),/SERVER_ACK/);assert.equal(h.readQueue()[0].id,record.id);assert.equal(h.ledger.at(-1).status,'pending');
});
test('storage quota failure surfaces before any network call',async()=>{const h=harness({getItem:()=>null,setItem:()=>{throw Error('QuotaExceededError');}},()=>assert.fail('not durably saved'));await assert.rejects(()=>h.queueFirestore(record,{}),/QuotaExceeded/);});

test('comparison prefetch can delay delivery only after the record is durably queued',async()=>{const storage=memory();let release,calls=0;const h=harness(storage,async()=>{calls++;return {status:'synced',recordId:record.id};});const gate=new Promise(r=>release=r),job=h.queueFirestore(record,{}, {beforeSend:()=>gate});assert.equal(h.readQueue()[0].id,record.id);assert.equal(calls,0);release();await job;assert.equal(calls,1);assert.equal(h.readQueue().length,0);});

test('pilot answers, questionnaire records and restored pending work stay local without submit calls',async()=>{
 const storage=memory(),h=harness(storage,()=>assert.fail('pilot must not transmit a record'),{uploadsEnabled:false});
 for(const r of [record,{...record,id:'pilot-survey-0000001',schemaType:'study_event',event_type:'survey'}]){const result=await h.queueFirestore(r,{});assert.equal(result.status,'local');assert.equal(h.readQueue().length,0);assert.equal(h.ledger.at(-1).status,'local');}
 storage.setItem('kotoba-cloud-outbox-v1',JSON.stringify([{...record,id:'pilot-restored-00001'}]));assert.equal(await h.retryFirestorePending(),0);assert.equal(h.readQueue().length,0);
});
