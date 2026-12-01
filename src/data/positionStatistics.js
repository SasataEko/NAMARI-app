export function positionStatistics(rows,n,defaultAccent=[]){
 const result=Array.from({length:n},()=>({any:0,segment:0,pitch:0,emphasis:0,firstEmphasis:0,secondEmphasis:0,rhythm:0,high:0,low:0,long:0,blank:0,omitted:0,units:{0:0,1:0,2:0,3:0}}));
 for(const row of rows){if(row.skipped)continue;for(let i=0;i<n;i++){
  const p=result[i],ranks=(row.emphasis||[]).map((key,rank)=>({key,rank})).filter(({key})=>['base:'+i,'long:'+i,'blank:'+i].includes(key));
  const segment=!!row.noticed?.[i]||!!row.pattern?.[i],pitch=!!defaultAccent[i]&&row.pitch?.[i]!==defaultAccent[i],emphasis=ranks.length>0,beats=row.beats?.[i]??1,blank=!!row.blanks?.[i],rhythm=beats!==1||blank;
  p.segment+=Number(segment);p.pitch+=Number(pitch);p.emphasis+=Number(emphasis);p.firstEmphasis+=Number(ranks.some(r=>r.rank===0));p.secondEmphasis+=Number(ranks.some(r=>r.rank===1));p.rhythm+=Number(rhythm);p.any+=Number(segment||pitch||emphasis||rhythm);
  p.high+=Number(row.pitch?.[i]==='high');p.low+=Number(row.pitch?.[i]==='low');p.long+=Number(beats===2);p.blank+=Number(blank);p.omitted+=Number(beats===0);p.units[beats+Number(blank)]++;
 }}return result;
}
