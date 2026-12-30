import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { demoById, listDemos } from './win95-demos-lib.mjs';
import { esPublico } from './functions/_puerta.js';
test('Palacio brand-card demo is in Win95 Demos and requires login', () => {
  const d = demoById('palacio-cartela'); assert.equal(d.action, 'demo-palacio-cartela');
  assert.ok(listDemos().some(x => x.id === d.id)); assert.equal(esPublico(d.url), false);
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  assert.match(html, /d.action==='demo-palacio-cartela'.*openDemoPalacioCartela/);
  const demo = readFileSync(new URL('.' + d.url, import.meta.url), 'utf8');
  assert.match(demo, /noindex,nofollow/); assert.match(demo, /https:\/\/admira.tv\/demo\/palacio\//);
});
