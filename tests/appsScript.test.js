import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
function server(){
 let lockHeld=false;
 const sheets=new Map(),props=new Map([['SPREADSHEET_ID','test'],['MIN_AGGREGATE_COUNT','3'],['RESEARCH_ENABLED','true'],['RESEARCH_PROTOCOL_APPROVED','true'],['RESEARCH_CONSENT_VERSION','test-approved-v1'],['RESEARCH_APPROVED_AT','2026-11-16T00:00:00Z']]),cache=new Map();
 const sheet=()=>({data:[],getLastRow(){return this.data.length;},clearContents(){this.data=[];},appendRow(r){this.data.push([...r]);},setFrozenRows(){},getRange(at,col,n,m){return {getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>this.data[at-1+i]?.[col-1+j]??'')),setValues:rows=>{rows.forEach((r,i)=>{this.data[at-1+i]||=[];r.forEach((v,j)=>this.data[at-1+i][col-1+j]=v);});},setFontWeight(){}};},getDataRange(){return {getValues:()=>this.data.map(r=>[...r])};}});
 const ss={getSheetByName:n=>sheets.get(n),insertSheet:n=>{const s=sheet();sheets.set(n,s);return s;}};
 const context=vm.createContext({console,MODE1_MANIFEST:JSON.parse(fs.readFileSync('apps-script/mode-one-levels.json','utf8')),LEVEL_MANIFEST:JSON.parse(fs.readFileSync('apps-script/levels.json','utf8')),PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},SpreadsheetApp:{openById:()=>ss,flush(){}},Utilities:{getUuid:()=>crypto.randomUUID(),computeHmacSha256Signature:(v,k)=>[...crypto.createHmac('sha256',k).update(v).digest()]},LockService:{getScriptLock:()=>({waitLock(){if(lockHeld)throw new Error('NESTED_SCRIPT_LOCK');lockHeld=true;},releaseLock(){lockHeld=false;}})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},ContentService:{MimeType:{JSON:'json',JAVASCRIPT:'js'},createTextOutput:text=>({text,setMimeType(){return this;}})}});
 vm.runInContext(fs.readFileSync('apps-script/Code.gs','utf8').replace(/^\uFEFF/,''),context);vm.runInContext(fs.readFileSync('apps-script/Mode1.gs','utf8'),context);vm.runInContext(fs.readFileSync('apps-script/Mode2Visual.gs','utf8'),context);context.setup_();vm.runInContext(fs.readFileSync('apps-script/Research.gs','utf8'),context);context.setupResearchExtension_();vm.runInContext(fs.readFileSync('apps-script/Surveys.gs','utf8'),context);context.setupSurveyExtension_();vm.runInContext(fs.readFileSync('apps-script/SharedMode2.gs','utf8'),context);vm.runInContext(fs.readFileSync('apps-script/FastDelivery.gs','utf8'),context);return {c:context,sheets,ss};
}
function record(c,id=crypto.randomUUID(),mode='research'){
 const l=c.LEVEL_MANIFEST[0];return withConsent(c,{id:crypto.randomUUID(),participantId:id,studyMode:mode,levelId:l.levelId,levelVersion:l.levelVersion,recordingId:l.recordingId,createdAt:new Date().toISOString(),interactionVersion:'mode2-make-v1',emphasis:[],noticed:l.characters.map((_,i)=>i===0),pattern:l.characters.map((ch,i)=>i===0?(ch.patterns[0]||null):null),pitch:l.defaultAccent,beats:l.characters.map((_,i)=>i===0?2:1),blanks:l.characters.slice(1).map(()=>false),audioPlayed:true,listenedMs:1000,responseDurationMs:5000,skipped:false,answerStatus:'explored'});
}
test('Apps Script records each submission, preserves Audit, rejects a stolen participant ID and retries idempotently',()=>{
 const {c,sheets}=server(),p=record(c),key=crypto.randomUUID();c.save_({response:p,participantKey:key});c.save_({response:p,participantKey:key});assert.equal(sheets.get('Raw').data.length,2);assert.equal(sheets.get('Audit').data.length,2);
 const updated={...p,id:crypto.randomUUID(),noticed:p.noticed.map(()=>false),pattern:p.pattern.map(()=>null)};c.save_({response:updated,participantKey:key});assert.equal(sheets.get('Raw').data.length,3);assert.equal(sheets.get('Audit').data.length,3);assert.throws(()=>c.save_({response:{...updated,id:crypto.randomUUID()},participantKey:crypto.randomUUID()}),/IDENTITY_MISMATCH/);
});
test('Mode2 aggregate is version/mode isolated; one participant is visible and owner deletion updates means',()=>{
 const {c,sheets}=server();let query;
 for(let i=0;i<4;i++){const p=record(c);query=p;c.save_({response:p,participantKey:crypto.randomUUID()});}
 assert.equal(c.stats_(query).count,4);assert.equal(c.stats_(query).beats[0],2);sheets.get('Raw').data.splice(1,1);assert.equal(c.stats_(query).count,3);sheets.get('Raw').data.splice(1,1);assert.equal(c.stats_(query).count,2);assert.equal(Boolean(c.stats_(query).suppressed),false);sheets.get('Raw').data.splice(1,1);assert.equal(c.stats_(query).count,1);assert.equal(Boolean(c.stats_(query).suppressed),false);sheets.get('Raw').data.splice(1,1);assert.equal(c.stats_(query).suppressed,true);
 assert.equal(c.stats_({...query,studyMode:'test'}).count,0);assert.throws(()=>c.stats_({...query,levelVersion:'wrong'}),/UNKNOWN_LEVEL_VERSION/);
});
test('only aggregate and opaque receipt are public; malformed callback and raw read/delete are refused',()=>{
 const {c}=server();const callback='namari_0123456789abcdef';assert.equal(c.doGet({parameter:{action:'raw',callback}}).text,callback+'({"ok":false,"error":"INVALID_ACTION"});');assert.equal(c.doGet({parameter:{action:'stats',callback:'alert(1)'}}).text,'Invalid callback');
 const p=record(c),result=c.doPost({postData:{contents:JSON.stringify({action:'submit',response:p,participantKey:crypto.randomUUID()})}});assert.ok(result.text.includes('true'));
 const receipt=c.doGet({parameter:{action:'receipt',submissionId:p.id,callback}}).text;assert.ok(receipt.includes('"received":true'));assert.ok(!receipt.includes(p.participantId));
});
test('diagnostics and missing audio are retained but excluded, and client rules are not trusted',()=>{
 const {c,sheets}=server();const p=record(c);p.diagnostic=true;p.quality_flag=[];c.save_({response:p,participantKey:crypto.randomUUID()});assert.equal(c.stats_(p).count,0);assert.ok(sheets.get('Raw').data[1][14].includes('diagnostic'));
});

function mode1Record(c,participant=crypto.randomUUID(),studyMode='research'){const l=c.MODE1_MANIFEST[0];return withConsent(c,{id:crypto.randomUUID(),attemptId:crypto.randomUUID(),participantId:participant,studyMode,gameMode:'mode1',levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,mode1Definition:l.definition,startedAt:new Date(Date.now()-6000).toISOString(),createdAt:new Date().toISOString(),events:[{kind:'kana',index:1,atMs:4000},{kind:'kana',index:0,atMs:5000}],audioPlayed:true,listenedMs:1000,responseDurationMs:5000,totalDurationMs:6000,completed:true,completionStatus:'completed',feedbackUnclear:null,feedbackClickedAt:null,feedbackSource:null});}

