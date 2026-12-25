import fs from 'node:fs';
import test from 'node:test';import assert from 'node:assert/strict';
import {validatePitchAnswer,mergePitchConfig,pitchAnswerDefinition} from '../src/data/modeOnePitch.js';
import {upsertModeOneQuestion} from '../src/data/authorQuestions.js';
import {scoreModeOne} from '../src/data/modeOneStats.js';
import {comparePitch} from '../src/audio/pitchPrototype.js';
import {readWav} from '../scripts/lib/voicevoxPrototype.mjs';
const read=p=>JSON.parse(fs.readFileSync('public/'+p,'utf8')),library=read('content/library.json'),backup=read('content/mode-one-accent-legacy.json');
const questions=library.modeOneLevels.filter(q=>q.mode==='diyAccent');
test('all six accent levels have distinct static bases, compatible mora labels and measured source timing',()=>{
 assert.equal(questions.length,6);assert.equal(new Set(questions.map(q=>q.pitchReproduction.configPath)).size,6);
 for(const q of questions){const a=validatePitchAnswer(q.pitchReproduction,q.reading),c=read(a.configPath),source=read(c.sourceTimingPath),wav=readWav(fs.readFileSync('public/'+c.sourceAudioPath));assert.equal(source.moras.map(m=>m.label).join(''),q.reading.join(''));assert.ok(source.moras.every((m,i)=>m.label===q.reading[i]));assert.equal(wav.sampleRate,24000);assert.ok(Math.abs(wav.duration-source.timingCheck.predictedSeconds)<.0001);assert.ok(source.pitchFrames.length>10);assert.ok(source.pulseTimes.length>5);assert.notEqual(c.sourceAudioPath,q.audio);assert.ok(fs.existsSync('public/'+q.audio));assert.equal(c.voicevoxSpeaker,q.word==='けいはつかつどう'?11:9);}
});
test('legacy archive retains H/L answers and does not inherit new mutable reference curves',()=>{assert.equal(backup.levels.length,6);for(const q of backup.levels){assert.ok(!q.pitchReproduction);assert.ok(q.pattern.every(p=>['high','low'].includes(p)));assert.deepEqual(questions.find(x=>x.id===q.id).pattern,q.pattern);}});
test('author save roundtrip preserves continuous references, excluded mora and review status without touching legacy answers',()=>{
 const q=structuredClone(questions.find(q=>q.word==='きんめだる')),old=[...q.pattern];q.pitchReproduction.referenceSemitones=[-2.25,2,4,null,-1];q.pitchReproduction.answerStatus='reviewed';
 const saved=upsertModeOneQuestion(library,q).modeOneLevels.find(x=>x.id===q.id);assert.deepEqual(saved.pitchReproduction,q.pitchReproduction);assert.deepEqual(saved.pattern,old);
 const config=mergePitchConfig(read(saved.pitchReproduction.configPath),saved);assert.deepEqual(config.referenceSemitones,[-2.25,2,4,null,-1]);assert.equal(comparePitch([-2.25,2,4,12,-1],config.referenceSemitones,config.scoring),100);
 const definition=pitchAnswerDefinition(saved),state=scoreModeOne([{kind:'finish',relativeSemitones:[0,0,0,0,0],reproductionScore:40}],definition);assert.equal(state.completed,true);assert.equal(state.accuracy,null);assert.equal(state.firstAttemptCorrect,null);assert.equal(state.errorCount,null);
});
test('invalid references and stale mora alignment cannot silently save or fall back to binary answers',()=>{
 const q=structuredClone(questions[0]);q.pitchReproduction.referenceSemitones=[20];assert.throws(()=>upsertModeOneQuestion(library,q));
 const other=structuredClone(questions[0]);other.pitchReproduction.referenceSemitones=other.reading.map(()=>null);assert.throws(()=>validatePitchAnswer(other.pitchReproduction,other.reading));
 const c=read(questions[0].pitchReproduction.configPath);c.moras[0].label='あ';assert.throws(()=>mergePitchConfig(c,questions[0]));
});
