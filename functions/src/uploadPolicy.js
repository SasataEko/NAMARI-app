// Enrollment is authoritative. Historical imported pilot participants are not
// affected: imports are owner-only and do not use this live upload policy.
export function uploadPolicy(access={}){
 const readOnly=access.studySource==='pilot'||access.publicSource==='pilot'||access.uploadsEnabled===false;
 return {source:access.studySource||access.publicSource||'public',uploadsEnabled:!readOnly,reason:readOnly?'PILOT_LOCAL_ONLY':null};
}
