import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { demoById, parseOrdenDemo } from './win95-demos-lib.mjs';
import { parseRunCommand } from './win95-experto-lib.mjs';

const read = file => fs.readFileSync(new URL('./windows95/' + file, import.meta.url), 'utf8');
const src = read('apps/callaocitylights.js');
test('CallaoCityLights se abre por menú, escritorio, enlace, voz y Ejecutar', () => {
  const d = demoById('callaocitylights');
  assert.equal(d.label, 'CallaoCityLights');
  assert.equal(d.action, 'demo-callao');
  assert.equal(parseOrdenDemo('Admirito, lanza la demo Callao').demo.id, d.id);
  assert.equal(parseOrdenDemo('Demo Callao City Lights').demo.id, d.id);
  assert.equal(parseRunCommand('CallaoCityLights').action, d.action);
  const html = read('index.html');
  for (const token of ["['callaocitylights','CallaoCityLights']", "case 'callaocitylights':", "if(d.action==='demo-callao')", "if(r.action==='demo-callao')", "a==='callaocitylights'", 'apps/callaocitylights.js', 'apps/callaocitylights.css']) {
    assert.ok(html.includes(token), token);
  }
  assert.ok(!/https?:|fetch\(|\.open\(|\.location\s*=/.test(src));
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
  const first = photo.src;
  const urls = new Set();
  play.onclick();
  for(let i=0;i<5;i++){
    urls.add(photo.src);
    assert.ok(fs.existsSync(new URL('.'+photo.src, import.meta.url)));
    tick();
  }
  assert.equal(urls.size,5);
  assert.equal(first,photo.src);
  nodes.select.selectedIndex=1;
  nodes.select.onchange();
  assert.match(photo.src,/fnac\.png$/);
  assert.equal(tick,null);
  play.onclick();
  win.style.display='none';
  tick();
  assert.equal(tick,null);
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
    for (const [,classes,href,label] of body.matchAll(/<a class="([^"]+)" href="([^"]+)">([^<]+)<\/a>/g)) {
      links.push({href, label, classList:{contains: c=>classes.split(' ').includes(c)},
        addEventListener(event,fn){assert.equal(event,'click');this.click=fn;}});
    }
    return {
      querySelector(q) {return nodes[q] ||= {isConnected:true, setAttribute() {}};},
      querySelectorAll(q) {return q==='.cc-launch a' ? links : [];}, style:{}
    };
  },960,720);
  assert.deepEqual(links.map(l=>l.href), ['callaocitylights://guia/','callaocitylights://visita/','callaocitylights://fnac/']);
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
