import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {demoById} from './win95-demos-lib.mjs';
test('Demos catalog resolves the private ES/EN proof-of-play entry',()=>{
  const d=demoById('pong-proof');assert.equal(d.action,'demo-pong-proof');
  const wrapper=readFileSync(new URL('.'+d.url,import.meta.url),'utf8');
  assert.match(wrapper,/https:\/\/admira.studio\/pong-proof\/\?lang=/);assert.match(wrapper,/\/windows95\/pong-proof-demo\/\?demo=1&lang=/);assert.match(wrapper,/English/);assert.match(wrapper,/Español/);
});
test('Win95 launch function opens the exact wrapper through the standard window system',()=>{
  const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
  const source=html.slice(html.indexOf('function openDemoPongProof(){'),html.indexOf('function openDemoPongCallao(){'));
  let args;const ctx={DESK_W:1000,DESK_H:800,enVentana:(...a)=>{args=a;return 'opened';}};vm.createContext(ctx);
  vm.runInContext(source+'; openDemoPongProof();',ctx);assert.equal(args[0],'demopongproofwin');assert.match(args.at(-1),/src="\/windows95\/demo-pong-proof.html"/);
  assert.match(html,/d.action==='demo-pong-proof'.*openDemoPongProof/);assert.match(html,/get\('abrir'\)==='demo-pong-proof'.*openDemoPongProof/);
});

test('Win95 sample is same-origin and cannot query or write live impressions',()=>{
 const html=readFileSync(new URL('./windows95/pong-proof-demo/index.html',import.meta.url),'utf8'),js=readFileSync(new URL('./windows95/pong-proof-demo/report.js',import.meta.url),'utf8');
 assert.match(html,/data-sample-only="1"/);assert.match(js,/sample=sampleOnly\|\|/);assert.match(js,/render\(\);if\(sample\)return/);assert.match(js,/window.open\('https:\/\/admira.studio\/pong-proof/);
});