test('Mode1 computes errors and accuracy from server definitions, and completion never invents unclear feedback',()=>{
 const {c,sheets}=server(),p=mode1Record(c);p.accuracy=999;p.errorCount=0;c.saveMode1_({response:p,participantKey:crypto.randomUUID()});const saved=JSON.parse(sheets.get('Mode1Raw').data[1][19]);assert.equal(saved.gameMode,'mode1');assert.equal(saved.correctCount,1);assert.equal(saved.errorCount,1);assert.equal(saved.attemptCount,2);assert.equal(saved.accuracy,.5);assert.equal(saved.firstAttemptCorrect,false);assert.equal(saved.feedbackUnclear,null);assert.equal(saved.feedbackSource,null);assert.equal(sheets.get('Raw').data.length,1);c.refreshMode1Summary_();assert.equal(sheets.get('Mode1Summary').data[1][4],1);
});

test('explicit feedback updates the same participant row, retries are idempotent and a stolen identity is refused',()=>{
 const {c,sheets}=server(),p=mode1Record(c),key=crypto.randomUUID();c.saveMode1_({response:p,participantKey:key});const feedback={...p,id:crypto.randomUUID(),createdAt:new Date(Date.parse(p.createdAt)+2).toISOString(),feedbackUnclear:true,feedbackClickedAt:p.createdAt,feedbackSource:'feedback_button'};c.saveMode1_({response:feedback,participantKey:key});c.saveMode1_({response:feedback,participantKey:key});assert.equal(sheets.get('Mode1Raw').data.length,2);assert.equal(sheets.get('Mode1Audit').data.length,3);assert.equal(JSON.parse(sheets.get('Mode1Raw').data[1][19]).feedbackUnclear,true);assert.throws(()=>c.saveMode1_({response:{...feedback,id:crypto.randomUUID()},participantKey:crypto.randomUUID()}),/IDENTITY_MISMATCH/);assert.throws(()=>c.saveMode1_({response:{...p,id:crypto.randomUUID(),feedbackUnclear:true},participantKey:key}),/INVALID_FEEDBACK/);
});

test('Mode1 and Mode2, test and research remain isolated; owner deletion recalculates Mode1 summaries',()=>{
 const {c,sheets}=server();let q;for(let i=0;i<4;i++){const p=mode1Record(c);q=p;c.saveMode1_({response:p,participantKey:crypto.randomUUID()});}c.saveMode1_({response:mode1Record(c,crypto.randomUUID(),'test'),participantKey:crypto.randomUUID()});const mode2=record(c);c.save_({response:mode2,participantKey:crypto.randomUUID()});assert.equal(c.mode1Stats_(q).count,4);assert.equal(c.mode1Stats_(q).accuracy,.5);assert.equal(c.mode1Stats_({...q,studyMode:'test'}).count,1);assert.equal(c.stats_(mode2).count,1);c.refreshMode2Summary_();assert.equal(sheets.get('Mode2Summary').data[1][4],1);sheets.get('Mode1Raw').data.splice(1,1);assert.equal(c.mode1Stats_(q).count,3);c.refreshMode1Summary_();assert.equal(sheets.get('Mode1Summary').data.find(r=>r[0]==='research')[4],3);sheets.get('Mode1Raw').data.splice(1,1);assert.equal(c.mode1Stats_(q).suppressed,true);
});

test('Mode1 accepts unregistered DIY raw data with an exclusion flag and leaves unscored accuracy empty',()=>{
 const {c,sheets}=server(),p=mode1Record(c);p.levelId=crypto.randomUUID();p.recordingId=crypto.randomUUID();p.levelVersion='local-0123456789abcdef';c.saveMode1_({response:p,participantKey:crypto.randomUUID()});assert.ok(sheets.get('Mode1Raw').data[1][18].includes('unverified_definition'));assert.equal(c.mode1Aggregate_(p,false).count,0);const l=c.MODE1_MANIFEST[1],unscored={...mode1Record(c),levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,mode1Definition:l.definition,events:[{kind:'finish',atMs:5000}]};c.saveMode1_({response:unscored,participantKey:crypto.randomUUID()});const saved=JSON.parse(sheets.get('Mode1Raw').data[2][19]);assert.equal(saved.completed,true);assert.equal(saved.accuracy,null);assert.equal(saved.errorCount,null);
});

test('Mode1 endpoint returns opaque receipts and suppressed aggregates without exposing raw records',()=>{
 const {c}=server(),p=mode1Record(c),callback='namari_0123456789abcdef';const posted=c.doPost({postData:{contents:JSON.stringify({action:'submit_mode1',response:p,participantKey:crypto.randomUUID()})}});assert.equal(posted.text,'{"ok":true}');assert.ok(c.doGet({parameter:{action:'receipt',submissionId:p.id,callback}}).text.includes('"received":true'));const stats=c.doGet({parameter:{...p,action:'stats_mode1',callback}}).text;assert.ok(stats.includes('"gameMode":"mode1"'));assert.ok(stats.includes('"suppressed":true'));assert.ok(!stats.includes(p.participantId));assert.ok(!stats.includes('events'));assert.ok(c.doGet({parameter:{action:'mode1raw',callback}}).text.includes('INVALID_ACTION'));
});

test('tutorial definitions match the requested answers; Sheets validates rhythm arrays and recomputes retries',()=>{
 const {c,sheets}=server();
 const accent=c.MODE1_MANIFEST.find(l=>l.levelId==='tutorial-karada');assert.deepEqual(Array.from(accent.definition.pitch),['high','low','low']);
 const vowel=c.MODE1_MANIFEST.find(l=>l.levelId==='tutorial-kusuri');assert.deepEqual(Array.from(vowel.definition.targets),[0]);
 const level=c.MODE1_MANIFEST.find(l=>l.levelId==='tutorial-ranpu'),p={...mode1Record(c),studyMode:'test',levelId:level.levelId,levelVersion:level.levelVersion,recordingId:level.recordingId,mode1Definition:level.definition,chapter:'mora',events:[{kind:'rhythm',beats:[1,1,1],blanks:[false,false],atMs:2000},{kind:'rhythm',beats:[1,1,2],blanks:[false,false],atMs:5000}]};
 c.saveMode1_({response:p,participantKey:crypto.randomUUID()});const saved=JSON.parse(sheets.get('Mode1Raw').data[1][19]);assert.equal(saved.completed,true);assert.equal(saved.accuracy,.5);assert.equal(saved.errorCount,1);assert.equal(saved.definitionVerified,true);assert.equal(saved.studyMode,'test');assert.equal(saved.feedbackUnclear,null);
 assert.throws(()=>c.mode1Validate_({...p,events:[{kind:'rhythm',beats:[1,1,3],blanks:[false,false],atMs:2000}]},level.definition),/INVALID_EVENTS/);
 assert.throws(()=>c.mode1Validate_({...p,events:[{kind:'rhythm',beats:[1,1,2],blanks:[false],atMs:2000}]},level.definition),/INVALID_EVENTS/);
});

