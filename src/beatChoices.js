export function mountBeatChoices(host,{text,canLong,canBlank,onLong,onBlank,onDelete,showHint=true,longLabel='1拍増やす',longActive=false,blankActive=false,reduced=false}){
 const box=document.createElement('section');box.className='beat-choices';
 if(!text){if(!showHint){host.append(box);return box;}const hint=document.createElement('p');hint.textContent='文字を選んでください。';box.append(hint);host.append(box);return box;}
 const title=document.createElement('p');title.textContent='「'+text+'」の拍';box.append(title);
 const options=document.createElement('div');options.className='beat-choice-list';
 for(const [symbol,label,enabled,action,id]of [['ー',longLabel,canLong,onLong,'long'],['ッ','1拍増やす',canBlank,onBlank,'blank'],['−1拍','この拍を減らす',true,onDelete,'delete']]){
  const pressed=id==='long'?longActive:id==='blank'?blankActive:reduced;
  const b=document.createElement('button');b.type='button';b.className='beat-choice';b.dataset.beatChoice=id;b.disabled=!enabled&&!pressed;b.dataset.unavailable=String(b.disabled);b.setAttribute('aria-pressed',String(pressed));b.setAttribute('aria-label',id==='delete'?'「'+text+'」の拍を減らす':'「'+text+'」の後に「'+symbol+'」を追加');
  if(pressed)b.setAttribute('aria-label',id==='delete'?'「'+text+'」の拍を戻す':'「'+text+'」の後の「'+symbol+'」を取り消す');
  if(reduced)b.dataset.restoreBeat='true';
  const glyph=document.createElement('b'),caption=document.createElement('small');glyph.textContent=id==='delete'&&reduced?'+1拍':symbol;caption.textContent=pressed?(id==='delete'?'この拍を戻す':'取り消す'):label;b.append(glyph,caption);b.onclick=action;options.append(b);
 }box.append(options);host.append(box);return box;
}
