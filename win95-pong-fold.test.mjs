import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {demoById,listDemos,parseOrdenDemo} from './win95-demos-lib.mjs';
import {esPublico} from './functions/_puerta.js';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('Pong Fold appears under Demos and resolves voice command',()=>{
  const d=demoById('pong-fold');assert.equal(d.url,'/windows95/demo-pong-fold.html');
  assert.equal(d.action,'demo-pong-fold');assert.ok(listDemos().some(d=>d.id==='pong-fold'));
  assert.equal(parseOrdenDemo('Admirito abre la demo pong fold').demo.id,'pong-fold');
});
test('Pong Fold demo stays behind login, noindex, and routes through a Win95 window',()=>{
  assert.equal(esPublico('/windows95/demo-pong-fold.html'),false);
  assert.match(read('./windows95/index.html'),/d.action==='demo-pong-fold'.*openDemoPongFold/);
  assert.match(read('./windows95/index.html'),/function openDemoPongFold\(\)/);
  assert.match(read('./_headers'),/\/windows95\/demo-pong-fold\.html\s+Cache-Control: private, no-store/);
  const html=read('./windows95/demo-pong-fold.html');assert.match(html,/noindex,nofollow/);
  assert.match(html,/demo=1&p=norte&lang=/);assert.doesNotMatch(html,/locations\/cmd|pong-control\/api/);
});
