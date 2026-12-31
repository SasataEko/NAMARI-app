import {translateText} from './uiLocale.js';
export const birdPhrases=['タップして、きみの音を聞いてみよう！','調整した声、まねっこするよ〜','どうかな？ そろそろ聞いてみる？','ためしに一度、聞いてみない？'];
export function mountPitchBirdCompanion({button,bubble,alive=()=>true,canSpeak=()=>true,random=Math.random,clock=()=>Date.now(),schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id),documentRef=document,windowRef=window}){
 let disposed=false,timer=null,animation=null,lastClick=clock(),lastIndex=-1,current=null;
 bubble.setAttribute('data-i18n-preserve','');bubble.setAttribute('aria-live','off');bubble.hidden=true;
 const hide=()=>{bubble.hidden=true;};
 const write=()=>{if(current!==null)bubble.textContent=translateText(current);};
 const show=text=>{current=text;write();bubble.hidden=false;};
 const queue=(fn,ms)=>{cancel(timer);timer=schedule(()=>{timer=null;if(!disposed&&alive())fn();},ms);};
 function tick(){
  if(documentRef.hidden||!canSpeak()||button.disabled){hide();queue(tick,3000);return;}
  const choices=birdPhrases.map((_,i)=>i).filter(i=>i!==lastIndex);lastIndex=choices[Math.floor(random()*choices.length)];show(birdPhrases[lastIndex]);
  if(clock()-lastClick>=30000)queue(tick,8000);
  else queue(()=>{hide();queue(tick,9000+Math.floor(random()*6000));},5000);
 }
 function clicked(){
  if(disposed||button.disabled)return;lastClick=clock();animation?.cancel();
  animation=button.animate?.([{transform:'translateY(0) scale(1)'},{transform:'translateY(-14px) scale(1.04,.96)',offset:.35},{transform:'translateY(2px) scale(.98,1.02)',offset:.75},{transform:'translateY(0) scale(1)'}],{duration:570,easing:'ease-out'});
  show('きみの音、まねっこするね！');queue(()=>{hide();queue(tick,12000);},3200);
 }
 function visibility(){if(documentRef.hidden){cancel(timer);timer=null;hide();}else queue(tick,4500);}
 button.addEventListener('click',clicked);documentRef.addEventListener('visibilitychange',visibility);windowRef.addEventListener('namari-language-change',write);queue(tick,4500);
 return {dispose(){if(disposed)return;disposed=true;cancel(timer);animation?.cancel();hide();button.removeEventListener('click',clicked);documentRef.removeEventListener('visibilitychange',visibility);windowRef.removeEventListener('namari-language-change',write);}};
}