function withConsent(c,p){
 if(p.studyMode!=='research')return p;
 const at=new Date(Date.now()-60000).toISOString();p.consent_version='test-approved-v1';p.consented_at=at;p.app_version='test-app';p.startedAt||=new Date(Date.now()-6000).toISOString();
 const state={participant_id:p.participantId,study_mode:'research',consent_version:p.consent_version,consented_at:at,consent_status:'consented'};
 const participants=c.spreadsheet_().getSheetByName('Participants');if(!participants.data.some(r=>r[0]===p.participantId&&r[1]==='research'))participants.appendRow([p.participantId,'research',p.consent_version,at,'consented','','','','',at,p.app_version,JSON.stringify(state)]);return p;
}
function studyEvent(type,patch={}){return {schemaType:'study_event',schemaVersion:1,id:crypto.randomUUID(),participantId:crypto.randomUUID(),studyMode:'test',gameMode:'overall',chapter:'experience',event_type:type,response_status:'answered',submitted_at:new Date().toISOString(),app_version:'test-app',scope_id:crypto.randomUUID(),...patch};}
test('research gates reject unapproved and missing consent without adding any raw trial',()=>{
 const {c,sheets}=server(),p=record(c);c.PropertiesService.getScriptProperties().setProperty('RESEARCH_ENABLED','false');assert.throws(()=>c.save_({response:p,participantKey:crypto.randomUUID()}),/RESEARCH_NOT_APPROVED/);assert.equal(sheets.get('Raw').data.length,1);
 c.PropertiesService.getScriptProperties().setProperty('RESEARCH_ENABLED','true');assert.throws(()=>c.save_({response:{...p,consented_at:null},participantKey:crypto.randomUUID()}),/CONSENT_REQUIRED/);
 const old={...p,startedAt:new Date(Date.parse(p.consented_at)-1).toISOString()};assert.throws(()=>c.save_({response:old,participantKey:crypto.randomUUID()}),/CONSENT_REQUIRED/);
});
test('new sheets are additive and rating revisions preserve unanswered, skipped and answered audit entries',()=>{
 const {c,sheets}=server(),headers=JSON.stringify(sheets.get('Mode1Raw').data[0]),key=crypto.randomUUID();
 let p=studyEvent('chapter_rating',{gameMode:'mode1',chapter:'vowelChallenge',response_status:'unanswered',visual_helpfulness:null});c.saveStudyEvent_({response:p,participantKey:key});
 p={...p,id:crypto.randomUUID(),response_status:'skipped',submitted_at:new Date(Date.parse(p.submitted_at)+1).toISOString()};c.saveStudyEvent_({response:p,participantKey:key});
 p={...p,id:crypto.randomUUID(),response_status:'answered',visual_helpfulness:4,submitted_at:new Date(Date.parse(p.submitted_at)+1).toISOString()};c.saveStudyEvent_({response:p,participantKey:key});c.saveStudyEvent_({response:p,participantKey:key});
 assert.equal(sheets.get('ResearchAudit').data.length,4);assert.equal(sheets.get('ChapterRatings').data.length,2);assert.equal(sheets.get('ChapterRatings').data[1][5],4);assert.equal(JSON.stringify(sheets.get('Mode1Raw').data[0]),headers);assert.equal(sheets.get('Raw').data.length,1);
 assert.throws(()=>c.saveStudyEvent_({response:{...p,id:crypto.randomUUID(),visual_helpfulness:6},participantKey:key}),/INVALID_RATING/);
});
test('test consent cannot authorize research; withdrawal blocks further uploads and excludes without deleting raw',()=>{
 const {c,sheets}=server(),id=crypto.randomUUID(),key=crypto.randomUUID(),at=new Date(Date.now()-2000).toISOString();
 const consent=studyEvent('consent',{participantId:id,gameMode:'participation',chapter:'participant',consent_given:true,consent_version:'test-approved-v1',consented_at:at});c.saveStudyEvent_({response:consent,participantKey:key});
 assert.throws(()=>c.requireResearchConsent_({studyMode:'research',participantId:id,consent_version:'test-approved-v1',consented_at:at,app_version:'test-app',startedAt:at}),/CONSENT_REQUIRED/);
 c.saveStudyEvent_({response:{...consent,id:crypto.randomUUID(),studyMode:'research'},participantKey:key});
 const p=record(c,id);p.consented_at=at;p.startedAt=at;c.save_({response:p,participantKey:key});assert.equal(c.stats_(p).count,1);
 c.saveStudyEvent_({response:studyEvent('withdrawal',{studyMode:'research',participantId:id,gameMode:'participation',chapter:'participant'}),participantKey:key});assert.throws(()=>c.save_({response:{...p,id:crypto.randomUUID()},participantKey:key}),/CONSENT_REQUIRED/);assert.equal(sheets.get('Raw').data.length,2);assert.equal(c.stats_(p).count,0);
});
test('optional background accepts not-applicable, feedback is formula-safe, and no public raw endpoint is added',()=>{
 const {c,sheets}=server(),p=studyEvent('background',{gameMode:'participation',chapter:'participant',language_background:'japanese_native',japanese_learning_experience:'not_applicable'}),key=crypto.randomUUID();c.saveStudyEvent_({response:p,participantKey:key});assert.equal(sheets.get('Participants').data[1][7],'not_applicable');
 const f=studyEvent('experience_feedback',{feedback_text:'=IMPORTXML("private")'});c.saveStudyEvent_({response:f,participantKey:crypto.randomUUID()});assert.ok(sheets.get('ExperienceFeedback').data[1][3].startsWith("'="));assert.equal(JSON.parse(sheets.get('ResearchAudit').data.at(-1)[9]).feedback_text,f.feedback_text);
 const callback='namari_0123456789abcdef';assert.ok(c.doGet({parameter:{action:'receipt',submissionId:f.id,callback}}).text.includes('"received":true'));assert.ok(c.doGet({parameter:{action:'participants',callback}}).text.includes('INVALID_ACTION'));
});
test('per-target analysis preserves all click order and timings without inflating solved-target accuracy',()=>{
 const {c}=server(),p={events:[{kind:'kana',index:1,atMs:100},{kind:'kana',index:0,atMs:200},{kind:'kana',index:0,atMs:300},{kind:'kana',index:2,atMs:400}]},d={targets:[0,2]};const clicks=c.targetClickAnalysis_(p,d);
 assert.equal(clicks.length,4);assert.equal(clicks[1].first_identification,true);assert.equal(clicks[1].errors_preceding,1);assert.equal(clicks[2].review,true);assert.equal(clicks[3].click_order,4);assert.equal(clicks[3].relative_ms,400);
});

