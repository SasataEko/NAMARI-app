import {assetUrl} from './data/projectLibrary.js';
export const gameTitle='化ける言葉 - NAMARI-';
// All supplied parts share kotori-all's artboard; retain their original coordinates.
export function titleMascot(){return '<span class="home-kotori"><span class="kotori-art" aria-hidden="true">'+['tail','body','atama','hand','mouth','feather1','feather2','eye1'].map(part=>'<img class="kotori-part kotori-'+part+'" src="'+assetUrl('assets/kotori/kotori-'+part+'.svg')+'" alt="" draggable="false" width="829" height="1813">').join('')+'</span><button type="button" class="kotori-touch" data-kotori aria-label="小鳥にあいさつする"></button><span class="kotori-bubble" role="status" hidden>いっしょにはじめよう！</span></span>';}
const layers=[['back','back',0],['circle','circle',1],['card-a','card-a',2],['card-rne','card-rne',3],['card-mu','card-mu',4],['star-left','star-left',5],['star-right','star-right',6],['title-namari','namari',10]];
export function posterEdgeTileCount(width,height){return Math.max(1,Math.ceil(width/(height*7249/540))+1);}
export function fillPosterEdges(home){
 for(const edge of home.querySelectorAll('.home-poster-edge')){
  const count=posterEdgeTileCount(innerWidth,edge.getBoundingClientRect().height||20);
  if(edge.children.length===count)continue;
  edge.replaceChildren(...Array.from({length:count},()=>{const img=document.createElement('img');img.src=assetUrl('assets/title/edge-teal.png');img.alt='';img.draggable=false;img.width=7249;img.height=540;return img;}));
 }
}
export function titleCover(){return '<div class="home-poster-edges" aria-hidden="true"><div class="home-poster-edge top"></div><div class="home-poster-edge bottom"></div></div><section class="home-visual"><div class="home-flower-field" aria-hidden="true"></div><h1 class="home-wordmark"><picture><source type="image/webp" srcset="'+assetUrl('assets/title/new-logo.webp')+'"><img src="'+assetUrl('assets/title/new-logo.png')+'" alt="'+gameTitle+'" fetchpriority="high" decoding="async" width="1550" height="469"></picture></h1><div class="home-scene-slot"><section class="floating-cover home-illustration" aria-label="訛りの文字とカードが浮かぶタイトルイラスト">'+layers.map(([file,name,z])=>'<picture class="title-layer title-layer-'+name+'" data-title-layer="'+name+'" style="--layer:'+z+'"><source type="image/webp" srcset="'+assetUrl('assets/title/display/'+file+'.webp')+'"><img src="'+assetUrl('assets/title/display/'+file+'.png')+'" alt="" aria-hidden="true" draggable="false" decoding="async"></picture>').join('')+'</section></div></section>';}
