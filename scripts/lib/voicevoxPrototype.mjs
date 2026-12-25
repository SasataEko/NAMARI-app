export function roundEven(v){const floor=Math.floor(v),part=v-floor;return Math.abs(part-.5)<1e-10?floor+(floor%2):Math.round(v);}
export function voicevoxTimeline(query){
 const frameRate=24000/256,speed=query.speedScale;if(!(speed>0))throw Error('Invalid speedScale');
 const count=seconds=>Math.max(0,roundEven(seconds/speed*frameRate));let frame=count(query.prePhonemeLength);const preEnd=frame/frameRate,moras=[],pauses=[];
 for(const phrase of query.accent_phrases){
  for(const m of phrase.moras){const start=frame/frameRate,consonantFrames=count(m.consonant_length||0);frame+=consonantFrames;const vowelStart=frame/frameRate;frame+=count(m.vowel_length);
   moras.push({label:m.text.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)),start,end:frame/frameRate,vowelStart,pitchAnchor:(vowelStart+frame/frameRate)/2,consonant:m.consonant??null,vowel:m.vowel,queryConsonantSeconds:m.consonant_length??0,queryVowelSeconds:m.vowel_length,queryPitchParameter:m.pitch,f0Hz:null});
  }
  if(phrase.pause_mora){const pause=phrase.pause_mora,start=frame/frameRate;frame+=count((query.pauseLength??pause.vowel_length)*(query.pauseLengthScale??1));pauses.push({start,end:frame/frameRate,reason:'pause'});}
 }
 const postStart=frame/frameRate;frame+=count(query.postPhonemeLength);
 return {frameRate,expectedDuration:frame/frameRate,moras,unreliableIntervals:[{start:0,end:preEnd,reason:'pre-silence'},...pauses,{start:postStart,end:frame/frameRate,reason:'post-silence'}]};
}
export function readWav(bytes){
 if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw Error('Not a RIFF WAV');
 let fmt,pcm;for(let offset=12;offset+8<=bytes.length;){const size=bytes.readUInt32LE(offset+4),tag=bytes.toString('ascii',offset,offset+4);if(offset+8+size>bytes.length)throw Error('Truncated WAV');if(tag==='fmt ')fmt={format:bytes.readUInt16LE(offset+8),channels:bytes.readUInt16LE(offset+10),sampleRate:bytes.readUInt32LE(offset+12),bits:bytes.readUInt16LE(offset+22)};if(tag==='data')pcm=bytes.subarray(offset+8,offset+8+size);offset+=8+size+(size%2);}
 if(!fmt||!pcm||!([1,3].includes(fmt.format))||!(fmt.format===1&&fmt.bits===16||fmt.format===3&&fmt.bits===32))throw Error('Expected PCM16 or Float32 WAV');
 const unit=fmt.bits/8,frames=pcm.length/unit/fmt.channels,samples=new Float32Array(frames);
 for(let i=0;i<frames;i++)for(let c=0;c<fmt.channels;c++){const offset=(i*fmt.channels+c)*unit;samples[i]+=(fmt.format===3?pcm.readFloatLE(offset):pcm.readInt16LE(offset)/32768)/fmt.channels;}
 return {...fmt,samples,duration:frames/fmt.sampleRate};
}
export function encodeWav(samples,sampleRate){
 const out=Buffer.alloc(44+samples.length*2);out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(sampleRate,24);out.writeUInt32LE(sampleRate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(samples.length*2,40);for(let i=0;i<samples.length;i++)out.writeInt16LE(Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),44+i*2);return out;
}
