import {hash,levelKey,voterKey} from './contract.js';
import {validateRecord,eligible} from './legacyContract.js';
const allowedSources=new Set(['pilot','speaker','public','research']);
export function buildLegacyPlan(snapshots){
 const records=[],excluded=[],seen=new Map();
 for(const snapshot of snapshots){
  const rows=name=>snapshot.sheets[name].values.slice(1),metadata=new Map(rows('SubmissionMetadata').map(r=>[r[0],r])),resets=new Map(rows('ParticipantResets').map(r=>[r[0],r[1]]));
  for(const [index,row]of rows('Raw').entries()){
   let p;try{
    p=JSON.parse(row[15]);if(row[0]!==p.id||row[2]!==p.participantId||row[4]!==p.recordingId||row[5]!==p.levelId||row[6]!==p.levelVersion)throw Error('ROW_PAYLOAD_MISMATCH');
    for(const [column,field]of [[7,'noticed'],[8,'pattern'],[9,'pitch'],[10,'beats'],[11,'blanks']])if(JSON.stringify(JSON.parse(row[column]))!==JSON.stringify(p[field]))throw Error('ROW_PAYLOAD_MISMATCH:'+field);
    const m=metadata.get(p.id),source=m?.[6]||p.source,channel=snapshot.channel;
    if(!allowedSources.has(source)||channel==='public'&&source==='research')throw Error('UNCONFIRMED_SOURCE');
    if(m&&(m[1]!==p.participantId||m[5]!==p.app_version||m[8]!==channel))throw Error('SOURCE_METADATA_MISMATCH');
    if(p.collectionChannel&&p.collectionChannel!==channel)throw Error('CHANNEL_MISMATCH');
    if(resets.get(p.participantId)&&Date.parse(p.createdAt)<=Date.parse(resets.get(p.participantId)))throw Error('PRE_RESET_RECORD');
    if(p.qualityRulesVersion!=='2026-11-11-v1')throw Error('INCOMPATIBLE_QUALITY_RULES');
    const validated=validateRecord(p);if(!eligible(p,{display:true,source,channel},validated))throw Error('INELIGIBLE_RESPONSE');
    const key=hash([snapshot.spreadsheetId,p.id]),digest=hash([p,source,channel,row]);
    if(seen.has(key)){if(seen.get(key)!==digest)throw Error('DUPLICATE_ID_CONFLICT');continue;}seen.set(key,digest);
    records.push({payload:p,source,channel,spreadsheetId:snapshot.spreadsheetId,sheetRow:index+2,originalRow:row,originalPayloadJson:row[15],originalReceivedAt:row[1],sourceMetadata:m||null});
   }catch(e){excluded.push({channel:snapshot.channel,recordId:p?.id||row[0],reason:e.message});}
  }
 }
 records.sort((a,b)=>(a.payload.createdAt+'|'+a.payload.id).localeCompare(b.payload.createdAt+'|'+b.payload.id));
 const latest=new Map();for(const r of records)latest.set(levelKey(r.payload)+'|'+voterKey(r.payload,r),r);
 return {version:'2026-12-03-mode2-history-v1',runId:hash(records.map(r=>[r.spreadsheetId,r.payload.id,hash(r.originalRow)])),records,excluded,latest:[...latest.values()]};
}
