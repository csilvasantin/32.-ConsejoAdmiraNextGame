import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('Inicio > Documentos tiene la subcarpeta «Demos» con carpeta y ▶ (t1335u)', () => {
  assert.match(html, /id:'docdir:demos',ico:'folder',label:'Demos',from:'menu:docs',carpeta:'demos',openSub:showDemosSub/);
  assert.match(html, /orgAplicarMenu\('menu:demos', demos\)/);
  assert.match(html, /function showDemosSub\(anchor\)/);
  assert.match(html, /id:'docdir:presentaciones',ico:'folder',label:'Presentaciones'/);
});

test('los submenús de Inicio no se salen de la pantalla', () => {
  assert.match(html, /function ajustarMenuInicio\(el, top\)/);
  assert.equal((html.match(/ajustarMenuInicio\(/g) || []).length, 5); // definición + Documentos/Programas + Presentaciones + Demos + Universidad/Entrenos (colocarSubmenu)
  assert.match(html, /el\.style\.overflowY='auto'/);
});

test('las demos del 2.º nivel se pueden arrastrar al escritorio', () => {
  assert.match(html, /closest\('#sub \.mi,#sub2 \.mi'\)/);
});
