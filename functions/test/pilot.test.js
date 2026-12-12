import test from 'node:test';import assert from 'node:assert/strict';
import {uploadPolicy} from '../src/uploadPolicy.js';
import {createService} from '../src/service.js';
import {registries} from '../src/legacyContract.js';
import {destination} from '../src/contract.js';
import {randomUUID} from 'node:crypto';
test('server-bound pilot is read-only across both channels, even with an old/forged research source',()=>{
 for(const access of [{studySource:'pilot'},{publicSource:'pilot'},{uploadsEnabled:false}]){
  assert.equal(uploadPolicy(access).uploadsEnabled,false);
  for(const collectionChannel of ['public','research'])assert.throws(()=>destination({collectionChannel,source:'research'},access,{enabled:true}),/PILOT_UPLOAD_DISABLED/);
 }
 assert.equal(uploadPolicy({studySource:'research'}).uploadsEnabled,true);assert.equal(uploadPolicy({}).uploadsEnabled,true);
});
test('old pilot clients cannot write raw records, receipts, questionnaire scopes or aggregate counters',async()=>{
 const reads=[],db={doc:path=>({path,get:async()=>({data:()=>({studySource:'pilot'})})}),runTransaction:async fn=>fn({get:async ref=>{reads.push(ref.path);return {exists:ref.path.startsWith('participant_access/'),data:()=>ref.path.startsWith('participant_access/')?{studySource:'pilot'}:undefined};},create:()=>assert.fail('write'),set:()=>assert.fail('write'),update:()=>assert.fail('write'),delete:()=>assert.fail('write')})},service=createService(db),l=registries.mode2[0],id=randomUUID();
 const p={id:randomUUID(),participantId:id,gameMode:'mode2',schemaVersion:3,studyMode:'research',collectionChannel:'research',source:'research',app_version:'fixture',levelId:l.levelId,recordingId:l.recordingId,levelVersion:l.levelVersion,createdAt:new Date().toISOString(),startedAt:new Date(Date.now()-5000).toISOString(),noticed:l.characters.map(()=>false),pattern:l.characters.map(()=>null),pitch:l.defaultAccent,beats:l.characters.map(()=>1),blanks:l.characters.slice(1).map(()=>false),interactionVersion:'mode2-make-v1',emphasis:[],skipped:false,completed:true,answerStatus:'no_difference',audioPlayed:true,listenedMs:4000,responseDurationMs:5000};
 assert.equal((await service.submit('pilot',p)).status,'local');assert.equal((await service.accessPolicy('pilot')).uploadsEnabled,false);assert.equal(reads.length,2);
 const survey={id:randomUUID(),participantId:id,schemaType:'study_event',event_type:'survey',gameMode:'mode1',studyMode:'research',collectionChannel:'research',app_version:'fixture',submitted_at:new Date().toISOString(),chapter:'accent',survey_type:'chapter',session_id:randomUUID(),scope_id:randomUUID(),question_version:'2026-11-28-v2',response_status:'answered',answers:[{question_id:'m1_chapter_accent',answer_value:3}],free_text:'',completed_level_count:5};
 survey.scope_id=survey.session_id;
 assert.equal((await service.submit('pilot',survey)).status,'local');assert.equal(reads.length,4);
});
