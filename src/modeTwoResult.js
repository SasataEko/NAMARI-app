import {aggregateSnapshot} from './data/aggregateSnapshot.js';
import {recommendModeOne} from './data/gameProgress.js';
import {updateSurveySession} from './data/surveySession.js';
import {showModeTwoSurveyIfDue} from './surveyUI.js';
import {rememberComparison,rememberFullComparison,surveySession,setModeTwoRequiredLevels} from './data/surveySession.js';
import {saveStudyEvent} from './data/studyEvents.js';
import {mode2SurveyDue} from './data/surveyConfig.js';
import {openArtworkExport} from './artworkExport.js';
import {mountModeTwoResultJourney} from './modeTwoJourney.js';
import {journeyVersion} from './data/modeTwoJourneyModel.js';
import {mountModeThree} from './modeThree.js';
import {toVisualPreview} from './data/modeTwoVisual.js';
import {kanaStatistics,kanaHasChanges,kanaAdjustmentRate} from './data/groupResults.js';
import {featuresFor} from './data/explorationFeatures.js';
import {getExplorationAggregate} from './data/explorationStore.js';
import {retryPending,attachLevelVersion} from './data/cloudCollection.js';
import './modeTwoMake.css';
import './modeTwoResults.css';
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
export async function mountModeTwoResult(root,{record,level,studyMode,onAgain,onNext,nextLevel,onLevelList,onModeComplete,alive,aggregate}){
 let disposed=false,exportDispose=null,currentGroup=null,viewObserver=null,modal=null,groupDispose=null,resultJourney=null;
 if(level.requiredLevelIds)setModeTwoRequiredLevels(studyMode,level.requiredLevelIds);
 const recordedSnapshots=new Set();
 const cleanups=[];const live=()=>!disposed&&root.isConnected&&alive();
 const dispose=()=>{disposed=true;exportDispose?.();groupDispose?.();viewObserver?.disconnect();modal?.close();cleanups.forEach(fn=>fn?.());};
 root.innerHTML='<section class="explore-results mode2-make-results mode2-group-results"><section class="mode2-answer-block mode2-average-block"><div class="mode2-answer-title"><h1>みんなの聞こえ方</h1><span data-respondents></span><button class="result-png-button" data-average-export disabled>画像を保存</button></div><div data-average-preview role="status">集計中…</div><p class="mode2-group-context" data-context></p></section><section class="mode2-answer-block mode2-personal-block"><div class="mode2-answer-title"><h2>あなたの聞こえ方</h2><button class="result-png-button" data-personal-export disabled>画像を保存</button></div><div data-personal-preview></div></section><button class="outline-button mode2-compare-button" data-compare disabled>あなたとみんなの表現を比較する</button><div class="mode2-result-actions" data-result-actions></div><p class="mode2-rate-explanation">表示されている割合は、いずれかの表現を変えた回答者の比率です。発音の正誤や違いの大きさを示すものではありません。</p></section>';
 const area=root.querySelector('[data-average-preview]'),personal=root.querySelector('[data-personal-preview]'),actions=root.querySelector('[data-result-actions]'),personalSave=root.querySelector('[data-personal-export]'),averageSave=root.querySelector('[data-average-export]'),compare=root.querySelector('[data-compare]');
 const recommend=()=>{const state=surveySession(studyMode);if(!onModeComplete||!recommendModeOne(state)||!live())return false;updateSurveySession(studyMode,s=>{s.modeOneRecommended=true;});onModeComplete();return true;};
 const again=el('button','outline-button','もう一度つくる'),next=el('button','judge-button',nextLevel?'次のことばへ →':'ことばの一覧へ');again.onclick=onAgain;next.onclick=async()=>{next.disabled=true;try{await showModeTwoSurveyIfDue(studyMode);if(live()&&!recommend())nextLevel?onNext?.(studyMode):onLevelList?.();}finally{next.disabled=false;}};actions.append(again,next);
 const questionnaire=el('button','outline-button','体験後アンケート');questionnaire.hidden=true;questionnaire.onclick=async()=>{await showModeTwoSurveyIfDue(studyMode);questionnaire.hidden=true;recommend();if(mode2SurveyDue(surveySession(studyMode)))next.textContent='体験後アンケートへ';};actions.append(questionnaire);
 function rememberView(){if(!currentGroup||record.skipped||record.sync?.status==='fixture')return;
 const snapshot=aggregateSnapshot(currentGroup);if(snapshot&&!recordedSnapshots.has(snapshot.snapshotId)){recordedSnapshots.add(snapshot.snapshotId);void saveStudyEvent({event_type:'aggregate_view',studyMode,gameMode:'mode2',chapter:'exploration',response_status:'answered',session_id:surveySession(studyMode).id,answer_submission_id:record.id,viewed_at:new Date().toISOString(),levelId:level.id,recordingId:record.recordingId,levelVersion:snapshot.levelVersion,aggregate_snapshot:snapshot,snapshot_origin:'client_rendered',local_only:Boolean(import.meta.env.DEV&&new URLSearchParams(location.search).has('qa-local'))}).catch(()=>{});}
rememberComparison(studyMode,level.id,{otherAnswersAvailable:currentGroup.otherAnswersAvailable??null,source:currentGroup.source||'local',groupAvailable:currentGroup.count>0});questionnaire.hidden=!mode2SurveyDue(surveySession(studyMode));}
 async function preview(host,data,options={}){const cleanup=await mountModeThree(host,{level,preview:toVisualPreview(data,level),...options});if(!live())cleanup?.();return cleanup;}
 function exportAnswer(data,host,title,suffix){exportDispose?.();exportDispose=openArtworkExport({level,artwork:data,referenceElement:host,title,fileSuffix:suffix});}
 personalSave.onclick=()=>exportAnswer(record,personal,'あなたの聞こえ方','自分');averageSave.onclick=()=>currentGroup&&exportAnswer(currentGroup,area,'みんなの聞こえ方','みんな');
 cleanups.push(await preview(personal,record,{displayBase:120}));if(!live())return dispose;personalSave.disabled=false;
 function dialog(title){modal?.close();const d=el('dialog','mode2-comparison-dialog'),head=el('header'),h=el('h2','',title),close=el('button','outline-button','閉じる');close.dataset.resultDetailClose='';close.onclick=()=>d.close();head.append(h,close);d.append(head);document.body.append(d);d.addEventListener('close',()=>{d.querySelectorAll('.mode-three').forEach(n=>n.modeThreeSession?.dispose());d.remove();if(modal===d)modal=null;},{once:true});d.addEventListener('click',e=>{if(e.target===d)d.close();});d.showModal();modal=d;return d;}
 async function detail(index,nodeKind='base'){
  if(!currentGroup?.count||!kanaHasChanges(currentGroup,index,level.defaultAccent))return;const stats=kanaStatistics(currentGroup,index),d=dialog('「'+level.characters[index].text+'」の聞こえ方');
  const total=currentGroup.count,p=currentGroup.positionStats?.[index];
  const summary=el('p','mode2-detail-summary','表現を変えた人 '),value=el('strong','mode2-detail-rate',Math.round(kanaAdjustmentRate(currentGroup,index)*100)+'%');summary.append(value);d.append(summary,el('p','',Math.round(kanaAdjustmentRate(currentGroup,index)*total)+'人 / '+total+'人'));
  const tabs=el('nav','mode2-detail-tabs'),body=el('section','mode2-detail-body');d.append(tabs,body);let art=null;
  function row(label,count,percentage=true){const r=el('div','mode2-stat-row');r.append(el('span','',label),el('b','',count+'人'+(percentage?' · '+Math.round(count/total*100)+'%':'')));body.append(r);}
  const choices=[['segment','母音・子音'],['pitch','音高'],['rhythm','拍']].filter(([category])=>category==='segment'?stats.marked>0||stats.patterns.length>0:category==='pitch'?p&&(p.pitch>0||p.emphasis>0):p?.rhythm>0);tabs.hidden=choices.length<2;
  function showTab(tab){art?.modeThreeSession?.dispose();art=null;body.replaceChildren();if(choices.length===1)body.append(el('h3','',choices[0][1]));for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.category===tab));
   if(tab==='segment'){
    row('違いを感じた人',stats.marked);const variants=featuresFor(level.characters[index]);
    for(const pattern of stats.patterns){const f=variants.find(f=>f.id===pattern.id),b=el('button','mode2-pattern-stat');b.append(el('span','',f?.label||f?.title||f?.name||pattern.id),el('b','',pattern.count+'人 · '+Math.round(pattern.rate*100)+'%'));b.onclick=async()=>{art?.modeThreeSession?.dispose();if(!art){art=el('div','mode2-detail-art');body.append(art);}const featureRates=currentGroup.featureRates.map((rates,i)=>i===index?{[pattern.id]:pattern.rate}:rates);await preview(art,{...currentGroup,featureRates},{displayBase:105});};body.append(b);}
    if(stats.unspecified)row('形を選ばずにマーク',stats.unspecified);if(!stats.patterns.length)body.append(el('p','','選ばれた形はまだありません。'));
   }else if(tab==='pitch'){
    if(p?.pitch)row(level.defaultAccent[index]==='high'?'低くした':'高くした',p.pitch,false);
    if(p?.emphasis)row('重音を追加',p.emphasis,false);
   }else if(p){
    if(p.long)row('「ー」を追加',p.long,false);if(p.blank)row('「ッ」を追加',p.blank,false);if(p.omitted)row('元の文字を削除',p.omitted,false);
   }
  }
  for(const [category,label]of choices){const b=el('button','outline-button',label);b.dataset.category=category;b.onclick=()=>showTab(category);tabs.append(b);}
  const preferred=nodeKind!=='base'?'rhythm':p?.segment?'segment':p&&(p.pitch||p.emphasis)?'pitch':'rhythm';showTab(choices.some(([key])=>key===preferred)?preferred:choices[0]?.[0]||'segment');
  d.addEventListener('close',()=>art?.modeThreeSession?.dispose(),{once:true});
  resultJourney?.detailOpened(d);d.addEventListener('close',()=>resultJourney?.detailClosed(),{once:true});
 }
 async function rememberFull(){
  const s=surveySession(studyMode);rememberFullComparison(studyMode,level.id);
  if(record.sync?.status==='fixture')return;
  const key='mode2-full-comparison:'+s.id+':'+record.id;let id;try{id=localStorage.getItem(key);if(id)return;id=crypto.randomUUID();localStorage.setItem(key,id);}catch{id=crypto.randomUUID();}
  try{const versioned=await attachLevelVersion({recordingId:record.recordingId},level);await saveStudyEvent({id,event_type:'comparison_view',studyMode,gameMode:'mode2',chapter:'exploration',response_status:'answered',session_id:s.id,levelId:level.id,recordingId:versioned.recordingId,levelVersion:versioned.levelVersion,full_comparison_viewed:true,other_answers_available:!!currentGroup.otherAnswersAvailable,valid_participant_count:currentGroup.count,aggregation_policy:currentGroup.aggregationPolicy,local_only:Boolean(import.meta.env.DEV&&new URLSearchParams(location.search).has('qa-local'))});}catch{try{localStorage.removeItem(key);}catch{}}
 }
 compare.onclick=async()=>{
  if(!currentGroup?.count)return;rememberView();void rememberFull();const d=dialog('聞こえ方を見比べる');
  for(const [title,data]of [['みんなの聞こえ方',currentGroup],['あなたの聞こえ方',record]]){const block=el('section','mode2-compare-art'),host=el('div');block.append(el('h3','',title),host);d.append(block);await preview(host,data,{displayBase:100});if(!d.isConnected)return;}
  const examples=currentGroup.expressionExamples||currentGroup.commonExamples||[];if(!examples.length)return;
  const block=el('section','mode2-all-expressions'),label=el('h3','','それぞれの聞こえ方'),art=el('div','mode2-expression-art'),navigation=el('nav'),back=el('button','outline-button','←'),forward=el('button','outline-button','→'),page=el('span');back.setAttribute('aria-label','前の表現');forward.setAttribute('aria-label','次の表現');navigation.append(back,page,forward);block.append(label,art,navigation);d.append(block);let index=0,rendering=false;
  async function draw(){if(rendering)return;rendering=true;back.disabled=forward.disabled=true;art.modeThreeSession?.dispose();const item=examples[index];page.textContent=(index+1)+' / '+examples.length+' · '+item.count+'人';await preview(art,item.answer,{displayBase:105});back.disabled=index===0;forward.disabled=index===examples.length-1;rendering=false;}
  back.onclick=()=>{if(index>0){index--;void draw();}};forward.onclick=()=>{if(index<examples.length-1){index++;void draw();}};await draw();
 };
 async function show(group){
  if(!live())return;groupDispose?.();currentGroup=null;area.replaceChildren();averageSave.disabled=compare.disabled=true;
  const count=Number(group.count)||0;root.querySelector('[data-respondents]').textContent=count?'回答者数 '+count+'人':'未集計';
  if(!count){currentGroup={...group,otherAnswersAvailable:false};area.textContent='まだ回答が集まっていません';root.querySelector('[data-context]').textContent='';viewObserver?.disconnect();viewObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&live()){rememberView();viewObserver.disconnect();}},{threshold:.15});viewObserver.observe(area);return;}
  currentGroup={...group,markedColoring:true};groupDispose=await preview(area,currentGroup,{displayBase:220,resultStatistics:true,onKanaClick:detail});if(!live())return;
  root.querySelector('[data-context]').textContent=group.includesViewer?(group.otherAnswersAvailable?'あなたの回答を含む':'あなたの回答を含む · ほかの回答はまだありません'):'あなたの回答はまだ集計に含まれていません';
  // A fully omitted kana still has an accessible statistics entry.
  const omitted=level.characters.map((c,i)=>({c,i})).filter(({i})=>group.beats[i]===0&&kanaHasChanges(group,i,level.defaultAccent));if(omitted.length){const list=el('div','mode2-omitted-stats');for(const {c,i}of omitted){const b=el('button','text-action',c.text+' '+Math.round(kanaAdjustmentRate(group,i)*100)+'%');b.onclick=()=>detail(i);list.append(b);}area.append(list);}
  averageSave.disabled=compare.disabled=false;viewObserver?.disconnect();viewObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&live()){rememberView();viewObserver.disconnect();}},{threshold:.15});viewObserver.observe(area);
 }
 async function load(){try{await show(aggregate||await getExplorationAggregate(level,{studyMode}));}catch{if(live()){area.textContent='集計を読み込めませんでした';const b=el('button','outline-button','もう一度読み込む');b.onclick=()=>{b.disabled=true;void load();};area.append(b);root.querySelector('[data-respondents]').textContent='未取得';}}}
 await load();if(!live())return dispose;
 if(record.deliveryPromise)void record.deliveryPromise.then(sync=>{if(live()&&sync.status==='synced')void load();});
 if(record.sync?.status==='pending'){const b=el('button','outline-button','保存を確認・再送');b.onclick=async()=>{b.disabled=true;try{record.sync=await retryPending(record,level);if(live()){b.remove();await load();}}catch{b.disabled=false;}};actions.append(b);}
 if(currentGroup&&record.tutorial_version===journeyVersion&&record.tutorial_status==='completed'&&level.word==='かりきゅらむ'){
  const key='namari-mode2-result-guide:group-v2:'+journeyVersion+':'+(record.participantId||'local');let seen=false;try{seen=localStorage.getItem(key)==='1';}catch{}if(!seen){resultJourney=mountModeTwoResultJourney(root,()=>{try{localStorage.setItem(key,'1');}catch{}},{hasGroup:currentGroup.count>0});cleanups.push(resultJourney);}
 }
 return dispose;
}
