import './entryFlow.css';
export function confirmGameExit(mode,target){
 const destination=target==='diy'?'DIY':target==='modes'?'モード選択':'問題選択';
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');dialog.className='study-dialog game-exit-dialog';
  const title=document.createElement('h2');title.textContent=destination+'に戻る？';
  const note=document.createElement('p');note.textContent='回答の進捗は、このブラウザーに保存されるよ。';
  const actions=document.createElement('div');actions.className='game-exit-actions';let done=false;
  const close=value=>{if(done)return;done=true;dialog.close();dialog.remove();resolve(value);};
  for(const [label,value]of [[destination+'に戻る',true],['続ける',false]]){const button=document.createElement('button');button.type='button';button.className='game-exit-button '+(value?'game-exit-leave':'game-exit-continue');button.textContent=label;button.onclick=()=>close(value);actions.append(button);}
  dialog.addEventListener('cancel',e=>{e.preventDefault();close(false);});dialog.append(title,note,actions);document.body.append(dialog);dialog.showModal();
 });
}
export function installGameExitGuard(app,onExit){
 let pending=false;
 app.addEventListener('click',async e=>{
  const button=e.target.closest?.('[data-back],[data-action="home"],[data-action="profiles"],.title-return');if(!button)return;
  const mode=app.querySelector('[data-mode-one] .morph-stage,[data-lesson-root] .lesson-card')?'mode1':app.querySelector('[data-exploration] .m3-canvas')&&!app.querySelector('.mode2-group-results')?'mode2':null;
  if(!mode)return;e.preventDefault();e.stopImmediatePropagation();if(pending)return;pending=true;
  const target=button.dataset.back||(mode==='mode1'?'chapterLevels':'exploration');
  try{if(await confirmGameExit(mode,target))onExit(mode,target);}finally{pending=false;}
 },true);
}
