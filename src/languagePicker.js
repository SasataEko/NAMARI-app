import {gameLanguage,setGameLanguage} from './uiLocale.js';
import './localization.css';
export function languagePickerHTML(){return '<section class="language-picker" aria-labelledby="language-picker-title"><h2 id="language-picker-title">ゲームの言語</h2><div class="language-options">'+[['zh-CN','中文'],['ja','日本語']].map(([value,label])=>'<button type="button" data-game-language="'+value+'" data-i18n-preserve aria-pressed="'+(gameLanguage()===value)+'" lang="'+value+'">'+label+'</button>').join('')+'</div></section>';}
export function bindLanguagePicker(root,onChange){root.querySelectorAll('[data-game-language]').forEach(button=>button.onclick=()=>{setGameLanguage(button.dataset.gameLanguage);onChange?.();});}
