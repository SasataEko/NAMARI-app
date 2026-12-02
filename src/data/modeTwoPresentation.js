// Presentation only: never change stored emphasis positions, ranks or angles.
export function comparisonBackgroundAngles(record,level){
 const angles={};for(let i=0;i<level.characters.length;i++)for(const kind of ['base','long','blank']){const key=kind+':'+i,value=record.backgroundAngles?.[key];angles[key]=Number.isFinite(value)?value:0;}return angles;
}
export function proportion(count,total){return total>0?Math.max(0,Math.min(1,count/total)):null;}
// Confirmation is local. A canceled review cannot invoke the persistence callback.
export function createSubmissionGate(send){let phase='editing';return {
 get phase(){return phase;},review(){if(phase!=='editing')return false;phase='reviewing';return true;},
 cancel(){if(phase==='reviewing')phase='editing';},
 async confirm(value){if(phase!=='reviewing')return false;phase='sending';try{await send(value);phase='submitted';return true;}catch(error){phase='editing';throw error;}}
};}
