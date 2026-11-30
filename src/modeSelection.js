import {mountModeTwoEntryPreview} from './modeTwoEntryPreview.js';
import {readLibrary,assetUrl} from './data/projectLibrary.js';
import {libraryGlyph} from './data/patternLibrary.js';
import {previewKana,modePreviewPlan} from './data/modePreviewPlan.js';
import './entryFlow.css';
export function modeSelectionCards(){
 return '<section class="mode-entry-grid"><button class="mode-entry-card mode-entry-one" data-enter-mode="mode1"><span class="mode-entry-top"><b>MODE 1</b><span class="mode-entry-recommend">おすすめ</span></span><span class="mode-entry-preview" data-mode-preview="mode1" aria-hidden="true"></span><span class="mode-entry-title-line"><span class="mode-entry-title">聞いて、見つける</span><span class="mode-entry-answer-tag">正解あり</span></span><span class="mode-entry-copy">音声を聞き、変形する字形を通じて訛った発音を見つけよう！初心者にはこちらがおすすめ！</span><span class="mode-entry-go" aria-hidden="true">↗</span></button><button class="mode-entry-card mode-entry-two" data-enter-mode="mode2"><span class="mode-entry-top"><b>MODE 2</b></span><span class="mode-entry-preview" data-mode-preview="mode2" aria-hidden="true"></span><span class="mode-entry-title-line"><span class="mode-entry-title">聞いて、かたちにする</span><span class="mode-entry-answer-tag">正解なし</span></span><span class="mode-entry-copy">音声を聞き、自分が感じた発音の印象を変形する字形で表現しよう！ほかの人の聞こえ方と比べられるよ！</span><span class="mode-entry-go" aria-hidden="true">↗</span></button></section>';
}
export async function mountModePreviews(root){
 const hosts=[...root.querySelectorAll('[data-mode-preview]')];
 try{
  const [library,{loadGlyph},{createMorph,setMorphIntensity},{decorateSticker,syncSticker}]=await Promise.all([readLibrary(),import('./glyph/loadGlyph.js'),import('./glyph/morph.js'),import('./glyph/sticker.js')]);
  // Normal letters are shared by both cards; request only the three example variants.
  const glyphs=await Promise.all(previewKana.map(async kana=>{
   const glyph=libraryGlyph(library,kana);if(!glyph?.normal)throw Error('missing preview glyph');
   return {glyph,normal:await loadGlyph(assetUrl(glyph.normal))};
  }));
  await Promise.all(hosts.map(async host=>{
   if(!host.isConnected)return;
   const mode=host.dataset.modePreview;if(mode==='mode2'){await mountModeTwoEntryPreview(host,{library,glyphs,loadGlyph,createMorph,setMorphIntensity,decorateSticker,syncSticker});return;}const plan=modePreviewPlan[mode],animations=[];
   const make=(data,index)=>{
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),[x,y,w,h]=data.viewBox.split(/[ ,]+/).map(Number);
    svg.setAttribute('viewBox',[x-32,y-32,w+64,h+64].join(' '));svg.setAttribute('aria-hidden','true');svg.dataset.i18nPreserve='';
    for(const shape of data.shapes){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',shape.d);for(const key of ['fillRule','clipRule'])if(shape[key])path.setAttribute(key==='fillRule'?'fill-rule':'clip-rule',shape[key]);svg.append(path);}
    decorateSticker(svg,index);return svg;
   };
   const rows=await Promise.all(plan.map(async(row,rowIndex)=>{
    const word=document.createElement('span');word.className='entry-word entry-word-'+rowIndex;
    if(row.pitch){const line=document.createElementNS('http://www.w3.org/2000/svg','svg');line.classList.add('entry-accent-line');line.setAttribute('viewBox','0 0 300 100');line.setAttribute('preserveAspectRatio','none');const path=document.createElementNS(line.namespaceURI,'path');path.setAttribute('d',row.pitch.map((high,i)=>(i?'L':'M')+(50+i*100)+' '+(high?28:70)).join(' '));line.append(path);word.append(line);}
    const letters=await Promise.all(glyphs.map(async({glyph,normal},i)=>{
     const cell=document.createElement('span');cell.className='entry-kana';cell.dataset.previewKana=previewKana[i];
     if(row.pitch){const blob=document.createElement('span');blob.className='entry-accent-node';blob.style.setProperty('--entry-pitch',row.pitch[i]?'28%':'70%');blob.style.background=row.pitch[i]?'#f5c400':'#80bedb';blob.style.maskImage='url("'+assetUrl('assets/accent/background-1.svg')+'")';cell.append(blob);}
     const svg=make(normal,i);cell.append(svg);
     if(row.selected===i){cell.classList.add('entry-kana-selected');const cursor=document.createElementNS(svg.namespaceURI,'svg');cursor.classList.add('entry-preview-cursor');cursor.setAttribute('viewBox','0 0 40 48');cursor.innerHTML='<path d="M5 3L33 25L20 27L27 41L20 45L13 31L5 40Z" fill="white" stroke="#080887" stroke-width="2.5" stroke-linejoin="round"/>';cell.append(cursor);}
     const pattern=glyph.patterns.find(p=>p.id===row.patterns[i]);if(!pattern)return cell;
     try{const custom=await loadGlyph(assetUrl(pattern.svg));if(!host.isConnected)return cell;
      if(pattern.renderMode==='symbol-switch'){
       const changed=make(custom,i);animations.push({cell,svg,changed,switching:true,rowIndex,amount:null});
      }else animations.push({cell,svg,paths:[...svg.querySelectorAll(':scope>path')],morph:createMorph(normal.shapes.map(p=>p.d),custom.shapes.map(p=>p.d)),rowIndex});
     }catch{}return cell;
    }));
    word.append(...letters);return word;
   }));
   if(!host.isConnected)return;
   host.replaceChildren();if(mode==='mode1'){const prompt=document.createElement('span');prompt.className='entry-preview-prompt';prompt.textContent='どこに特徴があるかな？';const audio=document.createElement('span');audio.className='entry-preview-audio';const icon=document.createElement('img');icon.src=assetUrl('assets/ui/audio-play.png');icon.alt='';audio.append(icon);host.append(prompt,...rows,audio);}else host.append(...rows);
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let frame,observer;const origin=performance.now();
   const draw=time=>{
    if(!host.isConnected){observer?.disconnect();return;}
    if(!document.hidden||reduced)for(const item of animations){
     const phase=((time-origin+item.rowIndex*900)%5600+5600)%5600,t=reduced?1:phase<1000?0:phase<2300?(phase-1000)/1300:phase<4200?1:1-(phase-4200)/1400;
     item.cell.classList.toggle('entry-kana-expanded',t>.2);
     if(item.switching){const changed=t>.5;if(item.amount!==changed){item.cell.replaceChild(changed?item.changed:item.svg,changed?item.svg:item.changed);item.amount=changed;}}
     else{setMorphIntensity(item.paths,item.morph,t*t*(3-2*t));syncSticker(item.svg);}
    }
    if(!reduced)frame=requestAnimationFrame(draw);
   };
   // Establish symbol-switch initial state without inserting two symbols at once.
   animations.filter(a=>a.switching).forEach(a=>a.amount=false);
   draw(performance.now());if(!reduced){observer=new MutationObserver(()=>{if(!host.isConnected){cancelAnimationFrame(frame);observer.disconnect();}});observer.observe(root,{childList:true,subtree:true});}
  }));
 }catch{hosts.filter(h=>h.isConnected&&!h.children.length).forEach(h=>h.textContent='こ と ば');}
}
