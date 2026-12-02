export const submissionPoolVersion='submission_pool_v3';
// Read while editing. Never replace the first safe snapshot with a post-submit mean.
export function createComparisonPool(load,submissionId){let committed=false,snapshot=null,job=null,lastError=null;const requestedAt=new Date().toISOString();
 const request=()=>{if(snapshot)return Promise.resolve(structuredClone(snapshot));if(job)return job;lastError=null;job=Promise.resolve().then(()=>load({excludeSubmissionId:submissionId,aggregationPolicy:submissionPoolVersion})).then(group=>{const acknowledged=group.comparisonPolicy==='exclude_current_submission_v1'&&group.excludedSubmissionId===submissionId;if(committed&&!acknowledged)throw Error('COMPARISON_BACKEND_UPDATE_REQUIRED');snapshot={...structuredClone(group),comparisonPolicy:acknowledged?'exclude_current_submission_v1':'before_submission_snapshot_v1',excludedSubmissionId:submissionId,includesCurrentSubmission:false,otherAnswersAvailable:group.count>0,comparisonRequestedAt:requestedAt,comparisonCapturedAt:new Date().toISOString()};return structuredClone(snapshot);}).catch(error=>{lastError=error;throw error;}).finally(()=>{job=null;});return job;};
 void request().catch(()=>{});
 return {commit(){committed=true;},async beforeWrite(){try{if(!lastError)await request();}catch{}finally{committed=true;}},read:request,get ready(){return snapshot!==null;}};
}
