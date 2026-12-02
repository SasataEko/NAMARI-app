import '../src/glyph/sticker.css';import '../src/viewport.css';import '../src/pitchDots.css';import '../src/interactionRefinements.css';
import '../src/style.css';import '../src/exploration.css';import '../src/modeThree.css';
import {mountModeOne} from '../src/modeOne.js';import {mountModeOneLesson} from '../src/modeOneLesson.js';import {renderModeOneHints} from '../src/modeOneHints.js';
const allowed=import.meta.env.DEV&&['127.0.0.1','localhost'].includes(location.hostname)&&new URLSearchParams(location.search).has('qa-local');if(!allowed)throw Error('LOCAL_QA_ONLY');
const library=await fetch(import.meta.env.BASE_URL+'content/library.json').then(r=>r.json()),host=document.querySelector('#lesson'),heading=document.querySelector('.morph-heading h1');let dispose;
const mute=new MutationObserver(()=>{for(const a of host.querySelectorAll('audio'))a.muted=true;});mute.observe(host,{childList:true,subtree:true});
async function show(kind){dispose?.();host.className='';host.replaceChildren();heading.textContent='';const base=kind==='vowel'?library.modeOneLevels.find(q=>q.mode==='diyVowel'&&q.targetIndexes.length>1):kind==='accent'?library.modeOneLevels.find(q=>q.mode==='diyAccent'):library.modeOneLevels.find(q=>q.mode==='diyMora'&&q.beats.includes(0));
 const q={...base,localPreview:true,levelNumber:2,levelTotal:7};document.querySelector('#case-info').textContent='確認用：'+q.word+(kind==='vowel'?' · '+q.targetIndexes.map(i=>q.reading[i]).join(' → '):'');
 if(kind==='vowel')dispose=mountModeOne(host,{library,question:q,profileId:'isolated-local-diagnostic',studyMode:'test',onHintChange:hint=>renderModeOneHints(heading,[hint]),onNext:()=>{}});
 else dispose=await mountModeOneLesson(host,{library,question:q,profileId:'isolated-local-diagnostic',studyMode:'test',nextLabel:'次の問題へ',onNext:()=>{}});
}
for(const b of document.querySelectorAll('[data-case]'))b.onclick=()=>show(b.dataset.case);await show('vowel');
