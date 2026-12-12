import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {createService} from '../src/service.js';
import {registries,contribution,referenceAggregate} from '../src/legacyContract.js';
import {csvHeader,csvRow,columns} from '../src/csv.js';
import {levelKey,hash} from '../src/contract.js';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const projectId='demo-namari-migration';
test('Firestore migration integration (isolated emulator only)',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async t=>{
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8088');
 const app=initializeApp({projectId},'migration-'+randomUUID()),db=getFirestore(app),service=createService(db);
 await fetch('http://127.0.0.1:8088/emulator/v1/projects/'+projectId+'/databases/(default)/documents',{method:'DELETE'});
 await db.doc('runtime/config').set({enabled:true,publicVersions:['public-fixture-v1'],studyVersions:['study-fixture-v1']});
 const l=registries.mode2.find(l=>l.characters.some(c=>c.patterns.length)),id=randomUUID(),uid='fixture-owner-'+randomUUID();
 const base=()=>({id:randomUUID(),participantId:id,gameMode:'mode2',schemaVersion:3,studyMode:'test',collectionChannel:'public',source:'public',app_version:'public-fixture-v1',levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,createdAt:new Date().toISOString(),startedAt:new Date(Date.now()-5000).toISOString(),noticed:l.characters.map(()=>false),pattern:l.characters.map(()=>null),pitch:l.defaultAccent,beats:l.characters.map(()=>1),blanks:l.characters.slice(1).map(()=>false),interactionVersion:'mode2-make-v1',emphasis:[],glyphAngles:{},backgroundAngles:{},skipped:false,completed:true,answerStatus:'no_difference',audioPlayed:true,audioPlayCount:2,audioReplayCount:1,listenedMs:4000,responseDurationMs:5000,profileId:'zh',qualityRulesVersion:'2026-11-11-v1'});
 const first=base();let raw;
 await t.test('normal submission, exact payload preservation and first answer',async()=>{
  const ack=await service.submit(uid,first);assert.equal(ack.dataset,'public_records');assert.equal(ack.status,'synced');raw=(await db.doc('public_records/'+first.id).get()).data();assert.equal(raw.analysis.language_background,'chinese_native');assert.equal(raw.analysis.is_first_submission,true);assert.equal(JSON.parse(raw.payload_json).audioReplayCount,1);
 });
 await t.test('concurrent duplicate and altered ID rejected; no duplicate aggregate',async()=>{
  await Promise.all([service.submit(uid,first),service.submit(uid,first)]);
  assert.equal((await service.aggregate(uid,first)).count,1);
  await assert.rejects(()=>service.submit(uid,{...first,noticed:first.noticed.map(()=>true)}),/RECORD_ID_CONFLICT/);
 });
 await t.test('each new submission counts independently; marked and Pattern ratios remain independent',async()=>{
  const next={...base(),createdAt:new Date(Date.now()+1000).toISOString()};next.noticed[0]=true;next.pattern[0]=l.characters[0].patterns[0];
  await service.submit(uid,next);const g=await service.aggregate(uid,next);assert.equal(g.count,2);assert.equal(g.noticedRates[0],.5);assert.equal(g.featureRates[0][next.pattern[0]],.5);assert.equal((await db.doc('public_records/'+next.id).get()).data().analysis.first_submission_id,first.id);
  const stale={...first,id:randomUUID()};await service.submit(uid,stale);assert.equal((await service.aggregate(uid,stale)).noticedRates[0],1/3);
 });
 await t.test('second participant with no selected Pattern, positions/Accent/Mora match existing contract',async()=>{
  const p={...base(),participantId:randomUUID()};p.noticed[0]=true;p.pitch=p.pitch.map((v,i)=>i===0?(v==='low'?'high':'low'):v);p.beats[0]=2;p.emphasis=['base:0'];
  await service.submit('second-'+randomUUID(),p);const g=await service.aggregate(uid,p);assert.equal(g.count,4);assert.equal(g.unspecifiedRates[0],.25);assert.equal(g.noticedRates[0],.5);assert.equal(Object.values(g.featureRates[0]).reduce((a,b)=>a+b),.25);assert.equal(g.positionStats[0].long,1);assert.equal(g.positionStats[0].pitch,1);assert.equal(g.emphasisRates['base:0'].first,.25);assert.equal(g.commonExamples.length,3);
 });
 await t.test('comparison excludes only this submission, retains previous same-ID submissions and freezes before-write counters',async()=>{
  const q={...first,excludeSubmissionId:first.id},g=await service.aggregate(uid,q);assert.equal(g.count,0);assert.equal(g.includesCurrentSubmission,false);assert.equal(g.excludedSubmissionId,first.id);assert.equal(g.comparisonPolicy,'exclude_current_submission_v1');
  const saved=(await db.doc('public_records/'+first.id).get()).data();assert.equal(saved.comparison_snapshot.count,0);assert.equal((await service.aggregate(uid,first)).count,4);
  await assert.rejects(()=>service.aggregate('stranger',q),/EXCLUSION_OWNER_REQUIRED/);
  const items=await service.expressions({key:levelKey(first),excludeSubmissionId:first.id},uid);assert.equal(items.items.reduce((n,x)=>n+x.count,0),3);
 });
 await t.test('dev excluded; URL/client source cannot grant study or pilot status',async()=>{
  const p={...base(),participantId:randomUUID(),source:'dev'};const ack=await service.submit('dev-'+randomUUID(),p);assert.equal(ack.dataset,'test_records');assert.equal((await service.aggregate(uid,p)).count,4);
  const forged={...base(),participantId:randomUUID(),source:'research',collectionChannel:'research',studyMode:'research',app_version:'study-fixture-v1',protocol_version:'oral-fixture'};await assert.rejects(()=>service.submit('unknown-study',forged),/RESEARCH_ENROLLMENT_REQUIRED/);
  const fakePilot={...base(),participantId:randomUUID(),source:'pilot'};await service.submit('fake-pilot',fakePilot);assert.equal((await db.doc('public_records/'+fakePilot.id).get()).data().source,'public');
 });
 await t.test('trusted formal enrollment isolated raw data; shared aggregates update atomically',async()=>{
  const p={...base(),participantId:randomUUID(),collectionChannel:'research',source:'research',studyMode:'research',app_version:'study-fixture-v1',protocol_version:'oral-fixture'};
  await db.doc('participant_access/formal-owner').set({status:'active',studySource:'research',studyParticipantId:p.participantId,protocolVersion:p.protocol_version,allowedAppVersions:['study-fixture-v1']});
  const ack=await service.submit('formal-owner',p);assert.equal(ack.dataset,'study_records');assert.equal((await db.doc('public_records/'+p.id).get()).exists,false);const g=await service.aggregate('formal-owner',p);assert.equal(g.datasetCounts.research,1);assert.equal(g.includesViewer,false);assert.equal(g.otherAnswersAvailable,true);
  await assert.rejects(()=>service.submit('formal-owner',{...p,id:randomUUID(),app_version:'unapproved'}),/RESEARCH_ENROLLMENT_REQUIRED/);
 });
 await t.test('surveys retain raw duplicates but count one questionnaire scope',async()=>{
  const session=randomUUID(),survey={id:randomUUID(),participantId:id,gameMode:'mode1',studyMode:'test',collectionChannel:'public',source:'public',schemaType:'study_event',app_version:'public-fixture-v1',submitted_at:new Date().toISOString(),event_type:'survey',chapter:'accent',survey_type:'chapter',session_id:session,scope_id:session,question_version:'2026-11-28-v2',response_status:'answered',answers:[{question_id:'m1_chapter_accent',answer_value:5}],free_text:'=test',completed_level_count:3};
  await service.submit(uid,survey);await service.submit(uid,{...survey,id:randomUUID()});const rows=await db.collection('public_records').where('record_type','==','survey').get();assert.equal(rows.size,2);assert.equal(rows.docs.filter(d=>d.data().analysis.survey_counted).length,1);
 });
 await t.test('one-use researcher invitation binds the existing ID to one authenticated owner only',async()=>{
  const invite='a'.repeat(64),participantId=randomUUID();await db.doc('study_invites/'+hash(invite)).set({source:'research',allowedAppVersions:['study-fixture-v1'],protocolVersion:'oral-fixture',expires_at:new Date(Date.now()+60000).toISOString()});
  assert.equal((await service.enroll('invited-owner',{invite,participantId,appVersion:'study-fixture-v1'})).enrolled,true);
  await assert.rejects(()=>service.enroll('another-owner',{invite,participantId:randomUUID(),appVersion:'study-fixture-v1'}),/INVITE_ALREADY_USED/);
  await assert.rejects(()=>service.enroll('unknown-owner',{invite:'b'.repeat(64),participantId:randomUUID(),appVersion:'study-fixture-v1'}),/INVALID_OR_EXPIRED_INVITE/);
  assert.equal((await db.doc('participant_access/invited-owner').get()).data().studyParticipantId,participantId);
 });
 await t.test('ten browsers share one research link concurrently, keep separate identities and count each answer once',async()=>{
  const invite='c'.repeat(64),ref=db.doc('study_invites/'+hash(invite)),lev=registries.mode2.filter(x=>x.levelId!==l.levelId).at(-1),people=Array.from({length:10},()=>({uid:'shared-'+randomUUID(),participantId:randomUUID()}));
  const invitation={source:'research',shared:true,allowedAppVersions:['study-fixture-v1'],protocolVersion:'oral-fixture',expires_at:new Date(Date.now()+60000).toISOString(),includeInDisplay:true};await ref.set(invitation);
  const enrolled=await Promise.all(people.map(x=>service.enroll(x.uid,{invite,participantId:x.participantId,appVersion:'study-fixture-v1'})));assert.equal(enrolled.filter(x=>x.enrolled).length,10);assert.deepEqual((await ref.get()).data(),invitation);
  const answers=people.map(x=>({...base(),participantId:x.participantId,collectionChannel:'research',source:'research',studyMode:'research',app_version:'study-fixture-v1',protocol_version:'oral-fixture',levelId:lev.levelId,recordingId:lev.recordingId,levelVersion:lev.levelVersion,noticed:lev.characters.map(()=>false),pattern:lev.characters.map(()=>null),pitch:lev.defaultAccent,beats:lev.characters.map(()=>1),blanks:lev.characters.slice(1).map(()=>false)}));
  await Promise.all(answers.map((p,i)=>service.submit(people[i].uid,p)));assert.equal((await service.aggregate(people[0].uid,answers[0])).count,10);
  const retries=await Promise.all(answers.map((p,i)=>service.submit(people[i].uid,p)));assert.ok(retries.every(r=>r.duplicate));assert.equal((await service.aggregate(people[0].uid,answers[0])).count,10);
  const saved=await Promise.all(people.map(x=>db.doc('participant_access/'+x.uid).get()));assert.equal(new Set(saved.map(x=>x.data().studyParticipantId)).size,10);assert.ok(saved.every(x=>x.data().studySource==='research'));
  await ref.set({disabled:true},{merge:true});await assert.rejects(()=>service.enroll('new-after-disable',{invite,participantId:randomUUID(),appVersion:'study-fixture-v1'}),/INVALID_OR_EXPIRED_INVITE/);
 });
 await t.test('a common research link never promotes a known pilot to a formal sample',async()=>{
  const invite='d'.repeat(64),participantId=randomUUID();await db.doc('study_invites/'+hash(invite)).set({source:'research',shared:true,allowedAppVersions:['study-fixture-v1'],protocolVersion:'oral-fixture',expires_at:new Date(Date.now()+60000).toISOString(),includeInDisplay:true});
  const access={status:'active',studySource:'pilot',studyParticipantId:participantId,allowedAppVersions:['study-fixture-v1'],protocolVersion:'oral-fixture',includeInDisplay:false,enrollmentId:'original-pilot'};await db.doc('participant_access/pilot-shared-check').set(access);await db.doc('participant_bindings/'+hash(['research',participantId])).set({owner_uid:'pilot-shared-check'});
  assert.equal((await service.enroll('pilot-shared-check',{invite,participantId,appVersion:'study-fixture-v1'})).source,'pilot');assert.deepEqual((await db.doc('participant_access/pilot-shared-check').get()).data(),access);
 });
 await t.test('actual owner CLI exports separate CSV files for all three datasets',async()=>{
  assert.ok(csvHeader().startsWith('\uFEFF'));assert.equal(csvRow(raw).length,columns.length);assert.ok(csvRow(raw).join(',').includes('audioReplayCount'));
  for(const dataset of ['study_records','public_records','test_records']){const result=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/owner.mjs',import.meta.url)),'export','--project',projectId,'--dataset',dataset],{encoding:'utf8',env:process.env}));const text=fs.readFileSync(result.path,'utf8');assert.ok(result.rows>0);assert.ok(text.includes('payload_json'));assert.ok(text.startsWith('\uFEFF'));if(dataset==='public_records')assert.ok(text.includes("'=test"));}
 });
 await t.test('Mode1 events and first-target scoring remain unchanged',async()=>{
  const entry=registries.mode1.find(x=>x.definition.scoring==='selection'),p={id:randomUUID(),attemptId:randomUUID(),participantId:id,gameMode:'mode1',studyMode:'test',collectionChannel:'public',source:'public',app_version:'public-fixture-v1',levelId:entry.levelId,recordingId:entry.recordingId,levelVersion:entry.levelVersion,mode1Definition:entry.definition,createdAt:new Date().toISOString(),startedAt:new Date(Date.now()-5000).toISOString(),events:entry.definition.targets.map((index,i)=>({kind:'kana',index,atMs:1000+i*100})),selectionPolicy:'ordered-v1',completed:true,responseDurationMs:5000,totalDurationMs:5000,listenedMs:4000,audioPlayed:true,audioPlayCount:3,audioReplayCount:2,feedbackUnclear:null,feedbackClickedAt:null,feedbackSource:null};
  await service.submit(uid,p);const saved=(await db.doc('public_records/'+p.id).get()).data();assert.equal(saved.analysis.completed,true);assert.equal(saved.analysis.firstAttemptCorrect,true);assert.deepEqual(JSON.parse(saved.payload_json).events,p.events);assert.equal(JSON.parse(saved.payload_json).audioReplayCount,2);assert.equal(saved.analysis.target_clicks[0].correct,true);assert.equal(saved.analysis.target_clicks[0].click_order,1);assert.equal(saved.analysis.target_clicks[0].at_ms,1000);
 });
 await t.test('incremental statistics equal the established algorithm across 24 revisions and multiple incompatible Patterns',async()=>{
  // Different level key keeps this parity case independent of the preceding scenarios.
  const lev=registries.mode2.find(x=>x.levelId!==l.levelId&&x.characters.some(c=>c.patterns.length>1));
  assert.ok(lev);const latest=new Map(),people=Array.from({length:6},()=>randomUUID());
  for(let turn=0;turn<24;turn++){
   const index=turn%6,participantId=people[index],p={...base(),participantId,levelId:lev.levelId,recordingId:lev.recordingId,levelVersion:lev.levelVersion,createdAt:new Date(Date.now()+2000+turn).toISOString(),noticed:lev.characters.map((_,i)=>(turn+i)%3!==0),pattern:lev.characters.map((c,i)=>(turn+i)%3&&c.patterns.length?c.patterns[turn%c.patterns.length]:null),pitch:lev.defaultAccent.map((v,i)=>(turn+i)%2?'high':'low'),beats:lev.characters.map((_,i)=>(turn+i)%3),blanks:lev.characters.slice(1).map((_,i)=>(turn+i)%2===0)};
   p.emphasis=p.beats.some(x=>x>0)?['base:'+p.beats.findIndex(x=>x>0)]:[];
   await service.submit('parity-'+index,p);latest.set(p.id,{...p,participantId:p.id});
   const actual=await service.aggregate('parity-'+index,p),expected=referenceAggregate([...latest.values()],p);
   for(const key of ['count','noticedCounts','patternCounts','unspecifiedCounts','positionStats'])assert.deepEqual(actual[key],expected[key],key+' turn '+turn);
   for(const key of ['pitch','beats','noticedRates','featureRates','emphasisRates','longRates','blanks']){
    const numbers=v=>typeof v==='number'?Math.round(v*1e10)/1e10:Array.isArray(v)?v.map(numbers):Object.fromEntries(Object.keys(v).sort().map(k=>[k,numbers(v[k])]));
    assert.deepEqual(numbers(actual[key]),numbers(expected[key]),key+' turn '+turn);
   }
   const expressions=await service.expressions({key:levelKey(p)});assert.equal(expressions.items.reduce((n,x)=>n+x.count,0),latest.size);assert.equal(actual.commonExamples.reduce((n,x)=>n+x.count,0)<=latest.size,true);
  }
 });

 await t.test('legacy core answers remain incomplete metadata, share exact averages, and import idempotently',async()=>{
  const p={...base(),participantId:randomUUID(),app_version:'2026.11.29-bilingual-v9'};delete p.interactionVersion;delete p.emphasis;delete p.glyphAngles;delete p.backgroundAngles;
  const before=await service.aggregate(uid,p),item={payload:p,source:'pilot',channel:'public',spreadsheetId:'legacy-fixture',sheetRow:2,originalRow:[p.id],originalPayloadJson:JSON.stringify(p),originalReceivedAt:p.createdAt};
  const imported=await service.importLegacy(item);assert.equal(imported.duplicate,undefined);const after=await service.aggregate(uid,p);assert.equal(after.count,before.count+1);assert.equal(after.emphasisCount,before.emphasisCount);assert.equal(after.fieldCoverage.core,after.count);assert.equal(after.fieldCoverage.emphasis,after.count-1);
  assert.deepEqual(after.emphasisRates,before.emphasisRates);const archives=await db.collection('legacy_public_mode2_records').get();assert.equal(archives.size,1);assert.equal(JSON.parse(archives.docs[0].data().payload_json).emphasis,undefined);assert.equal(archives.docs[0].data().formal_sample_eligibility,'historical_unreviewed');
  assert.equal((await service.importLegacy(item)).duplicate,true);assert.equal((await service.aggregate(uid,p)).snapshotId,after.snapshotId);
  const expected=referenceAggregate([p],p,{federated:true});assert.equal(expected.fieldCoverage.emphasis,0);assert.deepEqual(expected.emphasisRates,{});
 });
 await t.test('shared pilot enrollments stay read-only, retain aggregate reads, and cannot be promoted by the common research link',async()=>{
  const invite='a'.repeat(64),researchInvite='b'.repeat(64),allowedAppVersions=['study-fixture-v1'];
  await db.doc('study_invites/'+hash(invite)).set({source:'pilot',shared:true,includeInDisplay:false,protocolVersion:'oral-fixture',allowedAppVersions,expires_at:new Date(Date.now()+60000).toISOString()});
  await db.doc('study_invites/'+hash(researchInvite)).set({source:'research',shared:true,includeInDisplay:true,protocolVersion:'oral-fixture',allowedAppVersions,expires_at:new Date(Date.now()+60000).toISOString()});
  const before=(await service.aggregate(uid,first)).count;
  for(const pilot of ['pilot-a','pilot-b']){
   const participantId=randomUUID(),enrollment=await service.enroll(pilot,{invite,participantId,appVersion:'study-fixture-v1'});
   assert.equal(enrollment.uploadsEnabled,false);
   assert.equal((await service.enroll(pilot,{invite:researchInvite,participantId,appVersion:'study-fixture-v1'})).uploadsEnabled,false);
   const p={...base(),participantId,collectionChannel:'research',studyMode:'research',source:'research',app_version:'study-fixture-v1',protocol_version:'oral-fixture'};
   assert.equal((await service.submit(pilot,p)).status,'local');
   assert.equal((await service.submit(pilot,p)).status,'local');
   assert.equal((await db.doc('record_receipts/'+p.id).get()).exists,false);
   for(const dataset of ['study_records','public_records','test_records'])assert.equal((await db.doc(dataset+'/'+p.id).get()).exists,false);
   assert.equal((await service.aggregate(pilot,p)).count,before);
  }
  assert.equal((await db.doc('study_invites/'+hash(invite)).get()).data().used_by,undefined);
 });
 await t.test('no full raw collection scan is used by submit or aggregate',async()=>{const fs=await import('node:fs');const src=fs.readFileSync(new URL('../src/service.js',import.meta.url),'utf8');assert.ok(!src.includes("collection(target.dataset)"));assert.ok(fs.readFileSync(new URL('../src/aggregateTransaction.js',import.meta.url),'utf8').includes('.limit(4)'));});
 await db.terminate();
});