test('Sheets preserves zero beats, averages omitted durations, and rejects values outside 0/1/2',()=>{
 const {c,sheets}=server(),a=record(c),b=record(c);a.beats[0]=0;b.beats[0]=2;
 c.save_({response:a,participantKey:crypto.randomUUID()});c.save_({response:b,participantKey:crypto.randomUUID()});assert.equal(c.stats_(a).beats[0],1);assert.equal(c.stats_(a).omissionRates[0],.5);assert.equal(JSON.parse(sheets.get('Raw').data[1][10])[0],0);
 const bad=record(c);bad.beats[0]=-1;assert.throws(()=>c.save_({response:bad,participantKey:crypto.randomUUID()}),/INVALID_RESPONSE/);
 const definition={scoring:'rhythm',characters:[{text:'き'},{text:'っ'},{text:'ぷ'}],beats:[1,0,1],blanks:[false,false]},p={...mode1Record(c),studyMode:'test',mode1Definition:definition,events:[{kind:'rhythm',beats:[1,0,1],blanks:[false,false],atMs:5000}]};
 assert.doesNotThrow(()=>c.mode1Validate_(p,definition));assert.equal(c.mode1Metrics_(p,definition).completed,true);assert.throws(()=>c.mode1Validate_({...p,events:[{kind:'rhythm',beats:[1,-1,1],blanks:[false,false],atMs:5000}]},definition),/INVALID_EVENTS/);
});

test('Mode2 uses latest participant expression while raw repetitions and Mode1 attempts remain preserved',()=>{
 const {c,sheets}=server(),key=crypto.randomUUID(),p=record(c,crypto.randomUUID(),'test');
 p.beats[0]=0;c.save_({response:p,participantKey:key});const second={...p,id:crypto.randomUUID(),beats:p.beats.map(()=>1)};c.save_({response:second,participantKey:key});c.save_({response:second,participantKey:key});
 const g=c.stats_(p);assert.equal(g.count,1);assert.equal(g.participantCount,1);assert.equal(g.beats[0],1);assert.equal(sheets.get('Raw').data.length,3);assert.equal(sheets.get('Audit').data.length,3);c.refreshMode2Summary_();assert.equal(sheets.get('Mode2Summary').data[1][4],1);c.refreshMode2Summary_();assert.equal(sheets.get('Mode2Summary').data[1][11],2);
 const m=mode1Record(c,crypto.randomUUID(),'test'),mkey=crypto.randomUUID();c.saveMode1_({response:m,participantKey:mkey});c.saveMode1_({response:{...m,id:crypto.randomUUID()},participantKey:mkey});const replay={...m,id:crypto.randomUUID(),attemptId:crypto.randomUUID()};c.saveMode1_({response:replay,participantKey:mkey});
 const mstats=c.mode1Aggregate_(m,false);assert.equal(mstats.count,2);assert.equal(mstats.participantCount,1);assert.equal(sheets.get('Mode1Raw').data.length,3);c.refreshMode1Summary_();assert.equal(sheets.get('Mode1Summary').data[1][4],1);c.refreshMode1Summary_();assert.equal(sheets.get('Mode1Summary').data[1][15],2);
});

test('Mode2 visual JSON round-trips without column changes; deletion updates emphasis and common examples',()=>{
 const {c,sheets}=server(),person=crypto.randomUUID(),key=crypto.randomUUID();
 for(let i=0;i<3;i++){
  const p=record(c,i?crypto.randomUUID():person,'test');p.interactionVersion='mode2-make-v1';p.emphasis=i<2?['base:0','long:0']:['base:1'];p.glyphAngles={'base:0':-7};p.backgroundAngles={'base:0':180};c.save_({response:p,participantKey:key});
 }
 const sample=JSON.parse(sheets.get('Raw').data[1][15]),g=c.stats_(sample);
 assert.equal(sample.interactionVersion,'mode2-make-v1');assert.deepEqual(sample.emphasis,['base:0','long:0']);assert.equal(sample.glyphAngles['base:0'],-7);assert.equal(sheets.get('Raw').data[0].length,21);
 assert.equal(g.count,3);assert.equal(g.emphasisCount,3);assert.equal(g.emphasisRates['base:0'].first,2/3);assert.equal(g.commonExamples[0].count,2);assert.equal(g.commonExamples.length,2);assert.equal(JSON.stringify(g).includes(person),false);
 sheets.get('Raw').data.splice(1,1);const after=c.stats_(sample);assert.equal(after.count,2);assert.equal(after.emphasisRates['base:0'].first,.5);assert.equal(sheets.get('Audit').data.length,4);
});

test('Mode1 reveal is server-derived, requires three consecutive errors and counts once per attempt',()=>{
 const {c,sheets}=server(),key=crypto.randomUUID(),p=mode1Record(c,crypto.randomUUID(),'test');
 p.events=[1,1,1].map((index,i)=>({kind:'kana',index,atMs:2000+i*1000}));p.events.push({kind:'give_up',atMs:5000});p.completed=false;p.gaveUp=true;p.completionStatus='gave_up';c.saveMode1_({response:p,participantKey:key});c.saveMode1_({response:p,participantKey:key});
 const saved=JSON.parse(sheets.get('Mode1Raw').data[1][19]);assert.equal(saved.gaveUp,true);assert.equal(saved.answerRevealed,true);assert.equal(saved.completionStatus,'gave_up');assert.equal(saved.completed,false);assert.equal(saved.correctCount,0);assert.equal(saved.errorCount,3);assert.equal(sheets.get('Mode1Raw').data[0].length,22);
 const revision={...p,id:crypto.randomUUID(),createdAt:new Date(Date.parse(p.createdAt)+1000).toISOString(),totalDurationMs:7000,cardViewCount:1};c.saveMode1_({response:revision,participantKey:key});const stats=c.mode1Aggregate_(p,false);assert.equal(stats.count,1);assert.equal(stats.gaveUpCount,1);assert.equal(stats.gaveUpParticipantCount,1);assert.equal(stats.completedCount,0);assert.equal(sheets.get('Mode1Audit').data.length,3);c.refreshMode1Summary_();const headers=sheets.get('Mode1Summary').data[0],row=sheets.get('Mode1Summary').data[1];assert.equal(row[headers.indexOf('gave_up_count')],1);
 const early={...p,id:crypto.randomUUID(),attemptId:crypto.randomUUID(),events:[{kind:'kana',index:1,atMs:2000},{kind:'give_up',atMs:5000}]};assert.throws(()=>c.saveMode1_({response:early,participantKey:key}),/INVALID_GIVE_UP/);
 const tampered={...p,id:crypto.randomUUID(),events:[...p.events,{kind:'kana',index:0,atMs:5500}]};assert.throws(()=>c.saveMode1_({response:tampered,participantKey:key}),/INVALID_GIVE_UP/);
});

