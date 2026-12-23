export const labLevels=[
 {id:'lab-mora-ranpu',kind:'mora',name:'モーラ',word:'らんぷ',characters:['ら','ん','ぷ'],audio:'assets/audio/tutorial-ranpu.wav',reference:[1,1,2]},
 {id:'lab-accent-karada',kind:'accent',name:'アクセント',word:'からだ',characters:['か','ら','だ'],audio:'assets/audio/tutorial-karada.wav',reference:[.85,.2,.2]},
];
export const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export function initialLabAnswer(level){return {values:level.characters.map(()=>level.kind==='mora'?1:.5),muted:level.characters.map(()=>false)};}
// Descriptive configuration distance only; this is not an acoustic accuracy score.
export function labSimilarity(level,answer){
 const differences=level.reference.map((value,i)=>level.kind==='mora'?(answer.muted[i]?1:Math.min(1,Math.abs(answer.values[i]-value)/Math.max(1,value))):Math.abs(answer.values[i]-value));
 return Math.round(100*(1-differences.reduce((a,b)=>a+b,0)/differences.length));
}
