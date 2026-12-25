// Local speech-only prototype. No oscillators, recording, uploads or production events.
export const median=a=>{const s=a.filter(Number.isFinite).sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function trackPitch(samples,sampleRate,{floorHz=75,ceilingHz=450,confidence=.68,hopSeconds=.01,windowSeconds=.05}={}){
 const stride=Math.max(1,Math.floor(sampleRate/8000)),rate=sampleRate/stride;
 const signal=Float32Array.from({length:Math.floor(samples.length/stride)},(_,i)=>samples[i*stride]);
 const half=Math.round(rate*windowSeconds/2),hop=Math.round(rate*hopSeconds),minLag=Math.floor(rate/ceilingHz),maxLag=Math.ceil(rate/floorHz),frames=[];
 for(let center=half;center<signal.length-half;center+=hop){
  const start=center-half,end=center+half;let mean=0,power=0;for(let i=start;i<end;i++)mean+=signal[i];mean/=end-start;
  for(let i=start;i<end;i++)power+=(signal[i]-mean)**2;
  const rms=Math.sqrt(power/(end-start)),corr=new Float32Array(maxLag+2);let best=-1;
  if(rms>.006){for(let lag=minLag;lag<=maxLag;lag++){let cross=0,a=0,b=0;for(let i=start;i<end-lag;i++){const x=signal[i]-mean,y=signal[i+lag]-mean;cross+=x*y;a+=x*x;b+=y*y;}corr[lag]=cross/Math.sqrt(a*b+1e-12);best=Math.max(best,corr[lag]);}}
  let selected=0;
  if(best>=confidence)for(let lag=minLag+1;lag<maxLag;lag++)if(corr[lag]>=best*.8&&corr[lag]>=confidence&&corr[lag]>corr[lag-1]&&corr[lag]>=corr[lag+1]){selected=lag;break;}
  let f0=null;if(selected){const a=corr[selected-1],b=corr[selected],c=corr[selected+1],shift=clamp(.5*(a-c)/(a-2*b+c||1),-.5,.5);f0=rate/(selected+shift);}
  frames.push({time:center/rate,f0,confidence:selected?corr[selected]:0,rms});
 }
 // Suppress isolated detections; do not interpolate across unvoiced gaps.
 return frames.map((f,i)=>({...f,f0:f.f0&&frames[i-1]?.f0&&frames[i+1]?.f0?median([frames[i-1].f0,f.f0,frames[i+1].f0]):null}));
}
export function referenceFromFrames(level,frames){
 const excluded=t=>(level.unreliableIntervals||[]).some(r=>t>=r.start&&t<=r.end);
 const moras=level.moras.map(m=>({...m,f0Hz:m.reliable===false?null:level.analysisStatus==='praat-reviewed'?m.f0Hz:m.f0Hz??median(frames.filter(f=>f.time>=m.start&&f.time<m.end&&f.f0&&!excluded(f.time)).map(f=>f.f0))}));
 const baseHz=median(moras.map(m=>m.f0Hz));
 return {...level,moras,baseHz,relative:moras.map(m=>m.f0Hz&&baseHz?12*Math.log2(m.f0Hz/baseHz):null)};
}
export function comparePitch(values,reference,config={}){
 const cfg={toleranceSemitones:.5,errorScaleSemitones:5,directionThreshold:.75,relationWeight:.6,directionWeight:.2,amplitudeWeight:.2,...config};
 const valid=reference.map((v,i)=>Number.isFinite(v)?i:null).filter(i=>i!==null);
 if(valid.length<2)return null;
 const aMean=valid.reduce((s,i)=>s+values[i],0)/valid.length,bMean=valid.reduce((s,i)=>s+reference[i],0)/valid.length;
 const loss=d=>Math.min(1,Math.max(0,Math.abs(d)-cfg.toleranceSemitones)/cfg.errorScaleSemitones);
 const relation=valid.reduce((s,i)=>s+loss((values[i]-aMean)-(reference[i]-bMean)),0)/valid.length;
 let direction=0,amplitude=0,count=0;
 for(let i=1;i<reference.length;i++){if(!Number.isFinite(reference[i])||!Number.isFinite(reference[i-1]))continue;
  const a=values[i]-values[i-1],b=reference[i]-reference[i-1],sign=v=>Math.abs(v)<cfg.directionThreshold?0:Math.sign(v);
  direction+=sign(a)===sign(b)?0:sign(a)*sign(b)===-1?1:.5;amplitude+=loss(Math.abs(a)-Math.abs(b));count++;
 }
 const weight=cfg.relationWeight+(count?cfg.directionWeight+cfg.amplitudeWeight:0);
 return Math.round(100*clamp(1-(cfg.relationWeight*relation+(count?(cfg.directionWeight*direction+cfg.amplitudeWeight*amplitude)/count:0))/weight,0,1));
}
export function validatePitchLevel(level,duration){
 if(level.schemaVersion!==1||!level.moras?.length||!level.audioPath)throw Error('音高データの形式を確認してね。');
 let last=0;for(const m of level.moras){if(!m.label||!Number.isFinite(m.start)||!Number.isFinite(m.end)||m.start<last||m.end<=m.start||m.end>duration+.01||m.f0Hz!==null&&(!Number.isFinite(m.f0Hz)||m.f0Hz<40||m.f0Hz>1000))throw Error('モーラの時刻・F0を確認してね。');last=m.end;}
 for(const r of level.unreliableIntervals||[])if(!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end<=r.start||r.end>duration+.01)throw Error('F0を除外する区間を確認してね。');
 if(level.pitchFrames){let previous=-1;for(const f of level.pitchFrames){if(!Number.isFinite(f.time)||f.time<=previous||f.time<0||f.time>duration||previous>=0&&f.time-previous>.025||f.f0Hz!==null&&(!Number.isFinite(f.f0Hz)||f.f0Hz<40||f.f0Hz>1000))throw Error('F0フレームは時刻順・25ms以下の間隔で指定してね。');previous=f.time;}}
}
export function targetHzAt(time,level,values){
 const centers=level.moras.map(m=>m.pitchAnchor??(m.start+m.end)/2);let semitones=values[0];
 if(time>=centers.at(-1))semitones=values.at(-1);
 else for(let i=1;i<centers.length;i++)if(time<centers[i]){const t=clamp((time-centers[i-1])/(centers[i]-centers[i-1]),0,1),smooth=t*t*(3-2*t);semitones=values[i-1]+(values[i]-values[i-1])*smooth;break;}
 return level.baseHz*2**(semitones/12);
}
// Pitch-synchronous overlap-add: fixed output clock, original grains and unvoiced audio.
export function resynthesize(samples,sampleRate,frames,level,values){
 const out=new Float32Array(samples.length),weights=new Float32Array(samples.length),mask=new Float32Array(samples.length),duration=samples.length/sampleRate;
 const excluded=t=>(level.unreliableIntervals||[]).some(r=>t>=r.start&&t<=r.end)||level.moras.some(m=>m.reliable===false&&t>=m.start&&t<=m.end);
 const runs=[];let run=[];
 for(const f of frames){if(f.f0&&!excluded(f.time)){run.push(f);}else if(run.length){runs.push(run);run=[];}}if(run.length)runs.push(run);
 for(const voiced of runs){if(voiced.length<3)continue;const first=voiced[0].time,last=voiced.at(-1).time;
  const f0At=t=>{let a=0,b=voiced.length-1;while(a<b){const mid=(a+b)>>1;if(voiced[mid].time<t)a=mid+1;else b=mid;}return voiced[a].f0;};
  const pulses=(level.pulseTimes||[]).filter(t=>t>=first&&t<=last).map(t=>Math.round(t*sampleRate));let cursor=first*sampleRate;
  if(!pulses.length){
  while(cursor<last*sampleRate){const period=sampleRate/f0At(cursor/sampleRate),search=period*.22;let at=Math.round(cursor),best=-Infinity;
   for(let j=Math.max(0,Math.round(cursor-search));j<Math.min(samples.length,cursor+search);j++)if(samples[j]>best){best=samples[j];at=j;}
   if(pulses.length&&at<=pulses.at(-1))break;pulses.push(at);cursor=at+period;
  }
  }
  if(pulses.length<2)continue;let sourceIndex=0;
  for(let target=first*sampleRate;target<last*sampleRate;){
   while(sourceIndex+1<pulses.length&&Math.abs(pulses[sourceIndex+1]-target)<Math.abs(pulses[sourceIndex]-target))sourceIndex++;
   const source=pulses[sourceIndex],period=sampleRate/f0At(source/sampleRate),half=Math.round(period*1.1),center=Math.round(target);
   for(let d=-half;d<=half;d++){const dst=center+d,src=source+d;if(dst<0||dst>=out.length||src<0||src>=samples.length)continue;const w=.5+.5*Math.cos(Math.PI*d/half);out[dst]+=samples[src]*w;weights[dst]+=w;}
   target+=sampleRate/clamp(targetHzAt(target/sampleRate,level,values),55,650);
  }
  for(let n=Math.ceil(first*sampleRate);n<Math.min(samples.length,last*sampleRate);n++){const t=n/sampleRate;mask[n]=Math.max(mask[n],clamp(Math.min(t-first,last-t)/.015,0,1));}
 }
 let peak=0;for(let n=0;n<out.length;n++){const wet=weights[n]>.15?mask[n]:0;out[n]=(weights[n]>.15?out[n]/weights[n]:0)*wet+samples[n]*(1-wet);peak=Math.max(peak,Math.abs(out[n]));}
 if(peak>.98)for(let n=0;n<out.length;n++)out[n]*=.98/peak;
 return {samples:out,duration};
}
