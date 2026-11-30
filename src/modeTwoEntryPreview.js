import {assetUrl} from './data/projectLibrary.js';
import {libraryGlyph} from './data/patternLibrary.js';
import {beatMarkerPath} from './glyph/beatMarker.js';
const ns='http://www.w3.org/2000/svg';
const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
// One illustrative edit, independent of all game answers and participant data.
export async function mountModeTwoEntryPreview(host,{library,glyphs,loadGlyph,createMorph,setMorphIntensity,decorateSticker,syncSticker}){
 const to=glyphs[1],pa=libraryGlyph(library,'ぱ');
 const [toCustom,paNormal,paCustom]=await Promise.all([loadGlyph(assetUrl(to.glyph.patterns.find(p=>p.id==='pattern-souki-to').svg)),loadGlyph(assetUrl(pa.normal)),loadGlyph(assetUrl(pa.patterns.find(p=>p.id==='pattern-souki-pa').svg))]);
 if(!host.isConnected)return;
 const make=(data,index)=>{const svg=document.createElementNS(ns,'svg'),[x,y,w,h]=data.viewBox.split(/[ ,]+/).map(Number);svg.setAttribute('viewBox',[x-32,y-32,w+64,h+64].join(' '));for(const shape of data.shapes){const path=document.createElementNS(ns,'path');path.setAttribute('d',shape.d);if(shape.fillRule)path.setAttribute('fill-rule',shape.fillRule);svg.append(path);}decorateSticker(svg,index);return svg;};
 const prompt=node('span','entry-preview-prompt','これ、どう聞こえる？'),word=node('span','entry-word entry-editor-word'),tools=node('span','entry-editor-tools');
 for(const text of ['アクセント','母音・子音','モーラ'])tools.append(node('span','entry-editor-tool',text));
 const audio=node('span','entry-editor-audio');const audioIcon=document.createElement('img');audioIcon.src=assetUrl('assets/ui/audio-play.png');audioIcon.alt='';audio.append(audioIcon);word.append(audio);
 const cells=glyphs.map(({normal},i)=>{const cell=node('span','entry-kana'),background=node('span','entry-accent-node');cell.dataset.previewKana=['こ','と','ば'][i];background.style.maskImage='url("'+assetUrl('assets/accent/background-1.svg')+'")';background.style.background=i===1?'#f5c400':'#80bedb';background.style.setProperty('--entry-pitch',i===1?'35%':'65%');cell.append(background,make(normal,i));return cell;});
 const inserted=node('span','entry-kana entry-inserted-beat');inserted.dataset.previewKana='ッ';const beat=document.createElementNS(ns,'svg');beat.setAttribute('viewBox','0 0 100 100');beat.append(beatMarkerPath('ッ',{x:50,y:50,fontSize:57}));decorateSticker(beat,1);const beatBackground=node('span','entry-accent-node');beatBackground.style.maskImage='url("'+assetUrl('assets/accent/background-1.svg')+'")';beatBackground.style.background='#f5c400';beatBackground.style.setProperty('--entry-pitch','35%');inserted.append(beatBackground,beat);
 const line=document.createElementNS(ns,'svg');line.classList.add('entry-accent-line');line.setAttribute('viewBox','0 0 300 100');line.setAttribute('preserveAspectRatio','none');
 const gradientId='entry-tone-'+crypto.randomUUID(),defs=document.createElementNS(ns,'defs'),gradient=document.createElementNS(ns,'linearGradient');gradient.id=gradientId;gradient.setAttribute('x1','0%');gradient.setAttribute('x2','100%');for(const [offset,color]of [['0%','#80bedb'],['40%','var(--entry-focus-color,#f5c400)'],['60%','var(--entry-focus-color,#f5c400)'],['100%','#80bedb']]){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);gradient.append(stop);}defs.append(gradient);const path=document.createElementNS(ns,'path');path.setAttribute('stroke','url(#'+gradientId+')');path.setAttribute('d','M50 65 L150 35 L250 65');line.append(defs,path);
 word.append(line,cells[0],cells[1],inserted,cells[2]);host.replaceChildren(prompt,word,tools);host.classList.add('entry-editor-preview');
 const toSvg=cells[1].querySelector('svg'),baSvg=cells[2].querySelector('svg'),paSvg=make(paNormal,2);
 const toPaths=[...toSvg.querySelectorAll(':scope>path')],paPaths=[...paSvg.querySelectorAll(':scope>path')],toMorph=createMorph(to.normal.shapes.map(p=>p.d),toCustom.shapes.map(p=>p.d)),paMorph=createMorph(paNormal.shapes.map(p=>p.d),paCustom.shapes.map(p=>p.d));
 const focus=cells[1].querySelector('.entry-accent-node');let frame,observer,lastInserted=false,lastPa=false;const start=performance.now(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const draw=time=>{
  if(!host.isConnected){observer?.disconnect();return;}
  if(!document.hidden||reduced){
   const phase=(time-start)%7600,t=reduced?1:phase<1000?0:phase<2800?(phase-1000)/1800:phase<5700?1:1-(phase-5700)/1900,eased=t*t*(3-2*t),hasBeat=t>.16,hasPa=t>.5,emphasis=t>.12;
   host.classList.toggle('entry-has-inserted-beat',hasBeat);host.style.setProperty('--entry-focus-color',emphasis?'#d13419':'#f5c400');
   focus.style.maskImage='url("'+assetUrl('assets/accent/background-'+(emphasis?3:1)+'.svg')+'")';focus.style.background=emphasis?'#d13419':'#f5c400';cells[1].classList.toggle('entry-preview-emphasis',emphasis);
   if(hasBeat!==lastInserted){line.setAttribute('viewBox','0 0 '+(hasBeat?400:300)+' 100');path.setAttribute('d',hasBeat?'M50 65 L150 35 L250 35 L350 65':'M50 65 L150 35 L250 65');lastInserted=hasBeat;}
   if(hasPa!==lastPa){cells[2].replaceChild(hasPa?paSvg:baSvg,hasPa?baSvg:paSvg);lastPa=hasPa;}
   cells[1].style.transform='scale('+(1+eased*.12)+') rotate('+(-7*eased)+'deg)';cells[2].style.transform='scale('+(1+eased*.12)+') rotate('+(8*eased)+'deg)';
   setMorphIntensity(toPaths,toMorph,eased);syncSticker(toSvg);setMorphIntensity(paPaths,paMorph,eased);syncSticker(paSvg);
  }
  if(!reduced)frame=requestAnimationFrame(draw);
 };
 draw(performance.now());if(!reduced){observer=new MutationObserver(()=>{if(!host.isConnected){cancelAnimationFrame(frame);observer.disconnect();}});observer.observe(host.parentElement,{childList:true,subtree:true});}
}
