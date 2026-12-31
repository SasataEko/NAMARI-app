import {channelKey} from './collectionChannel.js';
const PROFILE_KEY = 'kotoba-profiles-v1';
const SETTINGS_KEY = 'kotoba-settings-v1';

export const profiles = [
  { id: 'zh', initial: '中', name: '中国語話者', slot: '母語スロット A' },
  { id: 'ja', initial: '日', name: '日本語話者', slot: '母語スロット B' },
];

export function loadProfiles() {
  try { return JSON.parse(localStorage.getItem(channelKey(PROFILE_KEY)) || '{}'); }
  catch { return {}; }
}

export function saveProfile(profileId, data) {
  const all = loadProfiles();
  all[profileId] = data;
  localStorage.setItem(channelKey(PROFILE_KEY), JSON.stringify(all));
}

export function normalizeSettings(value={}){
 const volume=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):1;
 return {sfx:value.sfx!==false,glyphMotion:value.glyphMotion!==false,recordingVolume:volume(value.recordingVolume),sfxVolume:volume(value.sfxVolume),reproductionVolume:typeof value.reproductionVolume==='number'&&Number.isFinite(value.reproductionVolume)?Math.max(0,Math.min(2,value.reproductionVolume/(value.reproductionVolumeMode==='target-matched-v1'?1:1.5))):1,reproductionVolumeMode:'target-matched-v1'};
}
export function loadSettings(){try{return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')||{});}catch{return normalizeSettings();}}
export function saveSettings(settings){
 const value=normalizeSettings(settings);localStorage.setItem(SETTINGS_KEY,JSON.stringify(value));
 if(typeof globalThis.dispatchEvent==='function'&&typeof CustomEvent!=='undefined')globalThis.dispatchEvent(new CustomEvent('namari-settings-change',{detail:value}));
}
export const glyphMotionEnabled=()=>loadSettings().glyphMotion;
