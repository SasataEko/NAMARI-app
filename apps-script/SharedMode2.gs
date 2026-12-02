// Read-only display federation. Pilot/speaker responses may be displayed in either database.
// Formal analysis keeps its independent source=research restriction; raw sources never change.
function sharedMode2Enabled_(){return PropertiesService.getScriptProperties().getProperty('MODE2_SHARED_ENABLED')==='true';}
function sharedReadRows_(book,name){var s=book.getSheetByName(name);if(!s)throw new Error('SHARED_SHEET_MISSING:'+name);return s.getDataRange().getValues().slice(1).filter(function(r){return r[0];});}
function sharedVersionAllowed_(p,l){
 if(typeof p.app_version!=='string'||!p.app_version||p.levelId!==l.levelId||p.recordingId!==l.recordingId||(p.interactionVersion!==MODE2_VISUAL_VERSION_&&!legacyCoreCompatible_(p)))return false;
 // levelVersion fingerprints recording, SVGs, kana order, Pattern IDs and defaults.
 return p.levelVersion===l.levelVersion;
}
function sharedMode2Rows_(q,l){
 var props=PropertiesService.getScriptProperties(),pub=props.getProperty('PUBLIC_SPREADSHEET_ID'),research=props.getProperty('RESEARCH_SPREADSHEET_ID');
 if(!pub||!research||pub===research)throw new Error('SHARED_DATABASE_CONFIG_REQUIRED');
 var values=[];
 [['public',pub],['research',research]].forEach(function(spec){
  var channel=spec[0],book=SpreadsheetApp.openById(spec[1]),metadata={},participants={};
  sharedReadRows_(book,'SubmissionMetadata').forEach(function(r){metadata[r[0]]=r;});
  if(channel==='research')sharedReadRows_(book,'Participants').forEach(function(r){if(r[1]==='research')try{participants[r[0]]=JSON.parse(r[11]);}catch(e){}});
  sharedReadRows_(book,'Raw').forEach(function(row){try{
   var p=JSON.parse(row[15]),m=metadata[p.id],source=(m&&m[6])||p.source||'';
   if(!sharedVersionAllowed_(p,l)||p.diagnostic||p.visualExperiment||p.skipped||p.completed===false||p.completionStatus==='incomplete'||/^tutorial-/.test(p.levelId)||p.qualityCheck)return;
   if(channel==='public'){if(['pilot','speaker','public'].indexOf(source)<0||(p.collectionChannel&&p.collectionChannel!=='public'))return;}
   else{
    var consent=participants[p.participantId],version=props.getProperty('SHARED_RESEARCH_CONSENT_VERSION');
    var oral=p.participation_method==='oral_explanation'&&p.protocol_version==='2026-12-01-oral-v1';if(['research','pilot','speaker'].indexOf(source)<0||p.collectionChannel!=='research'||p.studyMode!=='research'||(!oral&&(!version||!consent||consent.consent_status!=='consented'||p.consent_version!==version||consent.consent_version!==version||p.consented_at!==consent.consented_at||!Number.isFinite(Date.parse(p.startedAt))||Date.parse(p.startedAt)<Date.parse(p.consented_at))))return;
   }
   validate_(p,l);
   if(p.qualityRulesVersion!==RULES_.version||flags_(p,l).some(function(flag){return RULES_.excludeFlags.indexOf(flag)>=0;})||(p.quality_flag||[]).some(function(flag){return RULES_.excludeFlags.indexOf(flag)>=0;}))return;
   p._sharedChannel=channel;p._sharedParticipantKey=channel+':'+p.participantId;values.push(p);
  }catch(e){}});
 });return values;
}
function decorateSharedAggregate_(g,q,l,values){
 if(!sharedMode2Enabled_())return g;
 var counts={public:0,research:0};values.forEach(function(p){counts[p._sharedChannel]++;});
 g.sharedStatsVersion=1;g.aggregationScope='public_and_research';g.compatibilityVersion='exact-level-and-visual-v2-pilot-display';g.displayEligibilityVersion='2026-12-02-pilot-display-v1';g.interactionVersion=MODE2_VISUAL_VERSION_;g.levelId=l.levelId;g.recordingId=l.recordingId;g.levelVersion=l.levelVersion;
 g.snapshotId=Utilities.getUuid();g.computedAt=new Date().toISOString();g.datasetCounts=counts;return g;
}
function validateAggregateView_(p){
 var a=p.aggregate_snapshot;
 if(p.gameMode!=='mode2'||!/^[a-zA-Z0-9-]{16,80}$/.test(p.answer_submission_id||'')||!Number.isFinite(Date.parse(p.viewed_at))||!a||a.sharedStatsVersion!==1||!/^[a-zA-Z0-9-]{16,80}$/.test(a.snapshotId||'')||!Number.isFinite(Date.parse(a.computedAt))||!Number.isInteger(a.count)||a.count<0||a.count>1000000||a.levelId!==p.levelId||a.recordingId!==p.recordingId||a.levelVersion!==p.levelVersion||JSON.stringify(a).length>60000)throw new Error('INVALID_AGGREGATE_VIEW');
 definition_(p);
}

function legacyCoreCompatible_(p){return p.schemaVersion===3&&p.interactionVersion===undefined&&['2026.11.29-audio-receipt-v8','2026.11.29-bilingual-v9','2026.11.30-entry-flow-v11'].indexOf(p.app_version)>=0;}
