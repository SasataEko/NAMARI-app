import {accentProgress} from './accentBaseline.js';
export const hintText={
 accentAdjust:'聞こえた音声のアクセントに調整しよう',
 round:'丸みを帯びたように聞こえる発音は？',
 voiced:'濁音ぽく聞こえる部分はありますか？',
 clear:'清音ぽく聞こえる発音は？',
 semi:'半濁音ぽく聞こえる発音は？',
 breath:'息が強く出ているように聞こえる発音は？',
 rn:'子音が聞き分けられない発音は？',
 wide:'口を大きく開いたように聞こえる発音は？',
 compound:'濁音ぽく、口を大きく開いたように聞こえる発音は？',
 fallback:'発音の違いを感じる部分は？',
 high:'高く聞こえたのはどこだ？',
 low:'低く聞こえるのはどこだ？',
 pitch:'音の高低はどう聞こえる？',
 long:'長く伸びて聞こえるのはどこだ？',
 short:'短く詰まって聞こえるのはどこだ？',
 gap:'間があるように聞こえるのはどこだ？',
 rhythm:'拍の違いを感じるのはどこだ？'
};
function voicingHint(pattern){
 const target=String(pattern?.targetKana||'').normalize('NFKC').charAt(0);
 if('がぎぐげござじずぜぞだぢづでどばびぶべぼ'.includes(target)&&target)return hintText.voiced;
 if('ぱぴぷぺぽ'.includes(target)&&target)return hintText.semi;
 return hintText.clear;
}
export function vowelPatternHint(character,library){
 const p=character?.pattern;if(!p)return hintText.fallback;
 const groups=[character.group,...(library?.groups||[]).filter(g=>g.id===p.groupId||p.componentGroupIds?.includes(g.id))].filter(Boolean);
 const folders=new Set(groups.map(g=>String(g.folderName||'').toLowerCase()));
 const voice=folders.has('pattern-seidaku')||p.renderMode==='symbol-switch';
 if(voice&&folders.has('pattern-a'))return voicingHint(p)===hintText.voiced?hintText.compound:hintText.wide+' '+voicingHint(p);
 if(folders.has('pattern-u')||p.groupId==='existing-ku')return hintText.round;
 if(folders.has('pattern-souki'))return hintText.breath;
 if(folders.has('pattern-rn'))return hintText.rn;
 if(folders.has('pattern-a'))return hintText.wide;
 if(voice)return voicingHint(p);
 return hintText.fallback;
}
export function vowelQuestionHint(question,solved=new Set(),library){
 const targets=question.targets||[],index=targets.find(i=>!solved.has(i))??targets.at(-1);
 return {text:vowelPatternHint(question.characters[index],library),index:targets.length?Math.min(solved.size+1,targets.length):0,total:targets.length};
}
export function accentQuestionHints(reading,normal,target,current){
 const {positions}=accentProgress(reading,normal,target,current);
 const hints=['high','low'].map(direction=>{
  const indices=positions.filter(i=>target[i]===direction);
  return {text:hintText[direction],correct:indices.filter(i=>current[i]===target[i]).length,total:indices.length};
 }).filter(h=>h.total);
 return hints.length?hints:[{text:hintText.pitch}];
}
export function rhythmQuestionHints(definition){
 const text=[];
 if(definition.beats.some(b=>b>1))text.push(hintText.long);
 if(definition.beats.some(b=>b<1))text.push(hintText.short);
 if(definition.blanks.some(Boolean))text.push(hintText.gap);
 return (text.length?text:[hintText.rhythm]).map(text=>({text}));
}

export function lessonQuestionHints(question,definition,normal,pitch,beats=question.reading.map(()=>1),blanks=[]){
 if(question.mode==='diyMora'){const current=beats.reduce((a,b)=>a+b,0)+blanks.filter(Boolean).length,total=definition.beats.reduce((a,b)=>a+b,0)+definition.blanks.filter(Boolean).length;return [{text:'聞こえた録音に合わせて、拍数を調整しよう',countText:'今は'+current+'拍 / 合計'+total+'拍に調整'}];}
 const directional=accentQuestionHints(question.reading,normal,definition.pitch,pitch),total=directional.reduce((n,h)=>n+(h.total||0),0),correct=directional.reduce((n,h)=>n+(h.correct||0),0);
 return [{text:hintText.accentAdjust,...(total?{correct,total,countLabel:'調整が必要な場所'}:{})}];
}
