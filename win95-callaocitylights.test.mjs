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