function surveyEvent(patch={}){const session=crypto.randomUUID();return studyEvent('survey',{gameMode:'mode1',chapter:'not_applicable',scope_id:session,session_id:session,question_version:'2026-11-28-v1',survey_type:'overall',answers:[{question_id:'m1_notice',answer_value:4},{question_id:'m1_location',answer_value:3},{question_id:'m1_understand',answer_value:'cannot_judge'}],free_text:'=test',completed_level_count:10,comparison_viewed:null,other_answers_available:null,...patch});}
test('survey endpoint stores independent raw question rows and receipt; retries and new IDs in same scope do not double count',()=>{
 const {c,sheets}=server(),p=surveyEvent(),key=crypto.randomUUID();const before=sheets.get('Raw').data.length;const post=c.doPost({postData:{contents:JSON.stringify({action:'submit_study_event',response:p,participantKey:key})}});assert.equal(post.text,'{"ok":true}');assert.equal(sheets.get('SurveyResponses').data.length,4);assert.equal(sheets.get('Raw').data.length,before);
 c.saveStudyEvent_({response:p,participantKey:key});c.saveStudyEvent_({response:{...p,id:crypto.randomUUID()},participantKey:key});assert.equal(sheets.get('SurveyResponses').data.length,4);
 const rows=sheets.get('SurveyResponses').data.slice(1);assert.equal(new Set(rows.map(r=>r[0])).size,3);assert.deepEqual(rows.map(r=>r[8]),[4,3,'cannot_judge']);assert.ok(rows[0][9].startsWith("'="));assert.equal(JSON.parse(rows[0][19]).free_text,'=test');assert.ok(c.doGet({parameter:{action:'receipt',submissionId:p.id,callback:'namari_0123456789abcdef'}}).text.includes('"received":true'));
 assert.ok(c.doGet({parameter:{action:'surveys',callback:'namari_0123456789abcdef'}}).text.includes('INVALID_ACTION'));
});
test('chapter, skipped and Mode2 comparison surveys preserve missing/cannot-judge and never mix test/research',()=>{
 const {c,sheets}=server(),p=surveyEvent({survey_type:'chapter',chapter:'accent',answers:[{question_id:'m1_chapter_accent',answer_value:'unanswered'}],response_status:'skipped',free_text:''}),key=crypto.randomUUID();c.saveStudyEvent_({response:p,participantKey:key});assert.equal(sheets.get('SurveyResponses').data[1][8],'unanswered');
 const m2=surveyEvent({gameMode:'mode2',comparison_viewed:true,other_answers_available:false,answers:[{question_id:'m2_express',answer_value:1},{question_id:'m2_diversity',answer_value:'cannot_judge'},{question_id:'m2_notice',answer_value:5}]});c.saveStudyEvent_({response:m2,participantKey:crypto.randomUUID()});assert.equal(sheets.get('SurveyResponses').data.at(-1)[15],false);
 assert.throws(()=>c.saveStudyEvent_({response:{...m2,id:crypto.randomUUID(),comparison_viewed:false},participantKey:crypto.randomUUID()}),/INVALID_COMPARISON/);
 const official=withConsent(c,{...p,id:crypto.randomUUID(),studyMode:'research'});c.saveStudyEvent_({response:official,participantKey:key});assert.equal(sheets.get('SurveyResponses').data.at(-1)[12],'research');
 assert.throws(()=>c.saveStudyEvent_({response:{...p,id:crypto.randomUUID(),studyMode:'research',participantId:crypto.randomUUID()},participantKey:crypto.randomUUID()}),/CONSENT_REQUIRED/);
});
test('survey validation refuses invalid scales, missing question IDs, stolen identities and preserves other-answer privacy',()=>{
 const {c,sheets}=server(),p=surveyEvent(),key=crypto.randomUUID();c.saveStudyEvent_({response:p,participantKey:key});assert.throws(()=>c.saveStudyEvent_({response:{...p,id:crypto.randomUUID()},participantKey:crypto.randomUUID()}),/IDENTITY_MISMATCH/);
 assert.throws(()=>c.saveStudyEvent_({response:{...p,answers:[{question_id:'m1_notice',answer_value:0},...p.answers.slice(1)]},participantKey:key}),/INVALID_SURVEY_ANSWER/);
 const q=record(c,crypto.randomUUID(),'test');c.save_({response:q,participantKey:crypto.randomUUID()});assert.equal(c.stats_({...q,viewerId:q.participantId}).otherAnswersAvailable,false);assert.equal(c.stats_({...q,viewerId:crypto.randomUUID()}).otherAnswersAvailable,true);assert.equal(sheets.get('ChapterRatings').data.length,1);
});

test('public setup is idempotent, preserves data and extra columns, and checks every header before writing',()=>{
 const {c,sheets}=server();const raw=sheets.get('Raw');raw.data[0].push('owner_note');raw.data.push(Array(raw.data[0].length).fill('owner-kept'));const before=JSON.stringify(raw.data);c.setup();c.setup();assert.equal(JSON.stringify(raw.data),before);assert.equal(typeof c.setupResearchExtension,'function');assert.equal(typeof c.setupSurveyExtension,'function');assert.equal(c.verifySetup().ok,true);
 const audit=sheets.get('Audit');audit.data[0][0]='owner-edited-header';const snapshot=JSON.stringify([...sheets].map(([k,v])=>[k,v.data]));assert.throws(()=>c.setup(),/HEADER_MISMATCH:Audit/);assert.equal(JSON.stringify([...sheets].map(([k,v])=>[k,v.data])),snapshot);
});
test('Mode2 owner summary respects consent withdrawal just like the public aggregate and keeps raw history',()=>{
 const {c,sheets}=server(),p=record(c),key=crypto.randomUUID();c.save_({response:p,participantKey:key});c.saveStudyEvent_({response:studyEvent('withdrawal',{participantId:p.participantId,studyMode:'research',gameMode:'participation',chapter:'participant'}),participantKey:key});c.refreshMode2Summary_();assert.equal(sheets.get('Mode2Summary').data.length,1);assert.equal(sheets.get('Raw').data.length,2);assert.equal(sheets.get('Audit').data.length,2);
});
test('20 participants yield 75% marked, 40% Pattern and 35% unspecified; retries/versions/skips never inflate denominator',()=>{
 const {c,sheets}=server();let query;
 for(let i=0;i<20;i++){const p=record(c,crypto.randomUUID(),'test'),key=crypto.randomUUID();p.noticed=p.noticed.map((_,j)=>j===0&&i<15);p.pattern=p.pattern.map((_,j)=>j===0&&i<8?c.LEVEL_MANIFEST[0].characters[0].patterns[0]:null);query=p;c.save_({response:p,participantKey:key});if(i===0){const newer={...p,id:crypto.randomUUID(),createdAt:new Date(Date.parse(p.createdAt)+1).toISOString()};c.save_({response:newer,participantKey:key});c.save_({response:newer,participantKey:key});}}
 const skip=record(c,crypto.randomUUID(),'test');skip.skipped=true;c.save_({response:skip,participantKey:crypto.randomUUID()});const excluded=record(c,crypto.randomUUID(),'test');excluded.audioPlayed=false;c.save_({response:excluded,participantKey:crypto.randomUUID()});
 const g=c.stats_({...query,viewerId:query.participantId});assert.equal(g.count,20);assert.equal(g.noticedCounts[0],15);assert.equal(g.noticedRates[0],.75);assert.equal(Object.values(g.patternCounts[0])[0],8);assert.equal(Object.values(g.featureRates[0])[0],.4);assert.equal(g.unspecifiedCounts[0],7);assert.equal(g.includesViewer,true);assert.equal(g.otherAnswersAvailable,true);assert.ok(g.expressionExamples.some(e=>e.answer.pattern[0]===null));assert.equal(sheets.get('Raw').data.length,24);assert.equal(sheets.get('Audit').data.length,24);assert.equal(c.stats_({...query,studyMode:'research'}).count,0);
});
test('one completed no-difference expression is valid, includes self; zero completed responses stay uncollected',()=>{
 const {c}=server(),p=record(c,crypto.randomUUID(),'test');p.noticed=p.noticed.map(()=>false);p.pattern=p.pattern.map(()=>null);p.answerStatus='no_difference';assert.equal(c.stats_(p).count,0);c.save_({response:p,participantKey:crypto.randomUUID()});const g=c.stats_({...p,viewerId:p.participantId});assert.equal(g.count,1);assert.equal(g.includesViewer,true);assert.equal(g.otherAnswersAvailable,false);assert.equal(g.noticedRates[0],0);assert.equal(g.expressionExamples.length,1);
});
test('comparison view uses independent ResearchAudit with opaque receipt and leaves survey/game tables intact',()=>{
 const {c,sheets}=server(),l=c.LEVEL_MANIFEST[0],p=studyEvent('comparison_view',{gameMode:'mode2',chapter:'exploration',session_id:crypto.randomUUID(),levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,full_comparison_viewed:true,other_answers_available:false,valid_participant_count:1,aggregation_policy:'latest_completed_participant_v2'}),key=crypto.randomUUID();c.saveStudyEvent_({response:p,participantKey:key});c.saveStudyEvent_({response:p,participantKey:key});assert.equal(sheets.get('ResearchAudit').data.length,2);assert.equal(sheets.get('SurveyResponses').data.length,1);assert.equal(sheets.get('Raw').data.length,1);assert.equal(JSON.parse(sheets.get('ResearchAudit').data[1][9]).full_comparison_viewed,true);assert.throws(()=>c.researchValidateEvent_({...p,valid_participant_count:0}),/INVALID_COMPARISON_VIEW/);
});

 test('unmatched Pattern text is stored in raw payload only and does not invent a public Morph',()=>{const {c,sheets}=server(),p=record(c,crypto.randomUUID(),'test');p.interactionVersion='mode2-make-v1';p.emphasis=[];p.pattern=p.pattern.map(()=>null);p.noticed=p.noticed.map((_,i)=>i===0);p.patternNotes=p.pattern.map((_,i)=>i===0?'r と n の間に聞こえる':null);c.save_({response:p,participantKey:crypto.randomUUID()});const raw=JSON.parse(sheets.get('Raw').data[1][15]);assert.equal(raw.patternNotes[0],p.patternNotes[0]);const g=c.stats_(p);assert.equal(g.unspecifiedRates[0],1);assert.ok(Object.values(g.featureRates[0]).every(v=>v===0));assert.equal(JSON.stringify(g).includes(p.patternNotes[0]),false);assert.throws(()=>c.validate_({...p,patternNotes:['x'.repeat(1001),...p.patternNotes.slice(1)]},c.LEVEL_MANIFEST[0]),/INVALID_PATTERN_NOTE/);});

