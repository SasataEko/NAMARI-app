export const PITCH_LIMIT=9.5;
export const PITCH_STEP=.5;
export function boundedPitch(value){if(!Number.isFinite(value))throw Error('音高を数値で指定してね。');return Math.max(-PITCH_LIMIT,Math.min(PITCH_LIMIT,Math.sign(value)*Math.round(Math.abs(value)/PITCH_STEP)*PITCH_STEP));}
// Translate a reference as a whole; never compress its intervals or overwrite the authored data.
export function fitPitchReference(values){
 const valid=values.filter(Number.isFinite);if(!valid.length)return [...values];
 const min=Math.min(...valid),max=Math.max(...valid);if(max-min>2*PITCH_LIMIT)throw Error('参考音高の幅を19半音以内に調整してください。');
 const offset=Math.max(-PITCH_LIMIT-min,Math.min(PITCH_LIMIT-max,0));return values.map(v=>Number.isFinite(v)?v+offset:null);
}
export function pitchComparisonGeometry(values,reference){
 const valid=reference.flatMap((v,i)=>Number.isFinite(v)&&Number.isFinite(values[i])?[i]:[]);
 const centered=array=>{const mean=valid.length?valid.reduce((s,i)=>s+array[i],0)/valid.length:0;return array.map(v=>Number.isFinite(v)?v-mean:null);};
 const a=centered(values),b=centered(reference),domain=Math.max(3,...a.concat(b).filter(Number.isFinite).map(Math.abs))+1;
 const points=array=>array.map((v,i)=>Number.isFinite(v)?{x:values.length===1?360:60+600*i/(values.length-1),y:130-v/domain*95}:null);
 const path=points=>{let previous=null;return points.map(p=>{if(!p){previous=null;return '';}let segment='M '+p.x+' '+p.y;if(previous){const x=(p.x+previous.x)/2;segment='C '+x+' '+previous.y+' '+x+' '+p.y+' '+p.x+' '+p.y;}previous=p;return segment;}).join(' ');};
 const player=points(a),target=points(b);return {player,target,playerPath:path(player),targetPath:path(target)};
}

export function snapPitchReference(values){return fitPitchReference(values).map(v=>v===null?null:boundedPitch(v));}
export function rememberPitchChange(history,before,after){if(before.length!==after.length||before.every((v,i)=>v===after[i]))return false;history.push([...before]);if(history.length>100)history.shift();return true;}
