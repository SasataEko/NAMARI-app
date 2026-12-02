export function discoveryProgress(targets,solved){
 const unique=[...new Set(targets)],found=unique.filter(i=>solved.has(i)).length,total=unique.length,remaining=total-found;
 return {found,total,remaining,text:'答え：'+found+'/'+total+' 発見',note:found>0&&remaining>0?'もう'+remaining+'か所あるよ。':''};
}
