import {publishedStudyMode} from './data/publishedStudyMode.js';
import {cardAttributes,patternInGroup} from './data/cardAppearance.js';
import {mountCardAppearanceEditor} from './cardAppearanceEditor.js';
import {mountModeTwoAuthor} from './modeTwoAuthor.js';
import {kanaColumn,findKanaGlyphs,normalizeKanaSearch} from './data/librarySearch.js';
import {decorateCardImages} from './glyph/cardGlyphPreview.js';
import {mountModeOneAuthor} from './modeOneAuthor.js';
import {modeTwoAuthorQuestions,upsertModeOneQuestion} from './data/authorQuestions.js';
import {listDiyQuestions,saveDiyQuestion,reviseDiyQuestion,deleteDiyQuestion,restoreDiyQuestion} from './data/diyStore.js';
import {linkedMora,linkPitch} from './data/linkedPitch.js';
import {confirmQuestionDeletion} from './authorConfirmation.js';
import {archiveLevel,restoreLevel,archiveModeOneLevel,restoreModeOneLevel} from './data/levelManagement.js';
import { normalizePatternFolders, remapDraftAssets } from './data/assetOrganization.js';
import { connectDirectory, disconnectDirectory, directoryConnected, directoryName } from './data/directoryProject.js';
import { readLibrary,writeLibrary,uploadAsset,assetUrl } from './data/projectLibrary.js';
import { loadGlyph } from './glyph/loadGlyph.js';
import { createMorph } from './glyph/morph.js';
import './library.css';
const rows=['あいうえお','かきくけこ','さしすせそ','たちつてと','なにぬねの','はひふへほ','まみむめも','や ゆ よ','らりるれろ','わ   を','ん    ','がぎぐげご','ざじずぜぞ','だぢづでど','ばびぶべぼ','ぱぴぷぺぽ','ぁぃぅぇぉ','ゃゅょっゎ','ゔー'];
rows.push(...[["きゃ","きゅ","きょ"," "," "],["しゃ","しゅ","しょ"," "," "],["ちゃ","ちゅ","ちょ"," "," "],["にゃ","にゅ","にょ"," "," "],["ひゃ","ひゅ","ひょ"," "," "],["みゃ","みゅ","みょ"," "," "],["りゃ","りゅ","りょ"," "," "],["ぎゃ","ぎゅ","ぎょ"," "," "],["じゃ","じゅ","じょ"," "," "],["ぢゃ","ぢゅ","ぢょ"," "," "],["びゃ","びゅ","びょ"," "," "],["ぴゃ","ぴゅ","ぴょ"," "," "]]);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const image=(p,alt)=>p?`<img src="${esc(assetUrl(p))}" alt="${esc(alt)}">`:'';
function grid(){return `<div class="kana-grid">${rows.map(row=>(Array.isArray(row)?row:[...row]).map(k=>k===' '?'<span></span>':`<button type="button" data-kana-pick="${k}">${k}</button>`).join('')).join('')}</div>`;}
function cards(library,items){return items.map(({glyph,pattern})=>{const group=library.groups.find(g=>g.id===pattern.groupId);return `<article class="library-pattern" ${cardAttributes(pattern,group,assetUrl)}>${image(pattern.svg,glyph.kana+' '+pattern.title)}<b>${esc(glyph.kana)} · ${esc(pattern.title)}</b><p>${esc(pattern.description)}</p></article>`;}).join('');}
export async function mountLibrary(root){
 root.innerHTML='<p>図鑑を読み込み中…</p>';
 try{const library=await readLibrary();if(!root.isConnected)return;let mode='kana',selected='あ',column='あ',query='',groupId=library.groups[0]?.id;
 const items=library.glyphs.flatMap(g=>g.patterns.map(p=>({glyph:g,pattern:p})));
 function results(){
  const matches=query?findKanaGlyphs(library.glyphs,query):library.glyphs.filter(g=>g.kana===selected),keys=new Set(matches.map(g=>g.kana));
  const found=items.filter(x=>mode==='kana'?keys.has(x.glyph.kana):patternInGroup(x.pattern,groupId)),heading=root.querySelector('[data-result-heading]'),area=root.querySelector('[data-library-results]');
  heading.textContent=mode==='pattern'?(library.groups.find(g=>g.id===groupId)?.title||'パターン'):query?'「'+normalizeKanaSearch(query)+'」の検索結果':selected?'「'+selected+'」のパターン':'文字を選んでね';
  area.innerHTML=cards(library,found)||(mode==='kana'&&!query&&!selected?'':mode==='kana'&&query&&!matches.length?'<p>この文字は見つからなかったよ。</p>':'<p>この文字のパターンはまだ登録されていません。</p>');decorateCardImages(area);
 }
 function render(){
 const choices=library.glyphs.filter(g=>kanaColumn(g.kana)===column);
 root.innerHTML=`<section class="library-intro"><p class="eyebrow">SOUND PATTERN LIBRARY</p><h1>訛りのかたち図鑑</h1><div class="library-tabs"><button data-view="kana" aria-pressed="${mode==='kana'}">かな</button><button data-view="pattern" aria-pressed="${mode==='pattern'}">パターン</button></div></section>${mode==='kana'?`<section class="library-search"><label for="library-kana-search">かなで検索</label><div class="library-search-row"><input id="library-kana-search" type="search" placeholder="例：く、ぎょ" autocomplete="off" value="${esc(query)}"><button type="button" data-search-clear>クリア</button></div><div class="library-vowels" aria-label="母音の列を選ぶ">${['あ','い','う','え','お','その他'].map(k=>`<button type="button" data-column="${k}" aria-pressed="${column===k}">${k}</button>`).join('')}</div><div class="library-kana-options" aria-label="文字を選ぶ">${choices.map(g=>`<button type="button" data-kana-pick="${esc(g.kana)}" aria-pressed="${g.kana===selected&&!query}">${esc(g.kana)}</button>`).join('')}</div></section>`:`<div class="pattern-folders">${library.groups.map(g=>`<button data-group-pick="${esc(g.id)}" aria-pressed="${g.id===groupId}">▱ ${esc(g.title)} <small>${items.filter(x=>patternInGroup(x.pattern,g.id)).length} 字形</small></button>`).join('')}</div>`}<h2 class="library-results-heading" data-result-heading></h2><div class="library-card-grid" data-library-results aria-live="polite"></div>`;
 root.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{mode=b.dataset.view;render();});
 root.querySelectorAll('[data-column]').forEach(b=>b.onclick=()=>{column=b.dataset.column;selected=null;query='';render();});
 root.querySelectorAll('[data-kana-pick]').forEach(b=>b.onclick=()=>{selected=b.dataset.kanaPick;query='';render();root.querySelector('[data-library-results]').scrollIntoView({block:'nearest',behavior:'smooth'});});
 root.querySelectorAll('[data-group-pick]').forEach(b=>b.onclick=()=>{groupId=b.dataset.groupPick;render();});
 const input=root.querySelector('#library-kana-search');if(input){const search=()=>{query=input.value;root.querySelectorAll('[data-kana-pick]').forEach(b=>b.setAttribute('aria-pressed','false'));results();};input.oninput=event=>{if(!event.isComposing)search();};input.oncompositionend=search;root.querySelector('[data-search-clear]').onclick=()=>{query='';input.value='';selected=null;results();input.focus();};}results();
 }render();}catch(e){root.textContent=e.message;}
}
export async function mountAuthor(root){
 root.innerHTML='<p>プロジェクトを読み込んでいます…</p>';
 try{
 const status=await fetch('/__author/status').then(r=>r.ok?r.json():null).catch(()=>null);
 if(!status?.enabled&&!directoryConnected()){
 root.innerHTML='<section class="library-intro"><h1>開発者モード</h1><p>プロジェクトフォルダーを開くと、SVG・録音・問題を編集してパソコンに保存できます。サーバーの起動は不要です。</p><button class="explore-entry explore-entry-gray" data-connect>プロジェクトフォルダーを開く　↗</button><p>package.json と public が入っているフォルダーを選んでください。編集内容を公開するには、保存後にGitHubへ反映してください。</p><p data-connect-status role="status"></p></section>';
 const button=root.querySelector('[data-connect]');button.disabled=!globalThis.showDirectoryPicker;
 if(button.disabled)root.querySelector('[data-connect-status]').textContent='パソコンのChromeまたはEdgeで開いてください。';
 button.onclick=async()=>{button.disabled=true;try{await connectDirectory();if(root.isConnected)mountAuthor(root);}catch(e){root.querySelector('[data-connect-status]').textContent=e.name==='AbortError'?'フォルダーの選択をキャンセルしました。':e.name==='NotAllowedError'?'フォルダーへのアクセスを許可してください。':e.name==='NotFoundError'?'プロジェクトのフォルダーを選んでください。設定や素材が見つかりません。':e.message;}finally{if(button.isConnected)button.disabled=false;}};return;
 }
 let savingLevel=false;const oneView={},twoView={};
 let library=await readLibrary(),kana='く',tab='glyph',editingLevel=null;let editingOne=null,disposeOne=null;let localQuestions=await listDiyQuestions().catch(()=>[]);
 let drafts;try{drafts=JSON.parse(localStorage.getItem('kotoba-author-drafts')||'{}');}catch{drafts={};}
 const remember=(key,data)=>{drafts[key]=structuredClone(data);localStorage.setItem('kotoba-author-drafts',JSON.stringify(drafts));};
 const forget=key=>{delete drafts[key];localStorage.setItem('kotoba-author-drafts',JSON.stringify(drafts));};
 if(!root.isConnected)return;
 const render=()=>{
 disposeOne?.();disposeOne=null;
 root.innerHTML=`<section class="library-intro"><p class="eyebrow">プロジェクト編集</p><h1>開発者モード</h1><p>SVGと録音を追加し、問題と図鑑を編集できます。保存すると通常SVGはassets/normal、変形SVGはassets/namariのグループ別フォルダーに整理し、以前の素材と設定をバックアップします。</p>${directoryConnected()?`<p>保存先：${esc(directoryName())} · 編集中はクラウドに回答を送信しません。</p>`:''}<p>プロジェクトの版：${library.revision} <span data-save-status role="status"></span></p><div class="library-tabs"><button data-editor-tab="glyph">字形と図鑑</button><button data-editor-tab="mode1">Mode1の問題</button><button data-editor-tab="level">Mode2の問題</button><button data-editor-tab="group">発音パターンのグループ</button>${status?.enabled?'<button data-editor-tab="study">データ収集</button>':''}</div></section>${directoryConnected()?'<button class="text-action" data-disconnect>フォルダーを閉じる</button>':''}<div data-editor-body></div>`;
 const close=root.querySelector('[data-disconnect]');if(close)close.onclick=()=>{disconnectDirectory();mountAuthor(root);};
 root.querySelectorAll('[data-editor-tab]').forEach(b=>{b.setAttribute('aria-pressed',String(tab===b.dataset.editorTab));b.onclick=()=>{tab=b.dataset.editorTab;render();};});
 if(tab==='mode1')oneEditor();if(tab==='glyph')glyphEditor();if(tab==='level')levelEditor();if(tab==='group')groupEditor();if(tab==='study'&&status?.enabled)studyEditor();
 };
 const message=t=>{const el=root.querySelector('[data-save-status]');if(el)el.textContent=t;};
 async function commit(){const result=await writeLibrary(library);const {assetMoves=[],...saved}=result;library=saved;drafts=remapDraftAssets(drafts,assetMoves);localStorage.setItem('kotoba-author-drafts',JSON.stringify(drafts));message(`保存しました · 版 ${library.revision}`);}
 async function uploading(input,apply){const file=input.files[0];if(!file)return;root.querySelectorAll('button').forEach(b=>b.disabled=true);try{message('素材を保存しています…');const p=await uploadAsset(file);if(file.name.toLowerCase().endsWith('.svg'))await loadGlyph(assetUrl(p));apply(p);message('素材を保存しました。設定を保存すると反映されます。');}catch(e){message(e.message);}finally{root.querySelectorAll('button').forEach(b=>b.disabled=false);}}
 function studyEditor(){const body=root.querySelector('[data-editor-body]');body.innerHTML='<form class="author-form"><h2>公開するデータモード</h2><label>データモード<select data-published-mode><option value="test">test（開発・試遊）</option><option value="research">research（正式研究）</option></select></label><p>プロジェクトへ保存し、GitHubへ反映すると全プレイヤーに適用されます。既存の記録の区分は変わりません。</p><p>researchでも、研究説明の承認・サーバーの有効化・参加者の同意は別途必要です。</p><button type="submit" class="outline-button">プロジェクトへ保存</button></form>';const select=body.querySelector('select');select.value=publishedStudyMode(library);body.querySelector('form').onsubmit=async e=>{e.preventDefault();const previous=library;try{library={...library,dataCollection:{...library.dataCollection,mode:select.value}};await commit();window.dispatchEvent(new CustomEvent('namari-data-mode-change',{detail:{mode:select.value}}));render();message('データモードを保存しました。公開版への適用にはGitHubへの反映が必要です。');}catch(e){library=previous;message(e.message);}};}
  function glyphEditor(){
 const glyph=structuredClone(drafts['glyph:'+kana]||library.glyphs.find(g=>g.kana===kana)||{kana,normal:null,patterns:[]});
 const body=root.querySelector('[data-editor-body]');body.innerHTML=`${grid()}<label>その他の文字・拗音（例：きゅ）<input data-other-kana maxlength="8"><button data-open-kana>編集</button></label><form class="author-form" data-glyph-form><h2>「${esc(kana)}」を編集</h2><label>通常字形 SVG<input type="file" accept=".svg" data-normal></label><div class="author-preview" data-normal-preview>${image(glyph.normal,kana+' 通常字形')}</div><div data-pattern-rows></div><button type="button" data-add-pattern>＋ 発音パターンを追加</button><button class="primary-cta compact" type="submit">文字とすべてのパターンを保存</button><p>SVGは同じviewBoxと、同じ数・順序の閉じた輪郭pathで用意してください。文字・変換・外部参照は使えません。保存前に各組み合わせを確認します。</p></form>`;
 body.querySelectorAll('[data-kana-pick]').forEach(b=>{b.setAttribute('aria-pressed',String(kana===b.dataset.kanaPick));b.onclick=()=>{kana=b.dataset.kanaPick;render();};});
 body.querySelector('[data-open-kana]').onclick=()=>{const value=body.querySelector('[data-other-kana]').value.trim();if(value){kana=value;render();}};
 body.querySelector('[data-normal]').onchange=e=>uploading(e.target,p=>{glyph.normal=p;remember('glyph:'+kana,glyph);body.querySelector('[data-normal-preview]').innerHTML=image(p,kana);});
 const patternRows=()=>{const area=body.querySelector('[data-pattern-rows]');area.innerHTML=glyph.patterns.map((p,i)=>`<fieldset data-pattern-index="${i}"><legend>Pattern ${i+1}</legend><label>名称<input data-field="title" value="${esc(p.title)}" required></label><label>短い説明<input data-field="description" value="${esc(p.description)}"></label><label>所属グループ<select data-field="groupId" required><option value="">選んでください</option>${library.groups.map(g=>`<option value="${esc(g.id)}" ${p.groupId===g.id?'selected':''}>${esc(g.title)}</option>`).join('')}</select></label><label>変形後のSVG<input type="file" accept=".svg" data-pattern-file></label><div data-card-appearance-editor></div><div class="author-preview" data-pattern-preview>${image(p.svg,kana+' '+p.title)}</div><button type="button" data-remove-pattern>この文字からパターンを外す</button></fieldset>`).join('');area.querySelectorAll('fieldset').forEach(set=>{const index=Number(set.dataset.patternIndex);mountCardAppearanceEditor(set.querySelector('[data-card-appearance-editor]'),{value:glyph.patterns[index].cardAppearance,group:library.groups.find(g=>g.id===glyph.patterns[index].groupId),onUpload:uploading,onChange:value=>{glyph.patterns[index].cardAppearance=value;remember('glyph:'+kana,glyph);}});set.querySelectorAll('[data-field]').forEach(input=>input.oninput=()=>{glyph.patterns[index][input.dataset.field]=input.value;remember('glyph:'+kana,glyph);});set.querySelector('[data-pattern-file]').onchange=e=>uploading(e.target,p=>{glyph.patterns[index].svg=p;remember('glyph:'+kana,glyph);set.querySelector('[data-pattern-preview]').innerHTML=image(p,kana);});set.querySelector('[data-remove-pattern]').onclick=()=>{glyph.patterns.splice(index,1);remember('glyph:'+kana,glyph);patternRows();};});};patternRows();
 body.querySelector('[data-add-pattern]').onclick=()=>{glyph.patterns.push({id:uid(),title:'',description:'',groupId:library.groups[0]?.id||'',svg:null});remember('glyph:'+kana,glyph);patternRows();};
 body.querySelector('form').onsubmit=async e=>{e.preventDefault();try{
 if(!glyph.normal)throw new Error('通常字形のSVGを追加してください。');const normal=await loadGlyph(assetUrl(glyph.normal));
 for(const p of glyph.patterns){if(!p.svg||!p.title.trim()||!p.groupId)throw new Error('各パターンの名前・グループ・SVGを入力してください。');const custom=await loadGlyph(assetUrl(p.svg));if(normal.viewBox!==custom.viewBox)throw new Error('通常字形と変形後のSVGのviewBoxをそろえてください。');if(p.renderMode!=='symbol-switch')createMorph(normal.shapes.map(s=>s.d),custom.shapes.map(s=>s.d));}
 const index=library.glyphs.findIndex(g=>g.kana===kana);if(index>=0)library.glyphs[index]=glyph;else library.glyphs.push(glyph);await commit();forget('glyph:'+kana);render();message('字形とパターンを保存しました。');
 }catch(e){message(e.message);}};
 }
 function groupEditor(){
 const body=root.querySelector('[data-editor-body]');body.innerHTML=`<form class="author-form"><h2>発音パターンのグループ</h2><p>同じ発音の特徴をもつ文字をまとめられます。例えば「う・く・す」の丸い発音を同じグループに登録できます。字形の保存時に所属グループを選んでください。</p><div data-groups></div><button type="button" data-add-group>＋ グループを追加</button><button class="primary-cta compact">グループを保存</button></form>`;
 const draft=normalizePatternFolders(library.groups);const draw=()=>{body.querySelector('[data-groups]').innerHTML=draft.map((g,i)=>`<fieldset data-group-index="${i}"><label>名称<input data-group-title value="${esc(g.title)}" required></label><label>保存フォルダー名（英字）<input data-group-folder value="${esc(g.folderName)}" placeholder="pattern-U" pattern="[A-Za-z][A-Za-z0-9_-]{0,63}" maxlength="64" required><small>保存先：assets/namari/${esc(g.folderName)} ／ 英数字・ハイフン・アンダースコア</small></label><label>説明<input data-group-description value="${esc(g.description)}"></label><label>基本色<input type="color" data-group-color value="${esc(g.color)}"></label><div data-group-appearance></div></fieldset>`).join('');body.querySelectorAll('[data-group-index]').forEach(row=>{const g=draft[Number(row.dataset.groupIndex)];mountCardAppearanceEditor(row.querySelector('[data-group-appearance]'),{value:g.cardAppearance,group:g,allowInherit:false,onUpload:uploading,onChange:value=>{g.cardAppearance=value;}});row.querySelector('[data-group-title]').oninput=e=>g.title=e.target.value;row.querySelector('[data-group-folder]').oninput=e=>g.folderName=e.target.value;row.querySelector('[data-group-description]').oninput=e=>g.description=e.target.value;row.querySelector('[data-group-color]').oninput=e=>g.color=e.target.value;});};draw();body.querySelector('[data-add-group]').onclick=()=>{draft.push({id:uid(),title:'',folderName:'pattern-'+(draft.length+1),description:'',color:'#ffe08b'});draw();};body.querySelector('form').onsubmit=async e=>{e.preventDefault();try{library.groups=normalizePatternFolders(draft);await commit();render();message('グループと保存フォルダーを保存しました。');}catch(e){message(e.message);}};
 }
 function oneEditor(){
  disposeOne=mountModeOneAuthor(root.querySelector('[data-editor-body]'),{library,locals:localQuestions,initialId:editingOne,viewState:oneView,onUpload:uploading,onError:message,onReorder:async(mode,ids)=>{try{library={...library,levelOrder:{...library.levelOrder,mode1:{...library.levelOrder?.mode1,[mode]:ids}}};await commit();render();}catch(e){message(e.message);}},onDelete:async question=>{
   if(savingLevel||!await confirmQuestionDeletion(question.word))return;savingLevel=true;const previous=library;
   try{library=archiveModeOneLevel(library,question);await commit();if(localQuestions.some(q=>q.id===question.id)){try{await deleteDiyQuestion(question.id);}catch{}}localQuestions=await listDiyQuestions();editingOne=null;render();message('問題を削除しました。下の一覧から復元できます。');}catch(e){library=previous;message(e.message);}finally{savingLevel=false;}
  },onRestore:async id=>{
   if(savingLevel)return;savingLevel=true;const previous=library;
   try{const deleted=await listDiyQuestions({deleted:true}),record=library.archivedModeOneLevels.find(q=>q.id===id);if(record?.localOnly&&!deleted.some(q=>q.id===id))throw Error('このブラウザーに元のDIY問題がありません。作成したブラウザーで復元してください。');if(deleted.some(q=>q.id===id))await restoreDiyQuestion(id);library=restoreModeOneLevel(library,id);await commit();localQuestions=await listDiyQuestions();editingOne=id;render();message('問題を復元しました。');}catch(e){library=previous;message(e.message);}finally{savingLevel=false;}
  },onSave:async draft=>{
   if(savingLevel)return;savingLevel=true;const previous=library;let committed=false;
   root.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{
    if(draft.audioBlob){const file=new File([draft.audioBlob],draft.audioName||'recording.wav',{type:draft.audioBlob.type});draft.audio=await uploadAsset(file);draft.recordingId||=draft.id+'-recording-v1';}
    library=upsertModeOneQuestion(library,draft);await commit();committed=true;editingOne=draft.id;
    const local=localQuestions.find(q=>q.id===draft.id);let warning='';
    if(local)try{const saved=library.modeOneLevels.find(q=>q.id===draft.id),audioBlob=await fetch(assetUrl(saved.audio)).then(r=>{if(!r.ok)throw Error('録音を同期できません。');return r.blob();});await saveDiyQuestion({...reviseDiyQuestion(local,{...saved,audioBlob}),recordingId:saved.recordingId});localQuestions=await listDiyQuestions();}catch(e){warning=' · ブラウザー内のDIYへの同期は未確認です。';}
    render();message('Mode1の変更を保存しました。'+warning);
   }catch(e){if(!committed)library=previous;message(e.message);}finally{savingLevel=false;root.querySelectorAll('button').forEach(b=>b.disabled=false);}
  }});
 }
 function levelEditor(){
  disposeOne=mountModeTwoAuthor(root.querySelector('[data-editor-body]'),{library,viewState:twoView,onUpload:uploading,onError:message,
   onReorder:async ids=>{try{library={...library,levelOrder:{...library.levelOrder,mode2:ids}};await commit();render();}catch(e){message(e.message);}},
   onSave:async draft=>{const previous=library;try{library={...library,levels:library.levels.some(l=>l.id===draft.id)?library.levels.map(l=>l.id===draft.id?{...draft,updatedAt:new Date().toISOString()}:l):[...library.levels,draft]};await commit();render();message('変更を保存しました。');}catch(e){library=previous;throw e;}},
   onDelete:async(id,word)=>{if(!await confirmQuestionDeletion(word))return;try{if(!library.levels.some(l=>l.id===id)){const builtin=modeTwoAuthorQuestions(library).find(l=>l.id===id);library={...library,levels:[...library.levels,builtin]};}library=archiveLevel(library,id);await commit();render();}catch(e){message(e.message);}},
   onRestore:async id=>{try{library=restoreLevel(library,id);await commit();render();}catch(e){message(e.message);}}
  });
 }

 render();
 }catch(e){root.textContent=e.message;}
}
