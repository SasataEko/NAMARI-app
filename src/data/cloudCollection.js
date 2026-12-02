import {currentCollectionContext,channelForRecord,channelKey,selectCollectionConfig} from './collectionChannel.js';
import {rememberDelivery} from './deliveryReport.js';
import { assertResearchUpload } from './researchState.js';
import { directoryConnected } from './directoryProject.js';
let configPromise;
const base=()=>import.meta.env?.BASE_URL || '/NAMARI-app/';
const QUEUE='kotoba-cloud-outbox-v1';
export const readOutbox=()=>JSON.parse(localStorage.getItem(QUEUE)||'[]');
function writeOutbox(rows){localStorage.setItem(QUEUE,JSON.stringify(rows));}
export async function collectionConfig(record){
 if(directoryConnected())return {enabled:false,localProject:true};
 if(!configPromise)configPromise=fetch(`${base()}content/collection.json`,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('収集設定を読み込めません');return r.json();}).catch(e=>{configPromise=null;throw e;});
 const channel=record?channelForRecord(record):currentCollectionContext().collectionChannel,c=selectCollectionConfig(await configPromise,channel);
 if(c.enabled&&!validEndpoint(c.endpoint))throw new Error('Apps Scriptの /exec URLを確認してください');
 if(c.enabled&&c.verifyChannel)await verifyCollectionEndpoint(c);return c;
}
export function validEndpoint(url){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)||(import.meta.env?.DEV&&/^http:\/\/127\.0\.0\.1:\d+\/exec$/.test(url));}
function credential(channel){
 const storageKey=channel==='research'?'kotoba-cloud-participant-key-v1:research':'kotoba-cloud-participant-key-v1';let key=localStorage.getItem(storageKey);if(!key){key=crypto.randomUUID()+crypto.randomUUID();localStorage.setItem(storageKey,key);}return key;}