test('source metadata is additive, immutable raw remains intact, and four public sources save idempotently',()=>{
 const {c,sheets}=server();c.setupPublicCollection();const originalHeaders=JSON.stringify(sheets.get('Raw').data[0]);
 for(const source of ['pilot','speaker','public','dev']){const p={...record(c,crypto.randomUUID(),'test'),collectionChannel:'public',source,app_version:'public-v12'},key=crypto.randomUUID();c.save_({response:p,participantKey:key});c.save_({response:p,participantKey:key});const row=sheets.get('SubmissionMetadata').data.at(-1);assert.equal(row[6],source);assert.equal(row[5],'public-v12');assert.equal(row[8],'public');assert.equal(JSON.parse(sheets.get('Raw').data.at(-1)[15]).source,source);}
 assert.equal(sheets.get('SubmissionMetadata').data.length,5);assert.equal(sheets.get('Audit').data.length,5);assert.equal(JSON.stringify(sheets.get('Raw').data[0]),originalHeaders);
 const p=record(c,crypto.randomUUID(),'test');sheets.get('SourceAssignments').appendRow([p.participantId,'pilot','','9999','now','owner_confirmed','','']);c.save_({response:p,participantKey:crypto.randomUUID()});assert.equal(sheets.get('SubmissionMetadata').data.at(-1)[6],'pilot');assert.equal(sheets.get('SubmissionMetadata').data.at(-1)[5],'');assert.equal(JSON.parse(sheets.get('Raw').data.at(-1)[15]).source,'pilot');
 const unknown=record(c,crypto.randomUUID(),'test');c.save_({response:unknown,participantKey:crypto.randomUUID()});assert.equal(sheets.get('SubmissionMetadata').data.at(-1)[6],'');
});
test('public and formal servers reject crossing writes and queries before touching raw or audit',()=>{
 const pub=server(),formal=server(),props=formal.c.PropertiesService.getScriptProperties();pub.c.setupPublicCollection();props.setProperty('SPREADSHEET_ID','formal-db');props.setProperty('PUBLIC_SPREADSHEET_ID','test');props.setProperty('FROZEN_APP_VERSION','frozen-v1');formal.c.setupResearchCollection();
 const p={...record(pub.c,crypto.randomUUID(),'test'),collectionChannel:'public',source:'public',app_version:'public-v12'};
 assert.throws(()=>formal.c.save_({response:p,participantKey:crypto.randomUUID()}),/CHANNEL_MISMATCH/);const f={...record(formal.c),collectionChannel:'research',source:'research',app_version:'frozen-v1'};
 assert.throws(()=>pub.c.save_({response:f,participantKey:crypto.randomUUID()}),/CHANNEL_MISMATCH/);assert.throws(()=>formal.c.validateCollectionRecord_({...f,app_version:'wrong'}),/FROZEN_VERSION/);assert.throws(()=>formal.c.validateCollectionRecord_({...f,collectionChannel:undefined}),/CHANNEL_REQUIRED/);formal.c.save_({response:f,participantKey:crypto.randomUUID()});assert.equal(formal.sheets.get('Raw').data.length,2);assert.equal(pub.sheets.get('Raw').data.length,1);
 assert.throws(()=>formal.c.validateCollectionQuery_({collectionChannel:'public'}),/CHANNEL_MISMATCH/);assert.throws(()=>pub.c.setupResearchCollection(),/SEPARATE_SCRIPT/);assert.throws(()=>formal.c.setupPublicCollection(),/SEPARATE_SCRIPT/);props.setProperty('SPREADSHEET_ID','test');assert.throws(()=>formal.c.validateCollectionRecord_(f),/DATABASE_CHANNEL/);
});
test('Mode1 and questionnaires retain source/version metadata without changing their original column schemas',()=>{
 const {c,sheets}=server(),p={...mode1Record(c,crypto.randomUUID(),'test'),collectionChannel:'public',source:'dev',app_version:'public-v12'};c.saveMode1_({response:p,participantKey:crypto.randomUUID()});assert.equal(sheets.get('SubmissionMetadata').data.at(-1)[6],'dev');
 const event=studyEvent('chapter_rating',{gameMode:'mode1',chapter:'vowelChallenge',visual_helpfulness:4,collectionChannel:'public',source:'pilot'}),key=crypto.randomUUID();c.saveStudyEvent_({response:event,participantKey:key});c.saveStudyEvent_({response:event,participantKey:key});assert.equal(sheets.get('SubmissionMetadata').data.length,3);assert.equal(sheets.get('ResearchAudit').data.length,2);assert.equal(sheets.get('SubmissionMetadata').data.at(-1)[6],'pilot');
});

