import {recordInCurrentChannel} from './collectionChannel.js';
import {allDeliveryEntries,localOnlyRecord,rememberDelivery} from './deliveryReport.js';
import {retryPending} from './cloudCollection.js';
let running=null;
export async function deliverRecords(entries,{retry=retryPending,remember=rememberDelivery,onProgress=()=>{}}={}){const rows=[...new Map(entries.filter(e=>e.status!=='synced'&&e.status!=='local'&&!localOnlyRecord(e.record)).map(e=>[e.record.id,e.record])).values()];let synced=0,failed=0,local=0;for(let i=0;i<rows.length;i++){const record=rows[i];try{const result=await retry(record,{id:record.levelId,recordingId:record.recordingId});remember(record,result.status);if(result.status==='synced')synced++;else if(result.status==='local')local++;else failed++;}catch(e){failed++;remember(record,'pending',e.message);}onProgress({finished:i+1,total:rows.length,synced,failed,local});}return {total:rows.length,synced,failed,local};}
export function sendAllRecords(options={}){if(running)return running;running=deliverRecords(allDeliveryEntries().filter(e=>recordInCurrentChannel(e.record)),options).finally(()=>{running=null;});return running;}
