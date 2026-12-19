import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(process.env.WIN95_TEST_HTML || new URL('./windows95/index.html',import.meta.url),'utf8');
function section(a,b){ const i=html.indexOf(a), j=html.indexOf(b,i+a.length); assert.ok(i>=0&&j>i,a); return html.slice(i,j); }
const code=[
  section('function ssTactil(boxId','function ssSprite()'),
  section('function ssPlLoaderShow(titulo','function ssHtEsc(s)'),
  section('function ssPlMostrarItem(idx)','// XpaceOS usa la configuración vigente'),
  section('function ssStartTv()','/* Protectores de los consejeros LEYENDA'),
  section('function ssMostrar(kind)','function ssFrame(t)'),
  section('function onInput(e)','/* =========================================================\n   ARRANQUE'),
].join('\n');
function harness({duo=false}={}){
  const events=[], timers=new Map(), elements=new Map();let seq=0, clock=10000, requests=0;
  function element(id){
    if(!elements.has(id)){const classes=new Set();elements.set(id,{style:{},src:'',tabIndex:-1,attributes:{},textContent:'',classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this[k]; if(k==='src')this.src='';},pause(){},load(){},play(){return Promise.resolve();},getContext(){return {};}});}
    return elements.get(id);
  }
  const SS={on:false,since:0,sprite:{},last:0,kind:'admira',raf:0}, original={label:'#original',items:[{tipo:'image',titulo:'Cartel',url:'https://example.test/a.png',duracion:7},{tipo:'interactive',titulo:'X',url:'https://example.test/x',duracion:25},{tipo:'video',titulo:'V',url:'https://example.test/v.mp4',duracion:10}]}, SS_HT={playlist:original,hashtag:'#original',idx:0,timer:0,loadTick:0,loadPct:0,loadDone:false};
  const ctx=vm.createContext({SS,SS_HT,qs:element,MODE:'interactive',now:()=>clock,lastInput:0,lastMove:null,lastPointerType:'',tryResume(){},ssOirEntrada:()=>false,ssDuo:()=>duo,ssTvUrl:()=> 'https://admira.tv/canal.html?screen=virtual-win95-macmini',ssTvAjustar(){},xpUi:()=>null,closeStart(){},performance:{now:()=>clock},stageW:()=>1024,stageH:()=>768,window:{Win95Pantalla:{estadoSaver:()=>({}),finTvDuo(){events.push('duo-stop');}}},ssSprite(){},ssRestoreLifted(){},ssStartMedia(){},ssStartAmp(){},ssStartLey(){},ssStopLey(){},ssFrame(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},clearInterval:id=>timers.delete(id),setInterval:(fn,delay)=>{let id=++seq;timers.set(id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id),setTimeout:(fn,delay)=>{let id=++seq;timers.set(id,{fn,delay});return id;},ssHashtagActual:()=> '#original',ssHtCargarPlaylist(){requests++;return Promise.resolve(SS_HT.playlist);},takeOver(){},started:true});
  vm.runInContext(code,ctx);
  function event(type,extra={}){clock+=1000;ctx.onInput({type,isTrusted:true,pointerType:'touch',...extra});}
  return {ctx,SS,SS_HT,element,original,timers,event,events,requests:()=>requests};
}
test('CSS: el iframe recibe toque solo durante el protector táctil; salida visible y alcanzable',()=>{
 assert.match(html,/#ssTv\.ss-tactil iframe,#ssPlaylist\.ss-tactil iframe\{pointer-events:auto\}/);
 assert.match(html,/#ssTv\.ss-tactil \.ss-tv-tapa,#ssPlaylist\.ss-tactil \.ss-tv-tapa\{display:none;pointer-events:none\}/);
 assert.equal((html.match(/class="ss-tactil-salir">Volver al escritorio<\/button>/g)||[]).length,2);
 assert.match(html,/qsa\('\.ss-tactil-salir'\)\.forEach\(function\(b\)\{ b\.addEventListener\('click',ssTactilSalir\); \}\);/);
});
test('playlist alterna imagen, HTML táctil y vídeo conservando el despertar clásico',()=>{
 const h=harness();h.ctx.ssMostrar('hashtag');
 assert.equal(h.element('#ssPlaylist').classList.contains('ss-tactil'),false);
 h.ctx.ssPlMostrarItem(1);
 assert.equal(h.element('#ssPlFrame').src,'https://example.test/x');
 assert.equal(h.element('#ssPlFrame').tabIndex,0);
 assert.equal(h.element('#ssPlaylist').attributes['aria-hidden'],'false');
 assert.equal(h.element('#ssPlaylist').classList.contains('ss-tactil'),true);
 h.event('touchstart');h.event('pointerdown');h.event('pointermove',{pointerType:'mouse',clientX:1,clientY:2});h.event('pointermove',{pointerType:'mouse',clientX:200,clientY:100});
 assert.equal(h.SS.on,true,'tocar o mover el ratón no restaura el escritorio');
 assert.equal(h.timers.get(h.SS_HT.timer).delay,25000,'duración original de la pieza conservada');
 h.ctx.ssPlMostrarItem(2);
 assert.equal(h.element('#ssPlaylist').classList.contains('ss-tactil'),false);
 assert.equal(h.element('#ssPlFrame').tabIndex,-1);
 h.event('pointerdown');assert.equal(h.SS.on,false);
});
test('Toca y Elige se abre en el protector real, sin guardar configuración ni consultar Stock',()=>{
 const h=harness();h.ctx.ssStartDemoDirector();
 assert.equal(h.SS.kind,'hashtag');assert.equal(h.SS.demoDirector,true);
 assert.equal(h.element('#ssPlFrame').src,'https://www.ainimation.studio/xperiencias/toca-y-elige/');
 assert.equal(h.SS_HT.playlist,h.original);assert.equal(h.requests(),0);
 assert.equal(h.SS_HT.timer,0,'no recarga el interactivo mientras prueba el retorno interno');
 assert.equal(h.element('#ssPlLoader').style.display,'block','se conserva el progreso nuevo de r695');
 h.element('#ssPlFrame').onload();
 assert.equal(h.SS_HT.loadDone,true);
 assert.equal(h.SS_HT.loadPct,100);
 assert.equal(h.SS_HT.loadTick,0);
 for(const t of h.timers.values()) if(t.delay===220) t.fn();
 assert.equal(h.element('#ssPlLoader').style.display,'none','al cargar el interactivo se oculta el progreso');
 h.event('touchstart');assert.equal(h.SS.on,true);
 h.ctx.ssTactilSalir();
 assert.equal(h.SS.on,false);assert.equal(h.SS.demoDirector,false);assert.equal(h.element('#ssPlFrame').src,'about:blank');
 assert.equal(h.SS_HT.playlist,h.original);assert.equal(h.element('#ssPlaylist').classList.contains('ss-tactil'),false);
 assert.match(html,/if\(a==='prueba-director'\)\{ ssStartDemoDirector\(\); return; \}/);
});
test('Escape desde el documento exterior y botón de salida restauran el escritorio',()=>{
 const h=harness();h.ctx.ssStartDemoDirector();h.event('keydown',{key:'Escape'});
 assert.equal(h.SS.on,false);assert.equal(h.element('#ssPlFrame').tabIndex,-1);
 h.ctx.ssStartDemoDirector();h.ctx.ssTactilSalir();assert.equal(h.SS.on,false);
});
test('player admira.tv permite tocar; el previo oculto de XpaceOS y Duo no capturan entrada',()=>{
 const h=harness();h.ctx.ssMostrar('admiratv');
 assert.equal(h.element('#ssTv').classList.contains('ss-tactil'),true);h.event('pointerdown');assert.equal(h.SS.on,true);h.ctx.ssTactilSalir();assert.equal(h.element('#ssTvFrame').tabIndex,-1);
 h.ctx.ssStartTv();assert.equal(h.element('#ssTv').classList.contains('xo-solo-previo'),true);assert.equal(h.element('#ssTv').classList.contains('ss-tactil'),false);
 const d=harness({duo:true});d.ctx.ssMostrar('admiratv');assert.equal(d.element('#ssTv').classList.contains('ss-tactil'),false);d.event('pointerdown');assert.equal(d.SS.on,false);
});

