import {assetUrl} from '../data/projectLibrary.js';
import {loadSettings} from '../data/profileStore.js';
// One short local sound effect, triggered only by the title mascot's click.
export function createTitleBirdChirp({createAudio=url=>new Audio(url),settings=loadSettings,url=assetUrl('assets/audio/ui/kotori-piyo.wav')}={}){
 let player=null;
 const ready=()=>{if(!player){player=createAudio(url);player.preload='auto';player.loop=false;}return player;};
 const stop=()=>{if(player){player.pause();try{player.currentTime=0;}catch{}}};
 return {
  prepare(){const value=settings();if(value.sfx&&value.sfxVolume>0)try{ready();}catch{}},
  play(){const value=settings();if(!value.sfx||value.sfxVolume<=0){stop();return Promise.resolve(false);}try{const audio=ready();stop();audio.volume=.75*Math.max(0,Math.min(1,value.sfxVolume));return Promise.resolve(audio.play()).then(()=>true,()=>false);}catch{return Promise.resolve(false);}},
  stop,
 };
}
