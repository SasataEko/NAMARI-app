import './studyUI.css';
export function showModeOneCompletion({onHome,onModeTwo}){
 const dialog=document.createElement('dialog');dialog.className='study-dialog mode-one-completion';dialog.setAttribute('aria-labelledby','mode-one-completion-title');
 const title=document.createElement('h2');title.id='mode-one-completion-title';title.textContent='Mode1 おつかれさま！';
 const text=document.createElement('p');text.textContent='続けて、みんなの聞こえ方も見てみよう。';
 const actions=document.createElement('div');actions.className='mode-one-completion-actions';let chosen=false;
 const add=(label,kind,go)=>{const button=document.createElement('button');button.type='button';button.className='mode-one-completion-'+kind;button.textContent=label;button.onclick=()=>{if(chosen)return;chosen=true;dialog.close();dialog.remove();go();};actions.append(button);return button;};
 const modeTwo=add('Mode2を体験する','continue',onModeTwo);add('メインメニューへ','home',onHome);
 dialog.append(title,text,actions);dialog.addEventListener('cancel',e=>e.preventDefault());document.body.append(dialog);dialog.showModal();modeTwo.focus();return dialog;
}

export function showModeTwoCompletion({onHome,onModeOne}){
 const dialog=showModeOneCompletion({onHome,onModeTwo:onModeOne});
 dialog.querySelector('h2').textContent='Mode2 おつかれさま！';
 dialog.querySelector('p').textContent='次は、発音の特徴を見つけるMode1も試してみよう。';
 dialog.querySelector('.mode-one-completion-continue').textContent='Mode1を体験する';
 return dialog;
}
