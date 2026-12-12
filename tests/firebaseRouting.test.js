import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
test('new Firebase records route only to Firebase; old queued Sheets records retain their original backend',async()=>{
 const calls=[],old={id:'old',storageBackend:'sheets'},fresh={id:'new',storageBackend:'firestore'},options={beforeSend:()=>{}};
 const legacy={readOutbox:()=>[old,fresh],queueAndSend:async r=>calls.push(['sheets',r.id]),sendPending:async id=>calls.push(['sheets-send',id]),retryPending:async r=>calls.push(['sheets-retry',r.id]),checkReceipts:async rows=>rows.map(r=>r.id)};
 const source=fs.readFileSync(new URL('../src/data/cloudCollection.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export \{.*\} from .*;\r?\n/gm,'').replace(/export /g,'');
 const context=vm.createContext({legacy,firestoreEnabled:()=>true,resolveUploadPolicy:async()=>({uploadsEnabled:true}),queueFirestore:async(r,l,o)=>{assert.equal(o,options);calls.push(['firestore',r.id]);},sendFirestore:async id=>calls.push(['firestore-send',id]),directoryConnected:()=>false});
 vm.runInContext(source+';this.routes={queueAndSend,sendPending,checkReceipts};',context);
 await context.routes.queueAndSend(fresh,{},options);await context.routes.queueAndSend(old,{},options);await context.routes.sendPending('new');await context.routes.sendPending('old');
 assert.deepEqual(calls,[['firestore','new'],['sheets','old'],['firestore-send','new'],['sheets-send','old']]);assert.deepEqual(Array.from(await context.routes.checkReceipts([old,fresh])),['old']);
});
