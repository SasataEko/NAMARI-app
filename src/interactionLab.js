import {pitchLabLevels} from './data/pitchLabLevels.js';
import {labLevels,clamp,initialLabAnswer,labSimilarity} from './data/interactionLab.js';
import {libraryGlyph} from './data/patternLibrary.js';
import {assetUrl} from './data/projectLibrary.js';
import {loadGlyph} from './glyph/loadGlyph.js';
import {decorateSticker} from './glyph/sticker.js';
import {mountCompactAudio} from './compactAudio.js';
import './interactionLab.css';
const ns='http://www.w3.org/2000/svg';
const svgNode=(tag,attrs={})=>{const node=document.createElementNS(ns,tag);for(const [key,value]of Object.entries(attrs))node.setAttribute(key,value);return node;};
function trimGlyph(data){
 const measure=svgNode('svg',{viewBox:data.viewBox});measure.style.cssText='position:fixed;left:-10000px;top:0;width:200px;height:200px;visibility:hidden';for(const shape of data.shapes)measure.append(svgNode('path',{d:shape.d}));document.body.append(measure);
 try{const b=measure.getBBox();if(b.width>0&&b.height>0)data.inkViewBox=[b.x,b.y,b.width,b.height].join(' ');}finally{measure.remove();}return data;
}
function glyph(data,text,index,x,y,width,height){
 const [vx,vy,vw,vh]=(data.inkViewBox||data.viewBox).split(/[ ,]+/).map(Number),node=svgNode('svg',{x,y,width,height,viewBox:[vx-12,vy-12,vw+24,vh+24].join(' '),preserveAspectRatio:'none','aria-label':text});
 for(const shape of data.shapes){const path=svgNode('path',{d:shape.d});if(shape.fillRule)path.setAttribute('fill-rule',shape.fillRule);if(shape.clipRule)path.setAttribute('clip-rule',shape.clipRule);node.append(path);}decorateSticker(node,index);return node;
}
function renderWord(svg,level,answer,glyphs,editable){
 svg.replaceChildren();const mora=level.kind==='mora',weights=answer.values.map(v=>mora?v:1),unit=Math.min(230,800/weights.reduce((a,b)=>a+b,0)),span=weights.reduce((a,b)=>a+b,0)*unit,start=(1000-span)/2;
 let cursor=start;const positions=weights.map((weight,i)=>{const width=weight*unit,x=cursor;cursor+=width;return {x,width,cx:x+width/2,y:mora?175:275-answer.values[i]*165};});svg.labUnit=unit;
 if(!mora){
  const line=svgNode('path',{class:'lab-pitch-curve',d:positions.map((p,i)=>i?`C ${positions[i-1].cx+(p.cx-positions[i-1].cx)/2} ${positions[i-1].y-26}, ${positions[i-1].cx+(p.cx-positions[i-1].cx)/2} ${p.y-26}, ${p.cx} ${p.y-26}`:`M ${p.cx} ${p.y-26}`).join(' ')});svg.append(line);
  positions.forEach((p,i)=>svg.append(svgNode('circle',{cx:p.cx,cy:p.y-26,r:65,fill:`rgb(${Math.round(128+117*answer.values[i])},${Math.round(190+6*answer.values[i])},${Math.round(219*(1-answer.values[i]))})`,class:'lab-pitch-circle'})));
 }
 positions.forEach((p,i)=>{
  const group=svgNode('g',{'data-letter':i,class:'lab-letter'+(answer.muted[i]?' is-muted':''),...(editable?{tabindex:0,role:mora?'button':'slider','aria-label':mora?`${level.characters[i]}：${answer.muted[i]?'発音を戻す':'発音しない'}`:`${level.characters[i]}の音高`,...(mora?{'aria-pressed':answer.muted[i]}:{'aria-valuemin':0,'aria-valuemax':100,'aria-valuenow':Math.round(answer.values[i]*100),'aria-orientation':'vertical'})}:{})});
  group.append(svgNode('rect',{x:p.x,y:p.y-102,width:p.width,height:204,fill:'transparent'}));group.append(glyph(glyphs[i],level.characters[i],i,p.x+12,p.y-100,Math.max(20,p.width-24),200));
  if(answer.muted[i]){for(const [a,b]of [[-1,1],[1,-1]])group.append(svgNode('line',{x1:p.cx+45*a,y1:p.y-60,x2:p.cx+45*b,y2:p.y+60,class:'lab-mute-cross'}));}
  svg.append(group);
  if(mora&&editable){const control=svgNode('g',{'data-length':i,class:'lab-length',tabindex:0,role:'slider','aria-label':`${level.characters[i]}の長さ`,'aria-valuemin':.35,'aria-valuemax':2.5,'aria-valuenow':answer.values[i].toFixed(2),'aria-valuetext':`${answer.values[i].toFixed(2)}拍`});
   control.append(svgNode('rect',{x:p.x+10,y:310,width:Math.max(24,p.width-20),height:48,rx:13}));const handle=svgNode('path',{d:`M ${p.x+p.width-30} 323 v22 m8 -22 v22`});control.append(handle);svg.append(control);
   const label=svgNode('text',{x:p.cx,y:391,'text-anchor':'middle',class:'lab-length-label'});label.textContent=answer.muted[i]?'×':answer.values[i].toFixed(2)+'拍';svg.append(label);
  }
 });
}
function wordSurface(level,answer,glyphs,editable=false,onChange=()=>{}){
 const svg=svgNode('svg',{viewBox:'0 0 1000 420',class:'lab-word','aria-label':level.word+(editable?'の編集':'の表示')});
 const draw=()=>renderWord(svg,level,answer,glyphs,editable);draw();let drag=null;
 const localPoint=e=>{const point=new DOMPoint(e.clientX,e.clientY);return point.matrixTransform(svg.getScreenCTM().inverse());};
 if(editable){
  svg.addEventListener('pointerdown',e=>{const target=e.target.closest('[data-length],[data-letter]');if(!target||e.button!==0)return;const index=Number(target.dataset.length??target.dataset.letter),point=localPoint(e);drag={pointerId:e.pointerId,index,start:point,initial:answer.values[index],unit:svg.labUnit,kind:target.hasAttribute('data-length')?'length':level.kind==='accent'?'pitch':'mute'};svg.setPointerCapture(e.pointerId);e.preventDefault();});
  svg.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.pointerId)return;const point=localPoint(e);if(drag.kind==='length')answer.values[drag.index]=clamp(drag.initial+(point.x-drag.start.x)/drag.unit,.35,2.5);else if(drag.kind==='pitch')answer.values[drag.index]=clamp(drag.initial-(point.y-drag.start.y)/165,0,1);else return;draw();});
  const finish=(e,cancelled=false)=>{if(!drag||e.pointerId!==drag.pointerId)return;const gesture=drag;drag=null;if(cancelled)answer.values[gesture.index]=gesture.initial;else if(gesture.kind==='mute')answer.muted[gesture.index]=!answer.muted[gesture.index];if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);draw();onChange();};
  svg.addEventListener('pointerup',e=>finish(e));svg.addEventListener('pointercancel',e=>finish(e,true));
  svg.addEventListener('keydown',e=>{const target=e.target.closest('[data-length],[data-letter]');if(!target)return;const index=Number(target.dataset.length??target.dataset.letter),length=target.hasAttribute('data-length');if(!length&&level.kind==='mora'&&['Enter',' '].includes(e.key)){answer.muted[index]=!answer.muted[index];}else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
   if(!length&&level.kind==='mora')return;const min=length?.35:0,max=length?2.5:1,step=length?.1:.05;answer.values[index]=e.key==='Home'?min:e.key==='End'?max:clamp(answer.values[index]+(['ArrowUp','ArrowRight'].includes(e.key)?step:-step),min,max);
  }else return;e.preventDefault();draw();svg.querySelector(`[${length?'data-length':'data-letter'}="${index}"]`)?.focus();onChange();});
 }
 return svg;
}
export async function mountInteractionLab(root,{library}={}){
 let disposed=false,audio=null,disposeAudio=null,disposePitch=null,current=null,answer=null,glyphs=null;const session={dispose(){disposed=true;disposePitch?.();disposeAudio?.();audio?.pause();}};
 const live=()=>!disposed&&root.isConnected;
 function heading(text){root.closest('main').navigationTitleSource=null;root.innerHTML=`<h1>${text}</h1>`;}
 function menu(){
  disposePitch?.();disposePitch=null;disposeAudio?.();audio?.pause();current=null;heading('Mode 3 · 実験');
  const list=document.createElement('div');list.className='lab-levels';
  for(const level of labLevels){const b=document.createElement('button');b.className='lab-level';b.innerHTML=`<span>${level.name}</span><strong>${level.word}</strong><span>↗</span>`;b.onclick=()=>void play(level);list.append(b);}
  for(const level of pitchLabLevels){const b=document.createElement('button');b.className='lab-level';b.dataset.pitchLab=level.id;b.innerHTML=`<span>${level.label}</span><strong>${level.word}</strong><small data-i18n-preserve>VOICEVOX:${level.voice}</small><span>↗</span>`;b.onclick=()=>void openPitch(level);list.append(b);}
  root.append(list);
 }
 async function openPitch(level){
  disposePitch?.();disposeAudio?.();audio?.pause();let cancelled=false,session=null;
  disposePitch=()=>{cancelled=true;session?.dispose();};
  const {mountPitchAudioLab}=await import('./pitchAudioLab.js');if(cancelled||!live())return;
  session=await mountPitchAudioLab(root,{library,configPath:level.configPath,onExit:menu,onSession:ready=>{session=ready;if(cancelled||!live())ready.dispose();}});
  if(cancelled||!live())session.dispose();
 }

 async function play(level){disposeAudio?.();audio?.pause();current=level;answer=initialLabAnswer(level);heading(level.name+'をかたちに');root.append(Object.assign(document.createElement('p'),{textContent:'読み込み中…'}));try{const data=await Promise.all(level.characters.map(text=>{const g=libraryGlyph(library,text);if(!g?.normal)throw Error('字形が見つかりません：'+text);return loadGlyph(assetUrl(g.normal)).then(trimGlyph);}));if(!live()||current!==level)return;glyphs=data;editor();}catch(error){if(!live())return;root.lastElementChild.textContent=error.message;const retry=document.createElement('button');retry.textContent='戻る';retry.onclick=menu;root.append(retry);}}
 function toolbar(){const row=document.createElement('div');row.className='lab-toolbar';const back=document.createElement('button');back.className='outline-button';back.textContent='実験を選び直す';back.onclick=menu;const replay=document.createElement('div');audio=new Audio(assetUrl(current.audio));disposeAudio=mountCompactAudio(replay,audio);row.append(back,replay);return row;}
 function editor(){heading(current.name+'をかたちに');root.append(toolbar());const instruction=document.createElement('p');instruction.className='lab-instruction';instruction.textContent=current.kind==='mora'?'下のブロックを左右にドラッグ。文字をタップすると発音を消せるよ。':'文字を上下にドラッグして、聞こえた音の高低を表そう。';root.append(instruction);const panel=document.createElement('section');panel.className='lab-edit-panel';panel.append(wordSurface(current,answer,glyphs,true));root.append(panel);const actions=document.createElement('div');actions.className='lab-actions';const reset=document.createElement('button');reset.className='outline-button';reset.textContent='最初に戻す';reset.onclick=()=>{answer=initialLabAnswer(current);disposeAudio?.();audio?.pause();editor();};const submit=document.createElement('button');submit.className='judge-button';submit.textContent='参考と見比べる';submit.onclick=result;actions.append(reset,submit);root.append(actions);}
 function result(){disposeAudio?.();audio?.pause();heading('参考と見比べよう');root.append(toolbar());const score=document.createElement('p');score.className='lab-similarity';score.textContent='参考との相似率 '+labSimilarity(current,answer)+'%';root.append(score);const comparisons=document.createElement('div');comparisons.className='lab-comparisons';for(const [title,data]of [['参考のかたち',{values:[...current.reference],muted:current.characters.map(()=>false)}],['あなたのかたち',answer]]){const card=document.createElement('section');card.className='lab-result-card';const h=document.createElement('h2');h.textContent=title;card.append(h,wordSurface(current,data,glyphs));comparisons.append(card);}root.append(comparisons);const note=document.createElement('p');note.className='lab-note';note.textContent='各文字の'+(current.kind==='mora'?'長さ':'上下の位置')+'が参考にどれだけ近いかを表しています。';root.append(note);const edit=document.createElement('button');edit.className='judge-button';edit.textContent='もう少し調整する';edit.onclick=()=>{disposeAudio?.();audio?.pause();editor();};root.append(edit);}
 root.classList.add('interaction-lab');menu();return session;
}
