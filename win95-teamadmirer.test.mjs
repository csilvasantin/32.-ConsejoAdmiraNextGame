import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {parseRunCommand} from './win95-experto-lib.mjs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function app(){
  const nodes=new Map(), tasks=new Map(), writes=[];
  for(const key of ['#rcw','#rcT','#rcEq','#rcSt','#rcExt','#rcFrame','#rcEquipos','#rcRefresh','[data-close="rcw"]','[data-min="rcw"]']){
    const classes=new Set();nodes.set(key,{style:{display:'none'},attrs:{src:'about:blank'},handlers:{},classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)},
      setAttribute(k,v){this.attrs[k]=v;if(key==='#rcFrame')writes.push(v);},getAttribute(k){return this.attrs[k];},addEventListener(k,v){this.handlers[k]=v;}});
  }
  let focused=0;
  const ctx={qs:key=>nodes.get(key),addTask:(key,title,icon)=>tasks.set(key,{title,icon}),removeTask:key=>tasks.delete(key),focusWin:()=>focused++,winMaximize:w=>w.classList.add('max'),winRestore:w=>w.classList.remove('max'),minimize:()=>{nodes.get('#rcw').style.display='none';},window:{open:()=>assert.fail('no abre pestañas al cargar')}};
  vm.createContext(ctx);
  vm.runInContext(html.slice(html.indexOf('var RC_URL=null'),html.indexOf('function wireAdmiraDirector()')),ctx);
  ctx.wireControlRemoto();
  return {ctx,nodes,tasks,writes,focused:()=>focused};
}
test('Programas y Ejecutar abren TeamAdmirer y su ventana incluye controles comunes',()=>{
  assert.match(html,/id:'teamadmirer',ico:'teamadmirer',label:'TeamAdmirer',fn:function\(\)\{ openApp\('teamadmirer'\); \}/);
  assert.match(html,/case 'teamadmirer': openTeamAdmirer\(\); break;/);
  for(const raw of ['teamadmirer','/TeamAdmirer','teamadmirer.exe','team admirer'])assert.equal(parseRunCommand(raw).app,'teamadmirer');
  for(const action of ['min','max','close'])assert.ok(html.includes('data-'+action+'="rcw"'));
  assert.match(html,/if\(a==='teamadmirer'\) openTeamAdmirer\(\)/);
});
test('abre la flota real, reutiliza ventana y conserva una sesión elegida desde ICQGram',()=>{
  const a=app();assert.equal(a.ctx.openTeamAdmirer(),true);
  assert.equal(a.nodes.get('#rcFrame').attrs.src,'/control/');
  assert.equal(a.tasks.get('rcw').title,'TeamAdmirer');
  assert.equal(a.ctx.openControlRemoto('macbookpronegro14','MBP14'),true);
  assert.equal(a.nodes.get('#rcFrame').attrs.src,'/control/?rc=macbookpronegro14&name=MBP14');
  const count=a.writes.length;a.ctx.openTeamAdmirer();assert.equal(a.writes.length,count,'reabrir no corta el control con una recarga');
  assert.equal(a.tasks.size,1);
  a.nodes.get('[data-min="rcw"]').handlers.click();assert.equal(a.ctx.RC_URL,'/control/?rc=macbookpronegro14&name=MBP14');
  a.ctx.openTeamAdmirer();assert.equal(a.nodes.get('#rcw').style.display,'block');
});
test('Equipos y Actualizar navegan solo el iframe; cerrar descarga la sesión remota',()=>{
  const a=app();a.ctx.openControlRemoto('macbookpronegro14','MBP14');
  a.nodes.get('#rcEquipos').handlers.click();assert.equal(a.ctx.RC_URL,'/control/');
  const n=a.writes.length;a.nodes.get('#rcRefresh').handlers.click();assert.equal(a.writes.length,n+1);
  a.nodes.get('[data-close="rcw"]').handlers.click();assert.equal(a.nodes.get('#rcFrame').attrs.src,'about:blank');
  assert.equal(a.ctx.RC_URL,null);assert.equal(a.tasks.size,0);
});
test('un id inválido no navega ni crea ventana; el nombre solo es texto y query codificada',()=>{
  const a=app();for(const id of ['','ab','https://evil.example/','<script>'])assert.equal(a.ctx.openControlRemoto(id,'x'),false);
  assert.equal(a.writes.length,0);assert.equal(a.tasks.size,0);
  a.ctx.openControlRemoto('mbp14','<img src=x>');assert.equal(a.nodes.get('#rcEq').textContent,'<img src=x>');
  assert.match(a.ctx.RC_URL,/^\/control\/\?rc=mbp14&name=%3Cimg/);
});
