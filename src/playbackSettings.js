import {loadSettings,saveSettings} from './data/profileStore.js';
import './playbackSettings.css';
export function installPlaybackSettings(doc=document){
 const applyAudio=audio=>{try{audio.volume=loadSettings().recordingVolume;}catch{}};
 const apply=()=>{doc.documentElement.classList.toggle('glyph-motion-disabled',!loadSettings().glyphMotion);doc.querySelectorAll('audio').forEach(applyAudio);};
 const scan=node=>{if(node.nodeType!==1)return;if(node.tagName==='AUDIO')applyAudio(node);node.querySelectorAll?.('audio').forEach(applyAudio);};
 const observer=new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(scan)));observer.observe(doc.body,{childList:true,subtree:true});
 const play=event=>{if(event.target.tagName==='AUDIO')applyAudio(event.target);};
 doc.addEventListener('play',play,true);window.addEventListener('namari-settings-change',apply);window.addEventListener('storage',apply);apply();
 return ()=>{observer.disconnect();doc.removeEventListener('play',play,true);window.removeEventListener('namari-settings-change',apply);window.removeEventListener('storage',apply);};
}
export function playbackSettingsHTML(settings){
 const toggle=(key,title)=>'<div class="settings-row"><b>'+title+'</b><button class="toggle '+(settings[key]?'on':'')+'" role="switch" aria-label="'+title+'" aria-checked="'+settings[key]+'" data-playback-toggle="'+key+'"><i></i></button></div>';
 const slider=(key,title,max=100)=>'<label class="settings-volume"><span><b>'+title+'</b><output data-volume-output="'+key+'">'+Math.round(settings[key]*100)+'%</output></span><input type="range" min="0" max="'+max+'" step="1" value="'+Math.round(settings[key]*100)+'" aria-label="'+title+'" data-playback-volume="'+key+'"></label>';
 return '<section class="settings-panel playback-settings">'+toggle('sfx','効果音')+toggle('glyphMotion','字形のアニメーション')+slider('recordingVolume','録音の音量')+slider('reproductionVolume','再現した音声の音量',200)+slider('sfxVolume','効果音の音量')+'</section>';
}
export function bindPlaybackSettings(root,settings){
 root.querySelectorAll('[data-playback-toggle]').forEach(button=>button.onclick=()=>{const key=button.dataset.playbackToggle;settings[key]=!settings[key];button.classList.toggle('on',settings[key]);button.setAttribute('aria-checked',String(settings[key]));saveSettings(settings);});
 root.querySelectorAll('[data-playback-volume]').forEach(input=>input.oninput=()=>{const key=input.dataset.playbackVolume;settings[key]=Number(input.value)/100;root.querySelector('[data-volume-output="'+key+'"]').textContent=input.value+'%';saveSettings(settings);});
}
