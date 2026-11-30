import './modeOneHints.css';
export function renderModeOneHints(heading,hints){
 if(!heading)return;heading.classList.add('mode-one-hint-heading');
 heading.replaceChildren(...hints.map(h=>{
  const line=document.createElement('span');line.className='mode-one-hint-line';
  const text=document.createElement('span');text.textContent=h.text;line.append(text);
  if(h.total!==undefined&&h.correct!==undefined){const count=document.createElement('span');count.className='mode-one-hint-count';count.textContent=h.correct+' / '+h.total;line.append(count);}
  return line;
 }));
}
