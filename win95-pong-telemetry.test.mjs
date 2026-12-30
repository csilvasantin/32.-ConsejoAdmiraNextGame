import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {demoById,listDemos} from './win95-demos-lib.mjs';
import {esPublico} from './functions/_puerta.js';
test('screen telemetry demo is reachable in Win95 Demos behind login',()=>{
  const d=demoById('pong-telemetry');assert.equal(d.action,'demo-pong-telemetry');
  assert.ok(listDemos().some(x=>x.id===d.id));assert.equal(esPublico(d.url),false);
  const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
  assert.equal((html.match(/d.action==='demo-pong-telemetry'/g)||[]).length,2);
  assert.match(html,/a==='demo-pong-telemetry'.*openDemoPongTelemetry/);
  const wrapper=readFileSync(new URL('.'+d.url,import.meta.url),'utf8');
  assert.match(wrapper,/https:\/\/admira.tv\/demo\/pong-telemetry\//);assert.match(wrapper,/noindex,nofollow/);
  assert.match(wrapper,/lang=en/);assert.match(wrapper,/lang=es/);
});
