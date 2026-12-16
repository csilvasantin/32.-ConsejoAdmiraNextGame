import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
test('Live empieza plegado y no pertenece a la lista regenerada ni a las preferencias',()=>{
  assert.match(html,/id="icqLiveToggle" aria-expanded="false"/);
  assert.match(html,/id="icqLiveBody" hidden/);
  assert.match(html,/<\/section>\s*<div id="clist"><\/div>/);
  assert.doesNotMatch(html,/var ICQ_FOLD=\{[^}]*live/i);
  assert.match(html,/function minimize\(key\)\{ if\(key==='icq'\) icqLiveFold/);
  assert.match(html,/function closeIcq\(\)\{\s*icqLiveFold/);
});
test('Live solo se conecta a petición y retira el marco al plegar o salir',()=>{
  const nodes=new Map(), listeners={};
  const qs=k=>{
    if(!nodes.has(k))nodes.set(k,{setAttribute(a,v){this[a]=v},replaceChildren(...args){this.children=args}});
    return nodes.get(k);
  };
  const doc={addEventListener(k,f){listeners[k]=f},createElement:t=>({tag:t})};
  const ctx={qs,icqgLive:()=>true,window:doc,document:doc};
  vm.runInNewContext(html.slice(html.indexOf('function icqLiveReset('),html.indexOf('function wireIcq(){')),ctx);
  ctx.wireIcqLive();ctx.icqLiveFold();
  const toggle=qs('#icqLiveToggle'),view=qs('#icqLiveView');
  for(const event of ['click','visibilitychange','pagehide']){
    toggle.onclick();assert.equal(view.children.length,0);
    qs('#icqLiveConnect').onclick();
    assert.equal(view.children[0].src,'http://127.0.0.1:17895/');
    doc.hidden=true;
    if(event==='click')toggle.onclick();else listeners[event]();
    assert.equal(view.children.length,0);
    assert.equal(toggle['aria-expanded'],'false');
  }
});
