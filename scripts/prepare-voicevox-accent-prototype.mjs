// One explicit word/voice per invocation. Offline authoring only; no batch scan or website import.
import fs from 'node:fs/promises';import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {voicevoxTimeline,readWav,encodeWav} from './lib/voicevoxPrototype.mjs';
import {trackPitch,referenceFromFrames,resynthesize,median} from '../src/audio/pitchPrototype.js';
const options={};for(let i=2;i<process.argv.length;i+=2){if(!['--speaker','--word','--stem','--target','--recording-id','--target-gender','--praat-python','--praat-deps'].includes(process.argv[i])||!process.argv[i+1])throw Error('Invalid prototype argument');options[process.argv[i].slice(2)]=process.argv[i+1];}
const engine='http://127.0.0.1:50021',speaker=Number(options.speaker??2),word=options.word??'かりきゅらむ',relativeDir='assets/audio/voicevox-accent-lab',dir=path.resolve('public',relativeDir),stem=options.stem??'karikyuramu';
if(!Number.isInteger(speaker)||!/^[-a-z0-9]+$/.test(stem)||!/^[-ぁ-ゖー]+$/.test(word))throw Error('Use a numeric speaker, hiragana word and ASCII filename stem');
const library=JSON.parse(await fs.readFile('public/content/library.json','utf8')),existing=[...(library.modeOneLevels||[]),...(library.levels||[])].find(l=>!l.deletedAt&&l.word===word&&l.audio),target={audio:options.target??existing?.audio,recordingId:options['recording-id']??existing?.recordingId};
if(!target.audio||!path.resolve('public',target.audio).startsWith(path.resolve('public')+path.sep))throw Error('An existing target audio inside public is required');await fs.stat(path.resolve('public',target.audio));
const targetGender=options['target-gender']??'unconfirmed';if(!['male','female','unconfirmed'].includes(targetGender))throw Error('Invalid target gender');
async function request(route,options={}){const response=await fetch(engine+route,{...options,signal:AbortSignal.timeout(90000)});if(!response.ok)throw Error(`VOICEVOX ${route}: ${response.status} ${await response.text()}`);return response;}
const version=await(await request('/version')).json(),speakers=await(await request('/speakers')).json();const selected=speakers.find(s=>s.styles.some(t=>t.id===speaker));if(!selected)throw Error('Requested VOICEVOX speaker is not installed');
const original=await(await request(`/audio_query?speaker=${speaker}&text=${encodeURIComponent(word)}`,{method:'POST'})).json();
const query={...structuredClone(original),intonationScale:0,pitchScale:0,speedScale:1,outputSamplingRate:24000,outputStereo:false};
const wavBytes=Buffer.from(await(await request(`/synthesis?speaker=${speaker}&enable_interrogative_upspeak=false`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(query)})).arrayBuffer());
const wav=readWav(wavBytes),timeline=voicevoxTimeline(query),durationError=wav.duration-timeline.expectedDuration;
if(Math.abs(durationError)>256/24000)throw Error(`AudioQuery/WAV duration mismatch: ${durationError}s; inspect before using boundaries`);
const expected=existing?.reading??existing?.morae;
if(expected){if(expected.length!==timeline.moras.length)throw Error('Engine mora count differs from the existing level; alignment needs review');timeline.moras=timeline.moras.map((m,i)=>({...m,sourceLabel:m.label,label:expected[i]}));}
await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,`${stem}-base.wav`),wavBytes);
const analysis={floorHz:75,ceilingHz:500,confidence:.68};let frames=trackPitch(wav.samples,wav.sampleRate,analysis),praat=null;
if(options['praat-python']){if(!options['praat-deps'])throw Error('Praat dependency directory is required');praat=JSON.parse(execFileSync(options['praat-python'],['scripts/analyse-voicevox-praat.py',options['praat-deps'],path.join(dir,`${stem}-base.wav`)],{encoding:'utf8',maxBuffer:8*1024*1024,windowsHide:true}));frames=praat.frames.map(f=>({...f,f0:f.f0Hz}));}
const devoiced=timeline.moras.filter(m=>m.queryPitchParameter===0).map(m=>({start:m.start,end:m.end,reason:'engine-unvoiced-mora'}));
frames=frames.map(f=>devoiced.some(r=>f.time>=r.start&&f.time<=r.end)?{...f,f0:null}:f);
const source=referenceFromFrames({schemaVersion:1,audioPath:`${relativeDir}/${stem}-base.wav`,word,moras:timeline.moras,unreliableIntervals:[...timeline.unreliableIntervals,...devoiced],analysis,analysisStatus:'measured-generated-source',...(praat?{pulseTimes:praat.pulseTimes,analysisMethod:praat.method,praatVersion:praat.praatVersion,parselmouthVersion:praat.parselmouthVersion}:{})},frames);
if(source.moras.map(m=>m.label).join('')!==word||source.moras.filter(m=>m.f0Hz).length<2)throw Error('Mora split or measured F0 is insufficient; inspect the generated word');
source.moras=source.moras.map(m=>({...m,reliable:!!m.f0Hz,f0Status:m.f0Hz?'measured':m.queryPitchParameter===0?'engine-unvoiced':'tracking-unreliable'}));
const n=source.moras.length,cases=[{id:'flat',label:'平ら',values:Array(n).fill(0)},{id:'front-high',label:'前を高く',values:Array.from({length:n},(_,i)=>i<2?5-i:0)},{id:'back-high',label:'後ろを高く',values:Array.from({length:n},(_,i)=>i>=n-2?5-(n-1-i):0)}];
await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,`${stem}-base.wav`),wavBytes);
await fs.writeFile(path.join(dir,`${stem}-query.json`),JSON.stringify({original,used:query,engineVersion:version,speaker,credit:`VOICEVOX:${selected.name}`},null,2)+'\n');
const measuredFrames=frames.map(f=>({time:f.time,f0Hz:f.f0,confidence:f.confidence,reliable:!!f.f0}));
const timing={...source,pitchFrames:measuredFrames,source:'VOICEVOX AudioQuery phoneme frame rounding + measured WAV F0',timingStatus:'engine-frame-boundaries-not-human-aligned',timingCheck:{predictedSeconds:timeline.expectedDuration,wavSeconds:wav.duration,differenceSeconds:durationError,verifiedTotalDuration:true,humanPhoneticBoundaryReview:false},credit:`VOICEVOX:${selected.name}`,engineVersion:version,speaker};
await fs.writeFile(path.join(dir,`${stem}-timing.json`),JSON.stringify(timing,null,2)+'\n');
const measures=[];
for(const c of cases){const begin=performance.now(),render=resynthesize(wav.samples,wav.sampleRate,frames,source,c.values),elapsedMs=performance.now()-begin,estimated=referenceFromFrames({...source,moras:source.moras.map(m=>({...m,f0Hz:null}))},trackPitch(render.samples,wav.sampleRate,analysis));
 const output=`${relativeDir}/${stem}-${c.id}.wav`;c.audioPath=output;await fs.writeFile(path.resolve('public',output),encodeWav(render.samples,wav.sampleRate));
 const voiced=trackPitch(render.samples,wav.sampleRate,analysis).filter(f=>f.f0).map(f=>f.f0),middle=median(voiced);let peak=0,maxStep=0;for(let i=0;i<render.samples.length;i++){peak=Math.max(peak,Math.abs(render.samples[i]));if(i)maxStep=Math.max(maxStep,Math.abs(render.samples[i]-render.samples[i-1]));}
 measures.push({...c,audioPath:output,elapsedMs,durationSeconds:render.duration,sampleCount:render.samples.length,measuredMoraF0Hz:estimated.moras.map(m=>m.f0Hz),voicedFrameCount:voiced.length,voicedSemitoneDeviationRms:Math.sqrt(voiced.reduce((s,f)=>s+(12*Math.log2(f/middle))**2,0)/voiced.length),peak,maxAdjacentStep:maxStep});
}
const config={schemaVersion:1,id:`pitch-prototype-${stem}`,word,audioPath:target.audio,recordingId:target.recordingId,targetGender,targetGenderStatus:targetGender==='unconfirmed'?'unconfirmed':'user-confirmed',sourceAudioPath:source.audioPath,sourceTimingPath:`${relativeDir}/${stem}-timing.json`,sourceStatus:'voicevox-flat-word-static',playbackMethod:'psola-static',credit:timing.credit,voicevoxSpeaker:speaker,analysisStatus:'browser-estimate-unverified',segmentationStatus:'equal-duration-placeholder-not-praat',targetTimingMethod:'equal-duration-placeholder',moras:source.moras.map(m=>({label:m.label,start:m.start,end:m.end,f0Hz:null})),unreliableIntervals:[],analysis,scoring:{toleranceSemitones:.5,errorScaleSemitones:5,directionThreshold:.75,relationWeight:.6,directionWeight:.2,amplitudeWeight:.2},presets:cases};
await fs.writeFile(`public/content/pitch-prototype-${stem}.json`,JSON.stringify(config,null,2)+'\n');
const metrics={word,engineVersion:version,credit:timing.credit,baseDuration:wav.duration,baseMeasuredMoraF0Hz:source.moras.map(m=>m.f0Hz),queryPitchIsNotHz:true,timingCheck:timing.timingCheck,cases:measures,listeningReview:'not-yet-human-reviewed'};await fs.writeFile(path.join(dir,`${stem}-metrics.json`),JSON.stringify(metrics,null,2)+'\n');console.log(JSON.stringify(metrics,null,2));
