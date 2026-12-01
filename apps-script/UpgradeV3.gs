
// Owner editor entry points. Never deletes or migrates existing raw answers.
function enableSharedModeTwoStats(){
 var p=PropertiesService.getScriptProperties(),channel=collectionChannel_(),expected=channel==='research'?'1pWlNvuP3gzEflsfwINE4_Id4-W5R-8I6ShMduNJGNFA':'1k0rCml25OWoZT7sWXz61pjUSOQ3uXBxt2peJdvk8jso';
 if(p.getProperty('SPREADSHEET_ID')!==expected)throw new Error('WRONG_DATABASE_PROJECT');
 p.setProperty('PUBLIC_SPREADSHEET_ID','1k0rCml25OWoZT7sWXz61pjUSOQ3uXBxt2peJdvk8jso');p.setProperty('RESEARCH_SPREADSHEET_ID','1pWlNvuP3gzEflsfwINE4_Id4-W5R-8I6ShMduNJGNFA');p.setProperty('SHARED_RESEARCH_CONSENT_VERSION','2026-12-01-web-v1');p.setProperty('MODE2_SHARED_ENABLED','true');return verifySetup();
}
function upgradePublicCollectionV3(){setupPublicCollection();enableSharedModeTwoStats();installSummaryRefresh_();return verifySetup();}
function upgradeResearchEvaluationV3(){
 var p=PropertiesService.getScriptProperties();if(collectionChannel_()!=='research'||p.getProperty('SPREADSHEET_ID')!=='1pWlNvuP3gzEflsfwINE4_Id4-W5R-8I6ShMduNJGNFA')throw new Error('RESEARCH_PROJECT_REQUIRED');
 var current=p.getProperty('FROZEN_APP_VERSION');if(['2026.12.01-research-v1','2026.12.01-research-v2','2026.12.01-research-v3'].indexOf(current)<0)throw new Error('UNEXPECTED_FROZEN_VERSION');
 var prior=JSON.parse(p.getProperty('RESEARCH_PRIOR_APP_VERSIONS')||'[]');['2026.12.01-research-v1','2026.12.01-research-v2'].forEach(function(v){if(prior.indexOf(v)<0)prior.push(v);});p.setProperty('RESEARCH_PRIOR_APP_VERSIONS',JSON.stringify(prior));p.setProperty('FROZEN_APP_VERSION','2026.12.01-research-v3');
 // Researcher explicitly requested oral explanation and removal of all in-app forms.
 p.setProperty('RESEARCH_PARTICIPATION_METHOD','oral_explanation');p.setProperty('RESEARCH_ORAL_PROTOCOL_VERSION','2026-12-01-oral-v1');p.setProperty('RESEARCH_ENABLED','true');p.setProperty('RESEARCH_PROTOCOL_APPROVED','true');p.setProperty('RESEARCH_CONSENT_VERSION','2026-12-01-web-v1');if(!p.getProperty('RESEARCH_APPROVED_AT'))p.setProperty('RESEARCH_APPROVED_AT',new Date().toISOString());
 setupResearchCollection();enableSharedModeTwoStats();installSummaryRefresh_();return verifySetup();
}
