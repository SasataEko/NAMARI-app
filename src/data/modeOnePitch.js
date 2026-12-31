import {fitPitchReference,snapPitchReference} from '../audio/pitchRange.js';
// Continuous-pitch answers are independent of the archived binary H/L answers.
export const pitchScoringDefaults={toleranceSemitones:.5,errorScaleSemitones:5,directionThreshold:.75,relationWeight:.6,directionWeight:.2,amplitudeWeight:.2};
export function validatePitchAnswer(answer,reading){
 if(answer?.schemaVersion!==1||!/^content\/pitch-prototype-[-a-z0-9]+\.json$/.test(answer.configPath||''))throw Error('再現底音の設定ファイルを確認してください。');
 if(answer.referenceSemitones?.length!==reading.length||answer.referenceSemitones.some(v=>v!==null&&(!Number.isFinite(v)||Math.abs(v)>12))||answer.referenceSemitones.filter(Number.isFinite).length<2)throw Error('各拍の参考音高（−12〜12半音）を確認してください。少なくとも2拍が必要です。');
 for(const [key,value]of Object.entries({...pitchScoringDefaults,...answer.scoring}))if(!Number.isFinite(value)||value<0||(['errorScaleSemitones','relationWeight'].includes(key)&&value===0))throw Error('比較の許容幅・重みを確認してください。');
 if(!['draft','reviewed'].includes(answer.answerStatus))throw Error('参考曲線の確認状態を選んでください。');
 fitPitchReference(answer.referenceSemitones);
 return answer;
}
export function pitchAnswerDefinition(question){const answer=validatePitchAnswer(question.pitchReproduction,question.reading);return {scoring:'none',interactionVersion:'accent-reproduction-v1',characters:question.reading.map(text=>({text})),pitchReproduction:structuredClone(answer)};}
export function mergePitchConfig(config,question){
 const answer=validatePitchAnswer(question.pitchReproduction,question.reading);
 if(config.moras.length!==question.reading.length||config.moras.some((m,i)=>m.label!==question.reading[i]))throw Error('読みを変更した場合は再現底音を再生成してください。');
 return {...config,audioPath:question.originalAudio||config.audioPath,recordingId:question.recordingId,referenceSemitones:snapPitchReference(answer.referenceSemitones),answerStatus:answer.answerStatus,scoring:{...pitchScoringDefaults,...answer.scoring},presets:[]};
}
