export const PUBLIC_SOURCES=['pilot','speaker','public','dev'];
export function deploymentContext({edition='public',search='',development=false,appVersion='2026.12.03-public-firebase-v16'}={}){
 const q=new URLSearchParams(search),formal=edition==='research';
 return {collectionChannel:formal?'research':'public',source:formal?'research':PUBLIC_SOURCES.includes(q.get('source'))?q.get('source'):development?'dev':'public',studyMode:formal?'research':'test',appVersion:formal?appVersion:'2026.12.03-public-firebase-v16',reservedResearchLink:!formal&&q.get('edition')==='research'};
}
export const currentCollectionContext=()=>deploymentContext({edition:import.meta.env?.VITE_COLLECTION_EDITION,search:globalThis.location?.search||'',development:import.meta.env?.DEV===true,appVersion:import.meta.env?.VITE_FROZEN_APP_VERSION||'research-unreleased'});
// Missing fields identify pre-migration records in the existing public database, not a new source.
export const channelForRecord=record=>record?.collectionChannel==='research'?'research':'public';
export const recordInCurrentChannel=record=>channelForRecord(record)===currentCollectionContext().collectionChannel;
export const channelKey=base=>currentCollectionContext().collectionChannel==='research'?base+':research':base;
export function selectCollectionConfig(config,channel='public'){
 if(!config.channels){if(channel==='research')throw Error('正式評価用の独立した収集先が必要です。');return {...config,collectionChannel:channel,verifyChannel:false};}
 const selected=config.channels[channel];if(channel==='research'&&selected?.endpoint&&selected.endpoint===config.channels.public?.endpoint)throw Error('公測版と研究版の収集先は分けてください。');if(!selected||!selected.enabled)throw Error('このデータ収集版はまだ公開されていません。');
 if(!selected.endpoint)throw Error('この版の収集先は設定待ちです。回答は端末に保管します。');
 return {...selected,timeoutMs:selected.timeoutMs||config.timeoutMs||30000,collectionChannel:channel,verifyChannel:true};
}
