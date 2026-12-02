// One eligible completed expression per anonymous participant. Raw submissions stay append-only.
export const groupPolicy='submission_pool_v3';
export function participantExpressions(rows){
 const latest=new Map();
 for(const row of rows){if(row.skipped||row.completed===false||row.completionStatus==='incomplete')continue;const key=row.groupAggregationVersion==='submission-v1'?'submission:'+row.id:'legacy:'+row.participantId,prior=latest.get(key);if(!prior||String(row.createdAt||'')>=String(prior.createdAt||''))latest.set(key,row);}
 return [...latest.values()];
}
export function markedColor(value){const t=Math.max(0,Math.min(1,Number(value)||0));return 'rgb('+[26,27,29].map((c,i)=>Math.round(c+([229,35,91][i]-c)*t)).join(',')+')';}
export function kanaStatistics(group,index){const total=group?.count||0;const marked=group?.noticedCounts?.[index]??Math.round((group?.noticedRates?.[index]||0)*total);return {total,marked,rate:total?marked/total:null,unspecified:group?.unspecifiedCounts?.[index]??Math.round((group?.unspecifiedRates?.[index]||0)*total),patterns:Object.entries(group?.featureRates?.[index]||{}).map(([id,rate])=>({id,count:group?.patternCounts?.[index]?.[id]??Math.round(rate*total),rate})).filter(p=>p.count>0)};}

export function kanaHasChanges(group,index,defaults=[]){
 const p=group.positionStats?.[index];if(p)return p.any>0;
 return (group.noticedRates?.[index]||0)>0||Object.values(group.featureRates?.[index]||{}).some(v=>v>0)||(defaults[index]&&Math.abs((group.pitch?.[index]??Number(defaults[index]==='high'))-Number(defaults[index]==='high'))>1e-8)||(group.longRates?.[index]||0)>0||(group.omissionRates?.[index]||0)>0||(group.blanks?.[index]||0)>0||['base:','long:','blank:'].some(prefix=>{const r=group.emphasisRates?.[prefix+index];return r&&(r.first>0||r.second>0);});
}
export function kanaAdjustmentRate(group,index){return group.count?(group.positionStats?.[index]?.any??group.noticedCounts?.[index]??Math.round((group.noticedRates?.[index]||0)*group.count))/group.count:0;}
