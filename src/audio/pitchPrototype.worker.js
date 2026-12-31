import {boundedPitch} from './pitchRange.js';
import {trackPitch,referenceFromFrames,resynthesize} from './pitchPrototype.js';
let source=null,rate=null,frames=null,level=null,sourceLevel=null;
self.onmessage=({data})=>{try{
 if(data.type==='init'){
  source=data.samples;rate=data.sampleRate;
  const referenceFrames=data.level.pitchFrames?data.level.pitchFrames.map(f=>({time:f.time,f0:f.reliable===false?null:f.f0Hz})):trackPitch(data.referenceSamples,rate,data.level.analysis);
  level=referenceFromFrames(data.level,referenceFrames);
  if(source){frames=data.sourceLevel.pitchFrames?data.sourceLevel.pitchFrames.map(f=>({time:f.time,f0:f.reliable===false?null:f.f0Hz})):trackPitch(source,rate,data.sourceLevel.analysis);sourceLevel=referenceFromFrames(data.sourceLevel,frames);if(!sourceLevel.baseHz)throw Error('朗読音声の音高を取得できなかったよ。');}
  self.postMessage({id:data.id,type:'ready',level,canRender:!!source});
 }
 else if(data.type==='render'){if(!source)throw Error('中性の朗読音声を準備してね。');const result=resynthesize(source,rate,frames,sourceLevel,data.values.map(boundedPitch));self.postMessage({id:data.id,type:'rendered',...result},[result.samples.buffer]);}
 }catch(error){self.postMessage({id:data.id,type:'error',message:error.message});}};
