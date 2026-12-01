const RESET_KEY='namari-progress-reset-v1';
const RESPONSE_KEYS=['kotoba-mode1-responses-v1','kotoba-exploration-raw-v3'];
export const resettableProgressKeys=['kotoba-profiles-v1','kotoba-profiles-v1:research','namari-game-drafts-v1','namari-survey-sessions-v1','kotoba-tutorial-status-v1','kotoba-mode-intro-v1-mode1','kotoba-mode-intro-v1-mode2'];
const recordKey=r=>r.id||JSON.stringify([r.participantId,r.profileId,r.levelId,r.createdAt||r.startedAt]);
function marker(storage){try{return JSON.parse(storage.getItem(RESET_KEY)||'{}')||{};}catch{return {};}}
export function progressRecordIsCurrent(record,storage=localStorage){return !(marker(storage).hiddenResponseIds||[]).includes(recordKey(record));}
// Reset gameplay only. Keep research submissions/outbox, identity, consent and authoring intact.
export function clearLocalGameSave(storage=localStorage){
 const hidden=new Set(marker(storage).hiddenResponseIds||[]);
 for(const key of RESPONSE_KEYS){const rows=JSON.parse(storage.getItem(key)||'[]');if(!Array.isArray(rows))throw Error('保存データを確認できませんでした。');rows.forEach(r=>hidden.add(recordKey(r)));}
 storage.setItem(RESET_KEY,JSON.stringify({version:1,at:new Date().toISOString(),hiddenResponseIds:[...hidden]}));
 for(const key of resettableProgressKeys)storage.removeItem(key);
 return {hiddenResponses:hidden.size};
}
