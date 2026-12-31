import {measureSpeechLoudness,matchSpeechLoudness} from './audio/speechLoudness.js';
import {mountPitchBirdCompanion} from './pitchBirdCompanion.js';
import {connectReproductionOutput} from './audio/reproductionOutput.js';
import {pitchAudioIcon,pitchBirdIcon} from './pitchControls.js';
import {PITCH_LIMIT,PITCH_STEP,boundedPitch,snapPitchReference,rememberPitchChange} from './audio/pitchRange.js';
import {showPitchResultDialog} from './pitchResultDialog.js';
import {assetUrl} from './data/projectLibrary.js';
import {libraryGlyph} from './data/patternLibrary.js';
import {loadGlyph} from './glyph/loadGlyph.js';
import {decorateSticker} from './glyph/sticker.js';
import {comparePitch,validatePitchLevel} from './audio/pitchPrototype.js';
import {createBrowserMoraSpeech} from './audio/browserMoraSpeech.js';
import {loadSettings} from './data/profileStore.js';
import './pitchAudioLab.css';
const ns='http://www.w3.org/2000/svg';
const svgEl=(tag,attrs={})=>{const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(tag==='button')n.type='button';if(cls)n.className=cls;if(text)n.textContent=text;return n;};
export async function mountPitchAudioLab(root,{library,onExit,onSession,configPath='content/pitch-prototype-karikyuramu.json',configData=null,game=null}){
 let disposed=false,worker=null,context=null,referenceAudio=null,source=null,preview=null,speech=null,useBrowserSpeech=false,level=null,values=[],glyphs=[],drag=null,revision=0,rendered=-1,result=false;
 const compact=!game?.authoring,history=[];let selected=null,companion=null,referenceLoudness=null;
 let nextId=0;const jobs=new Map(),abort=new AbortController();let playing=null,renderJob=null,dismissResult=null;
 const closeResult=()=>{const close=dismissResult;dismissResult=null;close?.();};
 const stage=svgEl('svg',{viewBox:'0 0 1000 500',class:'pitch-audio-word','aria-label':'文字を上下にドラッグして音高を調整'});
 const state=el('p','pitch-audio-status','音声を準備中…');state.hidden=!!game;state.setAttribute('role','status');
 const playReference=el('button','outline-button','お手本の音声'),playPreview=el('button','outline-button','あなたが再現した音声');
 const actions=el('div','pitch-audio-actions'),playRow=el('div','pitch-audio-playback');playRow.append(playReference,playPreview);
 const presets=el('div','pitch-audio-presets');presets.hidden=true;
 const credit=el('p','pitch-audio-credit');credit.hidden=true;credit.setAttribute('data-i18n-preserve','');
 const voiceField=el('label','pitch-audio-voice'),voiceSelect=el('select'),voiceRefresh=el('button','outline-button','声を再確認');voiceField.hidden=true;voiceSelect.setAttribute('aria-label','読み上げの声');voiceField.append(el('span','','読み上げの声'),voiceSelect,voiceRefresh);
 const birdCompanion=el('div','pitch-bird-companion'),birdBubble=el('span','pitch-bird-bubble');birdBubble.hidden=true;
 const panel=el('section','pitch-audio-panel'),toolbar=el('div','pitch-edit-toolbar'),resetControl=el('button','pitch-reset-control','はじめの位置に戻す'),undoControl=el('button','pitch-undo-control');
 undoControl.setAttribute('aria-label','ひとつ前に戻す');undoControl.title='ひとつ前に戻す';const undoImage=el('img');undoImage.src=assetUrl('assets/ui/undo.png');undoImage.alt='';undoControl.append(undoImage);undoControl.disabled=true;toolbar.append(resetControl,undoControl);
 panel.append(toolbar);if(compact){playRow.hidden=true;playReference.className='pitch-target-speaker';playReference.setAttribute('aria-label','お手本の音声を再生');playReference.title='お手本の音声';pitchAudioIcon(playReference);panel.append(playReference);playPreview.className='pitch-bird-player';playPreview.setAttribute('aria-label','小鳥の声で再現した音声を聞く');playPreview.title='あなたが再現した音声';pitchBirdIcon(playPreview);}panel.append(stage);
 root.classList.add('pitch-audio-lab');root.classList.toggle('pitch-player-ui',compact);root.innerHTML='';
 if(!game?.authoring&&root.closest('main'))root.closest('main').navigationTitleSource=null;
 const heading=el('h1','','音高を再現してみよう'),note=el('p','pitch-audio-note','音声実験 · 仮の区切り／ブラウザー推定F0（Praat未確認）');
 note.hidden=!!game;root.append(heading,note,credit,playRow,presets,voiceField,panel,state,actions);
 resetControl.onclick=()=>{const before=[...values];values=values.map(()=>0);selected=null;changed(before);};undoControl.onclick=()=>{if(!history.length)return;values=history.pop();selected=null;changed();};
 const stop=({target=true}={})=>{if(target)game?.targetAudio?.pause();speech?.cancel();try{playing?.stop();}catch{}playing=null;if(target)playReference.classList.remove('is-playing');playPreview.classList.remove('is-playing');};
 const rpc=data=>new Promise((resolve,reject)=>{const id=++nextId,timer=setTimeout(()=>{jobs.delete(id);reject(Error('音声処理がタイムアウトしたよ。'));},20000);jobs.set(id,{resolve,reject,timer});worker.postMessage({...data,id});});
 const session={setValues(next){if(disposed||!level||!Array.isArray(next)||next.length!==values.length||next.some(v=>!Number.isFinite(v)||Math.abs(v)>PITCH_LIMIT))return false;const before=[...values];values=next.map(boundedPitch);changed(before);return true;},getValues(){return [...values];},dispose(){if(disposed)return;disposed=true;companion?.dispose();for(const event of ['play','pause','ended'])game?.targetAudio?.removeEventListener(event,syncTarget);closeResult();revision++;abort.abort();stop();speech?.dispose();speech=null;worker?.terminate();worker=null;for(const job of jobs.values()){clearTimeout(job.timer);job.reject(Error('DISPOSED'));}jobs.clear();context?.close().catch(()=>{});context=null;referenceAudio=null;referenceLoudness=null;source=null;preview=null;glyphs=[];stage.replaceChildren();root.classList.remove('pitch-audio-lab','pitch-player-ui');}};
 onSession?.(session);if(disposed)return session;
 function syncTarget(){if(game?.targetAudio)playReference.classList.toggle('is-playing',!game.targetAudio.paused&&!game.targetAudio.ended);if(game?.targetAudio&&!game.targetAudio.paused)playReference.classList.remove('audio-needs-tap');}for(const event of ['play','pause','ended'])game?.targetAudio?.addEventListener(event,syncTarget);
 const live=()=>!disposed&&root.isConnected;
 if(compact){birdCompanion.append(playPreview,birdBubble);companion=mountPitchBirdCompanion({button:playPreview,bubble:birdBubble,alive:live,canSpeak:()=>!result});}
 function updateButtons(){undoControl.disabled=!history.length||!level;resetControl.disabled=!level;playReference.disabled=!referenceAudio;playPreview.disabled=useBrowserSpeech?!level||!speech?.available:!preview||rendered!==revision;presets.querySelectorAll('button').forEach(b=>b.disabled=!level||!source);}
 function draw(){
  stage.replaceChildren();const unit=840/values.length,points=values.map((v,i)=>({x:80+unit*(i+.5),y:250-v*10}));
  const d=points.map((p,i)=>{if(!i)return `M ${p.x} ${p.y-30}`;const q=points[i-1],mid=(q.x+p.x)/2;return `C ${mid} ${q.y-30} ${mid} ${p.y-30} ${p.x} ${p.y-30}`;}).join(' ');
  points.forEach(p=>stage.append(svgEl('line',{x1:p.x,x2:p.x,y1:220-PITCH_LIMIT*10,y2:220+PITCH_LIMIT*10,class:'pitch-range-rail'})));
  stage.append(svgEl('path',{d,class:'pitch-audio-curve'}));
  points.forEach((p,i)=>{
   stage.append(svgEl('circle',{cx:p.x,cy:p.y-30,r:Math.min(64,unit*.25),fill:values[i]>=0?'#f9d51c':'#9ccbdc'}));
   const g=svgEl('g',{'data-pitch-mora':i,role:'slider',tabindex:result?-1:0,'aria-label':level.moras[i].label+'の音高','aria-valuemin':-PITCH_LIMIT,'aria-valuemax':PITCH_LIMIT,'aria-valuenow':values[i],'aria-valuetext':values[i]+' 半音','aria-orientation':'vertical'});
   g.append(svgEl('rect',{x:p.x-unit/2+5,y:p.y-115,width:unit-10,height:250,fill:'transparent'}));
   const data=glyphs[i],ink=data.inkViewBox||data.viewBox;const glyph=svgEl('svg',{x:p.x-Math.min(130,unit*.46),y:p.y-115,width:Math.min(260,unit*.92),height:230,viewBox:ink,overflow:'visible',preserveAspectRatio:'xMidYMid meet'});
   for(const shape of data.shapes)glyph.append(svgEl('path',{d:shape.d,...(shape.fillRule?{'fill-rule':shape.fillRule}:{})}));decorateSticker(glyph,i);g.append(glyph);
   if(selected===i){const label=svgEl('text',{x:p.x,y:p.y-138,'text-anchor':'middle',class:'pitch-active-value','data-pitch-label':i});label.textContent=(values[i]>0?'+':'')+values[i].toFixed(1);stage.append(label);}
   stage.append(g);
  });
 }
 async function renderPreview(){
  if(renderJob||!worker||!level||disposed)return renderJob;
  if(useBrowserSpeech){state.textContent=speech?.available?'文字を上下にドラッグ。音声を聴き比べてみよう。':'日本語の読み上げ音声が見つからないよ。端末の音声設定を確認してね。';updateButtons();return;}
  if(!source){state.textContent='中性の朗読音声を準備中。今は文字の調整を試せるよ。';updateButtons();return;}
  if(rendered===revision){updateButtons();return;}
  const job=(async()=>{try{while(live()&&rendered!==revision){const version=revision,snapshot=[...values],start=performance.now();state.textContent='音声を作り直しているよ…';updateButtons();const data=await rpc({type:'render',values:snapshot});if(!live())return;if(version!==revision)continue;
    preview=context.createBuffer(1,data.samples.length,context.sampleRate);const matched=matchSpeechLoudness(data.samples,context.sampleRate,referenceLoudness||{rms:0});preview.copyToChannel(matched.samples,0);state.dataset.loudnessDifferenceDb=matched.differenceDb===null?'unmatched':matched.differenceDb.toFixed(3);state.dataset.reproductionGain=matched.gain.toFixed(3);rendered=version;state.dataset.renderMs=(performance.now()-start).toFixed(1);state.dataset.audioSeconds=preview.duration.toFixed(6);
   }if(live()){state.textContent=result?'曲線の相似度を示す実験用の指標だよ。':'文字を上下にドラッグ。音声を聴き比べてみよう。';updateButtons();}}
   catch(error){if(live()){state.hidden=false;state.textContent='音声の処理に失敗したよ。もう一度試してね。';retry.hidden=false;}}
  })();renderJob=job;try{await job;}finally{if(renderJob===job)renderJob=null;}
 }
 const changed=before=>{if(before)rememberPitchChange(history,before,values);stop({target:false});revision++;game?.onChange?.([...values]);draw();updateButtons();void renderPreview();};
 const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(stage.getScreenCTM().inverse());
 stage.addEventListener('pointerdown',e=>{const target=e.target.closest('[data-pitch-mora]');if(result||!target||e.button!==0)return;const i=+target.dataset.pitchMora;selected=i;drag={id:e.pointerId,i,y:point(e).y,start:values[i],before:[...values]};draw();stage.setPointerCapture(e.pointerId);stop({target:false});e.preventDefault();});
 stage.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;values[drag.i]=boundedPitch(drag.start-(point(e).y-drag.y)/10);draw();});
 const finish=(e,cancel=false)=>{if(!drag||drag.id!==e.pointerId)return;const before=drag.before;if(cancel)values[drag.i]=drag.start;drag=null;if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);changed(before);};
 stage.addEventListener('pointerup',e=>finish(e));stage.addEventListener('pointercancel',e=>finish(e,true));
 stage.addEventListener('keydown',e=>{const g=e.target.closest('[data-pitch-mora]');if(result||!g||!['ArrowUp','ArrowDown','Home'].includes(e.key))return;e.preventDefault();const i=+g.dataset.pitchMora,before=[...values];selected=i;values[i]=e.key==='Home'?0:boundedPitch(values[i]+(e.key==='ArrowUp'?PITCH_STEP:-PITCH_STEP));changed(before);stage.querySelector(`[data-pitch-mora="${i}"]`)?.focus();});
 async function play(buffer,button){if(!buffer)return;stop();try{await context.resume();if(!live())return;const node=context.createBufferSource();node.buffer=buffer;let output;if(button===playPreview)output=connectReproductionOutput(context,node,loadSettings().reproductionVolume*loadSettings().recordingVolume);else{const gain=context.createGain();gain.gain.value=loadSettings().recordingVolume;node.connect(gain);gain.connect(context.destination);output={disconnect:()=>gain.disconnect()};}playing=node;button.classList.add('is-playing');node.onended=()=>{node.disconnect();output.disconnect();if(playing===node){playing=null;button.classList.remove('is-playing');}};node.start();}catch{state.textContent='再生できなかったよ。もう一度押してみてね。';}}
 playReference.onclick=()=>{if(game?.targetAudio){stop();game.targetAudio.currentTime=0;game.playTarget();}else void play(referenceAudio,playReference);};playPreview.onclick=()=>{if(useBrowserSpeech){stop();speech?.play(level.moras,[...values]);}else void play(preview,playPreview);};
 const retry=el('button','outline-button','音声をもう一度作る');retry.hidden=true;retry.onclick=()=>{retry.hidden=true;void renderPreview();};
 function editor(){
  closeResult();result=false;presets.hidden=!presets.children.length;heading.textContent=game?'聞こえた音声のアクセントに調整しよう':'音高を再現してみよう';actions.replaceChildren();
  const submit=el('button','judge-button pitch-judge','これで判定する');
  submit.onclick=()=>{if(drag||result)return;stop();result=true;presets.hidden=true;const score=comparePitch(values,level.relative,level.scoring);
   game?.onSubmit?.({values:[...values],reference:[...level.relative],score,scoring:structuredClone(level.scoring||{})});draw();
   dismissResult=showPitchResultDialog({owner:root,score,values:[...values],reference:[...level.relative],moras:level.moras,nextLabel:game?.nextLabel,onEdit:()=>{stop();editor();draw();updateButtons();void renderPreview();},onNext:()=>{session.dispose();onExit();},onReference:()=>playReference.onclick(),onPreview:()=>{context.resume().catch(()=>{});if(useBrowserSpeech)playPreview.onclick();else void renderPreview().then(()=>{if(live())void play(preview,playPreview);});}});
  };if(compact)actions.append(birdCompanion,submit,retry);else actions.append(retry);state.textContent='文字を上下にドラッグ。音声を聴き比べてみよう。';
 }

 updateButtons();
 try{
  const base=import.meta.env.BASE_URL;
  let config;if(configData)config=structuredClone(configData);else{const response=await fetch(base+configPath,{signal:abort.signal});if(!response.ok)throw Error('音高データを読み込めないよ。');config=await response.json();}if(!live())return session;
  if(config.credit&&!game){credit.hidden=false;credit.removeAttribute('data-i18n-preserve');const name=el('span','',config.credit);name.setAttribute('data-i18n-preserve','');const label={male:'男性の録音',female:'女性の録音'}[config.targetGender];if(label)credit.append(el('span','',label),document.createTextNode(' → '));credit.append(name);}
  if(config.presets?.length){presets.hidden=false;for(const preset of config.presets){if(preset.values.length!==config.moras.length||preset.values.some(v=>!Number.isFinite(v)||Math.abs(v)>PITCH_LIMIT))throw Error('試聴データを確認してね。');const button=el('button','outline-button',preset.label);button.disabled=true;button.onclick=async()=>{context?.resume().catch(()=>{});const before=[...values];values=preset.values.map(boundedPitch);changed(before);const version=revision;await renderPreview();if(live()&&revision===version&&rendered===version)void play(preview,playPreview);};presets.append(button);}}
  useBrowserSpeech=config.playbackMethod==='browser-speech-mora';
  if(useBrowserSpeech){
   voiceField.hidden=false;
   speech=createBrowserMoraSpeech({onVoices:(voices,selected)=>{voiceSelect.replaceChildren();for(const voice of voices){const option=el('option','',voice.name+(voice.local?'（端末）':'（オンライン）'));option.value=voice.id;voiceSelect.append(option);}if(!voices.length)voiceSelect.append(el('option','','日本語の声が見つからないよ'));voiceSelect.value=selected;voiceSelect.disabled=!voices.length;updateButtons();},onState:playing=>playPreview.classList.toggle('is-playing',playing),onMora:index=>stage.querySelectorAll('[data-pitch-mora]').forEach(g=>g.classList.toggle('is-speaking',+g.dataset.pitchMora===index)),onError:message=>{if(live())state.textContent=message;}});
   voiceSelect.onchange=()=>{stop();speech.setVoice(voiceSelect.value);};voiceRefresh.onclick=e=>{e.preventDefault();speech.refresh();void renderPreview();};
  }
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;if(!AudioContextClass)throw Error('このブラウザーは音声実験に対応していないよ。');context=new AudioContextClass({sampleRate:24000});
  const audioResponse=await fetch(game?.targetUrl||base+config.audioPath,{signal:abort.signal});if(!audioResponse.ok)throw Error('録音を読み込めないよ。');const decodedReference=await context.decodeAudioData(await audioResponse.arrayBuffer());if(!live())return session;referenceAudio=decodedReference;referenceLoudness=measureSpeechLoudness(Array.from({length:referenceAudio.numberOfChannels},(_,i)=>referenceAudio.getChannelData(i)),referenceAudio.sampleRate);
  if(config.targetTimingMethod==='equal-duration-placeholder')config.moras=config.moras.map((m,i)=>({...m,start:referenceAudio.duration*i/config.moras.length,end:referenceAudio.duration*(i+1)/config.moras.length,f0Hz:null}));
  validatePitchLevel(config,referenceAudio.duration);
  let sourceConfig=null;
  if(config.sourceAudioPath){
   if(config.sourceTimingPath){const r=await fetch(base+config.sourceTimingPath,{signal:abort.signal});if(!r.ok)throw Error('朗読音声の時間データを読み込めないよ。');sourceConfig=await r.json();config.sourceMoras=sourceConfig.moras;}
   if(!config.sourceMoras||config.sourceMoras.length!==config.moras.length||config.sourceMoras.some((m,i)=>m.label!==config.moras[i].label))throw Error('朗読音声のモーラ区切りを確認してね。');
   const response=await fetch(base+config.sourceAudioPath,{signal:abort.signal});if(!response.ok)throw Error('朗読音声を読み込めないよ。');const decodedSource=await context.decodeAudioData(await response.arrayBuffer());if(!live())return session;source=decodedSource;
   sourceConfig=sourceConfig||{...config,audioPath:config.sourceAudioPath,moras:config.sourceMoras,analysisStatus:'browser-estimate-unverified',pitchFrames:undefined,unreliableIntervals:config.sourceUnreliableIntervals||[]};validatePitchLevel(sourceConfig,source.duration);
  }
  const data=await Promise.all(config.moras.map(async m=>{const entry=libraryGlyph(library,m.label);if(!entry?.normal)throw Error('字形が見つからないよ。');const data=await loadGlyph(assetUrl(entry.normal));const measure=svgEl('svg',{viewBox:data.viewBox});measure.style.cssText='position:fixed;left:-10000px;visibility:hidden';data.shapes.forEach(s=>measure.append(svgEl('path',{d:s.d})));document.body.append(measure);try{const b=measure.getBBox();data.inkViewBox=[b.x-12,b.y-12,b.width+24,b.height+24].join(' ');}finally{measure.remove();}return data;}));if(!live())return session;glyphs=data;
  worker=new Worker(new URL('./audio/pitchPrototype.worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{const job=jobs.get(data.id);if(!job)return;clearTimeout(job.timer);jobs.delete(data.id);data.type==='error'?job.reject(Error(data.message)):job.resolve(data);};worker.onerror=()=>{for(const job of jobs.values()){clearTimeout(job.timer);job.reject(Error('WORKER_FAILED'));}jobs.clear();};
  const mono=buffer=>{const out=new Float32Array(buffer.length);for(let c=0;c<buffer.numberOfChannels;c++){const channel=buffer.getChannelData(c);for(let i=0;i<out.length;i++)out[i]+=channel[i]/buffer.numberOfChannels;}return out;};
  const ready=await rpc({type:'init',samples:source?mono(source):null,referenceSamples:mono(referenceAudio),sampleRate:context.sampleRate,level:config,sourceLevel:sourceConfig});if(!live())return session;level=ready.level;if(config.referenceSemitones){level.relative=[...config.referenceSemitones];level.baseHz||=200;}if(config.analysisStatus==='praat-reviewed')note.textContent='音声実験 · Praat確認済みデータ';if(useBrowserSpeech)note.textContent='ブラウザー朗読（分拍）／音高は目安・参考F0は仮の推定値';else if(config.playbackMethod==='psola-static')note.textContent='単語音声・PSOLA／参考F0は仮の推定値';
  level.relative=snapPitchReference(level.relative);
  if(!level.baseHz||level.relative.filter(Number.isFinite).length<2)throw Error('音高を十分に取得できなかったよ。Praatデータを確認してね。');
  values=game?.initialValues?.length===config.moras.length?game.initialValues.map(boundedPitch):config.moras.map(()=>0);if(game){note.hidden=true;credit.hidden=true;state.hidden=true;presets.replaceChildren();const number=el('p','game-level-number',game.number||'');heading.before(number);}editor();draw();await renderPreview();game?.onReady?.();
 }catch(error){if(live()){state.hidden=false;state.textContent=error.message;const back=el('button','outline-button','実験を選び直す');back.onclick=()=>{session.dispose();onExit();};actions.replaceChildren(back);}}
 return session;
}
