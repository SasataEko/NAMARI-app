export const journeyVersion='2026.12.03-same-screen-guide-v11';
const ra='.m3-kana[data-key="base:3"]',high='.m3-control-column[data-node-key="base:3"] .accent-dot[data-pitch="high"]',stress='.m3-control-column[data-node-key="base:3"] .m3-emphasis-kana',long='.beat-choice[data-beat-choice="long"]';
const steps={
 purpose:{text:'中国語母語話者が話す日本語を聞いて、あなたが感じた発音の特徴を文字のかたちで表現してみましょう。',centered:true,next:'dimensions'},
 dimensions:{text:'調整できるのは\n母音・子音／アクセント／拍\nこの3つだよ。',lines:true,centered:true,next:'listen'},
 listen:{text:'まずは録音を一度、最後まで聞いてみよう。',event:'listened',waitForClick:true,next:'pitchAudio'},
 pitchAudio:{text:'録音はここで再生できるよ',allow:['.m3-audio-button'],replay:true,point:'.m3-audio-button',next:'patternsSelect'},
 patternsSelect:{text:'気になる発音の文字をタップしてみよう。今回は「ら」で試してみよう！',event:'select',allow:[ra],point:ra,next:'patternsIntro'},
 patternsIntro:{text:'上の矢印で、文字のかたちを左右に切り替えられるよ。',point:'.m3-pattern-float',regionPoint:true,next:'patternsTry'},
 patternsTry:{text:'右の矢印を押して、文字が変わるところを見てみよう。',event:'pattern',allow:['.m3-pattern-arrow[data-pattern-direction="1"]'],point:'.m3-pattern-arrow[data-pattern-direction="1"]',next:'patternsAnimating'},
 patternsAnimating:{text:'文字が変わるところを見てみよう。',event:'morphDone',waitForClick:true,next:'patternsSeen'},
 patternsSeen:{text:'文字の形が変わったね！',next:'durationIntro'},
 durationIntro:{text:'文字の下では、拍を増やしたり減らしたりできるよ。',point:'.m3-beat-float',regionPoint:true,next:'durationTry'},
 durationTry:{text:'「ー」を押して、「ら」を長くしてみよう。',event:'beat:long:on',allow:[long],point:long,next:'durationSeen'},
 durationSeen:{text:'「らー」になって、1拍増えたね！',next:'durationCancel'},
 durationCancel:{text:'同じ「ー」をもう一度押すと、取り消せるよ。',event:'beat:long:off',allow:[long],point:long,next:'durationCancelled'},
 durationCancelled:{text:'もとの拍に戻ったね！',next:'pitchIntro'},
 pitchIntro:{text:'一番下では、単語全体のアクセントを調整できるよ。',point:'.m3-pitch-grid',regionPoint:true,next:'pitchTry'},
 pitchTry:{text:'「ら」の上の点をタップして、高くしてみよう。',event:'pitch',allow:[high,'.m3-audio-button','.edit-undo'],point:high,highlight:['.m3-canvas','.m3-pitch-grid'],next:'pitchSeen'},
 pitchSeen:{text:'背景の高低が変わったね！',next:'emphasisIntro'},
 emphasisIntro:{text:'高低だけでは発音を表しきれないと感じたら、重音もつけられるよ。',next:'emphasisTry'},
 emphasisTry:{text:'下の「ら」をタップして、重音をつけてみよう。',event:'emphasis',allow:[stress],point:stress,next:'emphasisSeen'},
 emphasisSeen:{text:'背景の形が変わったね！ここに重音をつけた印だよ。',next:'emphasisLimit'},
 emphasisLimit:{text:'重音は2つまでつけられるよ。',next:'emphasisCancel'},
 emphasisCancel:{text:'同じ文字をもう一度押すと、重音を取り消せるよ。',event:'emphasis:off',allow:[stress],point:stress,next:'emphasisOff'},
 emphasisOff:{text:'重音を取り消せたね！',next:'undoIntro'},
 undoIntro:{text:'右上の矢印でも、ひとつ前に戻せるよ。',point:'.edit-undo',allow:['.edit-undo'],next:'finishIntro'},
 finishIntro:{text:'あとは自由に調整してみよう！決まったら「こう聞こえた」を押して、確認して提出しよう。',point:'.m3-save',next:'durationFree'},
 durationFree:{finished:true,free:true}
};
export function createJourneyModel(){
 let phase='purpose',ready=false;return {
 get phase(){return phase;},get step(){const s=steps[phase];return s&&ready?{...s,event:undefined}:s;},
 advance(){const s=steps[phase];if(s&&(!s.event||ready)&&!s.free&&s.next){phase=s.next;ready=false;return true;}return false;},
 notify(event){const s=steps[phase];if(s&&event===s.event&&s.next){if(s.waitForClick){ready=true;return true;}phase=s.next;ready=false;return true;}return false;},
 skip(){phase='off';ready=false;},get active(){return phase!=='off';}};
}
