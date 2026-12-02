import {randomUUID} from 'node:crypto';
import {hash,levelKey,voterKey,sumTree} from './contract.js';
import {contribution} from './legacyContract.js';

export async function prepareAggregateChange(tx,db,p,target,receivedAt){
 const lk=levelKey(p),vk=voterKey(p,target),projection=db.doc('mode2_display_answers/'+lk+'/participants/'+vk),aggRef=db.doc('display_aggregates/'+lk);
 const [oldSnap,aggSnap]=await Promise.all([tx.get(projection),tx.get(aggRef)]),old=oldSnap.data(),order=(p.createdAt||'')+'|'+p.id;
 if(old&&order<=old.order)return null;
 const next=contribution(p),expressionId=next.answer?hash([next.answer.noticed,next.answer.pattern,next.answer.pitch,next.answer.beats,next.answer.blanks,next.answer.emphasis]):null;
 const newBucket=expressionId?aggRef.collection('expressions').doc(expressionId):null,oldBucket=old?.expression_id?aggRef.collection('expressions').doc(old.expression_id):null;
 const same=oldBucket&&newBucket&&oldBucket.path===newBucket.path;
 const [newSnap,oldBucketSnap,top]=await Promise.all([newBucket?tx.get(newBucket):null,oldBucket&&!same?tx.get(oldBucket):null,tx.get(aggRef.collection('expressions').orderBy('count','desc').orderBy('__name__','desc').limit(4))]);
 let totals=aggSnap.data()?.totals||{},count=aggSnap.data()?.count||0,datasets={public:0,research:0,...aggSnap.data()?.datasetCounts};
 if(old){totals=sumTree(totals,old.totals,-1);datasets[old.channel]--;count--;}
 totals=sumTree(totals,next.totals);datasets[target.channel]++;count++;
 const candidates=new Map(top.docs.map(d=>[d.id,{id:d.id,...d.data()}])),updates=new Map();
 if(oldBucket&&!same){const value={...oldBucketSnap.data(),count:(oldBucketSnap.data()?.count||0)-1};updates.set(oldBucket.path,{ref:oldBucket,value});candidates.set(old.expression_id,{id:old.expression_id,...value});}
 if(newBucket){const value={answer:newSnap?.data()?.answer||next.answer,count:(newSnap?.data()?.count||0)+(same?0:1)};updates.set(newBucket.path,{ref:newBucket,value});candidates.set(expressionId,{id:expressionId,...value});}
 const commonExamples=[...candidates.values()].filter(x=>x.count>0).sort((a,b)=>b.count-a.count||b.id.localeCompare(a.id)).slice(0,3).map(({answer,count:n})=>({answer,count:n,share:n/count}));
 return {before:aggSnap.data()||null,projection,value:{order,record_id:p.id,expression_id:expressionId,channel:target.channel,totals:next.totals},aggRef,aggregate:{count,totals,datasetCounts:datasets,commonExamples,snapshotId:randomUUID(),computedAt:receivedAt,levelId:p.levelId,recordingId:p.recordingId,levelVersion:p.levelVersion},updates};
}
export function applyAggregateChange(tx,change){if(!change)return;tx.set(change.projection,change.value);tx.set(change.aggRef,change.aggregate);for(const {ref,value}of change.updates.values())if(value.count>0)tx.set(ref,value);else tx.delete(ref);}
