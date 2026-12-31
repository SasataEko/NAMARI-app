import {PITCH_LIMIT,PITCH_STEP,snapPitchReference} from './audio/pitchRange.js';
import {mountPitchAudioLab} from './pitchAudioLab.js';
import {mergePitchConfig,pitchScoringDefaults} from './data/modeOnePitch.js';
import {assetUrl} from './data/projectLibrary.js';
const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
export function mountPitchAnswerEditor(root,{library,draft,onChange=()=>{}}){
 let disposed=false,lab=null;const abort=new AbortController(),answer=draft.pitchReproduction;let currentValues=snapPitchReference(answer.referenceSemitones).map(v=>v??0);
 root.classList.add('pitch-answer-editor');
 const heading=el('div');heading.className='pitch-answer-heading';const title=el('b','参考音高を設定'),status=el('span',answer.answerStatus==='reviewed'?'保存済みの参考曲線':'未確認の参考曲線');status.setAttribute('role','status');heading.append(title,status);
 const instruction=el('p','文字を上下に動かして参考音高を設定。下の数値でも微調整できるよ。');instruction.className='pitch-answer-instruction';
 const host=el('div'),fields=el('div'),options=el('details');fields.className='pitch-answer-values';fields.style.setProperty('--mora-count',draft.reading.length);options.className='pitch-answer-options pitch-answer-advanced';options.append(el('summary','詳細設定'));
 root.append(heading,instruction,host,fields,options);
 const excluded=new Set(answer.referenceSemitones.flatMap((v,i)=>v===null?[i]:[])),inputs=[];
 function sync(){inputs.forEach((input,i)=>{input.value=String(currentValues[i]);input.disabled=!lab||excluded.has(i);});}
 function changed(values){currentValues=[...values];answer.referenceSemitones=values.map((v,i)=>excluded.has(i)?null:v);answer.answerStatus='draft';answer.referenceOrigin='researcher-authored';status.textContent='未保存の変更あり';sync();onChange();}
 draft.reading.forEach((text,i)=>{const cell=el('div'),label=el('label'),input=el('input');const kana=el('span',text);kana.setAttribute('data-i18n-preserve','');label.append(kana);input.type='number';input.min=String(-PITCH_LIMIT);input.max=String(PITCH_LIMIT);input.step=String(PITCH_STEP);input.value=String(currentValues[i]);input.disabled=true;input.setAttribute('aria-label',(i+1)+'拍目「'+text+'」の参考音高（半音）');
 input.onchange=()=>{const value=Number(input.value);if(!input.value.trim()||!Number.isFinite(value)||value< -PITCH_LIMIT||value>PITCH_LIMIT){sync();return;}const next=[...currentValues];next[i]=value;if(!lab?.setValues(next))sync();};label.append(input);inputs.push(input);
 const includeLabel=el('label','比較する'),include=el('input');include.type='checkbox';include.checked=!excluded.has(i);include.setAttribute('aria-label',(i+1)+'拍目「'+text+'」を比較する');include.onchange=()=>{include.checked?excluded.delete(i):excluded.add(i);changed(currentValues);};includeLabel.prepend(include);cell.append(label,includeLabel);fields.append(cell);});
 const tolerance=el('label','比較の許容幅（半音）'),input=el('input');input.type='number';input.min='0';input.max='12';input.step=String(PITCH_STEP);input.value=answer.scoring?.toleranceSemitones??pitchScoringDefaults.toleranceSemitones;input.oninput=()=>{answer.scoring={...pitchScoringDefaults,...answer.scoring,toleranceSemitones:Number(input.value)};changed(currentValues);};tolerance.append(input);options.append(tolerance);
 const source=el('label','再現底音の設定 JSON'),path=el('input');path.value=answer.configPath;path.onchange=()=>{answer.configPath=path.value.trim();changed(currentValues);};source.append(path);options.append(source);
 (async()=>{try{const r=await fetch(import.meta.env.BASE_URL+answer.configPath,{signal:abort.signal});if(!r.ok)throw Error('底音の設定ファイルを読み込めません。');const config=mergePitchConfig(await r.json(),draft);if(disposed)return;await mountPitchAudioLab(host,{library,configData:config,onSession:s=>{lab=s;if(disposed)s.dispose();},onExit:()=>{},game:{authoring:true,targetUrl:assetUrl(draft.audio),initialValues:currentValues,onChange:changed,onReady:sync}});}catch(e){if(!disposed)host.textContent=e.message;}})();
 return ()=>{disposed=true;abort.abort();lab?.dispose();root.classList.remove('pitch-answer-editor');};
}
