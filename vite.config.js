import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import { defineConfig } from 'vite';
import { localAuthoring } from './server/localAuthoring.js';
export default defineConfig({base:'/NAMARI-app/',plugins:[localAuthoring(),{name:'omit-public-research-documents',closeBundle(){if(process.env.VITE_COLLECTION_EDITION==='research')return;const out=path.resolve('dist');for(const name of ['research-protocol.json','research-protocol-research.json']){const target=path.resolve(out,'content',name);if(!target.startsWith(out+path.sep))throw Error('Invalid output path');fs.rmSync(target,{force:true});}}}],build:{rollupOptions:{input:Object.fromEntries(['index.html','scripts/all-stroke-preview.html','scripts/ichibu-stroke-preview.html'].map(path=>[path,fileURLToPath(new URL(path,import.meta.url))]))}},server:{watch:{ignored:['**/public/uploads/**','**/public/content/**','**/authoring-backups/**']}}});
