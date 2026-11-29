import {gameLanguage,translateText} from './uiLocale.js';
const preserve='script,style,svg,canvas,[contenteditable="true"],[data-i18n-preserve],.home-wordmark,.brand-button,.mode2-level-tile>b,.chapter-level-card b,.diy-saved-glyph,.diy-saved-question b,.author-question-tile b';
const attributes=['aria-label','title','placeholder','alt'];
const originals=new WeakMap(),originalAttributes=new WeakMap();let installed=null;
export function localizeUI(root=globalThis.document?.body){
 if(!root)return;const document=root.ownerDocument||root;
 function protectedNode(node){return (node.nodeType===1?node:node.parentElement)?.closest?.(preserve);}
 function text(node){if(protectedNode(node)||node.parentElement?.closest?.('textarea,input,.m3-word-row,.m3-emphasis-kana,.pitch-column>b'))return;const previous=originals.get(node),source=previous&&node.data===previous.rendered?previous.source:node.data,rendered=translateText(source);originals.set(node,{source,rendered});if(node.data!==rendered)node.data=rendered;}
 function element(node){if(protectedNode(node))return;let saved=originalAttributes.get(node);if(!saved){saved={};originalAttributes.set(node,saved);}for(const attr of attributes){if(!node.hasAttribute(attr))continue;const value=node.getAttribute(attr),previous=saved[attr],source=previous&&value===previous.rendered?previous.source:value,rendered=translateText(source);saved[attr]={source,rendered};if(value!==rendered)node.setAttribute(attr,rendered);}}
 if(root.nodeType===3){text(root);return;}if(protectedNode(root))return;if(root.nodeType===1)element(root);
 const walker=document.createTreeWalker(root,5);let node;while(node=walker.nextNode())node.nodeType===3?text(node):element(node);
}
export function installLocalization(document=globalThis.document){
 if(!document||installed)return installed;const update=()=>{document.documentElement.lang=gameLanguage();localizeUI(document.body);};
 const observer=new MutationObserver(records=>{const roots=new Set();for(const r of records){if(r.type==='characterData'||r.type==='attributes')roots.add(r.target);else for(const node of r.addedNodes)roots.add(node);}for(const node of roots)if(node.isConnected)localizeUI(node);});
 observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
 window.addEventListener('namari-language-change',update);update();installed={refresh:update,dispose(){observer.disconnect();window.removeEventListener('namari-language-change',update);installed=null;}};return installed;
}
