// Explicitly requested browser TTS prototype. pitch is an engine control, NOT calibrated Hz.
export const browserPitchControl=v=>2**(Math.max(-12,Math.min(12,Number.isFinite(v)?v:0))/12);
export function createBrowserMoraSpeech({synth=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,onVoices=()=>{},onState=()=>{},onMora=()=>{},onError=()=>{}}={}){
 let disposed=false,voices=[],selected='',epoch=0,pending=[],timer=null;
 const supported=!!synth&&typeof Utterance==='function';
 function refresh(){if(disposed)return;voices=supported?synth.getVoices().filter(v=>/^ja(?:[-_]|$)/i.test(v.lang)).sort((a,b)=>Number(b.localService)-Number(a.localService)):[];if(!voices.some(v=>v.voiceURI===selected))selected=voices[0]?.voiceURI||'';onVoices(voices.map(v=>({id:v.voiceURI,name:v.name,local:!!v.localService})),selected);}
 function cancel(){epoch++;clearTimeout(timer);timer=null;if(pending.length&&supported)synth.cancel();pending=[];onMora(-1);onState(false);}
 function play(moras,values){
  if(disposed)return false;refresh();const voice=voices.find(v=>v.voiceURI===selected);
  if(!supported||!voice){onError('日本語の読み上げ音声が見つからないよ。端末の音声設定を確認してね。');return false;}
  cancel();const id=epoch;
  pending=moras.map((m,i)=>{const u=new Utterance(m.speechText||m.label);u.lang='ja-JP';u.voice=voice;u.rate=.9;u.pitch=browserPitchControl(values[i]);u.volume=1;
   u.onstart=()=>{if(!disposed&&id===epoch){onState(true);onMora(i);}};
   u.onend=()=>{if(disposed||id!==epoch)return;if(i===moras.length-1){clearTimeout(timer);timer=null;pending=[];onMora(-1);onState(false);}};
   u.onerror=()=>{if(disposed||id!==epoch)return;cancel();onError('読み上げを再生できなかったよ。別の声か端末の設定を確認してね。');};return u;});
  timer=setTimeout(()=>{if(disposed||id!==epoch)return;cancel();onError('読み上げが完了しなかったよ。端末の音声設定を確認してね。');},15000+moras.length*2000);
  // Queue inside the user's click, preserving activation and each mora's pitch control.
  onState(true);try{for(const u of [...pending])synth.speak(u);}catch{cancel();onError('読み上げを再生できなかったよ。別の声か端末の設定を確認してね。');return false;}return true;
 }
 if(supported)synth.addEventListener('voiceschanged',refresh);refresh();
 return {supported,play,cancel,refresh,setVoice(id){cancel();if(voices.some(v=>v.voiceURI===id))selected=id;},get available(){return voices.length>0;},dispose(){if(disposed)return;cancel();disposed=true;if(supported)synth.removeEventListener('voiceschanged',refresh);voices=[];selected='';}};
}
