import {randomUUID} from 'node:crypto';
import {normalizePayload,canonical,hash,destination,firstKey,surveyKey,levelKey,voterKey,explicitBackground,sumTree,meanTree,fail} from './contract.js';
import {validateRecord,eligible,contribution} from './legacyContract.js';

export function createService(db,{clock=()=>Date.now()}={}){
 const doc=path=>db.doc(path);
 async function enroll(uid,{invite,participantId,appVersion}){
  if(!/^[a-f0-9]{64}$/.test(invite||'')||!/^[a-zA-Z0-9-]{16,80}$/.test(participantId||'')||typeof appVersion!=='string')fail('INVALID_INVITE');
  return db.runTransaction(async tx=>{
   const ref=doc('study_invites/'+hash(invite)),accessRef=doc('participant_access/'+uid),bind=doc('participant_bindings/'+hash(['research',participantId]));
   const [i,a,c,b]=await Promise.all([tx.get(ref),tx.get(accessRef),tx.get(doc('runtime/config')),tx.get(bind)]);
   const invitation=i.data(),access=a.data()||{};
   if(!invitation||invitation.disabled||!['research','pilot'].includes(invitation.source)||Date.parse(invitation.expires_at)<clock()||!invitation.allowedAppVersions?.includes(appVersion)||!c.data()?.studyVersions?.includes(appVersion)||!c.data()?.enabled)fail('INVALID_OR_EXPIRED_INVITE');
   if(invitation.used_by&&invitation.used_by!==uid||b.exists&&b.data().owner_uid!==uid||access.studyParticipantId&&access.studyParticipantId!==participantId)fail('INVITE_ALREADY_USED');
   if(invitation.used_by===uid&&access.status==='active')return {enrolled:true};
   const at=new Date(clock()).toISOString();tx.set(accessRef,{...access,status:'active',studyParticipantId:participantId,studySource:invitation.source,protocolVersion:invitation.protocolVersion,allowedAppVersions:invitation.allowedAppVersions,includeInDisplay:invitation.includeInDisplay===true,enrollmentId:ref.id,enrolled_at:at});
   if(!b.exists)tx.create(bind,{owner_uid:uid});tx.set(ref,{used_by:uid,used_at:at},{merge:true});return {enrolled:true};
  });
 }
 async function submit(uid,input){
  const p=normalizePayload(input),digest=hash(p),validated=validateRecord(p),receipt=doc('record_receipts/'+p.id);
  return db.runTransaction(async tx=>{
   const previous=await tx.get(receipt);
   if(previous.exists){const r=previous.data();if(r.owner_uid!==uid||r.payload_hash!==digest)fail('RECORD_ID_CONFLICT');return {status:'synced',recordId:p.id,dataset:r.dataset,receivedAt:r.received_at,duplicate:true};}
   const [a,c,limit]=await Promise.all([tx.get(doc('participant_access/'+uid)),tx.get(doc('runtime/config')),tx.get(doc('api_limits/'+uid))]);
   const access=a.data()||{},target=destination(p,access,c.data());
   const window=Math.floor(clock()/3600000),priorLimit=limit.data(),used=priorLimit?.window===window?priorLimit.count:0;if(used>=600)fail('RATE_LIMITED');
   const first=doc('first_answers/'+firstKey(p,target)),scope=surveyKey(p,target),scopeRef=scope?doc('survey_scopes/'+scope):null,bindingRef=doc('participant_bindings/'+hash([target.channel,p.participantId]));
   const [firstSnap,surveySnap,binding]=await Promise.all([tx.get(first),scopeRef?tx.get(scopeRef):Promise.resolve(null),tx.get(bindingRef)]);
   if(binding.exists&&binding.data().owner_uid!==uid)fail('PARTICIPANT_ALREADY_BOUND');
   const receivedAt=new Date(clock()).toISOString(),firstId=firstSnap.exists?firstSnap.data().record_id:p.id;
   const display=eligible(p,target,validated),lk=levelKey(p),vk=voterKey(p,target),projection=doc('mode2_display_answers/'+lk+'/participants/'+vk),aggRef=doc('display_aggregates/'+lk);
   let change=null;
   if(display){
    const [oldSnap,aggSnap]=await Promise.all([tx.get(projection),tx.get(aggRef)]),old=oldSnap.data();
    const order=(p.createdAt||'')+'|'+p.id;
    if(!old||order>old.order){
     const next=contribution(p),expressionId=hash([next.answer.noticed,next.answer.pattern,next.answer.pitch,next.answer.beats,next.answer.blanks,next.answer.emphasis]),newBucket=aggRef.collection('expressions').doc(expressionId),oldBucket=old?aggRef.collection('expressions').doc(old.expression_id):null;
     const [newSnap,oldBucketSnap,top]=await Promise.all([tx.get(newBucket),oldBucket&&oldBucket.path!==newBucket.path?tx.get(oldBucket):Promise.resolve(null),tx.get(aggRef.collection('expressions').orderBy('count','desc').orderBy('__name__','desc').limit(4))]);
     let totals=aggSnap.data()?.totals||{},count=aggSnap.data()?.count||0,datasets={public:0,research:0,...aggSnap.data()?.datasetCounts};
     if(old){totals=sumTree(totals,old.totals,-1);datasets[old.channel]--;count--;}
     totals=sumTree(totals,next.totals);datasets[target.channel]++;count++;
     const candidates=new Map(top.docs.map(d=>[d.id,{id:d.id,...d.data()}])),updates=new Map();
     if(oldBucket&&oldBucket.path!==newBucket.path){const value={...oldBucketSnap.data(),count:(oldBucketSnap.data()?.count||0)-1};updates.set(oldBucket.path,{ref:oldBucket,value});candidates.set(old.expression_id,{id:old.expression_id,...value});}
     const value={answer:newSnap.data()?.answer||next.answer,count:(newSnap.data()?.count||0)+(old?.expression_id===expressionId?0:1)};
     updates.set(newBucket.path,{ref:newBucket,value});candidates.set(expressionId,{id:expressionId,...value});
     const commonExamples=[...candidates.values()].filter(x=>x.count>0).sort((a,b)=>b.count-a.count||b.id.localeCompare(a.id)).slice(0,3).map(({answer,count:n})=>({answer,count:n,share:n/count}));
     change={projection,value:{order,record_id:p.id,expression_id:expressionId,channel:target.channel,totals:next.totals},aggRef,aggregate:{count,totals,datasetCounts:datasets,commonExamples,snapshotId:randomUUID(),computedAt:receivedAt,levelId:p.levelId,recordingId:p.recordingId,levelVersion:p.levelVersion},updates};
    }
   }
   // Every read precedes every write. A retry either commits all counters or none.
   const analysis={...validated.analysis,display_eligible:display,display_eligibility_version:'firestore-delta-v1',language_background:explicitBackground(p),japanese_learning_experience:p.japanese_learning_experience??null,first_submission_id:firstId,is_first_submission:firstId===p.id,survey_counted:scope? !surveySnap.exists:null};
   const envelope={schema_version:1,record_id:p.id,record_type:validated.type,owner_uid:uid,participant_id:p.participantId,source:target.source,source_basis:'server-enrollment-v1',enrollment_id:target.channel==='research'?access.enrollmentId||null:null,client_reported_source:p.source??null,collection_channel:target.channel,app_version:p.app_version,session_id:p.session_id??null,level_id:p.levelId??null,recording_id:p.recordingId??null,level_version:p.levelVersion??null,client_created_at:p.createdAt||p.submitted_at,server_received_at:receivedAt,payload_json:canonical(p),analysis};
   tx.create(doc(target.dataset+'/'+p.id),envelope);
   tx.create(receipt,{owner_uid:uid,payload_hash:digest,dataset:target.dataset,received_at:receivedAt});
   if(!binding.exists)tx.create(bindingRef,{owner_uid:uid});
   tx.set(doc('api_limits/'+uid),{window,count:used+1});
   if(!a.exists||!access.publicParticipantId&&target.channel==='public')tx.set(doc('participant_access/'+uid),{...access,...target.channel==='public'?{publicParticipantId:p.participantId}:{},created_at:access.created_at||receivedAt});
   if(!firstSnap.exists)tx.create(first,{record_id:p.id,received_at:receivedAt});
   if(scopeRef&&!surveySnap.exists)tx.create(scopeRef,{record_id:p.id,received_at:receivedAt});
   if(change){tx.set(change.projection,change.value);tx.set(change.aggRef,change.aggregate);for(const {ref,value} of change.updates.values())if(value.count>0)tx.set(ref,value);else tx.delete(ref);}
   return {status:'synced',recordId:p.id,dataset:target.dataset,receivedAt,firstSubmissionId:firstId};
  });
 }
 async function aggregate(uid,q){
  const lk=levelKey(q),[s,a]=await Promise.all([doc('display_aggregates/'+lk).get(),doc('participant_access/'+uid).get()]);
  const data=s.data(),access=a.data()||{},participant=q.collectionChannel==='research'?access.studyParticipantId:access.publicParticipantId;
  const viewer=participant?await doc('mode2_display_answers/'+lk+'/participants/'+voterKey({participantId:participant},{channel:q.collectionChannel})).get():null;
  const n=data?.count||0,includesViewer=!!viewer?.exists,g=meanTree(data?.totals||{},n);
  return {...g,positionStats:data?.totals?.positionStats||[],fieldCoverage:data?.totals?.fieldCoverage||{core:0,emphasis:0,completeExpressions:0},count:n,participantCount:n,suppressed:!n,includesViewer,otherAnswersAvailable:n>Number(includesViewer),source:'firestore',aggregation:'mean',aggregationPolicy:'latest_completed_participant_v2',sharedStatsVersion:1,positionStatsVersion:1,visualStatsVersion:1,interactionVersion:'mode2-make-v1',aggregationScope:'public_and_research',compatibilityVersion:'exact-level-and-visual-v2',snapshotId:data?.snapshotId||randomUUID(),computedAt:data?.computedAt||new Date(clock()).toISOString(),levelId:q.levelId,recordingId:q.recordingId,levelVersion:q.levelVersion,datasetCounts:data?.datasetCounts||{public:0,research:0},features:(g.noticedRates||[]).map(()=>null),pattern:(g.noticedRates||[]).map(()=>null),noticed:(g.noticedRates||[]).map(v=>v>0),noticedCounts:data?.totals?.noticedRates||[],unspecifiedCounts:data?.totals?.unspecifiedRates||[],patternCounts:data?.totals?.featureRates||[],intensity:(g.featureRates||[]).map(r=>Object.values(r).reduce((a,b)=>a+b,0)),emphasisCount:n,commonExamples:data?.commonExamples||[],expressionsKey:lk};
 }
 async function expressions(q){
  if(!/^[a-f0-9]{64}$/.test(q.key||''))fail('INVALID_AGGREGATE_KEY');
  let query=db.collection('display_aggregates/'+q.key+'/expressions').orderBy('__name__').limit(40);
  if(q.after){if(!/^[a-f0-9]{64}$/.test(q.after))fail('INVALID_CURSOR');query=query.startAfter(q.after);}
  const result=await query.get();return {items:result.docs.map(d=>d.data()),after:result.size===40?result.docs.at(-1).id:null};
 }
 return {submit,aggregate,expressions,enroll};
}
