import {runConnectionCheck,deleteOwnProofDocument} from '../src/firebaseProof/runConnectionCheck.js';
const status=document.querySelector('#status'),run=document.querySelector('#run'),ready=document.querySelector('#rules-ready'),remove=document.querySelector('#remove'),result=document.querySelector('#result'),target=document.querySelector('#target'),list=document.querySelector('#steps');
let current=null,busy=false;
const local=import.meta.env.DEV&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
if(!local){status.textContent='这个诊断页仅允许在本地开发服务器运行。';ready.disabled=true;}
else{
  ready.onchange=()=>{run.disabled=busy||!ready.checked;status.textContent=ready.checked?'可以开始测试':'等待发布规则';};
  run.onclick=async()=>{
    busy=true;run.disabled=remove.disabled=true;list.replaceChildren();result.textContent='';status.textContent='正在测试…';current=null;
    try{
      const report=await runConnectionCheck({onDocument:doc=>{current=doc;target.textContent='控制台查看路径：'+doc.path;},onStep:s=>{const li=document.createElement('li');li.textContent=s.status+' · '+s.label+(s.detail?'：'+s.detail:'');list.append(li);}});
      current=report;result.textContent=JSON.stringify(report,null,2);status.textContent='通过：匿名登录、真实写入与服务器读回、安全拒绝检查均完成。';
    }catch(e){status.textContent='未通过：'+(e.code||e.message);result.textContent='没有将任何游戏回答迁入 Firebase。\n如果写入超时，不能据此认定未保存；请先查看上方测试路径。\n排查步骤见 FIREBASE_PHASE1_操作指南.txt。';}
    finally{busy=false;run.disabled=!ready.checked;remove.disabled=!current;}
  };
  remove.onclick=async()=>{remove.disabled=true;try{await deleteOwnProofDocument(current);status.textContent='本次测试文档已删除，服务器确认不存在。';}catch(e){status.textContent='删除尚未确认：'+(e.code||e.message);remove.disabled=false;}};
}