test('replay count persists independently from historical play flags; prior fixed research versions require an explicit allowlist',()=>{const {c,sheets}=server(),p={...record(c,crypto.randomUUID(),'test'),collectionChannel:'public',source:'public',app_version:'public-replays',audioReplayCount:2,audioReplayMetricsVersion:'restarts-v1'};c.save_({response:p,participantKey:crypto.randomUUID()});const saved=JSON.parse(sheets.get('Raw').data.at(-1)[15]);assert.equal(saved.audioReplayCount,2);assert.equal(saved.audioReplayMetricsVersion,'restarts-v1');assert.throws(()=>c.validateCollectionRecord_({...p,audioReplayCount:-1}),/INVALID_REPLAY/);const props=c.PropertiesService.getScriptProperties();props.setProperty('COLLECTION_CHANNEL','research');props.setProperty('SPREADSHEET_ID','formal');props.setProperty('PUBLIC_SPREADSHEET_ID','test');props.setProperty('FROZEN_APP_VERSION','v2');assert.throws(()=>c.validateCollectionRecord_({...p,collectionChannel:'research',source:'research',studyMode:'research',app_version:'v1'}),/FROZEN/);props.setProperty('RESEARCH_PRIOR_APP_VERSIONS','["v1"]');c.validateCollectionRecord_({...p,collectionChannel:'research',source:'research',studyMode:'research',app_version:'v1'});});

test('read-only shared stats combine compatible eligible records, keep sources independent, and preserve first answers',()=>{
 const pub=server(),formal=server(),set=(s,k,v)=>s.c.PropertiesService.getScriptProperties().setProperty(k,v);
 for(const s of [pub,formal]){set(s,'SPREADSHEET_ID',s===pub?'public-book':'research-book');set(s,'PUBLIC_SPREADSHEET_ID','public-book');set(s,'RESEARCH_SPREADSHEET_ID','research-book');set(s,'MODE2_SHARED_ENABLED','true');set(s,'SHARED_RESEARCH_CONSENT_VERSION','test-approved-v1');s.c.SpreadsheetApp.openById=id=>id==='public-book'?pub.ss:formal.ss;}
 set(formal,'COLLECTION_CHANNEL','research');set(formal,'FROZEN_APP_VERSION','test-app');
 const key=crypto.randomUUID(),a={...record(pub.c,crypto.randomUUID(),'test'),collectionChannel:'public',source:'public',app_version:'public-v2',interactionVersion:'mode2-make-v1',emphasis:[],glyphAngles:{},backgroundAngles:{}};
 pub.c.save_({response:a,participantKey:key});const b={...record(formal.c),collectionChannel:'research',source:'research',interactionVersion:'mode2-make-v1',emphasis:[],glyphAngles:{},backgroundAngles:{},noticed:a.noticed.map(()=>false),pattern:a.pattern.map(()=>null)};
 formal.c.save_({response:b,participantKey:crypto.randomUUID()});
 const beforePub=JSON.stringify(pub.sheets.get('Raw').data),beforeFormal=JSON.stringify(formal.sheets.get('Raw').data),g=pub.c.stats_({...a,viewerId:a.participantId});assert.equal(g.count,2);assert.equal(g.noticedRates[0],.5);assert.equal(g.datasetCounts.public,1);assert.equal(g.datasetCounts.research,1);assert.equal(g.includesViewer,true);assert.equal(g.otherAnswersAvailable,true);assert.equal(g.sharedStatsVersion,1);assert.ok(g.snapshotId);assert.equal(JSON.stringify(pub.sheets.get('Raw').data),beforePub);assert.equal(JSON.stringify(formal.sheets.get('Raw').data),beforeFormal);assert.equal(formal.c.stats_(b).count,2);
 for(const source of ['dev','']){const p={...a,id:crypto.randomUUID(),participantId:crypto.randomUUID(),source};if(!source)delete p.collectionChannel;pub.c.save_({response:p,participantKey:crypto.randomUUID()});}assert.equal(pub.c.stats_(a).count,2);
 const repeat={...a,id:crypto.randomUUID(),createdAt:new Date(Date.parse(a.createdAt)+1000).toISOString(),noticed:a.noticed.map(()=>false),pattern:a.pattern.map(()=>null)};pub.c.save_({response:repeat,participantKey:key});assert.equal(pub.c.stats_(a).count,2);assert.equal(pub.c.stats_(a).noticedRates[0],0);const saved=JSON.parse(pub.sheets.get('Raw').data.at(-1)[15]);assert.equal(saved.first_submission_id,a.id);assert.equal(saved.is_first_submission,false);assert.equal(JSON.parse(pub.sheets.get('Raw').data[1][15]).id,a.id);
 const r=formal.sheets.get('Raw').data[1],original=r[15],wrong=JSON.parse(original);wrong.levelVersion='other-audio-or-svg';r[15]=JSON.stringify(wrong);assert.equal(pub.c.stats_(a).count,1);r[15]=original;
 formal.sheets.get('Participants').data[1][11]=JSON.stringify({consent_status:'withdrawn'});assert.equal(pub.c.stats_(a).count,1);
});
test('display snapshots keep the rendered aggregate, count and timestamps in own audit; retries remain idempotent',()=>{
 const {c,sheets}=server(),l=c.LEVEL_MANIFEST[0],p=studyEvent('aggregate_view',{gameMode:'mode2',answer_submission_id:crypto.randomUUID(),viewed_at:new Date().toISOString(),levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,aggregate_snapshot:{snapshotId:crypto.randomUUID(),computedAt:new Date().toISOString(),sharedStatsVersion:1,count:0,levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,datasetCounts:{public:0,research:0}}}),key=crypto.randomUUID();c.saveStudyEvent_({response:p,participantKey:key});c.saveStudyEvent_({response:p,participantKey:key});assert.equal(sheets.get('ResearchAudit').data.length,2);const saved=JSON.parse(sheets.get('ResearchAudit').data[1][9]);assert.deepEqual(saved.aggregate_snapshot,p.aggregate_snapshot);assert.equal(sheets.get('Raw').data.length,1);assert.throws(()=>c.saveStudyEvent_({response:{...p,id:crypto.randomUUID(),aggregate_snapshot:{...p.aggregate_snapshot,count:-1}},participantKey:key}),/INVALID_AGGREGATE_VIEW/);
});

