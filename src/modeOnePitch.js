import {mountPitchAudioLab} from './pitchAudioLab.js';
import {createModeOneSession} from './data/modeOneStats.js';
import {pitchAnswerDefinition,mergePitchConfig} from './data/modeOnePitch.js';
import {playRecording} from './audioReplay.js';
import {startLevelAudio} from './levelAudio.js';
export async function mountModeOnePitch(root,options){
 const {question,library,onNext,nextLabel,profileId,studyMode}=options;
 let disposed=false,lab=null,stopAutoplay=()=>{},completed=false;
 const session=createModeOneSession({...question,exhibitionPreview:import.meta.env.DEV||question.exhibitionPreview,localPreview:import.meta.env.DEV||question.localPreview,scoringDefinition:pitchAnswerDefinition(question)},{profileId,studyMode:question.tutorial?'test':studyMode});
 const audio=document.createElement('audio');audio.preload='auto';audio.src=question.audio;audio.hidden=true;session.attachAudio(audio);
 const host=document.createElement('div');host.className='mode-one-pitch-host';root.replaceChildren(host,audio);root.classList.add('mode-one-pitch');
 const abort=new AbortController();
 const cleanup=()=>{if(disposed)return;disposed=true;abort.abort();stopAutoplay();audio.pause();lab?.dispose();session.leave();root.classList.remove('mode-one-pitch');};
 options.onSession?.({dispose:cleanup});
 try{
  const response=await fetch(import.meta.env.BASE_URL+question.pitchReproduction.configPath,{signal:abort.signal});if(!response.ok)throw Error('再現底音を読み込めませんでした。');
  const config=mergePitchConfig(await response.json(),question);if(disposed)return cleanup;
  await mountPitchAudioLab(host,{library,configData:config,onSession:s=>{lab=s;if(disposed)s.dispose();},onExit:onNext,game:{targetUrl:question.audio,targetAudio:audio,playTarget:()=>{playRecording(audio).catch(()=>{});},initialValues:session.resumeUI?.relativeSemitones,nextLabel,number:question.levelNumber?'第'+question.levelNumber+'問 / 共'+question.levelTotal+'問':'',onChange:values=>{session.markVisualization();session.saveDraft({relativeSemitones:values});},onSubmit:details=>{if(completed)return;completed=true;session.complete({interactionVersion:'accent-reproduction-v1',relativeSemitones:details.values,referenceSemitones:details.reference,reproductionScore:details.score,scoring:details.scoring,answerStatus:config.answerStatus});if(!import.meta.env.DEV)options.onComplete?.(question.id);},onReady:()=>{if(!disposed)stopAutoplay=startLevelAudio(audio,{mode:'mode1',alive:()=>!disposed&&root.isConnected,onBlocked:(_play,error)=>{if(error?.name==='AbortError')return;const button=host.querySelector('.pitch-target-speaker');button?.classList.add('audio-needs-tap');button?.setAttribute('title','タップして録音を再生');}});}}});
 }catch(error){if(!disposed){host.textContent=error.message;}}
 return cleanup;
}
