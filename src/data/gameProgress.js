import {currentCollectionContext,recordInCurrentChannel} from './collectionChannel.js';
import {progressRecordIsCurrent} from './localSaveReset.js';
import {participantId} from './participantIdentity.js';
const KEY='namari-game-drafts-v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}');}catch{return {};}};
const qa=()=>new URLSearchParams(globalThis.location?.search||'').has('qa-local');
const key=(mode,question,profileId,studyMode)=>JSON.stringify([currentCollectionContext().collectionChannel,participantId(),profileId,studyMode,qa(),mode,question.id||question.levelId]);
const signature=q=>JSON.stringify([q.recordingId,q.audio,q.reading||q.characters?.map(c=>c.text),q.pattern,q.patternChoices,q.targets||q.targetIndexes,q.beats,q.blanks,q.scoringDefinition]);
export function shouldSaveGameDraft(mode,question){return !question.tutorial&&!String(question.id||'').startsWith('tutorial-')&&!(mode==='mode2'&&question.word==='かりきゅらむ');}
export function readGameDraft(mode,question,profileId,studyMode){if(!shouldSaveGameDraft(mode,question)){clearGameDraft(mode,question,profileId,studyMode);return null;}const draft=read()[key(mode,question,profileId,studyMode)];return draft?.signature===signature(question)?structuredClone(draft.data):null;}
export function saveGameDraft(mode,question,profileId,studyMode,data){if(!shouldSaveGameDraft(mode,question)){clearGameDraft(mode,question,profileId,studyMode);return;}const all=read();all[key(mode,question,profileId,studyMode)]={signature:signature(question),data:structuredClone(data)};localStorage.setItem(KEY,JSON.stringify(all));}
export function clearGameDraft(mode,question,profileId,studyMode){const all=read(),draftKey=key(mode,question,profileId,studyMode);if(!Object.hasOwn(all,draftKey))return;delete all[draftKey];localStorage.setItem(KEY,JSON.stringify(all));}
export function levelPassed(mode,id,profileId,studyMode='test'){
 let rows;try{rows=JSON.parse(localStorage.getItem(mode==='mode1'?'kotoba-mode1-responses-v1':'kotoba-exploration-raw-v3')||'[]');}catch{return false;}
 return rows.some(r=>recordInCurrentChannel(r)&&progressRecordIsCurrent(r)&&r.levelId===id&&r.participantId===participantId()&&r.profileId===profileId&&r.studyMode===studyMode&&Boolean(r.diagnostic||r.visualExperiment)===qa()&&r.completed===true&&!r.skipped&&!r.gaveUp);
}
export function modeTwoFinished(state){const ids=state.mode2RequiredLevelIds||[];return ids.length>0&&ids.every(id=>state.mode2Views?.[id]?.viewed);}
export function recommendModeOne(state){return modeTwoFinished(state)&&!['vowelChallenge','accent','mora'].every(c=>state.chapters?.[c])&&!state.modeOneRecommended;}
