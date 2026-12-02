import {deleteApp} from 'firebase/app';
import {signInAnonymously,deleteUser} from 'firebase/auth';
import {doc,collection,setDoc,updateDoc,getDocFromServer,getDocs,deleteDoc,serverTimestamp} from 'firebase/firestore';
import {createProofClient} from './firebaseClient.js';
import {proofPath,proofData,verifyProof,permissionDenied,withDeadline,FIREBASE_PROJECT_ID,FIRESTORE_DATABASE_ID} from './connectionContract.js';

export async function runConnectionCheck({onStep=()=>{},onDocument=()=>{}}={}){
  const steps=[],metrics={};let unauthenticated=null,other=null;
  const step=(label,status,detail='')=>{const row={label,status,detail};steps.push(row);onStep(row);};
  const timed=async(label,work)=>{const at=performance.now();const result=await withDeadline(work,label);metrics[label]=+((performance.now()-at)/1000).toFixed(3);return result;};
  const deny=async(label,work,unexpectedCleanup)=>{
    try{await withDeadline(Promise.resolve().then(work),label);}
    catch(error){if(permissionDenied(error)){step(label,'通过','服务器拒绝了不应允许的访问');return;}throw error;}
    if(unexpectedCleanup)await unexpectedCleanup().catch(()=>{});
    throw Object.assign(Error(label+'未被阻止，请重新检查已发布的规则。'),{code:'proof/unsafe-rules'});
  };
  try{
    const client=await createProofClient(),user=await timed('匿名登录',client.auth.currentUser?Promise.resolve(client.auth.currentUser):signInAnonymously(client.auth).then(r=>r.user));
    if(!user.isAnonymous)throw Object.assign(Error('连接测试只能使用独立匿名身份。'),{code:'proof/not-anonymous'});
    const runId=crypto.randomUUID(),path=proofPath(user.uid,runId),ref=doc(client.db,...path),target={projectId:FIREBASE_PROJECT_ID,databaseId:FIRESTORE_DATABASE_ID,uid:user.uid,runId,path:path.join('/')};
    onDocument(target);step('匿名身份','通过','UID：'+user.uid);
    unauthenticated=await createProofClient({name:'namari-proof-unauth-'+runId,memory:true});
    // Check before creating anything: permissive test-mode rules stop the run here.
    await deny('未登录访问应被拒绝',()=>getDocFromServer(doc(unauthenticated.db,...path)));
    await timed('写入并取得服务器确认',setDoc(ref,proofData(user.uid,runId,serverTimestamp())));
    step('写入独立测试文档','通过','仅 dataset=dev；没有游戏回答');
    const snapshot=await timed('从服务器读取',getDocFromServer(ref));
    if(!snapshot.exists()||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)throw Error('尚未取得已保存的服务器文档');
    verifyProof(snapshot.data(),user.uid,runId);step('服务器读回校验','通过','字段及服务端时间戳一致，非缓存结果');
    const invalidId=runId+'-invalid',invalidRef=doc(client.db,...proofPath(user.uid,invalidId));
    await deny('额外字段应被拒绝',()=>setDoc(invalidRef,{...proofData(user.uid,invalidId,serverTimestamp()),unexpected:true}),()=>deleteDoc(invalidRef));
    await deny('修改已创建文档应被拒绝',()=>updateDoc(ref,{purpose:'changed'}));
    await deny('批量列出测试文档应被拒绝',()=>getDocs(collection(client.db,'connectionChecks',user.uid,'runs')));
    await deny('游戏回答区域应关闭',()=>getDocFromServer(doc(client.db,'responses','phase-one-'+runId)));
    other=await createProofClient({name:'namari-proof-other-'+runId,memory:true});
    const stranger=await timed('第二个临时匿名身份',signInAnonymously(other.auth).then(r=>r.user));
    if(stranger.uid===user.uid)throw Error('隔离身份建立失败');
    await deny('其他匿名用户应无法读取',()=>getDocFromServer(doc(other.db,...path)));
    return {...target,metrics,steps,passed:true,createdAt:snapshot.data().createdAt.toDate().toISOString()};
  }catch(error){step('本次检查','失败',error.code||error.message);throw error;}
  finally{
    if(other){if(other.auth.currentUser)await withDeadline(deleteUser(other.auth.currentUser),'删除临时匿名身份',8000).catch(()=>{});await deleteApp(other.app).catch(()=>{});}
    if(unauthenticated)await deleteApp(unauthenticated.app).catch(()=>{});
  }
}

export async function deleteOwnProofDocument(result){
  const client=await createProofClient();
  if(!client.auth.currentUser||client.auth.currentUser.uid!==result.uid)throw Error('请使用创建这份测试文档的同一个匿名身份。');
  const ref=doc(client.db,...proofPath(result.uid,result.runId));
  await withDeadline(deleteDoc(ref),'删除本人测试文档');
  const snapshot=await withDeadline(getDocFromServer(ref),'确认测试文档已删除');
  if(snapshot.exists())throw Error('删除结果尚未确认');return true;
}
