import {glyphMotionEnabled} from './data/profileStore.js';
// Preview-only gentle loops: independent of system ambient-motion settings.
// Pause while hidden, dispose on navigation, and limit SVG writes to 30 fps.
export function startPreviewMotion(host,draw,{cycle=5600,clock=globalThis}={}){
 let frame=null,elapsed=0,last=null,lastDraw=-Infinity,stopped=false;
 const motion=glyphMotionEnabled(),doc=host.ownerDocument,render=()=>draw(!motion?1:(1-Math.cos(2*Math.PI*(elapsed/cycle+.06)))/2);
 const stop=()=>{if(stopped)return;stopped=true;if(frame!==null)clock.cancelAnimationFrame(frame);doc.removeEventListener('visibilitychange',visibility);observer.disconnect();};
 const tick=time=>{frame=null;if(stopped)return;if(!host.isConnected){stop();return;}if(doc.hidden||!motion){last=null;return;}if(last!==null)elapsed+=Math.max(0,time-last);last=time;if(time-lastDraw>=1000/30){lastDraw=time;render();}frame=clock.requestAnimationFrame(tick);};
 const visibility=()=>{last=null;if(doc.hidden||!motion){if(frame!==null)clock.cancelAnimationFrame(frame);frame=null;}else if(!stopped&&frame===null)frame=clock.requestAnimationFrame(tick);};
 const observer=new clock.MutationObserver(()=>{if(!host.isConnected)stop();});observer.observe(doc.documentElement,{childList:true,subtree:true});doc.addEventListener('visibilitychange',visibility);
 host.previewMotionStop?.();host.previewMotionStop=stop;render();visibility();return stop;
}
