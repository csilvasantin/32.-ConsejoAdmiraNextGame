import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const src = html.match(/function tituloPestana[\s\S]*?\n}\n/)[0];
const { tituloPestana } = new Function(src + '\nreturn {tituloPestana};')();

test('#8005: la pestaña del navegador cuenta las misiones sin leer de la Bandeja', () => {
  const base = 'Vuelta al 95 · AdmiraNeXT';
  assert.equal(tituloPestana(base, 0), base);
  assert.equal(tituloPestana(base, 1), '(1) ' + base);
  assert.equal(tituloPestana(base, 7), '(7) ' + base);
  assert.equal(tituloPestana(base, 150), '(99+) ' + base);
  assert.equal(tituloPestana(base, -2), base);
  assert.equal(tituloPestana(base, null), base);
});

test('#8005: el contador no se acumula si el título ya lo llevaba', () => {
  assert.equal(tituloPestana('(3) Vuelta al 95', 5), '(5) Vuelta al 95');
  assert.equal(tituloPestana('(99+) Vuelta al 95', 0), 'Vuelta al 95');
});

test('#8005: updateTrayMail pone el título y el director recibe el título limpio', () => {
  assert.match(html, /var TITULO_PESTANA=document\.title;/);
  assert.match(html, /el\.title=tooltipBandeja\(unread\);\n  document\.title=tituloPestana\(TITULO_PESTANA,unread\);/);
  assert.match(html, /titulo:document\.title\.replace\(/);
});
