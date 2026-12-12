import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {onCall,HttpsError} from 'firebase-functions/v2/https';
import {defineString} from 'firebase-functions/params';
import {createService} from './service.js';
initializeApp();
const service=createService(getFirestore()),lastCalls=new Map();
const region=defineString('RECORDS_REGION',{default:'asia-northeast1',description:'Firestore database confirmed in Tokyo, asia-northeast1.'});
export const recordApi=onCall({region,minInstances:0,maxInstances:2,concurrency:16,timeoutSeconds:30,memory:'256MiB',enforceAppCheck:true},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','ANONYMOUS_LOGIN_REQUIRED');
 const uid=request.auth.uid,{action,...data}=request.data||{};
 // Bounded per-instance read throttle supplements App Check. Writes have a persistent hourly cap.
 if(action!=='submit'){const now=Date.now(),key=uid+':'+action;if(now-(lastCalls.get(key)||0)<500)throw new HttpsError('resource-exhausted','SLOW_DOWN');lastCalls.set(key,now);if(lastCalls.size>2000)for(const [k,t]of lastCalls)if(now-t>60000)lastCalls.delete(k);}
 try{
  if(action==='submit')return await service.submit(uid,data.record);
  if(action==='enroll')return await service.enroll(uid,data);
  if(action==='accessPolicy')return await service.accessPolicy(uid);
  if(action==='aggregate')return await service.aggregate(uid,data);
  if(action==='expressions')return await service.expressions(data,uid);
  throw new HttpsError('invalid-argument','UNKNOWN_ACTION');
 }catch(e){if(e instanceof HttpsError)throw e;const code=e.code||e.message;throw new HttpsError(code==='RESEARCH_ENROLLMENT_REQUIRED'?'permission-denied':code==='RATE_LIMITED'?'resource-exhausted':'failed-precondition',String(code).slice(0,120));}
});
