import {pitchAudioIcon} from './pitchControls.js';
import {pitchComparisonGeometry} from './audio/pitchRange.js';
const ns='http://www.w3.org/2000/svg';
const svg=(tag,attrs={})=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(tag==='button')e.type='button';if(cls)e.className=cls;if(text)e.textContent=text;return e;};
export function showPitchResultDialog({owner,score,values,reference,moras,nextLabel,onEdit,onNext,onReference,onPreview}){
 const dialog=el('dialog','pitch-result-dialog'),title=el('h2','','音高の再現度');title.id='pitch-result-title-'+crypto.randomUUID();dialog.setAttribute('aria-labelledby',title.id);
 const percent=el('strong','pitch-result-score',score===null?'—':score+'%');
 const legend=el('div','pitch-result-legend');legend.append(el('span','target','参考の音高'),el('span','player','あなたの音高'));
 const chart=svg('svg',{viewBox:'0 0 800 280',preserveAspectRatio:'none',role:'img','aria-label':'参考とあなたの音高曲線の比較',class:'pitch-result-chart'}),data=pitchComparisonGeometry(values,reference);
 for(const y of [50,130,210])chart.append(svg('path',{d:'M 40 '+y+' H 680',class:'pitch-result-guide'}));
 chart.append(svg('path',{d:data.targetPath,class:'pitch-result-target'}),svg('path',{d:data.playerPath,class:'pitch-result-player'}));
 for(const[points,cls]of [[data.target,'pitch-result-target-node'],[data.player,'pitch-result-player-node']])for(const p of points)if(p)chart.append(svg('circle',{cx:p.x,cy:p.y,r:7,class:cls}));
 moras.forEach((m,i)=>{const label=svg('text',{x:values.length===1?360:60+600*i/(values.length-1),y:262,'text-anchor':'middle'});label.textContent=m.label;chart.append(label);});
 const chartWrap=el('div','pitch-result-chart-wrap');chartWrap.append(chart);
 const targetAnchor=data.target.filter(Boolean).at(-1),playerAnchor=data.player.filter(Boolean).at(-1);
 let targetY=Math.max(50,Math.min(205,targetAnchor?.y??80)),playerY=Math.max(50,Math.min(205,playerAnchor?.y??170));
 if(Math.abs(targetY-playerY)<84){const middle=Math.max(92,Math.min(163,(targetY+playerY)/2));const order=targetY<=playerY?-1:1;targetY=middle+order*42;playerY=middle-order*42;}
 for(const [label,action,kind,y,point]of [['お手本の音声を再生',onReference,'target',targetY,targetAnchor],['再現した音声を再生',onPreview,'player',playerY,playerAnchor]]){
  if(point)chart.append(svg('path',{d:'M '+point.x+' '+point.y+' L 750 '+y,class:'pitch-result-audio-link '+kind}));
  const b=el('button','pitch-result-curve-audio '+kind);b.setAttribute('aria-label',label);b.title=label;b.style.top=(100*y/280)+'%';pitchAudioIcon(b);b.onclick=action;chartWrap.append(b);
 }
 const actions=el('div','pitch-result-actions'),edit=el('button','outline-button','もう一度調整する'),next=el('button','judge-button',nextLabel||'次へ');edit.onclick=onEdit;next.onclick=onNext;actions.append(edit,next);
 dialog.append(title,percent,legend,chartWrap,actions);dialog.addEventListener('cancel',e=>{e.preventDefault();onEdit();});owner.append(dialog);dialog.showModal();edit.focus();
 return ()=>{if(dialog.open)dialog.close();dialog.remove();};
}
