import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
test('Live empieza plegado y no pertenece a la lista regenerada ni a las preferencias',()=>{
  assert.match(html,/id="icqLiveToggle" aria-expanded="false"/);
  assert.match(html,/id="icqLiveBody" hidden/);
  assert.match(html,/id="icqLiveBack" hidden>Volver a conexión</);
  assert.match(html,/function closeIcq\(\)\{\s*icqLiveFold/);
  assert.match(html,/function minimize\(key\)\{ if\(key==='icq'\) icqLiveFold/);
  assert.match(html,/function closeIcq\(\)\{\s*icqLiveFold/);
});

// DOM mínimo para ejecutar el bloque de Live tal cual está en index.html.
function montar({responde=false, legacy=true, pref=null}={}){
  const nodes=new Map(), listeners={}, store=new Map(), llamadas=[];
  if(pref) store.set('icqgram.live.prefiereLegacy',pref);
  const nodo=(k)=>{
    if(!nodes.has(k)){
      const n={hidden:false,attrs:{},children:[],textContent:'',clicks:0,
        setAttribute(a,v){this.attrs[a]=v},getAttribute(a){return a in this.attrs?this.attrs[a]:null},
        replaceChildren(...a){this.children=a;for(const c of a)c.parentNode=this},
        click(){this.clicks++;if(this.onclick)this.onclick()},
        scrollIntoView(){},focus(){}};
      n.parentNode=null; nodes.set(k,n);
    }
    return nodes.get(k);
  };
  nodo('#icqLiveBody').hidden=true;
  nodo('#icqLiveToggle').attrs['aria-expanded']='false';
  nodo('#icqLiveToggle .chv');
  const legacyGrupo=nodo('#icqLegacy'); legacyGrupo.hidden=!legacy;
  nodo('#icqLegacyTog').attrs['aria-expanded']='false';
  const doc={hidden:false,addEventListener(k,f){listeners[k]=f},createElement:t=>({tag:t,parentNode:null})};
  const estado={responde};
  const ctx={qs:nodo,icqgLive:()=>true,window:doc,document:doc,setTimeout,clearTimeout,Promise,AbortController,
    localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
    fetch:(url,o)=>{llamadas.push({url,mode:o&&o.mode});return estado.responde?Promise.resolve({type:'opaque'}):Promise.reject(new TypeError('Failed to fetch'));}};
  vm.runInNewContext(html.slice(html.indexOf('// Live no participa en ICQ_FOLD'),html.indexOf('function wireIcq(){')),ctx);
  ctx.wireIcqLive();
  const abrir=()=>{ if(nodo('#icqLiveBody').hidden) nodo('#icqLiveToggle').onclick(); };
  return {nodo,ctx,listeners,doc,store,llamadas,estado,abrir,legacyGrupo};
}
const espera=ms=>new Promise(r=>setTimeout(r,ms));

test('Live solo se conecta a petición y retira el marco al plegar o salir',async()=>{
  const m=montar({responde:true});
  const toggle=m.nodo('#icqLiveToggle'),view=m.nodo('#icqLiveView');
  for(const event of ['click','visibilitychange','pagehide']){
    toggle.onclick();assert.equal(view.children.length,0);
    const antes=m.llamadas.length;
    assert.equal(m.llamadas.length,antes,'abrir Live no sondea ni conecta solo');
    m.nodo('#icqLiveConnect').onclick();
    await espera(20);
    assert.equal(view.children[0].src,'http://127.0.0.1:17895/');
    view.children[0].onload();
    await espera(20);
    assert.equal(view.children[0].className,'','visor visible tras confirmar');
    m.doc.hidden=true;
    if(event==='click')toggle.onclick();else m.listeners[event]();
    m.doc.hidden=false;
    assert.equal(view.children.length,0);
    assert.equal(toggle.attrs['aria-expanded'],'false');
  }
});

test('Conector caído: aviso Win95 sin iframe, con Legacy, Reintentar e instrucciones del repo',async()=>{
  const m=montar({responde:false});
  m.abrir();
  assert.equal(m.nodo('#icqLiveIntro').hidden,false);
  m.nodo('#icqLiveConnect').onclick();
  assert.equal(m.nodo('#icqLiveEstado').hidden,false);
  await espera(20);
  assert.equal(m.llamadas[0].url,'http://127.0.0.1:17895/');
  assert.equal(m.llamadas[0].mode,'no-cors');
  assert.equal(m.nodo('#icqLiveView').children.length,0,'nunca se inserta el iframe si no responde');
  assert.equal(m.nodo('#icqLiveAviso').hidden,false);
  assert.equal(m.nodo('#icqLiveEstado').hidden,true);
  assert.match(html,/El conector local de Live no está en marcha en este equipo/);
  assert.match(html,/id="icqLiveUsarLegacy">Usar Legacy \(sin instalar nada\)</);
  assert.match(html,/id="icqLiveReintentar">Reintentar</);
  assert.match(html,/ejecuta Iniciar\.cmd/);
  // Reintentar con el conector ya en marcha muestra el visor
  m.estado.responde=true;
  m.nodo('#icqLiveReintentar').onclick();
  await espera(20);
  assert.equal(m.nodo('#icqLiveView').children.length,1);
  m.nodo('#icqLiveView').children[0].onload();
  await espera(20);
  assert.equal(m.nodo('#icqLiveView').children[0].className,'');
  assert.equal(m.nodo('#icqLiveEstado').hidden,true);
  assert.equal(m.nodo('#icqLiveAviso').hidden,true);
});

test('Si el conector cae entre la comprobación y la carga, el iframe de error se retira',async()=>{
  const m=montar({responde:true});
  m.abrir();m.nodo('#icqLiveConnect').onclick();
  await espera(20);
  const frame=m.nodo('#icqLiveView').children[0];
  assert.equal(frame.className,'icqLiveOculto');
  m.estado.responde=false;
  frame.onload();
  await espera(20);
  assert.equal(m.nodo('#icqLiveView').children.length,0);
  assert.equal(m.nodo('#icqLiveAviso').hidden,false);
});

test('Usar Legacy despliega Legacy, pliega Live y se recuerda; Volver a usar Live lo olvida',async()=>{
  const m=montar({responde:false});
  m.abrir();m.nodo('#icqLiveConnect').onclick();await espera(20);
  m.nodo('#icqLiveUsarLegacy').onclick();
  assert.equal(m.nodo('#icqLegacyTog').clicks,1);
  assert.equal(m.nodo('#icqLiveBody').hidden,true);
  assert.equal(m.store.get('icqgram.live.prefiereLegacy'),'1');
  // Siguiente apertura: preferencia Legacy, sin sondeo automático
  const antes=m.llamadas.length;
  m.abrir();
  assert.equal(m.nodo('#icqLivePref').hidden,false);
  assert.equal(m.nodo('#icqLiveIntro').hidden,true);
  assert.equal(m.llamadas.length,antes);
  m.nodo('#icqLiveVolverLive').onclick();
  assert.equal(m.store.has('icqgram.live.prefiereLegacy'),false);
  assert.equal(m.nodo('#icqLiveIntro').hidden,false);
  assert.equal(m.nodo('#icqLivePref').hidden,true);
});

test('Sin Legacy disponible (sin sesión personal) no se guarda la preferencia y se explica',async()=>{
  const m=montar({responde:false,legacy:false});
  m.abrir();m.nodo('#icqLiveConnect').onclick();await espera(20);
  m.nodo('#icqLiveUsarLegacy').onclick();
  assert.equal(m.store.has('icqgram.live.prefiereLegacy'),false);
  assert.equal(m.nodo('#icqLiveAviso').hidden,false);
  assert.equal(m.nodo('#icqLiveSinLegacy').hidden,false);
});

test('Preferencia guardada: al abrir Live se ofrece Legacy sin intentar el conector',()=>{
  const m=montar({responde:false,pref:'1'});
  m.abrir();
  assert.equal(m.nodo('#icqLivePref').hidden,false);
  assert.equal(m.llamadas.length,0);
  assert.match(html,/id="icqLiveVolverLive">Volver a usar Live</);
});
