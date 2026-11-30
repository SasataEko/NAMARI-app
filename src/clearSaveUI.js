import {clearLocalGameSave} from './data/localSaveReset.js';
export const clearSaveButtonHTML=()=>'<section class="settings-panel settings-clear-save"><button type="button" class="outline-button" data-clear-save>セーブデータを消す</button></section>';
export function bindClearSave(root,onCleared){
 root.querySelector('[data-clear-save]').onclick=()=>{
  const dialog=document.createElement('dialog');dialog.className='study-dialog clear-save-dialog';
  dialog.innerHTML='<h2>セーブデータを消す？</h2><p>このブラウザーのクリア済みマーク、途中の進捗、チュートリアルをリセットするよ。</p><p>作成した問題、設定、研究の回答・送信待ち記録は残るよ。</p><div class="game-exit-actions"><button type="button" class="game-exit-button game-exit-leave" data-cancel>キャンセル</button><button type="button" class="game-exit-button clear-save-confirm" data-confirm>消す</button></div><p role="status" hidden></p>';
  const close=()=>{dialog.close();dialog.remove();};dialog.querySelector('[data-cancel]').onclick=close;
  dialog.querySelector('[data-confirm]').onclick=()=>{try{clearLocalGameSave();close();onCleared();}catch{const status=dialog.querySelector('[role="status"]');status.hidden=false;status.textContent='消去できませんでした。もう一度試してね。';}};
  document.body.append(dialog);dialog.showModal();
 };
}
