import {assetUrl} from './data/projectLibrary.js';
function seeded(seed){let state=seed>>>0;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
const intersectsUI=(x,y,r,rect)=>Math.hypot(x-Math.max(rect.left,Math.min(x,rect.right)),y-Math.max(rect.top,Math.min(y,rect.bottom)))<r+10;
// Reserve the complete rotating square's circumcircle. Nothing needs to be clipped.
export function flowerLayout(width,height,forbidden=[],seed=1){
 const random=seeded(seed),wanted=width<650?4:width<1000?6:9,flowers=[];
 const largest=Math.min(230,width*.34,height*.27);
 for(let i=0;i<wanted;i++){
  let size=largest*(.67+random()*.33);
  for(let fit=0;fit<5;fit++,size*=.8){
  const radius=size/Math.SQRT2+5,margin=radius+8;
  if(width<margin*2||height<margin*2)continue;
  let best=null;
  for(let attempt=0;attempt<500;attempt++){
   const x=margin+random()*(width-margin*2),y=margin+random()*(height-margin*2);
   if(forbidden.some(rect=>intersectsUI(x,y,radius,rect)))continue;
   const separation=flowers.length?Math.min(...flowers.map(f=>Math.hypot(x-f.x,y-f.y)/(radius+f.radius))):Math.hypot(x-width/2,y-height/2)/Math.max(width,height);
   if(flowers.length&&separation<1.04)continue;
   if(!best||separation>best.score)best={x,y,score:separation};
  }
  if(best){flowers.push({x:best.x,y:best.y,size,radius,phase:-random()*36});break;}
  }
 }
 return flowers;
}
export function mountTitleFlowers(home){
 const field=home?.querySelector('.home-flower-field');if(!field)return()=>{};
 const seed=Math.floor(Math.random()*4294967296);let frame=0,disposed=false;
 const layout=()=>{frame=0;if(disposed||!home.isConnected)return;const forbidden=[home.querySelector('.home-wordmark'),home.querySelector('.app-header'),home.querySelector('.home-actions'),home.querySelector('.bottom-nav')].filter(Boolean).map(n=>n.getBoundingClientRect());
  const visual=home.querySelector('.home-illustration')?.getBoundingClientRect();
  // Keep flowers outside the central artwork; its outer silhouette has transparent corners.
  if(visual)forbidden.push({left:visual.left+visual.width*.12,right:visual.right-visual.width*.12,top:visual.top+visual.height*.06,bottom:visual.bottom-visual.height*.06});
  const nodes=flowerLayout(innerWidth,innerHeight,forbidden,seed).map(f=>{const node=document.createElement('img');node.className='home-flower';node.src=assetUrl('assets/title/flower1.png');node.alt='';node.draggable=false;Object.assign(node.style,{left:(f.x-f.size/2)+'px',top:(f.y-f.size/2)+'px',width:f.size+'px',height:f.size+'px'});node.style.setProperty('animation-delay',f.phase+'s','important');return node;});field.replaceChildren(...nodes);
 };
 const schedule=()=>{if(!frame&&!disposed)frame=requestAnimationFrame(layout);};
 const observer=new ResizeObserver(schedule);observer.observe(home);for(const node of home.querySelectorAll('.home-wordmark,.home-actions,.bottom-nav,.home-illustration'))observer.observe(node);
 window.addEventListener('resize',schedule);schedule();
 return()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',schedule);field.replaceChildren();};
}
