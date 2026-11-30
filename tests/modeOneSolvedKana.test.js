import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync('src/modeOne.js','utf8'),sync=source.slice(source.indexOf(' function syncKanaButtons(){'),source.indexOf(' async function pick(')),pick=source.slice(source.indexOf(' async function pick('),source.indexOf('\n const reveal=mountAnswerReveal'));
test('solved kana remain disabled and grey through replays, waiting and later answers',()=>{
 const buttons=[0,1,2].map(()=>({classes:new Set(),attrs:{},classList:{toggle(name,on){on?this.owner.classes.add(name):this.owner.classes.delete(name);}},setAttribute(k,v){this.attrs[k]=v;}}));buttons.forEach(b=>b.classList.owner=b);
 const c=vm.createContext({buttons,solved:new Set([0]),busy:false,heard:true,revealed:false,q:{targets:[0,2]}});vm.runInContext(sync,c);c.syncKanaButtons();assert.equal(buttons[0].disabled,true);assert.ok(buttons[0].classes.has('is-solved'));assert.equal(buttons[1].disabled,false);assert.equal(buttons[2].disabled,false);
 c.busy=true;c.syncKanaButtons();assert.ok(buttons.every(b=>b.disabled));c.busy=false;c.heard=false;c.syncKanaButtons();assert.ok(buttons.every(b=>b.disabled));c.heard=true;c.solved.add(2);c.syncKanaButtons();assert.equal(buttons[0].disabled,true);assert.equal(buttons[2].disabled,true);assert.equal(buttons[1].disabled,false);
});
test('clicking a solved kana cannot record another answer or open its card',async()=>{
 const c=vm.createContext({busy:false,heard:true,alive:()=>true,solved:new Set([0]),session:{answer(){throw Error('must not record');}},showCard(){throw Error('must not open');}});vm.runInContext(pick,c);await c.pick(0,{},{});
});
