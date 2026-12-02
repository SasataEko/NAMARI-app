import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createService} from '../src/service.js';
import {buildLegacyPlan} from '../src/legacyMigrationPlan.js';
import {levelKey} from '../src/contract.js';
import {referenceAggregate} from '../src/legacyContract.js';
const comparable=value=>typeof value==='number'?Math.round(value*1e10)/1e10:Array.isArray(value)?value.map(comparable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,comparable(value[k])])):value;
export async function runLegacyMigration(db,{snapshots,backupRoot,dryRun=false}){
 const plan=buildLegacyPlan(snapshots),service=createService(db),groups=new Map();
 for(const r of plan.latest){const k=levelKey(r.payload);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const directory=path.resolve(backupRoot,'mode2-history-'+plan.runId.slice(0,12));fs.mkdirSync(directory,{recursive:true});
 const saved=path.join(directory,'google-source-snapshot.json');if(!fs.existsSync(saved))fs.writeFileSync(saved,JSON.stringify(snapshots,null,2));
 const backupFile=path.join(directory,'firestore-before.json');let backup;
 if(fs.existsSync(backupFile))backup=JSON.parse(fs.readFileSync(backupFile,'utf8'));
 else{
  backup={capturedAt:new Date().toISOString(),groups:{}};
  for(const k of groups.keys()){
   const ref=db.doc('display_aggregates/'+k),[aggregate,expressions,participants]=await Promise.all([ref.get(),ref.collection('expressions').get(),db.collection('mode2_display_answers/'+k+'/participants').get()]);
   const priorRows=[];
   for(const participant of participants.docs){const id=participant.data().record_id;let raw;
    for(const dataset of ['public_records','study_records','test_records']){const s=await db.doc(dataset+'/'+id).get();if(s.exists){raw=s.data();break;}}
    if(raw)priorRows.push({...JSON.parse(raw.payload_json),collectionChannel:raw.collection_channel});
    else if(!plan.records.some(r=>r.payload.id===id))throw Error('EXISTING_CONTRIBUTION_PAYLOAD_NOT_FOUND');
   }
   backup.groups[k]={aggregate:aggregate.data()||null,expressions:expressions.docs.map(d=>({id:d.id,data:d.data()})),participants:participants.docs.map(d=>({id:d.id,data:d.data()})),priorRows};
  }
  fs.writeFileSync(backupFile,JSON.stringify(backup,null,2));
 }
 if(dryRun)return {eligible:plan.records.length,uniqueContributions:plan.latest.length,excluded:plan.excluded,backup:directory};
 let imported=0,duplicates=0;
 for(const item of plan.records){const result=await service.importLegacy(item);result.duplicate?duplicates++:imported++;}
 const verified=[],snapshotsBeforeRetry={};
 for(const [key,items]of groups){
  const q={...items[0].payload,collectionChannel:items[0].channel},all=[...(backup.groups[key].priorRows||[]),...items.map(r=>({...r.payload,collectionChannel:r.channel}))],expected=referenceAggregate(all,q,{federated:true}),actual=await service.aggregate('owner-history-verification',q);
  const fields=['count','participantCount','noticedRates','noticedCounts','unspecifiedRates','unspecifiedCounts','featureRates','patternCounts','pitch','beats','omissionRates','blanks','longRates','positionStats','fieldCoverage','emphasisRates','emphasisCount'];
  for(const field of fields)assert.deepEqual(comparable(actual[field]),comparable(expected[field]),'STATISTICS_MISMATCH '+q.levelId+' '+field);
  let cursor=null,expressionCount=0;do{const page=await service.expressions({key,after:cursor});expressionCount+=page.items.reduce((n,v)=>n+v.count,0);cursor=page.after;}while(cursor);
  assert.equal(expressionCount,expected.fieldCoverage.completeExpressions,'EXPRESSION_COVERAGE_MISMATCH');
  snapshotsBeforeRetry[key]=actual.snapshotId;verified.push({levelId:q.levelId,count:actual.count,datasetCounts:actual.datasetCounts,fieldCoverage:actual.fieldCoverage,verifiedFields:fields.length,completeExpressionCount:expressionCount});
 }
 // Repeat every original ID: no duplicate documents or counter/snapshot changes allowed.
 for(const item of plan.records)assert.equal((await service.importLegacy(item)).duplicate,true);
 for(const [key,items]of groups){const r=items[0],g=await service.aggregate('owner-history-verification',{...r.payload,collectionChannel:r.channel});assert.equal(g.snapshotId,snapshotsBeforeRetry[key]);}
 const report={version:plan.version,runId:plan.runId,finishedAt:new Date().toISOString(),imported,alreadyImported:duplicates,eligibleRecords:plan.records.length,uniqueLegacyContributions:plan.latest.length,excluded:plan.excluded,verified,idempotentRetry:true,rawArchives:['legacy_public_mode2_records','legacy_study_mode2_records'],formalRecordsModified:false,googleSheetsModified:false};
 fs.writeFileSync(path.join(directory,'migration-verification.json'),JSON.stringify(report,null,2));await db.doc('legacy_mode2_import_runs/'+plan.runId).set(report);
 return report;
}
