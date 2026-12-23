import {cardGlyphAngles} from './cardGlyphAngles.js';
const designs={
 'pattern-A':{key:'a',number:'01',file:'pattern-A.png',color:'#e45986',column:'あ'},
 'pattern-souki':{key:'souki',number:'02',file:'pattern-souki.png',color:'#2bb8ad'},
 'pattern-U':{key:'u',number:'03',file:'pattern-u.png',color:'#fcca0d',column:'う'},
 'pattern-RN':{key:'rn',number:'04',file:'pattern-nr.png',color:'#e97f02'},
 'pattern-seidaku':{key:'seidaku',number:'05',file:'pattern-seidaku.png',color:'#c28abb'},
 double1:{key:'double1',number:'06',file:'pattern-double1.png',color:'#e45986',color2:'#c28abb',rare:true},
 double2:{key:'double2',number:'07',file:'pattern-double2.png',color:'#c28abb',color2:'#2bb8ad',rare:true,bottom:'半濁音で、息が強く出る訛り'},
};
const rows=['あいうえお','かきくけこ','さしすせそ','たちつてと','なにぬねの','はひふへほ','まみむめも','やゆよ','らりるれろ','わをん','がぎぐげご','ざじずぜぞ','だぢづでど','ばびぶべぼ','ぱぴぷぺぽ'];
export function cardDesignFor(pattern={},group={}){
 const key=pattern.id==='pattern-souki-pa'?'double2':pattern.id==='pattern-a-seidaku-ka-ga'||pattern.compound&&group.folderName==='pattern-double'?'double1':group.folderName;
 const design=designs[key];if(!design)return null;
 const kana=key==='double1'?'が':pattern.kana||pattern.title?.match(/「([^」]+)」/)?.[1]||'',row=rows.find(r=>r.includes(kana[0]||' '))?.[0]||kana[0]||'';
 return {...design,image:'assets/cards/'+design.file,kana,angle:cardGlyphAngles[pattern.id]??0,title:design.column?`${design.column}列・「${kana}」`:`${row}行・「${kana}」`};
}
export function isSpecialDouble(pattern){return pattern.id==='pattern-souki-pa';}
export function decorateCardFrame(card){
 if(!card?.dataset.cardDesign)return;
 let appearance;try{appearance=JSON.parse(decodeURIComponent(card.dataset.cardAppearance));}catch{return;}
 const design=appearance.design;if(!design)return;card.classList.add('card-designed');card.style.setProperty('--card-glyph-angle',(design.angle||0)+'deg');
 for(const [className,text]of [['card-design-number',design.number],['card-design-title',design.title],['card-design-bottom',design.bottom]]){
  let node=card.querySelector(':scope>.'+className);if(!text){node?.remove();continue;}if(!node){node=document.createElement('span');node.className=className;node.dataset.i18nPreserve='';card.append(node);}node.textContent=text;
 }
}
