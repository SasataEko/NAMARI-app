// Uses the owner's local Application Default Credentials; never a key in the repository.
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {hash} from '../src/contract.js';
import {csvHeader,csvRow} from '../src/csv.js';
const args=process.argv.slice(2),action=args.shift(),option=k=>args[args.indexOf(k)+1];
const project=option('--project'),emulator=process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8088'&&project==='demo-namari-migration';if(project!=='namari-70ee8'&&!emulator)throw Error('Pass --project namari-70ee8 explicitly (isolated emulator project is test-only).');
initializeApp({projectId:project,...emulator?{}:{credential:applicationDefault()}});const db=getFirestore();
if(action==='invites'){
 const count=Number(option('--count')),version=option('--version'),source=option('--source')||'research',base=option('--base'),shared=args.includes('--shared');
 if(shared&&(source!=='research'||count!==1))throw Error('Shared research link requires --source research --count 1');
 if(!Number.isInteger(count)||count<1||count>300||!version||!['research','pilot'].includes(source)||!/^https:\/\//.test(base||''))throw Error('Specify --count 1..300 --version APPROVED_VERSION --source research|pilot --base HTTPS_RESEARCH_LINK');
 const batch=db.batch(),rows=['invite_number,source,expires_at,private_link'],expires=new Date(Date.now()+14*86400000).toISOString();
 for(let n=1;n<=count;n++){const token=randomBytes(32).toString('hex'),url=new URL(base);url.searchParams.set('study_invite',token);batch.create(db.doc('study_invites/'+hash(token)),{source,shared,allowedAppVersions:[version],protocolVersion:'2026-12-01-oral-v1',expires_at:expires,includeInDisplay:source==='research'});rows.push([n,source,expires,url.href].join(','));}
 fs.mkdirSync('.research-data',{recursive:true});const output=path.resolve('.research-data','private-invites-'+Date.now()+'.csv');await batch.commit();fs.writeFileSync(output,'\uFEFF'+rows.join('\r\n'));console.log('Private '+(shared?'shared research':'one-use')+' links saved locally: '+output+' (never commit or publish this file)');
}else if(action==='export'){
 const dataset=option('--dataset');if(!['study_records','public_records','test_records','legacy_public_mode2_records','legacy_study_mode2_records'].includes(dataset))throw Error('Choose one dataset.');
 const out=path.resolve('.research-data',dataset+'-'+new Date().toISOString().replaceAll(':','-')+'.csv');fs.mkdirSync(path.dirname(out),{recursive:true});
 const fd=fs.openSync(out,'wx');let cursor=null,n=0;fs.writeSync(fd,csvHeader());
 try{for(;;){let q=db.collection(dataset).orderBy('__name__').limit(200);if(cursor)q=q.startAfter(cursor);const s=await q.get();for(const d of s.docs){fs.writeSync(fd,csvRow(d.data()).join(',')+'\r\n');n++;}if(s.size<200)break;cursor=s.docs.at(-1);}}finally{fs.closeSync(fd);}
 console.log(JSON.stringify({dataset,rows:n,path:out}));
}else if(action==='configure'){
 const config=JSON.parse(fs.readFileSync(option('--file'),'utf8'));
 if(typeof config.enabled!=='boolean'||!['publicVersions','studyVersions'].every(k=>Array.isArray(config[k])&&config[k].every(s=>typeof s==='string'&&s.length<100)))throw Error('INVALID_CONFIG');
 await db.doc('runtime/config').set(config);console.log('Runtime version allow-list updated; raw records unchanged.');
}else if(action==='enroll'){
 const uid=option('--uid'),access=JSON.parse(fs.readFileSync(option('--file'),'utf8'));
 if(!/^[A-Za-z0-9_-]{10,128}$/.test(uid)||access.status!=='active'||!['research','pilot','speaker'].includes(access.studySource)||!Array.isArray(access.allowedAppVersions)||!access.protocolVersion||!access.studyParticipantId)throw Error('INVALID_ENROLLMENT');
 await db.doc('participant_access/'+uid).set(access,{merge:true});console.log('Research enrollment saved; public origin cannot grant this permission.');
}else throw Error('Actions: export / configure / enroll / invites.');
