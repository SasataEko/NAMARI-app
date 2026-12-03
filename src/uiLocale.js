import chinese from './locales/zh-CN.js';
export const LANGUAGE_KEY='namari-ui-language-v1';
export const supportedLanguages=['ja','zh-CN'];
let selected=null;
export function gameLanguage(){if(selected)return selected;try{const value=globalThis.localStorage?.getItem(LANGUAGE_KEY);return supportedLanguages.includes(value)?value:'ja';}catch{return 'ja';}}
export function setGameLanguage(value){if(!supportedLanguages.includes(value))throw Error('INVALID_UI_LANGUAGE');selected=value;try{globalThis.localStorage?.setItem(LANGUAGE_KEY,value);}catch{}if(globalThis.window?.dispatchEvent&&globalThis.CustomEvent)window.dispatchEvent(new CustomEvent('namari-language-change',{detail:{language:value}}));return value;}
const escape=s=>[...s].map(c=>('^$.*+?()[]{}|'+String.fromCharCode(92)).includes(c)?String.fromCharCode(92)+c:c).join('');
const fragments=Object.keys(chinese).filter(k=>k.length>=2&&(/[ぁ-ヺ]/u.test(k)||['図鑑','設定','回答者数','回答者','正解','未集計','未取得','保存先：','保存期間：','研究者：','指導：'].includes(k))).sort((a,b)=>b.length-a.length);
const fragmentPattern=new RegExp(fragments.map(escape).join('|'),'gu');
const translatedValues=new Set(Object.values(chinese));
const dynamic=[
 [/^今は([0-9]+)拍 \/ 合計([0-9]+)拍に調整$/u,(_,n,total)=>'当前 '+n+' 拍 / 需要调整为共 '+total+' 拍'],
 [/^割合は全 ([0-9]+)件を分母に表示$/u,(_,n)=>'百分比以全部 '+n+' 份回答为分母'],

 [/^「([^」]+)」の後の「([^」]+)」を取り消す$/u,(_,k,mark)=>'取消「'+k+'」后添加的「'+mark+'」'],
 [/^「([^」]+)」の拍を戻す$/u,(_,k)=>'恢复「'+k+'」的拍'],

 [/^母音・子音 · 全([0-9]+)種$/u,(_,n)=>'母音・子音 · 共'+n+'种'],

 [/^全([0-9]+)種$/u,(_,n)=>'共'+n+'种'],
 [/^「([^」]+)」の減らした拍を選ぶ$/u,(_,k)=>'选择「'+k+'」被减少的拍'],

 [/^「([^」]+)」を調整$/u,(_,k)=>'调整「'+k+'」'],
 [/^割合は回答者数 ([0-9]+)人を分母に表示$/u,(_,n)=>'百分比以全部 '+n+' 位回答者为分母'],

 [/^答え：([0-9]+)\/([0-9]+) 発見$/u,(_,n,total)=>'已找到答案：'+n+'/'+total],
 [/^もう([0-9]+)か所あるよ。$/u,(_,n)=>'还有'+n+'处哦。'],

 [/^「([^」]+)」の聞こえ方を見る$/u,(_,k)=>'查看「'+k+'」的听感统计'],
 [/^([0-9]+)拍目「([^」]+)」の重音(選択|解除)$/u,(_,n,k,action)=>(action==='解除'?'取消':'添加')+'第'+n+'拍「'+k+'」的重音'],
 [/^次の問題へ[:：](.+)$/u,(_,word)=>'下一题：'+word],
 [/^([0-9]+)文字目「([^」]+)」を選ぶ$/u,(_,n,k)=>'选择第'+n+'个字「'+k+'」'],
 [/^(.+)の後の「(.+)」を選ぶ$/u,(_,k,mark)=>'选择'+k+'后面的「'+mark+'」'],
 [/^([0-9]+)件の保存を確認しました。$/u,(_,n)=>'已确认保存 '+n+' 条记录。'],
 [/^「([^」]+)」をタップしてみよう。$/u,(_,k)=>'点击「'+k+'」试试看。'],
 [/^ここを押して、「([^」]+)」を選んでみよう。$/u,(_,k)=>'点击这里，选择「'+k+'」试试看。'],
 [/^録音を聞き終わったら、「([^」]+)」を選んでみよう。$/u,(_,k)=>'听完录音后，选择「'+k+'」试试看。'],
 [/^② 今度は「([^」]+)」を選んでみよう。字形が変わり、発音のカードが出てくるよ。$/u,(_,k)=>'② 接着选择「'+k+'」吧，文字会变形，并出现发音卡片。'],
 [/^② 各拍を(.+)にして、判定してみよう。$/u,(_,value)=>'② 将各拍调整为'+value+'，提交判断吧。'],
 [/^もう少し！(.+)の順に選んでみよう。$/u,(_,value)=>'就差一点！试着按照'+value+'的顺序选择。'],
 [/^([0-9]+) RECORDS?$/u,(_,n)=>n+' 条记录'],
 [/^(.+) 記録$/u,(_,n)=>n+' 条记录'],
 [/^((?:MODE|Mode) *[12] *[·/] *)(.+)$/u,(_,prefix,label)=>prefix+translateText(label,'zh-CN')],
 [/^(.+)を選ぶ$/u,(_,label)=>'选择'+label],
 [/^(.+)を(再生|一時停止)$/u,(_,label,action)=>(action==='再生'?'播放':'暂停')+translateText(label,'zh-CN')],
 [/^(.+)を再生できませんでした。もう一度再生$/u,(_,label)=>translateText(label,'zh-CN')+'播放失败，点击重试'],
 [/^(.+)の([0-9]+)字形$/u,(_,label,n)=>translateText(label,'zh-CN')+' '+n+' 个字形'],
 [/^([0-9]+)拍目「([^」]+)」の重音を(外す|選ぶ)$/u,(_,n,k,action)=>(action==='外す'?'取消':'添加')+'第'+n+'拍「'+k+'」的重音'],
 [/^第([0-9]+)問[ ]*[/][ ]*共([0-9]+)問$/u,(_,n,total)=>'第'+n+'题 / 共'+total+'题'],
 [/^第([0-9]+)問[ ]*[/][ ]*([0-9]+)$/u,(_,n,total)=>'第'+n+'题 / 共'+total+'题'],
 [/^([0-9]+)拍目「([^」]+)」を(高|低)くする$/u,(_,n,k,p)=>'第'+n+'拍「'+k+'」设为'+(p==='高'?'高音':'低音')],
 [/^([0-9]+)拍目の「([^」]+)」を選ぶ$/u,(_,n,k)=>'选择第'+n+'拍「'+k+'」'],
 [/^さっきの「([^」]+)」の発音がちょっと気になるね。タップしてみよう！$/u,(_,k)=>'刚才「'+k+'」的发音好像有点不同，点点看吧！'],
 [/^さっきの「([^」]+)」が長く聞こえたよね？タップしてみよう！$/u,(_,k)=>'刚才的「'+k+'」听起来比较长吧？点点看！'],
 [/^これで「([^」]+)」となり、二拍になったね！$/u,(_,k)=>'这样就变成「'+k+'」，有两拍啦！'],
 [/^「([^」]+)」が「([^」]+)」に聞こえる$/u,(_,a,b)=>'「'+a+'」听起来像「'+b+'」'],
 [/^「([^」]+)」のように聞こえる。$/u,(_,k)=>'听起来像「'+k+'」。'],
 [/^広くなった「([^」]+)」$/u,(_,k)=>'偏大的「'+k+'」'],
 [/^丸くなった「([^」]+)」$/u,(_,k)=>'偏圆的「'+k+'」'],
 [/^送気の強い「([^」]+)」$/u,(_,k)=>'送气明显的「'+k+'」'],
 [/^濁って広くなった「([^」]+)」$/u,(_,k)=>'浊化且偏大的「'+k+'」'],
 [/^「([^」]+)」の r・n の混同$/u,(_,k)=>'「'+k+'」的 r／n 混淆'],
 [/^(.+)の後に「(.+)」を追加$/u,(_,k,mark)=>'在'+k+'后添加「'+mark+'」'],
 [/^(.+)の後の「(.+)」を選ぶ$/u,(_,k,mark)=>'选择'+k+'后面的「'+mark+'」'],
 [/^(.+)の通常字形がありません。$/u,(_,k)=>'没有'+k+'的普通字形。'],
 [/^「(.+)」の対応する図鑑パターンがありません。DIYで正解設定を確認してください。$/u,(_,k)=>'图鉴中没有「'+k+'」对应的发音模式，请在 DIY 中检查参考答案设置。'],
 [/^([0-9]+)件を確認しました。$/u,(_,n)=>'已检查 '+n+' 条记录。'],
 [/^([0-9]+)[ ]*[/][ ]*([0-9]+)件を確認中…$/u,(_,a,b)=>'正在检查 '+a+' / '+b+' 条记录…'],
 [/^([0-9]+)件送信しました。(.*)$/u,(_,n,end)=>'已发送 '+n+' 条。'+translateText(end,'zh-CN')],
 [/^([0-9]+)件は送信待ちです。もう一度「まとめて送る」で再送できます。$/u,(_,n)=>n+' 条仍在等待发送，可以再次点击“全部发送”。'],
 [/^([0-9]+)問をプロジェクトへ保存しました。公開前に最新のLevels.gsを生成してください。$/u,(_,n)=>'已将 '+n+' 个关卡保存到项目，发布前请生成最新的 Levels.gs。'],
 [/^([0-9]+)件の回答が端末で送信待ちです。$/u,(_,n)=>'本设备有 '+n+' 条回答等待发送。'],
 [/^([0-9]+)字形$/u,(_,n)=>n+' 个字形'],
 [/^(.+)を(前|後)へ$/u,(_,word,direction)=>word+(direction==='前'?'向前移动':'向后移动')],
 [/^([0-9]+)(?:[ ]*|：)(全くそう思わない|あまりそう思わない|どちらともいえない|ややそう思う|非常にそう思う)$/u,(_,n,label)=>n+'：'+chinese[label]],
];
export function translateText(value,language=gameLanguage()){
 const text=String(value??'');if(language!=='zh-CN'||!text.trim())return text;
 const source=text.trim(),leading=text.slice(0,text.indexOf(source)),trailing=text.slice(text.indexOf(source)+source.length);let output;
 if(Object.hasOwn(chinese,source))output=chinese[source];
 else if(translatedValues.has(source))return text;
 else{for(const [pattern,translate]of dynamic){if(pattern.test(source)){output=source.replace(pattern,translate);break;}}
 if(output===undefined)output=source.replace(fragmentPattern,key=>chinese[key]);
 // Numeric units can occur in compound counters, but kana inside quotes remain untouched.
 output=output.replace(/([0-9]+)問/g,'$1题').replace(/([0-9]+)人/g,'$1人');}
 return leading+output+trailing;
}
