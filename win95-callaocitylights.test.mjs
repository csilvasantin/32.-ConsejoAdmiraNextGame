import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { demoById, parseOrdenDemo } from './win95-demos-lib.mjs';
import { parseRunCommand } from './win95-experto-lib.mjs';

const read = file => fs.readFileSync(new URL('./windows95/' + file, import.meta.url), 'utf8');
const src = read('apps/callaocitylights.js');
const WEB_VISOR_URL = 'https://www.admiranext.com/demo/clientes/callao-city-lights/';

test('CallaoCityLights se abre por menú, escritorio, enlace, voz y Ejecutar', () => {
  const d = demoById('callaocitylights');
  assert.equal(d.label, 'CallaoCityLights');
  assert.equal(d.action, 'demo-callao');
  assert.equal(parseOrdenDemo('Admirito, lanza la demo Callao').demo.id, d.id);
  assert.equal(parseOrdenDemo('Demo Callao City Lights').demo.id, d.id);
  assert.equal(parseRunCommand('CallaoCityLights').action, d.action);
  const html = read('index.html');
  for (const token of ["['callaocitylights','CallaoCityLights']", "case 'callaocitylights':", "if(d.action==='demo-callao')", "if(r.action==='demo-callao')", "a==='callaocitylights'", 'apps/callaocitylights.js?v=20261221-callao-v4', 'apps/callaocitylights.css?v=20261221-callao-v4']) {
    assert.ok(html.includes(token), token);
  }
  assert.ok(!/fetch\(|\.open\(|\.location\s*=/.test(src));
  const urls = src.match(/https?:\/\/[^'"\s<>]+/g) || [];
  assert.deepEqual(urls, [WEB_VISOR_URL, 'https://admira.tv/adcelerate/callao/']);
});

test('Vista previa local, pase circular, pausa y apertura manual en Unreal', () => {
  const nodes = {}, window = {};
  let tick, body;
  const win = {
    querySelector(q) { return nodes[q] ||= { isConnected:true, setAttribute() {} }; },
    querySelectorAll() { return []; }, style:{}
  };
  vm.runInNewContext(src, {window, document:{hidden:false}, setInterval(fn){tick=fn; return 1;},clearInterval(){tick=null;}});
  window.Win95Apps.callaoCityLights((...argv) => { body=argv.at(-1); return win; }, 960, 720);
  const photo = nodes['.cc-photo img'], play = nodes['.cc-play'];
  assert.match(body, /href="callaocitylights:\/\/visita\/"/);
  assert.match(body, /href="callaocitylights:\/\/fnac\/"/);
  assert.ok(body.includes('href="' + WEB_VISOR_URL + '"'));
  const first = photo.src;
  const urls = new Set();
  play.onclick();
  for(let i=0;i<5;i++){
    urls.add(photo.src);
    assert.ok(fs.existsSync(new URL('.'+photo.src, import.meta.url)));
    assert.equal(nodes['.cc-count'].textContent, (i + 1) + ' / 5');
    tick();
  }
  assert.equal(urls.size,5);
  assert.equal(first,photo.src);
  nodes.select.selectedIndex=1;
  nodes.select.onchange();
  assert.match(photo.src,/fnac\.png$/);
  assert.equal(nodes['.cc-count'].textContent, '2 / 5');
  assert.equal(nodes['.cc-info b'].textContent, 'Fnac');
  assert.equal(tick,null);
  play.onclick();
  win.style.display='none';
  tick();
  assert.equal(tick,null);
});

test('Fichas de las 5 vistas, atajos de teclado (←/→, 1–5, Espacio, F) y modo foco', () => {
  const nodes = {}, window = {}, listeners = {};
  let tick = null, body = '';
  const winClasses = new Set();
  const win = {
    classList: {
      toggle(c, force) { force ? winClasses.add(c) : winClasses.delete(c); },
      contains(c) { return winClasses.has(c); }
    },
    querySelector(q) { return nodes[q] ||= { isConnected:true, setAttribute() {}, classList:{ add(){}, remove(){} } }; },
    querySelectorAll() { return []; },
    style: {}
  };
  const doc = {
    hidden: false,
    addEventListener(ev, fn) { listeners[ev] = fn; },
    removeEventListener(ev, fn) { if (listeners[ev] === fn) delete listeners[ev]; }
  };
  vm.runInNewContext(src, {window, document: doc, setInterval(fn){tick=fn; return 1;}, clearInterval(){tick=null;}});
  window.Win95Apps.callaoCityLights((...argv) => { body = argv.at(-1); return win; }, 960, 720);

  // Atajos Unreal visibles en la UI
  assert.match(body, /<kbd>G<\/kbd> plaza/);
  assert.match(body, /<kbd>T<\/kbd> recorrido/);
  assert.match(body, /<kbd>F<\/kbd> FNAC/);
  assert.match(body, /<kbd>5<\/kbd> Prensa/);
  assert.match(body, /<kbd>X<\/kbd> trampantojo/);
  assert.match(body, /href="callaocitylights:\/\/prensa\/">Palacio de la Prensa</);
  assert.match(body, /<kbd>Esc<\/kbd> salir/);
  assert.match(body, /<kbd>V<\/kbd> vídeo/);
  assert.match(body, /<kbd>C<\/kbd> dominio total/);
  assert.match(body, /<kbd>N<\/kbd> noche\/día/);
  assert.match(body, /href="callaocitylights:\/\/video\/">Vídeo en vivo</);

  // Hashtags presentes en vista general
  for (const tag of ['#callaoFNAC', '#CallaoECI', '#callaoCines', '#callaoGranVia', '#callaoPalacioPrensa']) {
    assert.ok(nodes['.cc-tags'].innerHTML.includes(tag), tag);
  }

  // Navegación con teclado: →, ←, 1–5, Espacio, F
  listeners.keydown({ key: 'ArrowRight', target: { tagName: 'DIV' } });
  assert.equal(nodes['.cc-info b'].textContent, 'Fnac');
  assert.equal(nodes['.cc-count'].textContent, '2 / 5');

  listeners.keydown({ key: 'ArrowLeft', target: { tagName: 'DIV' } });
  assert.equal(nodes['.cc-info b'].textContent, 'Plaza del Callao');
  assert.equal(nodes['.cc-count'].textContent, '1 / 5');

  listeners.keydown({ key: '4', target: { tagName: 'DIV' } });
  assert.equal(nodes['.cc-info b'].textContent, 'Cines Callao');
  assert.equal(nodes['.cc-count'].textContent, '4 / 5');
  assert.ok(nodes['.cc-tags'].innerHTML.includes('#callaoGranVia'));

  listeners.keydown({ key: '5', target: { tagName: 'DIV' } });
  assert.equal(nodes['.cc-info b'].textContent, 'Palacio de la Prensa');
  assert.equal(nodes['.cc-count'].textContent, '5 / 5');

  listeners.keydown({ key: ' ', target: { tagName: 'DIV' } });
  assert.equal(typeof tick, 'function');
  listeners.keydown({ key: ' ', target: { tagName: 'DIV' } });
  assert.equal(tick, null);

  listeners.keydown({ key: 'f', target: { tagName: 'DIV' } });
  assert.equal(winClasses.has('cc-focused'), true);
  assert.equal(nodes['.cc-focus'].textContent, '❐ Normal');
  listeners.keydown({ key: 'F', target: { tagName: 'DIV' } });
  assert.equal(winClasses.has('cc-focused'), false);
  assert.equal(nodes['.cc-focus'].textContent, '⛶ Foco');
});

test('El enlace espera a que Win95 tenga espacio y conserva el tamaño al ocultarse', () => {
  const page = read('index.html').replaceAll('\r\n','\n');
  const src = page.slice(page.indexOf('var callaoPendiente='),page.indexOf('function openStartDemo('))
    +page.slice(page.indexOf('function clampAllWindows(){'),page.indexOf('var _deskExt='));
  let shows=0;
  const w={id:'callaocitylights',style:{display:'block',width:'804px',height:'604px'},classList:{contains:()=>false}};
  const ctx=vm.createContext({ DESK_W:1,DESK_H:0,DESK_TOP_MAX:900,desk:{},enVentana(){},
    window:{Win95Apps:{callaoCityLights(){shows++}}},qsa:sel=>sel.includes('.win')?[w]:[],
    clampWinLeft:()=>0,clamp:()=>0 });
  vm.runInContext(src,ctx);
  ctx.openCallaoCityLights();
  ctx.clampAllWindows();
  assert.equal(shows,0);
  assert.equal(w.style.width,'804px');
  ctx.DESK_W=1918;ctx.DESK_H=916;
  w.style.width='1px';w.style.height='0px';
  ctx.clampAllWindows();ctx.clampAllWindows();
  assert.equal(shows,1);
  assert.equal(w.style.width,'804px');
  assert.equal(w.style.height,'604px');
});

test('El pase guiado usa un enlace directo y detiene solo la vista previa de fotos', () => {
  const window = {}, nodes = {}, links = [];
  let tick = null;
  vm.runInNewContext(src, {window, document:{hidden:false}, setInterval(fn){tick=fn; return 1;},clearInterval(){tick=null;}});
  window.Win95Apps.callaoCityLights((...args) => {
    const body = args.at(-1);
    assert.match(body, /▶ Fotos/);
    for (const [,classes,href,label] of body.matchAll(/<a class="([^"]+)" href="(callaocitylights:\/\/[^"]+)">([^<]+)<\/a>/g)) {
      links.push({href, label, classList:{contains: c=>classes.split(' ').includes(c)},
        addEventListener(event,fn){assert.equal(event,'click');this.click=fn;}});
    }
    return {
      querySelector(q) {return nodes[q] ||= {isConnected:true, setAttribute() {}};},
      querySelectorAll(q) {return q==='.cc-launch a' ? links : [];}, style:{}
    };
  },960,720);
  assert.deepEqual(links.map(l=>l.href), ['callaocitylights://guia/','callaocitylights://visita/','callaocitylights://fnac/','callaocitylights://prensa/','callaocitylights://video/']);
  assert.equal(links[0].label,'Pase guiado de 90 segundos');
  assert.equal(tick,null);
  for (const link of links) {
    nodes['.cc-play'].onclick();
    assert.equal(typeof tick,'function');
    assert.equal(link.click({preventDefault:()=>assert.fail('El enlace debe abrirse con el clic original')}),undefined);
    assert.equal(tick,null);
    assert.equal(nodes['.cc-play'].textContent,'▶ Fotos');
    assert.equal(nodes['.cc-status'].textContent.includes('El pase empieza solo'),link===links[0]);
  }
});

test('La plaza real se abre con clic explícito y al volver libera el mapa sin perder las fotos',()=>{
 const nodes={},frames=[],window={};let tick;
 const host={isConnected:true,classList:{add(){},remove(){}},appendChild(frame){frames.push(frame)}};
 const win={style:{},querySelector(q){if(q==='.cc-photo')return host;return nodes[q]||=( {isConnected:true,setAttribute(){}})},querySelectorAll(){return []}};
 const document={hidden:false,createElement(tag){assert.equal(tag,'iframe');return {remove(){this.removed=true}}}};
 vm.runInNewContext(src,{window,document,setInterval(fn){tick=fn;return 1},clearInterval(){tick=null}});
 window.Win95Apps.callaoCityLights(()=>win,960,720);
 assert.equal(frames.length,0);
 nodes['.cc-play'].onclick();assert.ok(tick);
 nodes['.cc-real-toggle'].onclick();assert.equal(tick,null);
 assert.equal(frames.length,1);assert.equal(frames[0].src,'https://admira.tv/adcelerate/callao/');assert.equal(frames[0].allow,'autoplay; fullscreen');assert.equal(nodes['.cc-photo img'].hidden,true);
 nodes['.cc-real-toggle'].onclick();assert.equal(frames[0].src,'about:blank');assert.equal(frames[0].removed,true);assert.equal(nodes['.cc-photo img'].hidden,false);
});
