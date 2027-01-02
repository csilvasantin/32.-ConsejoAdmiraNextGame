import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {parseRunCommand} from './win95-experto-lib.mjs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function app(){
  const nodes=new Map(), tasks=new Map(), nativeCalls=[];
  for(const key of ['#rcw','#rcT','#rcEq','#rcSt','#rcExt','#rcEquipos','#rcRefresh','[data-close="rcw"]','[data-min="rcw"]']){
    const classes=new Set();nodes.set(key,{style:{display:'none'},attrs:{src:'about:blank'},handlers:{},classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)},
      setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},addEventListener(k,v){this.handlers[k]=v;}});
  }
  let focused=0;
  const ctx={URL,location:{href:'https://www.admira.live/windows95/'},qs:key=>nodes.get(key),addTask:(key,title,icon)=>tasks.set(key,{title,icon}),removeTask:key=>tasks.delete(key),focusWin:()=>focused++,winMaximize:w=>w.classList.add('max'),winRestore:w=>w.classList.remove('max'),minimize:()=>{nodes.get('#rcw').style.display='none';},window:{TeamAdmirer:{open:o=>nativeCalls.push(['open',o.device]),close:()=>nativeCalls.push(['close']),refresh:()=>nativeCalls.push(['refresh']),filter:v=>nativeCalls.push(['filter',v])},open:()=>assert.fail('no abre pestañas al cargar')}};
  vm.createContext(ctx);
  vm.runInContext(html.slice(html.indexOf('var RC_URL=null'),html.indexOf('function wireAdmiraDirector()')),ctx);
  ctx.wireControlRemoto();
  return {ctx,nodes,tasks,nativeCalls,focused:()=>focused};
}
test('Programas y Ejecutar abren TeamAdmirer y su ventana incluye controles comunes',()=>{
  assert.match(html,/id:'teamadmirer',ico:'teamadmirer',label:'TeamAdmirer',fn:function\(\)\{ openApp\('teamadmirer'\); \}/);
  assert.match(html,/case 'teamadmirer': openTeamAdmirer\(\); break;/);
  for(const raw of ['teamadmirer','/TeamAdmirer','teamadmirer.exe','team admirer'])assert.equal(parseRunCommand(raw).app,'teamadmirer');
  for(const action of ['min','max','close'])assert.ok(html.includes('data-'+action+'="rcw"'));
  assert.match(html,/if\(a==='teamadmirer'\) openTeamAdmirer\(\)/);
});
test('abre el panel nativo, reutiliza la ventana y selecciona el equipo desde ICQGram',()=>{
  const a=app();assert.equal(a.ctx.openTeamAdmirer(),true);
  assert.deepEqual(a.nativeCalls.at(-1),['open','']);
  assert.equal(a.nodes.get('#rcExt').attrs.href,'/control/');
  assert.equal(a.tasks.get('rcw').title,'TeamAdmirer');
  assert.equal(a.ctx.openControlRemoto('macbookpronegro14','MBP14'),true);
  assert.deepEqual(a.nativeCalls.at(-1),['open','macbookpronegro14']);
  assert.equal(a.nodes.get('#rcExt').attrs.href,'/control/?rc=macbookpronegro14&name=MBP14');
  a.ctx.openTeamAdmirer();assert.deepEqual(a.nativeCalls.at(-1),['open','macbookpronegro14']);
  assert.equal(a.tasks.size,1);
  a.nodes.get('[data-min="rcw"]').handlers.click();assert.equal(a.ctx.RC_URL,'/control/?rc=macbookpronegro14&name=MBP14');
  a.ctx.openTeamAdmirer();assert.equal(a.nodes.get('#rcw').style.display,'block');
});
test('Todos y Actualizar actúan sobre el panel; cerrar detiene y vacía la vista nativa',()=>{
  const a=app();a.ctx.openControlRemoto('macbookpronegro14','MBP14');
  a.nodes.get('#rcEquipos').handlers.click();assert.equal(a.ctx.RC_URL,'/control/');
  assert.deepEqual(a.nativeCalls.at(-1),['filter','all']);
  a.nodes.get('#rcRefresh').handlers.click();assert.deepEqual(a.nativeCalls.at(-1),['refresh']);
  a.nodes.get('[data-close="rcw"]').handlers.click();assert.deepEqual(a.nativeCalls.at(-1),['close']);
  assert.equal(a.ctx.RC_URL,null);assert.equal(a.tasks.size,0);
});
test('un id inválido no navega ni crea ventana; el nombre solo es texto y query codificada',()=>{
  const a=app();for(const id of ['','ab','https://evil.example/','<script>'])assert.equal(a.ctx.openControlRemoto(id,'x'),false);
  assert.equal(a.nativeCalls.length,0);assert.equal(a.tasks.size,0);
  a.ctx.openControlRemoto('mbp14','<img src=x>');assert.equal(a.nodes.get('#rcEq').textContent,'<img src=x>');
  assert.match(a.ctx.RC_URL,/^\/control\/\?rc=mbp14&name=%3Cimg/);
});
test('el panel no incrusta control y carga el módulo nativo con preferencias compartidas',()=>{
  const rcw=html.slice(html.indexOf('<div id="rcw"'),html.indexOf('<!-- Búsqueda en el sistema'));
  assert.doesNotMatch(rcw,/<iframe|id="rcFrame"/);
  assert.match(rcw,/id="taGrid"/);assert.match(rcw,/Abrir \/control antiguo ↗/);
  assert.match(rcw, /id="taPanel"[^>]*data-no-traducir/);
  // La versión de caché cambia cuando cambia el módulo compartido de idioma.
  // Comprobamos que se carga una única vez, de forma síncrona y antes de sus dependientes.
  const head=html.slice(0,html.indexOf('</head>')).replace(/<!--[\s\S]*?-->/g,'');
  const idiomas=[...head.matchAll(/<script src="\/admira-idioma\.js\?v=([A-Za-z0-9._-]+)"><\/script>/g)];
  assert.equal(idiomas.length,1,'Win95 debe cargar una sola vez el módulo compartido de idioma con versión de caché');
  assert.notEqual(idiomas[0][1],'20261224-teamadmirer','No debe reutilizarse la caché anterior al cambio bilingüe');
  const source=readFileSync(new URL('./admira-idioma.js',import.meta.url),'utf8');
  for(const dep of ['/win95-idioma-escritorio.js','/windows95/teamadmirer.js']){
    const pos=head.indexOf('src="'+dep+'?v=');
    assert.ok(pos>idiomas[0].index,'admira-idioma.js debe cargarse antes de '+dep);
  }
  for(const [ruta,expected] of [['/win95/','es'],['/windows95/','en']]){
    const href='https://www.admira.live'+ruta;
    const url=new URL(href);
    const storage=new Map();
    const ctx={URL,location:{href,pathname:url.pathname},
      localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,String(v))},
      document:{readyState:'complete',documentElement:{lang:''},addEventListener(){},querySelectorAll(){return [];}}};
    vm.createContext(ctx);
    vm.runInContext(source,ctx);
    assert.equal(ctx.AdmiraIdioma.lang(),expected,ruta);
    assert.equal(ctx.document.documentElement.lang,expected,ruta);
    assert.equal(storage.get('admiranext_expert_lang'),expected,'Preferencia de idioma compartida');
    assert.equal(storage.get('xtanco_lang'),expected,'Preferencia de idioma compatible');
  }
  assert.match(html,/src="\/windows95\/teamadmirer\.js\?v=20261224-grupos"/);
});
