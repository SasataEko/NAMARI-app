// Fast acknowledgement and reset markers. No answers or participant IDs are exposed.
function resetRows_(){var s=spreadsheet_().getSheetByName('ParticipantResets');return s?s.getDataRange().getValues().slice(1):[];}
function recordWasReset_(p,rows){if(!p)return false;var at=p.createdAt||p.submitted_at||'';return (rows||resetRows_()).some(function(r){return r[0]===p.participantId&&at&&at<=r[1];});}
function markReceived_(id){CacheService.getScriptCache().put('received:'+id,'1',21600);}
function receiptBatch_(items){
 if(!Array.isArray(items)||!items.length||items.length>20||items.some(function(p){return !/^[a-zA-Z0-9-]{16,80}$/.test(p.id||'');}))throw new Error('INVALID_RECEIPT_BATCH');
 var cache=CacheService.getScriptCache(),resets=resetRows_(),result={},missing=[];
 items.forEach(function(p){if(recordWasReset_({participantId:p.p,createdAt:p.t},resets))result[p.id]={received:false,deleted:true};else if(cache.get('received:'+p.id))result[p.id]={received:true};else missing.push(p);});
 if(missing.length){var found={};['Audit','Mode1Audit','ResearchAudit'].forEach(function(name){var s=spreadsheet_().getSheetByName(name);if(!s||s.getLastRow()<2)return;s.getRange(2,1,s.getLastRow()-1,1).getValues().forEach(function(r){found[r[0]]=true;});});missing.forEach(function(p){if(found[p.id])markReceived_(p.id);var code=cache.get('reject:'+p.id);result[p.id]={received:!!found[p.id],rejected:!found[p.id]&&!!code,errorCode:code||null};});}
 return result;
}
// A separate owner lock serializes derived views without blocking raw answer writes.
function refreshStudySummaries(){var lock=typeof LockService.getUserLock==='function'?LockService.getUserLock():null;if(lock&&!lock.tryLock(1000))return;try{if(typeof refreshMode1Summary_==='function')refreshMode1Summary_(true);if(typeof refreshMode2Summary_==='function')refreshMode2Summary_(true);}finally{if(lock)lock.releaseLock();}}
function installSummaryRefresh_(){if(typeof ScriptApp==='undefined')return;var found=ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='refreshStudySummaries';});if(!found)ScriptApp.newTrigger('refreshStudySummaries').timeBased().everyMinutes(5).create();}
