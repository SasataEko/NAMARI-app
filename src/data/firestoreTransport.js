import {rememberDelivery} from './deliveryReport.js';
import {currentCollectionContext,channelForRecord} from './collectionChannel.js';
import {attachLevelVersion} from './legacySheetsTransport.js';
import {participantId} from './participantIdentity.js';
export const firestoreEnabled=()=>import.meta.env?.VITE_RECORDS_BACKEND==='firestore';
const KEY='kotoba-cloud-outbox-v1',jobs=new Map();let clientPromise,retryTimer,failures=0;
export const readQueue=()=>JSON.parse(localStorage.getItem(KEY)||'[]');
function write(rows){localStorage.setItem(KEY,JSON.stringify(rows));}
export async function recordsClient(){
 if(!clientPromise)clientPromise=(async()=>{
  const [{getApps,initializeApp},{signInAnonymously,initializeAuth,getAuth,browserLocalPersistence},{initializeAppCheck,ReCaptchaEnterpriseProvider},{getFunctions,httpsCallable},{firebaseConfig}]=await Promise.all([import('firebase/app'),import('firebase/auth'),import('firebase/app-check'),import('firebase/functions'),import('../firebaseProof/firebaseConfig.js')]);
  const appName=import.meta.env.DEV&&globalThis.location?.pathname.endsWith('/scripts/firebase-records-check.html')?'namari-records-diagnostic-v1':'namari-records-v1';
  const app=getApps().find(a=>a.name===appName)||initializeApp(firebaseConfig,appName);let auth;
  try{auth=initializeAuth(app,{persistence:browserLocalPersistence});}catch(e){if(e.code!=='auth/already-initialized')throw e;auth=getAuth(app);}await auth.authStateReady();
  const siteKey=import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY,region=import.meta.env.VITE_FIREBASE_RECORDS_REGION;
  if(!siteKey||!region)throw Error('FIREBASE_CONFIGURATION_REQUIRED');
  if(import.meta.env.DEV&&import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN)globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN=import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN;
  const appCheck=initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(siteKey),isTokenAutoRefreshEnabled:true});
  if(!auth.currentUser)await signInAnonymously(auth);
  return {auth,appCheck,call:httpsCallable(getFunctions(app,region),'recordApi',{timeout:35000})};
 })().catch(e=>{clientPromise=null;throw e;});
 return clientPromise;
}
async function api(data){const {call}=await recordsClient();return (await call(data)).data;}
const own=r=>r.storageBackend==='firestore';
let enrolled=false,policyPromise=null,policyKey=null;
async function enrollIfInvited(record){
 if(record.collectionChannel!=='research')return;
 const key='namari-study-invite-v1',url=new URL(location.href),incoming=url.searchParams.get('study_invite');
 if(incoming){if(!/^[a-f0-9]{64}$/.test(incoming))throw Error('INVALID_INVITE');localStorage.setItem(key,incoming);url.searchParams.delete('study_invite');history.replaceState(null,'',url);}
 const invite=localStorage.getItem(key);if(!invite||enrolled&&!incoming)return;
 const r=await api({action:'enroll',invite,participantId:record.participantId,appVersion:record.app_version});if(r.enrolled){enrolled=true;localStorage.removeItem(key);}return r;
}
// Check only the server-bound role; a URL source flag cannot authorize uploads.
// No answer or questionnaire payload is included in these policy requests.
export async function resolveUploadPolicy(record){
 const context=currentCollectionContext(),identity=context.collectionChannel==='research'?{collectionChannel:'research',participantId:participantId(),app_version:context.appVersion}:record||{collectionChannel:context.collectionChannel,participantId:participantId(),app_version:context.appVersion};
 const key=identity.collectionChannel+':'+identity.participantId+':'+identity.app_version;
 if(policyPromise&&policyKey===key)return policyPromise;
 policyKey=key;policyPromise=(async()=>{const enrollment=await enrollIfInvited(identity);const policy=typeof enrollment?.uploadsEnabled==='boolean'?enrollment:await api({action:'accessPolicy'});if(typeof policy?.uploadsEnabled!=='boolean')throw Error('UPLOAD_POLICY_REQUIRED');return policy;})().catch(error=>{policyPromise=null;policyKey=null;throw error;});return policyPromise;
}
export function retainPilotLocally(record){if(record?.id){record.local_only=true;rememberDelivery(record,'local');write(readQueue().filter(r=>r.id!==record.id));}return {status:'local',recordId:record?.id,reason:'PILOT_LOCAL_ONLY'};}
function reschedule(error){clearTimeout(retryTimer);if(/permission-denied|failed-precondition/.test(error?.code||'')||/CONFIGURATION_REQUIRED/.test(error?.message||''))return;const rows=readQueue().filter(own);if(!rows.length||navigator.onLine===false)return;retryTimer=setTimeout(()=>void retryFirestorePending(),Math.min(300000,5000*3**Math.min(failures++,4)));}
export async function queueFirestore(record,level,{beforeSend}={}){
 if(record.visualExperiment||record.local_only||level?.tutorial)return {status:'local'};
 // Durable save occurs before authentication, configuration fetches, or network I/O.
 const rows=readQueue(),existing=rows.find(r=>r.id===record.id);
 if(!existing){rows.push({...record,storageBackend:'firestore',_deliveryLevel:{id:level?.id||record.levelId,recordingId:record.recordingId},levelVersion:record.levelVersion||null});write(rows);rememberDelivery(record,'pending');}
 return sendFirestore(record.id,{beforeSend});
}
export function sendFirestore(id,{beforeSend}={}){
 if(jobs.has(id))return jobs.get(id);
 const job=(async()=>{
  let record=readQueue().find(r=>r.id===id);if(!record)return {status:'synced'};
  if(globalThis.navigator?.onLine===false)throw Error('OFFLINE_LOCAL_SAVE_COMPLETE');
  if(!(await resolveUploadPolicy(record)).uploadsEnabled)return retainPilotLocally(record);
  if(beforeSend)await beforeSend();
  if(globalThis.navigator?.onLine===false)throw Error('OFFLINE_LOCAL_SAVE_COMPLETE');
  if(!record.levelVersion){record=record.schemaType==='study_event'?{...record,levelVersion:record.levelId? (await attachLevelVersion(record,{id:record.levelId})).levelVersion:record.app_version}:await attachLevelVersion(record,record._deliveryLevel);write(readQueue().map(r=>r.id===id?record:r));}
  const payload={...record};delete payload._deliveryLevel;delete payload.sync;
  const result=await api({action:'submit',record:payload});
  if(result.status==='local'&&result.reason==='PILOT_LOCAL_ONLY')return retainPilotLocally(record);
  if(result.status!=='synced'||result.recordId!==id)throw Error('SERVER_ACK_REQUIRED');
  write(readQueue().filter(r=>r.id!==id));rememberDelivery(record,'synced');failures=0;return {status:'synced',...result};
 })().catch(e=>{const record=readQueue().find(r=>r.id===id);if(record)rememberDelivery(record,'pending',e.message);reschedule(e);throw e;}).finally(()=>jobs.delete(id));jobs.set(id,job);return job;
}
export async function retryFirestorePending(){let n=0;for(const r of readQueue().filter(r=>own(r)&&channelForRecord(r)===currentCollectionContext().collectionChannel)){try{if((await sendFirestore(r.id)).status==='synced')n++;}catch{break;}}return n;}
export async function firestoreAggregate(level,options={}){await resolveUploadPolicy();const versioned=await attachLevelVersion({recordingId:level.recordingId||`${level.id}-recording-v1`},level);return api({action:'aggregate',levelId:level.id,recordingId:versioned.recordingId,levelVersion:versioned.levelVersion,collectionChannel:currentCollectionContext().collectionChannel,excludeSubmissionId:options.excludeSubmissionId||null});}
export async function allFirestoreExpressions(group){
 let after=null,items=[];do{const page=await api({action:'expressions',key:group.expressionsKey,after,excludeSubmissionId:group.excludedSubmissionId||null});items.push(...page.items);after=page.after;if(after)await new Promise(r=>setTimeout(r,510));}while(after);
 return items.map(x=>({...x,share:group.count?x.count/group.count:0}));
}
if(firestoreEnabled()&&typeof window!=='undefined'){
 window.addEventListener('online',()=>void retryFirestorePending());
 // Startup retries once; subsequent bounded backoff exists only while records remain pending.
 setTimeout(()=>void retryFirestorePending(),1000);
}
