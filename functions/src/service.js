import {prepareAggregateChange,applyAggregateChange} from './aggregateTransaction.js';
import {randomUUID} from 'node:crypto';
import {normalizePayload,canonical,hash,destination,firstKey,surveyKey,levelKey,voterKey,explicitBackground,sumTree,meanTree,fail} from './contract.js';
import {validateRecord,eligible,contribution} from './legacyContract.js';
import {uploadPolicy} from './uploadPolicy.js';

function presentAggregate(data,q){const lk=levelKey(q),n=data?.count||0,includesViewer=false,g=meanTree(data?.totals||{},n);
  return {...g,positionStats:data?.totals?.positionStats||[],fieldCoverage:data?.totals?.fieldCoverage||{core:0,emphasis:0,completeExpressions:0},count:n,participantCount:n,suppressed:!n,includesViewer,otherAnswersAvailable:n>0,source:'firestore',aggregation:'mean',aggregationPolicy:'submission_pool_v3',sharedStatsVersion:1,positionStatsVersion:1,visualStatsVersion:1,interactionVersion:'mode2-make-v1',aggregationScope:'public_and_research',compatibilityVersion:'exact-level-and-visual-v2',snapshotId:data?.snapshotId||randomUUID(),computedAt:data?.computedAt||new Date().toISOString(),levelId:q.levelId,recordingId:q.recordingId,levelVersion:q.levelVersion,datasetCounts:data?.datasetCounts||{public:0,research:0},features:(g.noticedRates||[]).map(()=>null),pattern:(g.noticedRates||[]).map(()=>null),noticed:(g.noticedRates||[]).map(v=>v>0),noticedCounts:data?.totals?.noticedRates||[],unspecifiedCounts:data?.totals?.unspecifiedRates||[],patternCounts:data?.totals?.featureRates||[],intensity:(g.featureRates||[]).map(r=>Object.values(r).reduce((a,b)=>a+b,0)),emphasisCount:data?.totals?.fieldCoverage?.emphasis||0,emphasisRates:meanTree(data?.totals?.emphasisRates||{},data?.totals?.fieldCoverage?.emphasis||0),commonExamples:data?.commonExamples||[],expressionsKey:lk};
 }

