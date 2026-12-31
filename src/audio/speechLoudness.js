// Speech-active RMS, excluding silence; not a LUFS or acoustic correctness measurement.
export function measureSpeechLoudness(input,sampleRate){
 const channels=ArrayBuffer.isView(input)?[input]:input;if(!channels?.length||!channels[0]?.length)return {rms:0,peak:0,activeSamples:0};
 const n=channels[0].length,frame=Math.max(1,Math.round(sampleRate*.02)),blocks=[];let peak=0,maxEnergy=0;
 for(let start=0;start<n;start+=frame){const end=Math.min(n,start+frame);let energy=0;for(const channel of channels)for(let i=start;i<end;i++){const v=Number.isFinite(channel[i])?channel[i]:0;peak=Math.max(peak,Math.abs(v));energy+=v*v;}const count=(end-start)*channels.length,mean=energy/count;blocks.push({energy,count,mean});maxEnergy=Math.max(maxEnergy,mean);}
 const gate=Math.max(1e-8,maxEnergy*.001);let energy=0,count=0;for(const b of blocks)if(b.mean>=gate){energy+=b.energy;count+=b.count;}
 return {rms:count?Math.sqrt(energy/count):0,peak,activeSamples:count};
}
export function matchSpeechLoudness(samples,sampleRate,reference){
 const before=measureSpeechLoudness(samples,sampleRate),out=new Float32Array(samples.length),targetRms=Math.min(.5,reference.rms||0);
 if(before.rms<1e-5||targetRms<1e-5){out.set(samples);return {samples:out,before,after:before,gain:1,differenceDb:null,matched:false};}
 const ceiling=.98,knee=.7,soft=x=>{const a=Math.abs(x);return a<=knee?x:Math.sign(x)*(knee+(ceiling-knee)*(1-Math.exp(-(a-knee)/(ceiling-knee))));};
 let gain=Math.max(1/64,Math.min(64,targetRms/before.rms)),after;
 for(let pass=0;pass<4;pass++){for(let i=0;i<samples.length;i++)out[i]=soft(samples[i]*gain);after=measureSpeechLoudness(out,sampleRate);if(after.rms<1e-5)break;const difference=20*Math.log10(after.rms/targetRms);if(Math.abs(difference)<.15)break;gain=Math.max(1/64,Math.min(64,gain*targetRms/after.rms));}
 return {samples:out,before,after,gain,differenceDb:20*Math.log10(after.rms/targetRms),matched:true};
}
