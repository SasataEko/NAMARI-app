import {recordsClient} from '../src/data/firestoreTransport.js';
import {getToken} from 'firebase/app-check';
const output=document.querySelector('#result'),button=document.querySelector('#connect');
const allowed=import.meta.env.DEV&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
button.disabled=!allowed;
button.onclick=async()=>{button.disabled=true;const start=performance.now();try{
 const {auth,appCheck,call}=await recordsClient();await getToken(appCheck,true);
 const levels=await fetch(import.meta.env.BASE_URL+'content/study-manifest.json').then(r=>r.json()),level=levels[0];
 const result=await call({action:'aggregate',levelId:level.levelId,recordingId:level.recordingId,levelVersion:level.levelVersion,collectionChannel:'public'});
 output.textContent=JSON.stringify({ok:true,anonymousAuth:auth.currentUser.isAnonymous,appCheck:true,callableCors:true,validAnswers:result.data.count,ms:Math.round(performance.now()-start),gameTransportUnchanged:import.meta.env.VITE_RECORDS_BACKEND!=='firestore'},null,2);
 }catch(e){output.textContent=JSON.stringify({ok:false,error:e.code||e.message});}finally{button.disabled=false;}};

import {queueFirestore,sendFirestore,readQueue} from '../src/data/firestoreTransport.js';
const queueKey='namari-firestore-diagnostic-record-v1',queueOutput=document.querySelector('#queue-result'),offlineButton=document.querySelector('#queue-offline'),retryButton=document.querySelector('#queue-retry');
function renderQueue(){const id=localStorage.getItem(queueKey);queueOutput.textContent=id?(readQueue().some(r=>r.id===id)?'テスト記録：端末に保存済み・送信待ち':'テスト記録：サーバー同期済み'):'テスト記録：未作成';}renderQueue();
offlineButton.disabled=!allowed||Boolean(localStorage.getItem(queueKey));retryButton.disabled=!allowed;
offlineButton.onclick=async()=>{offlineButton.disabled=true;try{
 const levels=await fetch(import.meta.env.BASE_URL+'content/study-manifest.json').then(r=>r.json()),l=levels[0];
 const p={id:crypto.randomUUID(),participantId:crypto.randomUUID(),storageBackend:'firestore',gameMode:'mode2',schemaVersion:3,studyMode:'test',collectionChannel:'public',source:'dev',app_version:'2026.12.01-public-flow-v14',levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,createdAt:new Date().toISOString(),startedAt:new Date(Date.now()-6000).toISOString(),noticed:l.characters.map(()=>false),pattern:l.characters.map(()=>null),pitch:l.defaultAccent,beats:l.characters.map(()=>1),blanks:l.characters.slice(1).map(()=>false),interactionVersion:'mode2-make-v1',emphasis:[],glyphAngles:{},backgroundAngles:{},skipped:false,completed:true,answerStatus:'no_difference',audioPlayed:true,audioPlayCount:2,audioReplayCount:1,listenedMs:4000,responseDurationMs:6000,diagnostic:true};
 // Exercise the application's offline branch without disabling the user's network.
 const descriptor=Object.getOwnPropertyDescriptor(navigator,'onLine');Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});
 try{await queueFirestore(p,{id:l.levelId});}catch(e){if(!String(e.message).includes('OFFLINE'))throw e;}finally{if(descriptor)Object.defineProperty(navigator,'onLine',descriptor);else delete navigator.onLine;}
 localStorage.setItem(queueKey,p.id);renderQueue();
 }catch(e){queueOutput.textContent=e.code||e.message;}finally{offlineButton.disabled=Boolean(localStorage.getItem(queueKey));}};
retryButton.onclick=async()=>{retryButton.disabled=true;const id=localStorage.getItem(queueKey),start=performance.now();try{if(!id)throw Error('先作成测试记录');const r=await sendFirestore(id);renderQueue();queueOutput.textContent+=' · '+r.status+' · '+Math.round(performance.now()-start)+' ms';}catch(e){queueOutput.textContent=e.code||e.message;}finally{retryButton.disabled=false;}};

document.querySelector('#diagnostic-signout').onclick=async()=>{const {auth}=await recordsClient();const {signOut}=await import('firebase/auth');await signOut(auth);output.textContent='已退出本次测试身份；云端测试记录保持不变。';};