export function createService(db,{clock=()=>Date.now()}={}){
 const doc=path=>db.doc(path);
 async function enroll(uid,{invite,participantId,appVersion}){
  if(!/^[a-f0-9]{64}$/.test(invite||'')||!/^[a-zA-Z0-9-]{16,80}$/.test(participantId||'')||typeof appVersion!=='string')fail('INVALID_INVITE');
  return db.runTransaction(async tx=>{
   const ref=doc('study_invites/'+hash(invite)),accessRef=doc('participant_access/'+uid),bind=doc('participant_bindings/'+hash(['research',participantId]));
   const [i,a,c,b]=await Promise.all([tx.get(ref),tx.get(accessRef),tx.get(doc('runtime/config')),tx.get(bind)]);
   const invitation=i.data(),access=a.data()||{};
   if(!invitation||invitation.disabled||!['research','pilot'].includes(invitation.source)||!Number.isFinite(Date.parse(invitation.expires_at))||Date.parse(invitation.expires_at)<=clock()||!invitation.allowedAppVersions?.includes(appVersion)||!c.data()?.studyVersions?.includes(appVersion)||!c.data()?.enabled)fail('INVALID_OR_EXPIRED_INVITE');
   const shared=invitation.shared===true;
   if(shared&&!['research','pilot'].includes(invitation.source))fail('INVALID_INVITE_TYPE');
   if((!shared&&invitation.used_by&&invitation.used_by!==uid)||(b.exists&&b.data().owner_uid!==uid)||(access.studyParticipantId&&access.studyParticipantId!==participantId))fail('INVITE_ALREADY_USED');
   // Opening the common link must not promote a known developer/pilot to a formal sample.
   if(shared&&invitation.source==='research'&&access.status==='active'&&access.studySource==='pilot')return {enrolled:true,...uploadPolicy(access)};
   if(shared&&access.status==='active'&&access.enrollmentId===ref.id&&access.allowedAppVersions?.includes(appVersion))return {enrolled:true,...uploadPolicy(access)};
   if(invitation.used_by===uid&&access.status==='active')return {enrolled:true,...uploadPolicy(access)};
   const at=new Date(clock()).toISOString();tx.set(accessRef,{...access,status:'active',studyParticipantId:participantId,studySource:invitation.source,protocolVersion:invitation.protocolVersion,allowedAppVersions:invitation.allowedAppVersions,includeInDisplay:invitation.includeInDisplay===true,enrollmentId:ref.id,enrolled_at:at});
   if(!b.exists)tx.create(bind,{owner_uid:uid});
   // A shared link is read-only during enrollment: ten arrivals do not contend on one counter.
   if(!shared)tx.set(ref,{used_by:uid,used_at:at},{merge:true});return {enrolled:true,...uploadPolicy({studySource:invitation.source})};
  });
 }
 async function submit(uid,input){
  const p=normalizePayload(input),digest=hash(p),validated=validateRecord(p),receipt=doc('record_receipts/'+p.id);
  return db.runTransaction(async tx=>{
   const [accessSnap,previous]=await Promise.all([tx.get(doc('participant_access/'+uid)),tx.get(receipt)]);
   const access=accessSnap.data()||{};
   // The server also blocks old clients and retries, before raw records,
   // receipts, questionnaire scopes or aggregate counters can be written.
   if(!uploadPolicy(access).uploadsEnabled)return {status:'local',recordId:p.id,reason:'PILOT_LOCAL_ONLY'};
   if(previous.exists){const r=previous.data();if(r.owner_uid!==uid||r.payload_hash!==digest)fail('RECORD_ID_CONFLICT');return {status:'synced',recordId:p.id,dataset:r.dataset,receivedAt:r.received_at,duplicate:true};}
   const [c,limit]=await Promise.all([tx.get(doc('runtime/config')),tx.get(doc('api_limits/'+uid))]);
   const a=accessSnap,target={...destination(p,access,c.data()),submissionBased:true};
   const window=Math.floor(clock()/3600000),priorLimit=limit.data(),used=priorLimit?.window===window?priorLimit.count:0;if(used>=600)fail('RATE_LIMITED');
   const first=doc('first_answers/'+firstKey(p,target)),scope=surveyKey(p,target),scopeRef=scope?doc('survey_scopes/'+scope):null,bindingRef=doc('participant_bindings/'+hash([target.channel,p.participantId]));
   const [firstSnap,surveySnap,binding]=await Promise.all([tx.get(first),scopeRef?tx.get(scopeRef):Promise.resolve(null),tx.get(bindingRef)]);
   if(binding.exists&&binding.data().owner_uid!==uid)fail('PARTICIPANT_ALREADY_BOUND');
   const receivedAt=new Date(clock()).toISOString(),firstId=firstSnap.exists?firstSnap.data().record_id:p.id;
   const display=eligible(p,target,validated),lk=levelKey(p),vk=voterKey(p,target),projection=doc('mode2_display_answers/'+lk+'/participants/'+vk),aggRef=doc('display_aggregates/'+lk);
   const change=display?await prepareAggregateChange(tx,db,p,target,receivedAt):null;
   // Every read precedes every write. A retry either commits all counters or none.
   const analysis={...validated.analysis,display_eligible:display,display_eligibility_version:'firestore-delta-v1',language_background:explicitBackground(p),japanese_learning_experience:p.japanese_learning_experience??null,first_submission_id:firstId,is_first_submission:firstId===p.id,survey_counted:scope? !surveySnap.exists:null};
   const envelope={schema_version:1,record_id:p.id,record_type:validated.type,owner_uid:uid,participant_id:p.participantId,source:target.source,source_basis:'server-enrollment-v1',enrollment_id:target.channel==='research'?access.enrollmentId||null:null,client_reported_source:p.source??null,collection_channel:target.channel,app_version:p.app_version,session_id:p.session_id??null,level_id:p.levelId??null,recording_id:p.recordingId??null,level_version:p.levelVersion??null,client_created_at:p.createdAt||p.submitted_at,server_received_at:receivedAt,payload_json:canonical(p),analysis};
   if(change){envelope.comparison_snapshot=presentAggregate(change.before,p);envelope.comparison_snapshot.excludedSubmissionId=p.id;envelope.comparison_snapshot.comparisonPolicy='exclude_current_submission_v1';envelope.display_expression_id=change.value.expression_id;envelope.display_aggregation_key=lk;}
   tx.create(doc(target.dataset+'/'+p.id),envelope);
   tx.create(receipt,{owner_uid:uid,payload_hash:digest,dataset:target.dataset,received_at:receivedAt});
   if(!binding.exists)tx.create(bindingRef,{owner_uid:uid});
   tx.set(doc('api_limits/'+uid),{window,count:used+1});
   if(!a.exists||!access.publicParticipantId&&target.channel==='public')tx.set(doc('participant_access/'+uid),{...access,...target.channel==='public'?{publicParticipantId:p.participantId}:{},created_at:access.created_at||receivedAt});
   if(!firstSnap.exists)tx.create(first,{record_id:p.id,received_at:receivedAt});
   if(scopeRef&&!surveySnap.exists)tx.create(scopeRef,{record_id:p.id,received_at:receivedAt});
   applyAggregateChange(tx,change);
   return {status:'synced',recordId:p.id,dataset:target.dataset,receivedAt,firstSubmissionId:firstId};
  });
 }
 async function ownExcluded(uid,id,key){
  if(!id)return null;if(!/^[a-zA-Z0-9-]{16,80}$/.test(id))fail('INVALID_SUBMISSION_ID');
  const r=await doc('record_receipts/'+id).get();if(!r.exists||r.data().deleted===true)return null;
  if(r.data().owner_uid!==uid)fail('EXCLUSION_OWNER_REQUIRED');
  const raw=await doc(r.data().dataset+'/'+id).get(),value=raw.data();
  if(value?.display_aggregation_key&&value.display_aggregation_key!==key)fail('EXCLUSION_LEVEL_MISMATCH');
  return value;
 }
 async function aggregate(uid,q){
  const lk=levelKey(q),excluded=await ownExcluded(uid,q.excludeSubmissionId,lk);
  const saved=excluded?.comparison_snapshot;
  const result=saved?{...saved}:presentAggregate((await doc('display_aggregates/'+lk).get()).data(),q);
  return {...result,comparisonPolicy:'exclude_current_submission_v1',excludedSubmissionId:q.excludeSubmissionId||null,includesCurrentSubmission:false,otherAnswersAvailable:result.count>0};
 }
 async function expressions(q,uid){
  if(!/^[a-f0-9]{64}$/.test(q.key||''))fail('INVALID_AGGREGATE_KEY');
  const excluded=await ownExcluded(uid,q.excludeSubmissionId,q.key);
  let query=db.collection('display_aggregates/'+q.key+'/expressions').orderBy('__name__').limit(40);
  if(q.after){if(!/^[a-f0-9]{64}$/.test(q.after))fail('INVALID_CURSOR');query=query.startAfter(q.after);}
  const result=await query.get();return {items:result.docs.map(d=>({...d.data(),count:d.data().count-Number(d.id===excluded?.display_expression_id)})).filter(x=>x.count>0),after:result.size===40?result.docs.at(-1).id:null};
 }
 async function importLegacy({payload,source,channel,spreadsheetId,sheetRow,originalRow,originalPayloadJson,originalReceivedAt,sourceMetadata}){
  const p=normalizePayload(payload),validated=validateRecord(p),target={display:true,source,channel},display=eligible(p,target,validated);
  if(!['public','research'].includes(channel)||!['pilot','speaker','public','research'].includes(source)||!display)fail('INELIGIBLE_LEGACY_RESPONSE');
  const migrationId=hash([spreadsheetId,p.id]),ref=doc((channel==='research'?'legacy_study_mode2_records/':'legacy_public_mode2_records/')+migrationId),digest=hash([p,source,channel,originalRow]);
  return db.runTransaction(async tx=>{
   const previous=await tx.get(ref);if(previous.exists){if(previous.data().migration_hash!==digest)fail('LEGACY_IMPORT_CONFLICT');return {duplicate:true,recordId:p.id};}
   const importedAt=new Date(clock()).toISOString(),change=await prepareAggregateChange(tx,db,p,target,importedAt);
   tx.create(ref,{schema_version:1,record_id:p.id,record_type:'mode2',participant_id:p.participantId,owner_uid:null,source,collection_channel:channel,app_version:p.app_version,level_id:p.levelId,recording_id:p.recordingId,level_version:p.levelVersion,client_created_at:p.createdAt,server_received_at:originalReceivedAt,storage_origin:'google_sheets_import',formal_sample_eligibility:'historical_unreviewed',payload_json:JSON.stringify(payload),original_payload_json:originalPayloadJson,original_row_json:JSON.stringify(originalRow),migration_hash:digest,migration:{version:'2026-12-03-mode2-history-v1',source_spreadsheet_id:spreadsheetId,source_sheet:'Raw',source_row:sheetRow,imported_at:importedAt,source_metadata_json:JSON.stringify(sourceMetadata||null)},analysis:{...validated.analysis,display_eligible:true,first_submission_id:payload.first_submission_id||null,missing_visual_metadata:p.interactionVersion!=='mode2-make-v1',language_background:explicitBackground(p)}});
   applyAggregateChange(tx,change);return {recordId:p.id,contributionUpdated:!!change};
  });
 }
 async function accessPolicy(uid){return uploadPolicy((await doc('participant_access/'+uid).get()).data()||{});}
 return {submit,aggregate,expressions,enroll,importLegacy,accessPolicy};
}
