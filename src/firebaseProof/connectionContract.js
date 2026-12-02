export const PROOF_PURPOSE='firebase-connection-check';
export const PROOF_DATASET='dev';
export const PROOF_APP_NAME='namari-firestore-phase-one';
export const FIREBASE_PROJECT_ID='namari-70ee8';
export const FIRESTORE_DATABASE_ID='(default)';
export function proofPath(uid,runId){
  if(typeof uid!=='string'||!/^[-_A-Za-z0-9]{1,128}$/.test(uid))throw Error('Invalid anonymous UID');
  if(typeof runId!=='string'||!/^[-A-Za-z0-9]{16,80}$/.test(runId))throw Error('Invalid test run ID');
  return ['connectionChecks',uid,'runs',runId];
}
export function proofData(uid,runId,serverTime){
  proofPath(uid,runId);
  return {ownerUid:uid,schemaVersion:1,purpose:PROOF_PURPOSE,dataset:PROOF_DATASET,nonce:runId,createdAt:serverTime};
}
export function verifyProof(data,uid,runId){
  const keys=['createdAt','dataset','nonce','ownerUid','purpose','schemaVersion'];
  if(!data||Object.keys(data).sort().join()!==keys.join()||data.ownerUid!==uid||data.nonce!==runId||data.purpose!==PROOF_PURPOSE||data.dataset!==PROOF_DATASET||data.schemaVersion!==1||typeof data.createdAt?.toMillis!=='function'||!Number.isFinite(data.createdAt.toMillis()))throw Error('Server document did not match the test payload');
  return true;
}
export function permissionDenied(error){return ['permission-denied','firestore/permission-denied'].includes(error?.code);}
export async function withDeadline(work,label,timeoutMs=30000){
  let timer;
  try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error(label+'超时；结果尚未确认，请先查看测试路径。'),{code:'proof/timeout'})),timeoutMs);})]);}
  finally{clearTimeout(timer);}
}
