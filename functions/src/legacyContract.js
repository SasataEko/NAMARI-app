import vm from 'node:vm';
import fs from 'node:fs';
const at=new URL('../compat/',import.meta.url);
const context=vm.createContext({console,URL,Date,Set,Map,JSON,Math,Number,Array,Object,String,Boolean});
for(const name of ['Code','Mode1','Research','Surveys','Mode2Visual','SharedMode2'])vm.runInContext(fs.readFileSync(new URL(name+'.gs',at),'utf8'),context,{filename:name+'.gs'});
context.LEVEL_MANIFEST=JSON.parse(fs.readFileSync(new URL('levels.json',at)));
context.MODE1_MANIFEST=JSON.parse(fs.readFileSync(new URL('mode-one-levels.json',at)));
// Only the existing pure validators/scoring/statistics run. No Sheets/Properties calls.
context.sharedMode2Enabled_=()=>false;context.hasResearchConsent_=()=>true;
const clone=v=>JSON.parse(JSON.stringify(v));
export function validateRecord(p){
  if(p.schemaType==='study_event'){context.researchValidateEvent_(p);return {type:p.event_type,analysis:{}};}
  if(p.gameMode==='mode1'){
    const {definition}=context.mode1Definition_(p,false);context.mode1Validate_(p,definition);
    const solved=new Set(),touched=new Set(),questionAttempts=new Set(),clicks=[];
    for(const e of p.events){if(e.kind!=='kana')continue;const target=(definition.targets||[]).find(i=>!solved.has(i)),correct=p.selectionPolicy==='ordered-v1'?e.index===target:(definition.targets||[]).includes(e.index);clicks.push({target_position:e.index,question_target_position:target??null,click_order:clicks.length+1,correct,at_ms:e.atMs,first_for_position:!touched.has(e.index),first_for_question:target!==undefined&&!questionAttempts.has(target)});touched.add(e.index);if(target!==undefined)questionAttempts.add(target);if(correct)solved.add(e.index);}
    return {type:'mode1',analysis:{...clone(context.mode1Metrics_(p,definition)),quality_flag:clone(context.mode1Flags_({...p,mode1Definition:definition},true)),target_clicks:clicks}};
  }
  const level=context.definition_(p);context.validate_(p,level);
  return {type:'mode2',level,analysis:{quality_flag:clone(context.flags_(p,level)),completed:!p.skipped}};
}
export function legacyCoreCompatible(p){return context.legacyCoreCompatible_(p);}
export function eligible(p,target,validated){return target.display&&validated.type==='mode2'&&(p.interactionVersion==='mode2-make-v1'||legacyCoreCompatible(p))&&!p.skipped&&p.completed!==false&&p.completionStatus!=='incomplete'&&!p.diagnostic&&!p.visualExperiment&&!p.qualityCheck&&!validated.level.qualityCheck&&!context.flags_(p,validated.level).some(f=>context.RULES_.excludeFlags.includes(f))&&!(p.quality_flag||[]).some(f=>context.RULES_.excludeFlags.includes(f));}
export function contribution(p){
  const g=referenceAggregate([p],p);
  const fields=['noticedRates','unspecifiedRates','featureRates','pitch','beats','omissionRates','blanks','longRates','positionStats','emphasisRates','fieldCoverage'];
  return {totals:Object.fromEntries(fields.map(k=>[k,clone(g[k])])),answer:g.expressionExamples[0]?clone(g.expressionExamples[0].answer):null};
}
export function referenceAggregate(rows,query,{federated=false}={}){
  const previousDecorator=context.decorateSharedAggregate_,previousSharedRows=context.sharedMode2Rows_;
  context.rows_=()=>rows.map(p=>{const row=Array(16).fill(null);Object.assign(row,{0:p.id,3:p.studyMode,4:p.recordingId,5:p.levelId,6:p.levelVersion,7:JSON.stringify(p.noticed),8:JSON.stringify(p.pattern),9:JSON.stringify(p.pitch),10:JSON.stringify(p.beats),11:JSON.stringify(p.blanks),12:p.audioPlayed,13:p.responseDurationMs,15:JSON.stringify({...p,qualityRulesVersion:context.RULES_.version})});return row;});
  if(federated){context.sharedMode2Enabled_=()=>true;context.sharedMode2Rows_=()=>rows.map(p=>({...p,_sharedParticipantKey:(p.collectionChannel||'public')+':'+p.participantId}));context.decorateSharedAggregate_=g=>g;}
  try{return clone(context.stats_({...query,viewerId:query.participantId}));}finally{context.sharedMode2Enabled_=()=>false;context.decorateSharedAggregate_=previousDecorator;context.sharedMode2Rows_=previousSharedRows;}
}
export const registries={mode1:context.MODE1_MANIFEST,mode2:context.LEVEL_MANIFEST};
