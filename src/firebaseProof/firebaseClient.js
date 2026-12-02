import {getApps,initializeApp} from 'firebase/app';
import {initializeAuth,getAuth,browserLocalPersistence,inMemoryPersistence} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';
import {firebaseConfig} from './firebaseConfig.js';
import {PROOF_APP_NAME,FIRESTORE_DATABASE_ID} from './connectionContract.js';

// Lazy, named app: importing this module neither logs in nor changes a game ID.
export async function createProofClient({name=PROOF_APP_NAME,memory=false}={}){
  const app=getApps().find(a=>a.name===name)||initializeApp(firebaseConfig,name);
  let auth;
  try{auth=initializeAuth(app,{persistence:memory?inMemoryPersistence:browserLocalPersistence});}
  catch(error){if(error.code!=='auth/already-initialized')throw error;auth=getAuth(app);}
  await auth.authStateReady();
  return {app,auth,db:getFirestore(app,FIRESTORE_DATABASE_ID)};
}
