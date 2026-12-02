import fs from 'node:fs';
import path from 'node:path';
const root=new URL('../',import.meta.url),read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const dir=new URL('functions/compat/',root);fs.mkdirSync(dir,{recursive:true});
for(const name of ['Code','Mode1','Research','Surveys','Mode2Visual','SharedMode2'])fs.copyFileSync(new URL('apps-script/'+name+'.gs',root),new URL(name+'.gs',dir));
for(const name of ['levels.json','mode-one-levels.json']){
 const source=read('apps-script/'+name),target=new URL(name,dir),old=fs.existsSync(target)?JSON.parse(fs.readFileSync(target,'utf8')):[];
 const key=r=>[r.levelId,r.recordingId,r.levelVersion].join('|'),map=new Map(old.map(r=>[key(r),r]));
 for(const row of source){const previous=map.get(key(row));if(previous&&JSON.stringify(previous)!==JSON.stringify(row))throw Error('An existing version changed: '+key(row));map.set(key(row),row);}
 fs.writeFileSync(target,JSON.stringify([...map.values()],null,2)+'\n');console.log(name+': '+map.size+' registered versions retained.');
}
