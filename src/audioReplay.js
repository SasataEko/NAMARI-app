// Count real restarts. Autoplay, failed playback and pause/resume are not replays.
const requests=new WeakMap();
export async function playRecording(audio,{automatic=false}={}){
 const request={automatic};requests.set(audio,request);
 try{return await audio.play();}finally{if(requests.get(audio)===request)requests.delete(audio);}
}
export function attachReplayMetrics(audio,metrics){
 metrics.audioReplayCount=Number.isInteger(metrics.audioReplayCount)&&metrics.audioReplayCount>=0?metrics.audioReplayCount:0;
 metrics.audioReplayMetricsVersion='restarts-v1';
 let played=false,finished=false,rewound=false,furthest=0;
 const onPlay=()=>{const request=requests.get(audio);requests.delete(audio);if(played&&!request?.automatic&&(finished||rewound))metrics.audioReplayCount++;played=true;finished=false;rewound=false;furthest=audio.currentTime||0;};
 const onTime=()=>{furthest=Math.max(furthest,audio.currentTime||0);};
 const onSeek=()=>{rewound=(audio.currentTime||0)<=0.05&&furthest>0.15;};
 const onEnd=()=>{finished=true;};
 const handlers={play:onPlay,timeupdate:onTime,seeked:onSeek,ended:onEnd};
 for(const [event,fn] of Object.entries(handlers))audio.addEventListener(event,fn);
 return ()=>{for(const [event,fn] of Object.entries(handlers))audio.removeEventListener(event,fn);requests.delete(audio);};
}