export function jsonp(endpoint,params,timeoutMs=12000){
 return new Promise((resolve,reject)=>{
 const callback='namari_'+crypto.randomUUID().replaceAll('-',''),script=document.createElement('script');
 const url=new URL(endpoint);Object.entries({...params,callback,_ts:Date.now()}).forEach(([k,v])=>url.searchParams.set(k,String(v)));
 let done=false;const finish=(error,value)=>{if(done)return;done=true;clearTimeout(timer);script.remove();window[callback]=()=>{};setTimeout(()=>delete window[callback],30000);error?reject(error):resolve(value);};
 const timer=setTimeout(()=>finish(new Error('Google Sheetsの応答がありません。接続と公開設定を確認して再送してください。')),timeoutMs);
 window[callback]=value=>finish(null,value);script.onerror=()=>finish(new Error('Google Sheetsに接続できません。'));script.referrerPolicy='no-referrer';script.src=url.href;document.head.append(script);
 });
}
export async function attachLevelVersion(record,level){
 const list=await fetch(`${base()}content/${record.gameMode==='mode1'?'mode-one-manifest.json':'study-manifest.json'}`,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('問題バージョン未生成です');return r.json();});
 const entry=list.find(l=>l.levelId===level.id&&l.recordingId===record.recordingId);
 if(!entry){if(record.gameMode==='mode1'&&record.mode1Definition){const bytes=new TextEncoder().encode(JSON.stringify({levelId:record.levelId,recordingId:record.recordingId,definition:record.mode1Definition}));const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');return {...record,levelVersion:'local-'+hash.slice(0,16)};}throw new Error('新しい問題はmanifestを生成してから公開してください');}return {...record,levelVersion:entry.levelVersion};
}
const sendingById=new Map();let activeSends=0;const sendJobs=[];
function scheduleSend(fn){return new Promise((resolve,reject)=>{sendJobs.push(()=>{activeSends++;Promise.resolve().then(fn).then(resolve,reject).finally(()=>{activeSends--;drainSends();});});drainSends();});}
function drainSends(){while(activeSends<2&&sendJobs.length)sendJobs.shift()();}
export function applyReceipt(record,receipt){if(!receipt?.received&&!receipt?.deleted)return null;const status=receipt.deleted?'discarded':'synced';rememberDelivery(record,status);writeOutbox(readOutbox().filter(r=>r.id!==record.id));return {status};}
export async function checkReceipts(records){const results={};for(let i=0;i<records.length;i+=10){const chunk=records.slice(i,i+10),config=await collectionConfig(chunk[0]);if(!config.enabled)continue;const response=await jsonp(config.endpoint,{action:'receipts',collectionChannel:config.collectionChannel,items:JSON.stringify(chunk.map(r=>({id:r.id,p:r.participantId,t:r.createdAt||r.submitted_at})))},12000);if(!response.ok)throw Error('RECEIPT_CHECK_FAILED');for(const row of chunk){const receipt=response.receipts[row.id];results[row.id]=receipt;applyReceipt(row,receipt);}}return results;}

export function sendPending(id,options){if(sendingById.has(id))return sendingById.get(id);const work=scheduleSend(()=>sendPendingInternal(id,options)).finally(()=>sendingById.delete(id));sendingById.set(id,work);return work;}
async function sendPendingInternal(id,{checkReceiptFirst=false}={}){
 const item=readOutbox().find(r=>r.id===id);if(!item)return {status:'synced'};
 const config=await collectionConfig(item);if(!config.enabled)return {status:'local'};

 const acknowledge=()=>applyReceipt(item,{received:true});
 // A previous POST can have succeeded after the UI stopped waiting. Reconcile before retrying.
 if(checkReceiptFirst){try{const prior=await jsonp(config.endpoint,{action:'receipt',submissionId:id,participantId:item.participantId,submittedAt:item.createdAt||item.submitted_at,collectionChannel:config.collectionChannel},6000);if(prior.ok&&(prior.received||prior.deleted))return applyReceipt(item,prior);}catch{}}

 await assertResearchUpload(item);
 const controller=new AbortController(),postTimer=setTimeout(()=>controller.abort(),12000);
 // A simple text/plain POST avoids a preflight. Opaque fetch success is NOT an acknowledgement.
 try{await fetch(config.endpoint,{method:'POST',mode:'no-cors',credentials:'omit',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:item.schemaType==='study_event'?'submit_study_event':item.gameMode==='mode1'?'submit_mode1':'submit',participantKey:credential(config.collectionChannel),response:item}),signal:controller.signal});}catch{}finally{clearTimeout(postTimer);}
 const deadline=Date.now()+Math.min(45000,Math.max(5000,config.timeoutMs||30000));
 let lastError;
 while(Date.now()<deadline){
   try{const receipt=await jsonp(config.endpoint,{action:'receipt',submissionId:id,participantId:item.participantId,submittedAt:item.createdAt||item.submitted_at,collectionChannel:config.collectionChannel},Math.min(10000,Math.max(500,deadline-Date.now())));
   if(receipt.deleted)return applyReceipt(item,receipt);if(receipt.rejected&&receipt.errorCode!=='SERVER_BUSY')throw Object.assign(new Error('サーバー確認: '+(receipt.errorCode||'SUBMISSION_REJECTED')),{rejected:true,code:receipt.errorCode||'SUBMISSION_REJECTED'});
   if(receipt.ok&&receipt.received)return acknowledge();
   }catch(e){lastError=e;if(e.rejected)throw e;}
   await new Promise(resolve=>setTimeout(resolve,1000));
 }
 throw Object.assign(lastError||new Error('保存の確認がまだ取れていません。回答は端末に保管され、再送できます。'),{code:'RECEIPT_PENDING'});
}
async function queueAndSendInternal(record,level,{beforeSend}={}){
 if(record.visualExperiment||level?.visualExperiment)return {status:'local',visualExperiment:true};
 await assertResearchUpload(record);
 let config;try{config=await collectionConfig(record);}catch(e){const queue=readOutbox();if(!queue.some(r=>r.id===record.id)){queue.push({...record,levelVersion:null});writeOutbox(queue);}throw e;}if(!config.enabled)return {status:'local'};
 let versioned;
 try{versioned=record.schemaType==='study_event'?{...record,levelVersion:record.app_version}:await attachLevelVersion(record,level);}catch(e){versioned={...record,levelVersion:null};}
 const queue=readOutbox();if(!queue.some(r=>r.id===record.id)){queue.push(versioned);writeOutbox(queue);}
 if(!versioned.levelVersion)throw new Error('回答は端末に保管済みです。管理者が問題バージョンを設定した後に再送してください。');
 if(beforeSend)await beforeSend();
 return sendPending(record.id);
}
export async function retryPending(record,level){
 const queue=readOutbox();let index=queue.findIndex(r=>r.id===record.id);if(index<0){queue.push({...record,levelVersion:null});index=queue.length-1;}
 if(index>=0&&!queue[index].levelVersion){queue[index]=queue[index].schemaType==='study_event'?{...queue[index],levelVersion:queue[index].app_version}:await attachLevelVersion(queue[index],level);writeOutbox(queue);}
 return sendPending(record.id,{checkReceiptFirst:true});
}
export async function cloudAggregate(level,options={}){
 const config=await collectionConfig();const request=await attachLevelVersion({recordingId:level.recordingId||`${level.id}-recording-v1`},level);
 const result=await jsonp(config.endpoint,{action:'stats',levelId:level.id,recordingId:request.recordingId,levelVersion:request.levelVersion,studyMode:options.studyMode||'test',collectionChannel:config.collectionChannel,viewerId:localStorage.getItem(channelKey('kotoba-anonymous-participant-v1'))||'',aggregationPolicy:options.aggregationPolicy||'submission_pool_v3',excludeSubmissionId:options.excludeSubmissionId||''},config.timeoutMs||30000);
 if(!result.ok)throw new Error('集団データを取得できませんでした');if(!['latest_completed_participant_v2','submission_pool_v3'].includes(result.aggregate?.aggregationPolicy)||result.aggregate?.sharedStatsVersion!==1||(!result.aggregate?.suppressed&&result.aggregate?.positionStatsVersion!==1))throw new Error('Google Sheets側の更新が必要です。管理者がApps Scriptを再デプロイしてください。');return result.aggregate;
}

export async function retryAllPending(){
 const rows=readOutbox().filter(r=>channelForRecord(r)===currentCollectionContext().collectionChannel);let synced=0;
 for(const row of rows){const result=await retryPending(row,{id:row.levelId,recordingId:row.recordingId});if(result.status==='synced')synced++;}
 return synced;
}

export async function queueAndSend(record,level,options){
 try{const result=await queueAndSendInternal(record,level,options);rememberDelivery(record,result.status);return result;}
 catch(error){rememberDelivery(record,'pending',error.message);throw error;}
}

const endpointChecks=new Map();
export async function verifyCollectionEndpoint(config){
 const key=config.endpoint+'|'+config.collectionChannel;
 if(!endpointChecks.has(key))endpointChecks.set(key,jsonp(config.endpoint,{action:'channel'},6000).then(info=>{if(!info.ok||info.collectionChannel!==config.collectionChannel||info.contract!=='source-isolation-v1'||!info.capabilities?.includes('batch-receipts-v1'))throw Error('収集先の版が一致しません。Apps Scriptの再デプロイを確認してください。');return true;}).catch(error=>{endpointChecks.delete(key);throw error;}));
 return endpointChecks.get(key);
}

export const loadExpressionExamples=group=>Promise.resolve(group.expressionExamples||group.commonExamples||[]);
