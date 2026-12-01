import {submissionNotice} from './submissionNotice.js';
import {showSurvey,localSurveyPreview} from './surveyUI.js';
import {participantId} from './data/participantIdentity.js';
import {saveStudyEvent} from './data/studyEvents.js';
import './studyUI.css';
function dialog(title){
  const element=document.createElement('dialog');element.className='study-dialog';
  element.innerHTML='<form method="dialog"><button type="button" class="study-close" aria-label="閉じる">×</button><h2></h2><div class="study-body"></div><p role="status" data-study-status></p><div class="study-actions"></div></form>';
  element.querySelector('h2').textContent=title;document.body.append(element);element.showModal();
  let closed=false;const callbacks=[];
  const close=value=>{if(closed)return;closed=true;element.close();element.remove();callbacks.forEach(fn=>fn(value));};
  element.querySelector('.study-close').onclick=()=>close(null);element.addEventListener('cancel',event=>{event.preventDefault();close(null);});
  return {element,body:element.querySelector('.study-body'),actions:element.querySelector('.study-actions'),status:element.querySelector('[data-study-status]'),close,finished:new Promise(resolve=>callbacks.push(resolve))};
}
function button(parent,text,fn,primary=false){const b=document.createElement('button');b.type='button';b.textContent=text;b.className=primary?'judge-button':'outline-button';b.onclick=fn;parent.append(b);return b;}
function paragraph(parent,text){const p=document.createElement('p');p.textContent=text;parent.append(p);return p;}
export async function chapterRating({gameMode='mode1',chapter='vowelChallenge',studyMode='test',localPreview=localSurveyPreview()}){return showSurvey({gameMode,chapter:chapter==='preview'?'vowelChallenge':chapter,studyMode,localPreview});}
export async function experienceFeedback(studyMode='test',{localPreview=localSurveyPreview()}={}){
  const scope=crypto.randomUUID(),base={event_type:'experience_feedback',studyMode,gameMode:'overall',chapter:'experience',scope_id:scope,feedback_text:null,local_only:localPreview};saveStudyEvent({...base,response_status:'unanswered'});
  const d=dialog('体験の感想（任意）');const languageNote=paragraph(d.body,'用中文填写也可以哦。');languageNote.className='feedback-language-note';languageNote.lang='zh-CN';paragraph(d.body,'視覚表現によって気づいた発音の特徴や、わかりにくかった点があれば教えてください。');paragraph(d.body,'氏名・連絡先など個人が特定される内容は書かないでください。');
  const text=document.createElement('textarea');text.maxLength=2000;text.rows=5;text.setAttribute('aria-label','体験の感想');d.body.append(text);
  const save=async status=>{d.actions.querySelectorAll('button').forEach(b=>b.disabled=true);const sending=saveStudyEvent({...base,response_status:status,feedback_text:status==='answered'?text.value.trim():null},{waitForSync:true});d.close(true);submissionNotice(null);void sending.then(record=>submissionNotice(['synced','local'].includes(record.sync?.status))).catch(()=>submissionNotice(false));};
  const submit=button(d.actions,'回答する',()=>save('answered'),true);submit.disabled=true;text.oninput=()=>submit.disabled=!text.value.trim();return d.finished;
}
