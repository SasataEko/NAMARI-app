// Asset reads only: never cache submissions or group statistics.
export function createResourceCache({maxEntries=256,ttl=300000,now=Date.now}={}){
 const entries=new Map();
 return {get(key,loader){
  const old=entries.get(key);
  if(old&&(old.pending||now()-old.at<ttl)){entries.delete(key);entries.set(key,old);return old.promise;}
  const entry={pending:true,at:now()};
  entry.promise=Promise.resolve().then(loader).then(value=>{entry.pending=false;entry.at=now();return value;},error=>{if(entries.get(key)===entry)entries.delete(key);throw error;});
  entries.set(key,entry);while(entries.size>maxEntries)entries.delete(entries.keys().next().value);return entry.promise;
 },clear(){entries.clear();}};
}
