import {createHash} from 'node:crypto';
import {uploadPolicy} from './uploadPolicy.js';
export const hash = value => createHash('sha256').update(typeof value==='string'?value:canonical(value)).digest('hex');
export function canonical(value){
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
  return JSON.stringify(value);
}
export function fail(code){throw Object.assign(new Error(code),{code});}
export function normalizePayload(value){
  if(!value||typeof value!=='object'||Array.isArray(value))fail('INVALID_RECORD');
  const p=JSON.parse(JSON.stringify(value));delete p.sync;delete p.storageBackend;
  if(Buffer.byteLength(JSON.stringify(p))>240000)fail('RECORD_TOO_LARGE');
  if(!/^[a-zA-Z0-9-]{16,80}$/.test(p.id||'')||!/^[a-zA-Z0-9-]{16,80}$/.test(p.participantId||'')||typeof p.app_version!=='string'||p.app_version.length>100)fail('INVALID_ID_OR_VERSION');
  if(!Number.isFinite(Date.parse(p.createdAt||p.submitted_at))||Date.parse(p.createdAt||p.submitted_at)>Date.now()+300000)fail('INVALID_TIME');
  return p;
}
export function destination(p,access,config){
  if(!uploadPolicy(access).uploadsEnabled)fail('PILOT_UPLOAD_DISABLED');
  const research=p.collectionChannel==='research';
  if(!config?.enabled)fail('COLLECTION_DISABLED');
  if(research){
    if(access?.status!=='active'||access.studyParticipantId!==p.participantId||!access.allowedAppVersions?.includes(p.app_version)||!config.studyVersions?.includes(p.app_version))fail('RESEARCH_ENROLLMENT_REQUIRED');
    if(p.studyMode!=='research'||p.protocol_version!==access.protocolVersion)fail('RESEARCH_PROTOCOL_MISMATCH');
    const source=access.studySource;
    if(!['research','pilot','speaker'].includes(source))fail('INVALID_ENROLLMENT');
    if(p.diagnostic||p.visualExperiment||p.source==='dev')return {dataset:'test_records',source:'dev',channel:'research',display:false};
    return {dataset:source==='research'?'study_records':'test_records',source,channel:'research',display:source==='research'||access.includeInDisplay===true};
  }
  if(p.collectionChannel!=='public'||p.studyMode!=='test')fail('INVALID_CHANNEL');
  if(!config.publicVersions?.includes(p.app_version))fail('APP_VERSION_NOT_ALLOWED');
  if(access?.publicParticipantId&&access.publicParticipantId!==p.participantId)fail('IDENTITY_MISMATCH');
  const source=p.source==='dev'||p.diagnostic||p.visualExperiment?'dev':['pilot','speaker'].includes(access?.publicSource)?access.publicSource:'public';
  return {dataset:source==='dev'?'test_records':'public_records',source,channel:'public',display:source!=='dev'};
}
export function firstKey(p,target){return hash(p.schemaType==='study_event'?[target.dataset,p.participantId,'event',p.event_type,p.gameMode,p.session_id,p.chapter,p.survey_type||'',p.levelId||'',p.levelVersion||p.question_version||'']:[target.dataset,p.participantId,'answer',p.gameMode,p.levelId,p.recordingId,p.levelVersion]);}
export function surveyKey(p,target){return p.event_type==='survey'?hash([target.dataset,p.participantId,p.session_id,p.gameMode,p.survey_type,p.chapter,p.question_version]):null;}
export function levelKey(p){return hash([p.levelId,p.recordingId,p.levelVersion,'mode2-make-v1']);}
export function voterKey(p,target){return hash(target.submissionBased?[target.channel,'submission',p.id]:[target.channel,p.participantId]);}
export function explicitBackground(p){return p.language_background??({zh:'chinese_native',ja:'japanese_native'}[p.profileId]??null);}
// Recursively add/subtract sufficient statistics; never average averages.
export function sumTree(a,b,sign=1){
  if(typeof b==='number')return (typeof a==='number'?a:0)+sign*b;
  if(Array.isArray(b))return b.map((v,i)=>sumTree(a?.[i],v,sign));
  const out={...(a||{})};for(const [k,v]of Object.entries(b||{}))out[k]=sumTree(out[k],v,sign);return out;
}
export function meanTree(value,n){
  if(typeof value==='number')return n?value/n:0;
  if(Array.isArray(value))return value.map(v=>meanTree(v,n));
  return Object.fromEntries(Object.entries(value||{}).map(([k,v])=>[k,meanTree(v,n)]));
}
