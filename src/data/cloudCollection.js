import * as legacy from './legacySheetsTransport.js';
import {firestoreEnabled,queueFirestore,sendFirestore,retryFirestorePending,firestoreAggregate,allFirestoreExpressions} from './firestoreTransport.js';
import {directoryConnected} from './directoryProject.js';
export {attachLevelVersion,jsonp,validEndpoint,verifyCollectionEndpoint,readOutbox,applyReceipt} from './legacySheetsTransport.js';
export const collectionConfig=record=>firestoreEnabled()?Promise.resolve({enabled:!directoryConnected(),backend:'firestore'}):legacy.collectionConfig(record);
const isNew=r=>r.storageBackend==='firestore';
export const queueAndSend=(record,level,options)=>firestoreEnabled()&&isNew(record)?Promise.resolve(options?.beforeSend?.()).then(()=>queueFirestore(record,level)):legacy.queueAndSend(record,level,options);
export const sendPending=(id,options)=>isNew(legacy.readOutbox().find(r=>r.id===id)||{})?sendFirestore(id):legacy.sendPending(id,options);
export const retryPending=(record,level)=>isNew(record)||isNew(legacy.readOutbox().find(r=>r.id===record.id)||{})?queueFirestore(record,level):legacy.retryPending(record,level);
export async function checkReceipts(records){
 const old=records.filter(r=>!isNew(r)&&!isNew(legacy.readOutbox().find(q=>q.id===r.id)||{}));
 return old.length?legacy.checkReceipts(old):{};
}
export async function retryAllPending(){let count=await retryFirestorePending();for(const r of legacy.readOutbox().filter(r=>!isNew(r))){const x=await legacy.retryPending(r,{id:r.levelId,recordingId:r.recordingId});if(x.status==='synced')count++;}return count;}
export const cloudAggregate=(level,options)=>firestoreEnabled()?firestoreAggregate(level):legacy.cloudAggregate(level,options);
export const loadExpressionExamples=group=>group.expressionsKey?allFirestoreExpressions(group):Promise.resolve(group.expressionExamples||group.commonExamples||[]);
