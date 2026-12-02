import test from 'node:test';
import fs from 'node:fs';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,deleteDoc,collection,getDocs} from 'firebase/firestore';
test('anonymous clients cannot read, create, modify, list or delete any raw/server-control collection',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async()=>{
 if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8088')throw Error('LOCAL_EMULATOR_ONLY');
 const env=await initializeTestEnvironment({projectId:'demo-namari-rules',firestore:{host:'127.0.0.1',port:8088,rules:fs.readFileSync(new URL('../firebase/firestore.rules',import.meta.url),'utf8')}});
 try{const client=env.authenticatedContext('ordinary-player',{firebase:{sign_in_provider:'anonymous'}}).firestore();
 for(const name of ['study_records','public_records','test_records','participant_access','participant_bindings','runtime','record_receipts','display_aggregates']){const d=doc(client,name,'fixture');await assertFails(setDoc(d,{owner_uid:'ordinary-player'}));await assertFails(getDoc(d));await assertFails(deleteDoc(d));await assertFails(getDocs(collection(client,name)));}
 await assertFails(setDoc(doc(client,'connectionChecks','ordinary-player','runs','old-diagnostic-00001'),{ownerUid:'ordinary-player',dataset:'dev'}));
 }finally{await env.cleanup();}
});
