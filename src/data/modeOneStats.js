import {attachReplayMetrics} from '../audioReplay.js';
import {readGameDraft,saveGameDraft,clearGameDraft} from './gameProgress.js';
import {rememberModeOneCompletion} from './surveySession.js';
import {studyMetadata,markTutorial} from './researchState.js';
import {createComparisonMetrics} from '../audioComparison.js';
import { participantId } from './explorationStore.js';
import { queueAndSend, retryAllPending, readOutbox } from './cloudCollection.js';
import { studyConfig } from './studyConfig.js';
const KEY='kotoba-mode1-responses-v1';
export function scoreModeOne(events,definition){
 const solved=new Set();let attempts=0,correct=0,errors=0,first=null,streak=0,revealAvailable=false,giveUp=null;
 const complete=()=>definition.scoring==='selection'?definition.targets.length>0&&definition.targets.every(i=>solved.has(i)):['pattern','rhythm'].includes(definition.scoring)?correct>0:events.some(e=>e.kind==='finish');
 for(const e of events){
  if(e.kind==='give_up'){if(revealAvailable&&!complete())giveUp=e;break;}
  let ok;
  if(definition.scoring==='selection'&&e.kind==='kana'){if(solved.has(e.index))continue;ok=definition.selectionPolicy==='ordered-v1'?e.index===definition.targets.find(i=>!solved.has(i)):definition.targets.includes(e.index);if(ok)solved.add(e.index);}
  else if(definition.scoring==='pattern'&&e.kind==='answer')ok=JSON.stringify(e.pitch)===JSON.stringify(definition.pitch)&&(!definition.longAfter||(JSON.stringify(e.longAfter)===JSON.stringify(definition.longAfter)&&JSON.stringify(e.blankAfter)===JSON.stringify(definition.blankAfter)));
  else if(definition.scoring==='rhythm'&&e.kind==='rhythm')ok=JSON.stringify(e.beats)===JSON.stringify(definition.beats)&&JSON.stringify(e.blanks)===JSON.stringify(definition.blanks);
  else continue;
  attempts++;if(first===null)first=ok;if(ok){correct++;streak=0;}else{errors++;streak++;if(streak>=3)revealAvailable=true;}
 }
 const scored=definition.scoring!=='none';
 return {attemptCount:scored?attempts:(events.filter(e=>e.kind==='answer').length||events.filter(e=>e.kind==='finish').length),correctCount:scored?correct:null,errorCount:scored?errors:null,accuracy:scored&&attempts?correct/attempts:null,firstAttemptCorrect:first,solvedCount:solved.size,completed:!giveUp&&complete(),gaveUp:Boolean(giveUp),answerRevealed:Boolean(giveUp),gaveUpAtMs:giveUp?.atMs??null,consecutiveErrorCount:streak,answerRevealAvailable:revealAvailable&&!giveUp&&!complete()};
}
export function createModeOneTracker(definition,clock=()=>performance.now(),seed=null){
 const base=seed?Math.max(seed.totalDurationMs||0,Date.now()-Date.parse(seed.startedAt)||0):0,start=clock()-base,startedAt=seed?.startedAt||new Date().toISOString(),events=structuredClone(seed?.events||[]);let feedback=null,cardViewCount=seed?.cardViewCount||0,cardCloseCount=seed?.cardCloseCount||0,completedMs=null,abandoned=false;
 const elapsed=()=>Math.max(0,Math.round(clock()-start));
 const capture=()=>{const metrics=scoreModeOne(events,definition);if((metrics.completed||metrics.gaveUp)&&completedMs===null)completedMs=elapsed();return {...metrics,events:structuredClone(events),startedAt,responseDurationMs:completedMs??elapsed(),totalDurationMs:elapsed(),feedbackUnclear:feedback?true:null,feedbackClickedAt:feedback?.clickedAt||null,feedbackSource:feedback?'feedback_button':null,feedbackPatterns:feedback?.patterns||[],cardViewCount,cardCloseCount,gaveUpAt:metrics.gaveUp?new Date(Date.parse(startedAt)+metrics.gaveUpAtMs).toISOString():null,answerRevealedAt:metrics.gaveUp?new Date(Date.parse(startedAt)+metrics.gaveUpAtMs).toISOString():null,completionStatus:metrics.gaveUp?'gave_up':metrics.completed?'completed':abandoned?'abandoned':'in_progress',eventLimitReached:events.length>=256};};
 return {capture,answer(event){if(capture().gaveUp)return capture();if(events.length>=256)return capture();events.push({...structuredClone(event),...(event.kind==='kana'?{clickOrder:events.filter(e=>e.kind==='kana').length+1,targetPosition:event.index,correct:definition.selectionPolicy==='ordered-v1'?event.index===definition.targets.find(i=>!new Set(events.filter(e=>e.kind==='kana'&&e.correct).map(e=>e.index)).has(i)):(definition.targets||[]).includes(event.index)}:{}),atMs:elapsed()});return capture();},revealAnswer(){const state=capture();if(!state.answerRevealAvailable||events.length>=256)return false;events.push({kind:'give_up',atMs:elapsed()});return true;},cardViewed(){cardViewCount++;},cardClosed(){cardCloseCount++;},requestUnclear(patterns){if(feedback)return false;feedback={clickedAt:new Date().toISOString(),patterns:structuredClone(patterns)};return true;},abandon(){abandoned=true;return capture();}};
}
export function modeOneDefinition(question){return question.scoringDefinition||{scoring:'selection',targets:question.targets||question.targetIndexes||[],characters:(question.reading||[]).map(text=>({text})),patternChoices:question.characters?.map(c=>c.pattern?.id||null)||question.patternChoices||[]};}
export function createModeOneSession(question,{profileId,studyMode=studyConfig.defaultMode,onStatus=()=>{}}={}){
 const localPreview=Boolean(question.localPreview||(import.meta.env?.DEV&&new URLSearchParams(globalThis.location?.search||'').has('qa-local')));
 const definition=modeOneDefinition(question),draft=question.tutorial||question.exhibitionPreview?null:readGameDraft('mode1',question,profileId,studyMode),seed=draft&&JSON.stringify(draft.definition)===JSON.stringify(definition)&&!draft.tracker?.completed&&!draft.tracker?.gaveUp?draft:null,tracker=createModeOneTracker({...definition,selectionPolicy:'ordered-v1'},undefined,seed?.tracker),attemptId=seed?.attemptId||crypto.randomUUID(),levelId=question.statsLevelId||question.id,recordingId=question.recordingId||levelId+'-recording-v1';
 let listener=onStatus,latest=null,lastTime=0,feedbackSaved=false;
 const comparison=createComparisonMetrics(seed?.comparison);let visualSeen=!!seed?.comparison?.visualSeen,draftUI=seed?.ui||null;
 const audio={audioPlayed:false,audioCompleted:false,audioPlayCount:0,listenedMs:0,...seed?.audio};
 function saveDraft(ui=draftUI){
  draftUI=ui;const state=tracker.capture();
  if(state.completed||state.gaveUp){clearGameDraft('mode1',question,profileId,studyMode);return;}
  if(question.tutorial||question.exhibitionPreview)return;
  saveGameDraft('mode1',question,profileId,studyMode,{definition,tracker:state,attemptId,audio,comparison:{...comparison.snapshot(audio.audioPlayCount),visualSeen},ui:draftUI});
 }
 function attachAudio(element){attachReplayMetrics(element,audio);let last=null;const account=()=>{if(last!==null){const delta=element.currentTime-last;if(delta>0&&delta<1)audio.listenedMs+=delta*1000;}last=element.currentTime;};element.addEventListener('play',()=>{audio.audioPlayed=true;audio.audioPlayCount++;comparison.learnerPlayed();last=element.currentTime;});element.addEventListener('timeupdate',account);element.addEventListener('pause',()=>{account();last=null;});element.addEventListener('ended',()=>{account();audio.audioCompleted=true;last=null;});element.addEventListener('seeking',()=>last=null);element.addEventListener('seeked',()=>last=element.currentTime);}
 async function persist(reason){
 if(question.exhibitionPreview)return;
 const state=tracker.capture();if(reason==='feedback'&&!state.feedbackClickedAt)return;
 lastTime=Math.max(Date.now(),lastTime+1);const record={...studyMetadata(studyMode,'mode1',question.chapter||(definition.scoring==='selection'?'vowelChallenge':question.mode==='diyMora'?'mora':'accent')),...state,...audio,...comparison.snapshot(audio.audioPlayCount),gameMode:'mode1',selectionPolicy:'ordered-v1',diagnostic:localPreview,visualExperiment:localPreview,schemaVersion:1,id:crypto.randomUUID(),attemptId,participantId:participantId(),profileId,studyMode,levelId,recordingId,createdAt:new Date(lastTime).toISOString(),mode1Definition:definition,word:question.word||definition.characters.map(c=>c.text).join(''),chapter:question.chapter||(definition.scoring==='selection'?'vowelChallenge':question.mode==='diyMora'?'mora':'accent')};
 rememberModeOneCompletion(record);
 const rows=JSON.parse(localStorage.getItem(KEY)||'[]');rows.push(record);localStorage.setItem(KEY,JSON.stringify(rows));const id=record.id;latest={id,status:'pending',text:'端末に保存済み・送信を確認中…'};listener(latest);
 try{const sync=await queueAndSend(record,{id:levelId,recordingId});if(latest?.id===id){latest={id,status:sync.status,text:sync.status==='synced'?'Google Sheetsへの保存を確認しました。':'端末に保存しました（ローカル）。'};listener(latest);}}catch{if(latest?.id===id){latest={id,status:'pending',text:'端末に保存済み・送信待ち（再送可）'};listener(latest);}}
 }
 let tutorialSkipped=false;let closed=false;const leave=()=>{if(closed)return;saveDraft();closed=true;globalThis.removeEventListener?.('pagehide',leave);if(!tracker.capture().completed&&!tracker.capture().gaveUp){if(question.tutorial&&!question.exhibitionPreview&&!tutorialSkipped)markTutorial('mode1',question.chapter||'vowelChallenge','abandoned');tracker.abandon();save('abandoned');}else save('interaction_update');};globalThis.addEventListener?.('pagehide',leave,{once:true});
 const save=reason=>{persist(reason).catch(()=>{latest={status:'error',text:'端末に保存できませんでした。保存設定を確認してください。'};listener(latest);});};
 return {tracker,attachAudio,saveDraft,resumeUI:seed?.ui||null,resumedEvents:seed?.tracker?.events||[],revealAnswer(){if(!tracker.revealAnswer())return false;comparison.markVisual();visualSeen=true;saveDraft();if(question.tutorial&&!question.exhibitionPreview)markTutorial('mode1',question.chapter||'vowelChallenge','abandoned');save('gave_up');return true;},skipTutorial(){if(!question.tutorial||question.exhibitionPreview||tracker.capture().completed)return false;tutorialSkipped=true;markTutorial('mode1',question.chapter||'vowelChallenge','skipped');return true;},markVisualization:()=>{visualSeen=true;comparison.markVisual();},referencePlayed:()=>comparison.referencePlayed(),checkpoint(){if(tracker.capture().completed||tracker.capture().gaveUp)save('interaction_update');},setListener(fn){listener=fn;if(latest)listener(latest);},answer(event){const state=tracker.answer(event);saveDraft();if(state.completed){if(question.tutorial&&!question.exhibitionPreview)markTutorial('mode1',question.chapter||'vowelChallenge','completed');save('completed');}return state;},feedback(patterns){if(!tracker.capture().completed||!tracker.requestUnclear(patterns))return false;feedbackSaved=true;save('feedback');return true;},complete(details={}){const state=tracker.answer({...details,kind:'finish'});if(state.completed)save('completed');return state;},leave,get feedbackSent(){return feedbackSaved;},async retry(){try{await retryAllPending();const pending=latest?.id&&readOutbox().some(r=>r.id===latest.id);latest={...latest,status:pending?'pending':'synced',text:pending?'まだ送信を確認できません。端末の記録は残っています。':'送信の確認が完了しました。'};listener(latest);}catch{latest={status:'pending',text:'まだ送信を確認できません。端末の記録は残っています。'};listener(latest);}}};
}
