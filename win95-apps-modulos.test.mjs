// #8052: WinAmp y Media Player viven en windows95/apps/ y el escritorio los carga e instancia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const leer = (p) => readFileSync(new URL('./' + p, import.meta.url), 'utf8');
const html = leer('windows95/index.html');
test('index.html carga los módulos de apps antes del script principal y enlaza sus estilos', () => {
  const principal = html.indexOf('<script>\n(function(){\n');
  for (const js of ['winamp.js', 'mediaplayer.js']) {
    const i = html.indexOf(`<script src="/windows95/apps/${js}?v=`);
    assert.ok(i > 0 && i < principal, js + ' antes del script principal');
  }
  for (const css of ['winamp.css', 'mediaplayer.css']) assert.match(html, new RegExp(`<link rel="stylesheet" href="/windows95/apps/${css.replace('.', '\\.')}\\?v=`));
  assert.match(html, /var __amp=\(0,window\.Win95Apps\.winamp\)\(\{/);
  assert.match(html, /var __mp=\(0,window\.Win95Apps\.mediaplayer\)\(\{/);
});
test('cada módulo registra su fábrica en window.Win95Apps sin tocar nada más al cargarse', () => {
  for (const [f, nombre] of [['windows95/apps/winamp.js', 'winamp'], ['windows95/apps/mediaplayer.js', 'mediaplayer']]) {
    const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(leer(f), ctx);
    assert.equal(typeof ctx.window.Win95Apps[nombre], 'function');
    assert.deepEqual(Object.keys(ctx.window), ['Win95Apps']);
  }
});
test('el script principal del escritorio sigue siendo JavaScript válido', () => {
  const a = html.indexOf('<script>\n(function(){\n'), b = html.indexOf('</script>', a);
  assert.doesNotThrow(() => new vm.Script(html.slice(a + 8, b)));
});
