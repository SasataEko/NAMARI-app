// Execute this project as its owner. Keep the bound spreadsheet PRIVATE.
var RAW_HEADERS_=['submission_id','received_at','participant_id','study_mode','recording_id','level_id','level_version','noticed_json','pattern_json','pitch_json','beats_json','blanks_json','audio_played','response_ms','quality_flag_json','payload_json','game_mode','completed','accuracy','error_count','attempt_count'];
var RULES_={version:'2026-11-11-v1',minResponseMs:1500,maxResponseMs:3600000,minListenedMs:500,excludeFlags:['invalid_response','audio_not_played','too_fast','insufficient_listening','control_trial','diagnostic'],includeSkipped:true,includeUncertain:true};
function spreadsheet_(){var id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');if(!id)throw new Error('OWNER_SETUP_REQUIRED');validateDatabaseTarget_();return SpreadsheetApp.openById(id);}
function sheet_(name){var s=spreadsheet_().getSheetByName(name);if(!s)throw new Error('OWNER_SETUP_REQUIRED');return s;}
// Owner editor entry points have no trailing underscore. Internal compatibility aliases remain private.
function setupSpecs_(){
 var specs={Raw:RAW_HEADERS_,Audit:RAW_HEADERS_,_Identities:['participant_id','key_hash']};
 if(typeof MODE1_HEADERS_!=='undefined'){
  specs.Mode1Raw=MODE1_HEADERS_;specs.Mode1Audit=MODE1_HEADERS_;
  specs.Mode1Summary=['study_mode','recording_id','level_id','level_version','participants','completed','completion_rate','attempts','correct','errors','accuracy','first_attempt_accuracy','unclear_feedback_count','unclear_feedback_rate','updated_at'];
  specs.Mode2Summary=['study_mode','recording_id','level_id','level_version','participants','completed','skipped','completion_rate','accuracy','error_count','updated_at'];
 }
 if(typeof RESEARCH_HEADERS_!=='undefined')Object.keys(RESEARCH_HEADERS_).forEach(function(name){specs[name]=RESEARCH_HEADERS_[name];});
 if(typeof SURVEY_HEADERS_!=='undefined')specs.SurveyResponses=SURVEY_HEADERS_;
 if(typeof SOURCE_HEADERS_!=='undefined')Object.keys(SOURCE_HEADERS_).forEach(function(name){specs[name]=SOURCE_HEADERS_[name];});
 return specs;
}
function validateSetupHeaders_(ss,specs){
 Object.keys(specs).forEach(function(name){var s=ss.getSheetByName(name);if(!s||!s.getLastRow())return;var actual=s.getDataRange().getValues()[0],expected=specs[name];if(JSON.stringify(actual.slice(0,expected.length))!==JSON.stringify(expected))throw new Error('HEADER_MISMATCH:'+name+'; existing cells were not changed');});
}
function setup(){
 var ss=spreadsheet_(),specs=setupSpecs_();validateSetupHeaders_(ss,specs);
 // Preflight every existing header before any sheet/property mutation; never rewrite populated headers.
 var props=PropertiesService.getScriptProperties();if(!props.getProperty('SERVER_PEPPER'))props.setProperty('SERVER_PEPPER',Utilities.getUuid()+Utilities.getUuid());
 Object.keys(specs).forEach(function(name){var s=ss.getSheetByName(name)||ss.insertSheet(name);if(!s.getLastRow()){s.appendRow(specs[name]);s.setFrozenRows(1);}});
 return verifySetup();
}
function verifySetup(){
 var ss=spreadsheet_(),specs=setupSpecs_();validateSetupHeaders_(ss,specs);
 var missing=Object.keys(specs).filter(function(name){var s=ss.getSheetByName(name);return !s||!s.getLastRow();});if(missing.length)throw new Error('SETUP_REQUIRED:'+missing.join(','));
 var report={ok:true,result_version:'2026-12-01-source-isolation-v1',collection_channel:collectionChannel_(),source_contract:'source-isolation-v1',delivery_version:'2026-12-01-v3',capabilities:['audio-replays-v1','shared-mode2-v1','batch-receipts-v1','oral-participation-v1'],mode1_registry_count:typeof MODE1_MANIFEST==='undefined'?0:MODE1_MANIFEST.length,mode2_registry_count:typeof LEVEL_MANIFEST==='undefined'?0:LEVEL_MANIFEST.length,sheets:Object.keys(specs),research_enabled:typeof researchEnabled_==='function'?researchEnabled_():false};
 console.log(JSON.stringify(report));return report;
}
function setup_(){return setup();}
function rows_(name){var data=sheet_(name).getDataRange().getValues();return data.slice(1).filter(function(r){return r[0];});}
function hex_(bytes){return bytes.map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');}
function hash_(value){return hex_(Utilities.computeHmacSha256Signature(value,PropertiesService.getScriptProperties().getProperty('SERVER_PEPPER')));}
function definition_(q){var list=typeof LEVEL_MANIFEST==='undefined'?[]:LEVEL_MANIFEST;var found=list.filter(function(l){return l.levelId===q.levelId&&l.recordingId===q.recordingId&&l.levelVersion===q.levelVersion;})[0];if(!found)throw new Error('UNKNOWN_LEVEL_VERSION');return found;}
function validate_(p,l){
 if(typeof validateMode2Visual_==='function')validateMode2Visual_(p,l);
 if(p.gameMode&&p.gameMode!=='mode2')throw new Error('INVALID_GAME_MODE');
 var n=l.characters.length;function array(v,len,predicate){return Array.isArray(v)&&v.length===len&&v.every(predicate);}
 if(!/^[a-zA-Z0-9-]{16,80}$/.test(p.id)||!/^[a-zA-Z0-9-]{16,80}$/.test(p.participantId)||!['test','research'].includes(p.studyMode))throw new Error('INVALID_RESPONSE');
 if(!array(p.noticed,n,function(v){return typeof v==='boolean';})||!array(p.pattern,n,function(v,i){return v===null||(p.noticed[i]&&l.characters[i].patterns.includes(v));})||!array(p.pitch,n,function(v){return v==='high'||v==='low';})||!array(p.beats,n,function(v){return v===0||v===1||v===2;})||!array(p.blanks,Math.max(0,n-1),function(v){return typeof v==='boolean';}))throw new Error('INVALID_RESPONSE');
 if(typeof p.createdAt!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(p.createdAt)||!Number.isFinite(Date.parse(p.createdAt)))throw new Error('INVALID_TIME');
 if(typeof p.audioPlayed!=='boolean'||!Number.isFinite(p.responseDurationMs)||p.responseDurationMs<0||!Number.isFinite(p.listenedMs)||p.listenedMs<0||!['explored','no_difference','uncertain'].includes(p.answerStatus)||typeof p.skipped!=='boolean')throw new Error('INVALID_RESPONSE');
}
function flags_(p,l){var f=[];if(p.diagnostic)f.push('diagnostic');if(!p.audioPlayed)f.push('audio_not_played');if(p.responseDurationMs<RULES_.minResponseMs)f.push('too_fast');if(p.responseDurationMs>RULES_.maxResponseMs)f.push('long_response');if(p.listenedMs<RULES_.minListenedMs)f.push('insufficient_listening');if(l.qualityCheck)f.push('control_trial');return f;}
function save_(request){
 var p=request.response;if(typeof recordWasReset_==='function'&&recordWasReset_(p))return;validateCollectionRecord_(p);var l=definition_(p);validate_(p,l);if(typeof request.participantKey!=='string'||!/^[a-zA-Z0-9-]{32,150}$/.test(request.participantKey))throw new Error('INVALID_KEY');
 var lock=LockService.getScriptLock();lock.waitLock(20000);try{
 if(p.studyMode==='research'){if(typeof requireResearchConsent_!=='function')throw new Error('CONSENT_EXTENSION_REQUIRED');requireResearchConsent_(p);}
 var identities=rows_('_Identities'),identity=identities.filter(function(r){return r[0]===p.participantId;})[0],hashed=hash_(request.participantKey);
 if(identity&&identity[1]!==hashed)throw new Error('IDENTITY_MISMATCH');
 if(!identity)sheet_('_Identities').appendRow([p.participantId,hashed]);
 // Request IDs are idempotent, including retries after an ambiguous network timeout.
 if(rows_('Audit').some(function(r){return r[0]===p.id;}))return;
 p.quality_flag=flags_(p,l);p.qualityRulesVersion=RULES_.version;p.qualityRulesSnapshot=RULES_;
 // Store only explicit study data. Never persist the participant credential or client-supplied formulas.
 var saved={gameMode:'mode2',completed:!p.skipped,completionStatus:p.skipped?'skipped':'completed',accuracy:null,errorCount:null,diagnostic:!!p.diagnostic,id:p.id,schemaVersion:3,participantId:p.participantId,studyMode:p.studyMode,recordingId:p.recordingId,levelId:p.levelId,levelVersion:p.levelVersion,noticed:p.noticed,pattern:p.pattern,pitch:p.pitch,beats:p.beats,blanks:p.blanks,skipped:p.skipped,answerStatus:p.answerStatus,audioPlayed:p.audioPlayed,audioCompleted:!!p.audioCompleted,audioPlayCount:Number(p.audioPlayCount)||0,listenedMs:p.listenedMs,responseDurationMs:p.responseDurationMs,createdAt:p.createdAt,quality_flag:p.quality_flag,qualityRulesVersion:RULES_.version};
 if(typeof researchTrialExtras_==='function')Object.assign(saved,researchTrialExtras_(p));
 var first=rows_('Raw').filter(function(r){return r[2]===p.participantId&&r[4]===p.recordingId&&r[5]===p.levelId&&r[6]===p.levelVersion;})[0];saved.first_submission_id=first?first[0]:p.id;saved.is_first_submission=!first;saved.first_received_at=first?first[1]:new Date().toISOString();
 if(typeof mode2VisualExtras_==='function')Object.assign(saved,mode2VisualExtras_(p,l));
 var row=[p.id,new Date().toISOString(),p.participantId,p.studyMode,p.recordingId,p.levelId,p.levelVersion,JSON.stringify(p.noticed),JSON.stringify(p.pattern),JSON.stringify(p.pitch),JSON.stringify(p.beats),JSON.stringify(p.blanks),p.audioPlayed,p.responseDurationMs,JSON.stringify(p.quality_flag),JSON.stringify(saved),'mode2',!p.skipped,'','',''];
 var raw=sheet_('Raw'),data=raw.getDataRange().getValues(),at=-1;
 for(var i=1;i<data.length;i++){var r=data[i];if(r[0]===p.id){at=i+1;break;}}
 if(at>0){var prior=JSON.parse(data[at-1][15]);if(String(p.createdAt)>=String(prior.createdAt))raw.getRange(at,1,1,row.length).setValues([row]);}else raw.appendRow(row);
 sheet_('Audit').appendRow(row);writeSubmissionMetadata_(p);SpreadsheetApp.flush();if(typeof markReceived_==='function')markReceived_(p.id);
 }finally{lock.releaseLock();}
}
function stats_(q){

 var l=definition_(q);if(!['test','research'].includes(q.studyMode))throw new Error('INVALID_MODE');
 var values;if(typeof sharedMode2Enabled_==='function'&&sharedMode2Enabled_()){values=sharedMode2Rows_(q,l);}else{
 var latest={};rows_('Raw').forEach(function(r){if(r[3]!==q.studyMode||r[4]!==l.recordingId||r[5]!==l.levelId||r[6]!==l.levelVersion)return;try{var p=JSON.parse(r[15]);p.noticed=JSON.parse(r[7]);p.pattern=JSON.parse(r[8]);p.pitch=JSON.parse(r[9]);p.beats=JSON.parse(r[10]);p.blanks=JSON.parse(r[11]);p.audioPlayed=r[12]===true;p.responseDurationMs=Number(r[13]);validate_(p,l);latest[p.id]=p;}catch(e){}});
 values=Object.keys(latest).map(function(k){return latest[k];}).filter(function(p){return (p.studyMode!=='research'||(typeof hasResearchConsent_==='function'&&hasResearchConsent_(p)))&&p.qualityRulesVersion===RULES_.version&&!flags_(p,l).some(function(f){return RULES_.excludeFlags.includes(f);})&&(RULES_.includeSkipped||!p.skipped)&&(RULES_.includeUncertain||p.answerStatus!=='uncertain');});
 }
 // Latest eligible completed response per participant; retries and edits never inflate the denominator.
 var byParticipant={};values.forEach(function(p){if(p.skipped||p.completed===false||p.completionStatus==='incomplete')return;var participantKey=p._sharedParticipantKey||p.participantId,prior=byParticipant[participantKey];if(!prior||String(p.createdAt)>=String(prior.createdAt))byParticipant[participantKey]=p;});values=Object.keys(byParticipant).map(function(k){return byParticipant[k];});
 var count=values.length,participantIds={};values.forEach(function(p){participantIds[p._sharedParticipantKey||p.participantId]=true;});var participantCount=Object.keys(participantIds).length; // Mode2 may show an aggregate from one eligible participant, including self.
 if(count<1){var empty={count:0,participantCount:0,aggregationPolicy:'latest_completed_participant_v2',suppressed:true,source:'google-sheets',aggregation:'mean'};return typeof decorateSharedAggregate_==='function'?decorateSharedAggregate_(empty,q,l,values):empty;}
 var g={count:count,participantCount:participantCount,aggregationPolicy:'latest_completed_participant_v2',source:'google-sheets',aggregation:'mean',includesViewer:values.some(function(p){return p.participantId===q.viewerId&&(!p._sharedChannel||p._sharedChannel===collectionChannel_());}),otherAnswersAvailable:values.some(function(p){return p.participantId!==q.viewerId||(p._sharedChannel&&p._sharedChannel!==collectionChannel_());}),features:[],pattern:[],noticed:[],noticedRates:[],unspecifiedRates:[],intensity:[],featureRates:[],pitch:[],beats:[],omissionRates:[],blanks:[]};
 var avg=function(fn){return values.reduce(function(sum,p){return sum+fn(p);},0)/count;};
 l.characters.forEach(function(c,i){var rates={};c.patterns.forEach(function(id){rates[id]=avg(function(p){return !p.skipped&&p.pattern[i]===id?1:0;});});g.features.push(null);g.pattern.push(null);g.featureRates.push(rates);g.intensity.push(Object.keys(rates).reduce(function(sum,k){return sum+rates[k];},0));var noticed=avg(function(p){return !p.skipped&&p.noticed[i]?1:0;});g.noticed.push(noticed>0);g.noticedRates.push(noticed);g.unspecifiedRates.push(avg(function(p){return !p.skipped&&p.noticed[i]&&p.pattern[i]===null?1:0;}));g.pitch.push(avg(function(p){return (p.skipped?l.defaultAccent[i]:p.pitch[i])==='high'?1:0;}));g.beats.push(avg(function(p){return p.skipped?1:p.beats[i];}));g.omissionRates.push(avg(function(p){return !p.skipped&&p.beats[i]===0?1:0;}));if(i<l.characters.length-1)g.blanks.push(avg(function(p){return !p.skipped&&p.blanks[i]?1:0;}));});g.noticedCounts=g.noticedRates.map(function(v){return Math.round(v*count);});g.unspecifiedCounts=g.unspecifiedRates.map(function(v){return Math.round(v*count);});g.patternCounts=g.featureRates.map(function(r){var counts={};Object.keys(r).forEach(function(id){counts[id]=Math.round(r[id]*count);});return counts;});g=typeof mode2VisualStats_==='function'?mode2VisualStats_(g,values,l):g;return typeof decorateSharedAggregate_==='function'?decorateSharedAggregate_(g,q,l,values):g;
}
function doPost(e){
 var request;try{if(!e.postData||e.postData.contents.length>262144)throw new Error('INVALID_REQUEST');request=JSON.parse(e.postData.contents);if(request.action==='submit_study_event')saveStudyEvent_(request);else if(request.action==='submit_mode1')saveMode1_(request);else if(request.action==='submit'){if(e.postData.contents.length>65536)throw new Error('INVALID_REQUEST');save_(request);}else throw new Error('INVALID_ACTION');return ContentService.createTextOutput('{"ok":true}').setMimeType(ContentService.MimeType.JSON);}catch(error){
 if(request&&request.response&&/^[a-zA-Z0-9-]{16,80}$/.test(request.response.id))CacheService.getScriptCache().put('reject:'+request.response.id,/^[A-Z][A-Z0-9_]+$/.test(error.message||'')?error.message:'SERVER_BUSY',120);
 return ContentService.createTextOutput('{"ok":false}').setMimeType(ContentService.MimeType.JSON);
 }
}
function doGet(e){
 var q=e.parameter||{},callback=q.callback;
 if(!/^namari_[a-f0-9]{16,64}$/.test(callback||''))return ContentService.createTextOutput('Invalid callback');
 var data;try{
 if(q.action==='channel'){validateDatabaseTarget_();data={ok:true,collectionChannel:collectionChannel_(),contract:'source-isolation-v1',delivery_version:'2026-12-01-v3',capabilities:['audio-replays-v1','shared-mode2-v1','batch-receipts-v1','oral-participation-v1']};}
 else if((validateCollectionQuery_(q),q.action==='stats'))data={ok:true,aggregate:stats_(q)};
 else if(q.action==='stats_mode1')data={ok:true,aggregate:mode1Stats_(q)};
 else if(q.action==='receipts'){data={ok:true,receipts:receiptBatch_(JSON.parse(q.items||'[]'))};}
 else if(q.action==='receipt'&&/^[a-zA-Z0-9-]{16,80}$/.test(q.submissionId||'')){var receipt=receiptBatch_([{id:q.submissionId,p:q.participantId,t:q.submittedAt}])[q.submissionId];data=Object.assign({ok:true},receipt);}
 else data={ok:false,error:'INVALID_ACTION'};
 }catch(error){data={ok:false,error:'REQUEST_FAILED'};}
 // No endpoint exposes rows, participant IDs, credentials, update-by-row or delete.
 var json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 return ContentService.createTextOutput(callback+'('+json+');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}

// Owner-only editor action; not exposed by doGet/doPost and does not enable research.
function setupCurrentDataSystem(){setup_();setupResearchExtension_();refreshMode1Summary_();refreshMode2Summary_();}

// Additive source metadata. Original Raw/Audit/SurveyResponses columns stay unchanged.
var SOURCE_HEADERS_={ParticipantResets:['participant_id','discard_submitted_before','recorded_at','reason'],SourceAssignments:['participant_id','source','valid_from','valid_until','assigned_at','assignment_basis','app_version','note'],SubmissionMetadata:['submission_id','participant_id','game_mode','recording_id','level_id','app_version','source','timestamp','collection_channel','source_basis','updated_at']};
function collectionChannel_(){return PropertiesService.getScriptProperties().getProperty('COLLECTION_CHANNEL')==='research'?'research':'public';}
function validateDatabaseTarget_(){
 var p=PropertiesService.getScriptProperties(),id=p.getProperty('SPREADSHEET_ID'),pub=p.getProperty('PUBLIC_SPREADSHEET_ID');
 if(collectionChannel_()==='research'&&(!pub||id===pub))throw new Error('DATABASE_CHANNEL_MISMATCH');
 if(collectionChannel_()==='public'&&pub&&id!==pub)throw new Error('DATABASE_CHANNEL_MISMATCH');
}
function validateCollectionQuery_(q){validateDatabaseTarget_();if(q.collectionChannel&&q.collectionChannel!==collectionChannel_())throw new Error('CHANNEL_MISMATCH');if(collectionChannel_()==='research'&&q.collectionChannel!=='research')throw new Error('CHANNEL_REQUIRED');}
function validateCollectionRecord_(p){
 if(!p)throw new Error('INVALID_RESPONSE');if(p.audioReplayCount!==undefined&&(!Number.isInteger(p.audioReplayCount)||p.audioReplayCount<0||p.audioReplayCount>1000000||p.audioReplayMetricsVersion!=='restarts-v1'))throw new Error('INVALID_REPLAY_METRICS');validateDatabaseTarget_();var server=collectionChannel_();
 // Pre-migration records stay in the existing public database with their original mode/source.
 if(!p.collectionChannel){if(server==='research')throw new Error('CHANNEL_REQUIRED');return;}
 if(p.collectionChannel!==server)throw new Error('CHANNEL_MISMATCH');
 if(typeof p.app_version!=='string'||!p.app_version.trim())throw new Error('APP_VERSION_REQUIRED');
 if(server==='public'){if(p.studyMode!=='test'||!['pilot','speaker','public','dev'].includes(p.source))throw new Error('INVALID_PUBLIC_SOURCE');}
 else{var props=PropertiesService.getScriptProperties(),frozen=props.getProperty('FROZEN_APP_VERSION'),prior=[];try{prior=JSON.parse(props.getProperty('RESEARCH_PRIOR_APP_VERSIONS')||'[]');}catch(e){}if(p.source!=='research'||!frozen||(p.app_version!==frozen&&(!Array.isArray(prior)||prior.indexOf(p.app_version)<0)))throw new Error('FROZEN_VERSION_MISMATCH');if(p.studyMode!=='research'&&!(p.studyMode==='test'&&/^tutorial-/.test(p.levelId||'')))throw new Error('INVALID_RESEARCH_MODE');}
}
var sourceMetadataMemo_=new WeakMap();
function sourceMetadata_(p){
 if(sourceMetadataMemo_.has(p))return sourceMetadataMemo_.get(p);
 var source=p.source||'',basis=source?'recorded_at_submission':'unassigned',at=p.createdAt||p.submitted_at||'';
 rows_('SourceAssignments').forEach(function(r){if(r[0]===p.participantId&&['pilot','speaker','public','dev'].includes(r[1])&&(!r[2]||at>=r[2])&&(!r[3]||at<=r[3])){source=r[1];basis='owner_confirmed_mapping';}});
 var result={source:source,basis:basis,timestamp:at};sourceMetadataMemo_.set(p,result);return result;
}
function writeSubmissionMetadata_(p){
 var m=sourceMetadata_(p),s=sheet_('SubmissionMetadata'),rows=s.getDataRange().getValues(),row=[p.id,p.participantId,p.gameMode||'mode2',p.recordingId||'',p.levelId||'',p.app_version||'',m.source,m.timestamp,p.collectionChannel||'public',m.basis,new Date().toISOString()],at=-1;
 for(var i=1;i<rows.length;i++)if(rows[i][0]===p.id){at=i+1;break;}
 if(at>0)s.getRange(at,1,1,row.length).setValues([row]);else s.appendRow(row);
}
// Owner editor functions; these never approve consent or enable a formal study.
function setupPublicCollection(){var p=PropertiesService.getScriptProperties(),id=p.getProperty('SPREADSHEET_ID');if(!id)throw new Error('OWNER_SETUP_REQUIRED');if(p.getProperty('COLLECTION_CHANNEL')==='research'||(p.getProperty('PUBLIC_SPREADSHEET_ID')&&p.getProperty('PUBLIC_SPREADSHEET_ID')!==id))throw new Error('SEPARATE_SCRIPT_PROJECT_REQUIRED');validateSetupHeaders_(SpreadsheetApp.openById(id),setupSpecs_());p.setProperty('COLLECTION_CHANNEL','public');p.setProperty('PUBLIC_SPREADSHEET_ID',id);return setup();}
function setupResearchCollection(){var p=PropertiesService.getScriptProperties();if(p.getProperty('COLLECTION_CHANNEL')==='public')throw new Error('SEPARATE_SCRIPT_PROJECT_REQUIRED');if(!p.getProperty('SPREADSHEET_ID')||!p.getProperty('PUBLIC_SPREADSHEET_ID')||p.getProperty('SPREADSHEET_ID')===p.getProperty('PUBLIC_SPREADSHEET_ID'))throw new Error('DATABASE_CHANNEL_MISMATCH');if(!p.getProperty('FROZEN_APP_VERSION'))throw new Error('FROZEN_VERSION_REQUIRED');p.setProperty('COLLECTION_CHANNEL','research');validateDatabaseTarget_();return setup();}
