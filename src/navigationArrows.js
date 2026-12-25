import './navigationArrows.css';
// A real layout row reserves space for navigation, rather than painting over content.
export function installNavigationArrows(root){
 let queued=false;
 const update=()=>{
  queued=false;const page=root.querySelector('main');if(!page)return;
  const button=page.querySelector('.title-return,.back-circle,[data-back]');if(!button)return;
  button.classList.add('navigation-back');button.style.removeProperty('--back-top');button.style.removeProperty('--back-left');
  if(!button.getAttribute('aria-label'))button.setAttribute('aria-label',button.textContent.replace(/←/g,'').trim()||'戻る');
  let row=page.querySelector(':scope>.page-navigation');
  if(!row){row=document.createElement('div');row.className='page-navigation';const title=document.createElement('div');title.className='navigation-title';title.setAttribute('role','heading');title.setAttribute('aria-level','1');row.append(title);const header=page.querySelector('.app-header'),anchor=header?.closest('[data-lesson-header]')||(header&&[...page.children].find(child=>child===header||child.contains(header))); if(anchor)anchor.after(row);else page.prepend(row);}
  if(button.parentElement!==row)row.prepend(button);
  const source=page.navigationTitleSource?.isConnected?page.navigationTitleSource:[...page.querySelectorAll('.m3-listen-question,h1')].find(e=>e.getClientRects().length&&!e.closest('dialog,[data-preview]'));
  if(source){page.navigationTitleSource=source;source.classList.add('navigation-source-title');const title=row.querySelector('.navigation-title');if(title.innerHTML!==source.innerHTML)title.innerHTML=source.innerHTML;title.hidden=false;}
  else row.querySelector('.navigation-title').hidden=true;
  page.classList.add('navigation-page');
 };
 const schedule=()=>{if(!queued){queued=true;queueMicrotask(update);}};
 const observer=new MutationObserver(schedule);observer.observe(root,{childList:true,subtree:true,characterData:true});schedule();
 return ()=>observer.disconnect();
}
