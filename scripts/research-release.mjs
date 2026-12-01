import fs from 'node:fs';
export function validateResearchRelease(r){
 if(typeof r.enabled!=='boolean'||!/^research-evaluation-[a-zA-Z0-9.-]+$/.test(r.ref)||!/^2026\.[a-zA-Z0-9.-]+$/.test(r.appVersion)||r.base!=='/NAMARI-app/research/')throw Error('Invalid frozen research release');return r;
}
if(process.argv[2]==='outputs'){
 const r=validateResearchRelease(JSON.parse(fs.readFileSync('research-release.json','utf8')));
 if(!process.env.GITHUB_OUTPUT)throw Error('GITHUB_OUTPUT required');
 fs.appendFileSync(process.env.GITHUB_OUTPUT,'enabled='+r.enabled+'\nref='+r.ref+'\nversion='+r.appVersion+'\n');
}
