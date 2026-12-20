import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const source = readFileSync(new URL('./auth-gate.js',import.meta.url),'utf8');
const flush = async () => {for(let i=0;i<8;i++) await new Promise(resolve=>setImmediate(resolve));};
function harness({hangChallenge=false,embedded=false}={}) {
  const nodes=new Map(), scripts=[], calls=[], timers=[];
  class Element {
    constructor(tag){this.tagName=tag;this.classList={add(){},remove(){},contains(){return false;}};}
    set innerHTML(value){this.html=value;for(const m of value.matchAll(/id="([^"]+)"/g)) {const child=new Element('div');child.id=m[1];nodes.set(child.id,child);}}
    get innerHTML(){return this.html||'';}
    appendChild(el){if(el.id)nodes.set(el.id,el);if(el.tagName==='script')scripts.push(el);}
    querySelector(selector){return selector==='canvas.emb'?{getContext:()=>null}:null;}
    remove(){nodes.delete(this.id);}
    setAttribute(){}
  }
  const classes=new Set();
  const doc={body:new Element('body'),head:new Element('head'),documentElement:{classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)}},
    createElement:tag=>new Element(tag),getElementById:id=>nodes.get(id),addEventListener(){},cookie:''};
  const sandbox={document:doc,console,URL,AbortController,location:{pathname:'/control/',search:'',hash:'',reload:()=>assert.fail('no recarga')},localStorage:{getItem:()=>null},
    requestAnimationFrame:()=>1,cancelAnimationFrame(){},setInterval:()=>1,clearInterval(){},
    setTimeout:(fn,ms)=>{const t={fn,ms};timers.push(t);return t;},clearTimeout:t=>{t.cancelled=true;},
    fetch:(url,init)=>{
      calls.push({url,init});
      if(url==='/puerta/estado')return Promise.resolve({ok:true,json:async()=>({ok:true,tipo:'persona'})});
      if(url==='/auth/challenge'){
        if(hangChallenge)return new Promise((resolve,reject)=>init.signal.addEventListener('abort',()=>reject(Error('timeout'))));
        return Promise.resolve({ok:true,json:async()=>({state:'unit-state',nonce:'unit-nonce'})});
      }
      return Promise.resolve({ok:false,json:async()=>({ok:false})});
    }};
  sandbox.window=sandbox; sandbox.self=sandbox; sandbox.top=embedded?{}:sandbox;
  vm.runInNewContext(source,sandbox);
  return {sandbox,nodes,scripts,calls,classes,timers,google(){sandbox.google={accounts:{id:{initialize:opts=>{sandbox.googleOptions=opts;},renderButton(){}}}};},runTimer(ms){const t=timers.find(t=>t.ms===ms&&!t.cancelled);assert.ok(t,'temporizador '+ms);t.cancelled=true;t.fn();}};
}
test('una sesión www existente puede reabrir Google sin cerrar sesiones ni conceder permisos remotos',async()=>{
  const h=harness();await flush();assert.equal(h.classes.has('gate-locked'),false);
  assert.equal(h.sandbox.admiraGateLogin(),true);
  assert.equal(h.classes.has('gate-locked'),true);assert.ok(h.nodes.has('admira-gate'));
  assert.equal(h.sandbox.admiraGateCsrf(),'');
  h.google();h.scripts.find(s=>s.src?.includes('accounts.google.com')).onload();await flush();
  assert.equal(h.sandbox.googleOptions.nonce,'unit-nonce');
  assert.equal(h.sandbox.googleOptions.ux_mode,'redirect');
  assert.equal(h.sandbox.googleOptions.auto_select,false);
  assert.equal(h.sandbox.admiraGateCsrf(),'','Google aún no ha autenticado');
  assert.ok(h.calls.some(c=>c.url==='/auth/challenge'&&c.init.credentials==='include'));
  assert.ok(!h.calls.some(c=>c.url.includes('logout')||c.url.includes('/puerta/salir')));
});
test('Google que no carga termina con error y reintento, no con barra infinita',async()=>{
  const h=harness();await flush();h.sandbox.admiraGateLogin();h.runTimer(8000);await flush();
  assert.match(h.nodes.get('admira-err').textContent,/Google no responde/);
  assert.equal(h.nodes.get('admira-gretry').hidden,false);
  const before=h.scripts.length;h.nodes.get('admira-gretry').onclick();assert.equal(h.scripts.length,before+1);
});
test('un challenge colgado también sale con reintento sin desbloquear control',async()=>{
  const h=harness({hangChallenge:true});await flush();h.google();h.sandbox.admiraGateLogin();h.runTimer(6000);await flush();
  assert.match(h.nodes.get('admira-err').textContent,/acceso seguro/);
  assert.equal(h.nodes.get('admira-gretry').hidden,false);
  assert.equal(h.classes.has('gate-locked'),true);
  assert.equal(h.sandbox.admiraGateCsrf(),'');
});

test('en una ventana incrustada el acceso se ofrece en otra pestaña, sin Google dentro del iframe',async()=>{
  const h=harness({embedded:true});await flush();h.sandbox.location.href='https://www.admira.live/control/';
  h.sandbox.admiraGateLogin();await flush();
  const link=h.nodes.get('admira-gexternal');assert.ok(link);
  assert.equal(link.href,'https://www.admira.live/control/');
  assert.equal(h.scripts.filter(s=>s.src?.includes('accounts.google.com')).length,0);
  assert.ok(!h.calls.some(c=>c.url==='/auth/challenge'));
  assert.equal(h.sandbox.admiraGateCsrf(),'');assert.equal(h.classes.has('gate-locked'),true);
});