test('ordered targets reject future answers, retain click order, and preserve legacy scores',()=>{
 const {c,sheets}=server(),l=c.MODE1_MANIFEST.find(l=>l.definition.scoring==='selection'&&l.definition.targets.length>1);assert.ok(l);
 const [a,b]=l.definition.targets,p={...mode1Record(c),levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,mode1Definition:l.definition,selectionPolicy:'ordered-v1',events:[{kind:'kana',index:b,atMs:100},{kind:'kana',index:a,atMs:200},{kind:'kana',index:b,atMs:300}]};
 c.saveMode1_({response:p,participantKey:crypto.randomUUID()});const saved=JSON.parse(sheets.get('Mode1Raw').data[1][19]);assert.deepEqual(Array.from(saved.events,e=>e.correct),[false,true,true]);assert.equal(saved.errorCount,1);assert.equal(saved.firstAttemptCorrect,false);
 const ordered=c.mode1ScoreEvents_(p.events,{...l.definition,selectionPolicy:'ordered-v1'}),legacy=c.mode1ScoreEvents_(p.events,l.definition);assert.equal(ordered.errorCount,1);assert.equal(legacy.errorCount,0);
});
test('oral explanation accepts questionnaires without invented web consent or participant background',()=>{
 const {c,sheets}=server(),props=c.PropertiesService.getScriptProperties(),l=c.MODE1_MANIFEST[0];props.setProperty('RESEARCH_PARTICIPATION_METHOD','oral_explanation');props.setProperty('RESEARCH_ORAL_PROTOCOL_VERSION','2026-12-01-oral-v1');
 const p=studyEvent('survey',{studyMode:'research',gameMode:'mode1',chapter:'vowelChallenge',survey_type:'chapter',session_id:crypto.randomUUID(),question_version:'2026-11-28-v2',answers:{mode1_chapter_vowel:4},free_text:'',completed_level_count:3,dataset_type:'research',participation_method:'oral_explanation',protocol_version:'2026-12-01-oral-v1'});
 // Use the real registry ID for the chapter questionnaire.
 p.scope_id=p.session_id;p.answers=[{question_id:'m1_chapter_vowel',answer_value:4}];c.saveStudyEvent_({response:p,participantKey:crypto.randomUUID()});assert.equal(sheets.get('SurveyResponses').data.length,2);assert.equal(sheets.get('ResearchAudit').data.length,2);
 assert.doesNotThrow(()=>c.requireResearchConsent_(p));assert.equal(sheets.get('Participants').data.length,1);assert.equal(p.consented_at,undefined);
 assert.throws(()=>c.requireResearchConsent_({...p,protocol_version:'wrong'}),/CONSENT_REQUIRED/);
});
test('batch receipts acknowledge cached writes and discard reset answers before any upload',()=>{
 const {c,sheets}=server(),p=record(c,crypto.randomUUID(),'test'),key=crypto.randomUUID();c.save_({response:p,participantKey:key});assert.equal(c.receiptBatch_([{id:p.id,p:p.participantId,t:p.createdAt}])[p.id].received,true);
 sheets.get('ParticipantResets').appendRow([p.participantId,new Date(Date.parse(p.createdAt)+100).toISOString(),'now','test cleanup']);
 const deleted=c.receiptBatch_([{id:p.id,p:p.participantId,t:p.createdAt}])[p.id];assert.equal(deleted.deleted,true);assert.equal(deleted.received,false);
 const count=sheets.get('Raw').data.length;c.save_({response:{...p,id:crypto.randomUUID()},participantKey:key});assert.equal(sheets.get('Raw').data.length,count);
});
test('legacy core schema can contribute to means but cannot invent emphasis or complete expressions',()=>{
 const {c}=server(),p=record(c,crypto.randomUUID(),'test'),l=c.LEVEL_MANIFEST[0];delete p.interactionVersion;delete p.emphasis;p.schemaVersion=3;p.app_version='2026.11.29-audio-receipt-v8';assert.equal(c.sharedVersionAllowed_(p,l),true);
 assert.equal(c.sharedVersionAllowed_({...p,app_version:'unknown'},l),false);assert.equal(c.sharedVersionAllowed_({...p,levelVersion:'other'},l),false);

 const aggregate={};c.mode2VisualStats_(aggregate,[p],l);assert.equal(aggregate.emphasisCount,0);assert.equal(aggregate.expressionExamples.length,0);assert.equal(aggregate.longRates[0],1);
});

test('owner-mapped research pilot records remain traceable and excluded from formal aggregates',()=>{
 const {c,sheets}=server(),props=c.PropertiesService.getScriptProperties();props.setProperty('SPREADSHEET_ID','research-db');props.setProperty('PUBLIC_SPREADSHEET_ID','test');props.setProperty('FROZEN_APP_VERSION','v3');c.setupResearchCollection();props.setProperty('RESEARCH_PARTICIPATION_METHOD','oral_explanation');props.setProperty('RESEARCH_ORAL_PROTOCOL_VERSION','2026-12-01-oral-v1');
 const p={...record(c),collectionChannel:'research',source:'research',app_version:'v3',participation_method:'oral_explanation',protocol_version:'2026-12-01-oral-v1'};sheets.get('SourceAssignments').appendRow([p.participantId,'pilot','','','now','owner_confirmed','','']);c.save_({response:p,participantKey:crypto.randomUUID()});
 const saved=JSON.parse(sheets.get('Raw').data[1][15]);assert.equal(saved.source,'pilot');assert.equal(saved.reported_source,'research');assert.equal(sheets.get('SubmissionMetadata').data[1][6],'pilot');assert.equal(c.stats_(p).count,0);assert.equal(c.receiptBatch_([{id:p.id}])[p.id].received,true);
});

test('research pilot contributes to shared display, including future answers, but not formal analysis',()=>{
 const pub=server(),formal=server(),set=(s,k,v)=>s.c.PropertiesService.getScriptProperties().setProperty(k,v);
 for(const s of [pub,formal]){set(s,'SPREADSHEET_ID',s===pub?'public-book':'research-book');set(s,'PUBLIC_SPREADSHEET_ID','public-book');set(s,'RESEARCH_SPREADSHEET_ID','research-book');set(s,'MODE2_SHARED_ENABLED','true');set(s,'SHARED_RESEARCH_CONSENT_VERSION','test-approved-v1');s.c.SpreadsheetApp.openById=id=>id==='public-book'?pub.ss:formal.ss;}
 set(formal,'COLLECTION_CHANNEL','research');set(formal,'FROZEN_APP_VERSION','test-app');
 const p={...record(pub.c,crypto.randomUUID(),'test'),collectionChannel:'public',source:'public',app_version:'public-v2'};pub.c.save_({response:p,participantKey:crypto.randomUUID()});
 const pilot={...record(formal.c),collectionChannel:'research',source:'research'},key=crypto.randomUUID();formal.sheets.get('SourceAssignments').appendRow([pilot.participantId,'pilot','','','now','owner_confirmed','','']);formal.c.save_({response:pilot,participantKey:key});
 assert.equal(pub.c.stats_(p).count,2);assert.equal(formal.c.stats_(pilot).count,2);assert.equal(formal.c.stats_(pilot).datasetCounts.research,1);const stored=JSON.parse(formal.sheets.get('Raw').data.at(-1)[15]);assert.equal(stored.source,'pilot');assert.equal(formal.c.hasResearchConsent_(stored),false);
 const later={...pilot,id:crypto.randomUUID(),createdAt:new Date(Date.parse(pilot.createdAt)+1000).toISOString(),noticed:pilot.noticed.map(()=>false),pattern:pilot.pattern.map(()=>null)};formal.c.save_({response:later,participantKey:key});assert.equal(pub.c.stats_(p).count,2);assert.equal(pub.c.stats_(p).noticedRates[0],.5);
 const fresh={...record(formal.c),collectionChannel:'research',source:'research'};formal.c.save_({response:fresh,participantKey:crypto.randomUUID()});assert.equal(pub.c.stats_(p).count,3);assert.equal(formal.c.stats_(pilot).count,3);
 const developer={...record(formal.c),collectionChannel:'research',source:'research'};formal.sheets.get('SourceAssignments').appendRow([developer.participantId,'dev','','','now','owner_confirmed','','']);formal.c.save_({response:developer,participantKey:crypto.randomUUID()});assert.equal(pub.c.stats_(p).count,3);
});
