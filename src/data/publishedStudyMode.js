// Project-owned setting: publish library.json to switch the public application.
export const publishedStudyMode=library=>library?.dataCollection?.mode==='research'?'research':'test';
