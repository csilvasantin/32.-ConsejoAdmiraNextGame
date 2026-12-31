import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { esPublico } from './functions/_puerta.js';

const leer = f => readFileSync(new URL(f, import.meta.url), 'utf8');
test('Adaptación: diez cabezas privadas con visemas, alias del Arquitecto y sustitución por vídeo', () => {
  const window = {};
  vm.runInNewContext(leer('./windows95/cabeza-adaptacion.js'), { window });
  const A = window.AdmiraCabezaAdaptacion;
  const personas = ['Elon Musk','Jensen Huang','Mira Murati','Jony Ive','John Lasseter','Steve Jobs','Steve Wozniak','Walt Disney','George Lucas','Carlos Silva'];
  assert.deepEqual(Object.keys(A.CABEZAS), personas);
  for (const p of personas) {
    assert.equal(A.identificar({persona:p}),p);
    const d=A.CABEZAS[p];
    const ruta='/windows95/cabezas-adaptacion/'+d.slug+'.webp';
    assert.ok(existsSync(new URL('.'+ruta,import.meta.url)),ruta);
    assert.equal(esPublico(ruta),false,ruta);
    assert.equal(leer('./sitemap.xml').includes(ruta),false,ruta);
    const c=d.propio?'/windows95/cabezas-adaptacion/'+d.slug+'-visemas.webp':'/assets/labios-cels/'+d.slug+'.webp';
    assert.ok(existsSync(new URL('.'+c,import.meta.url)),c);
  }
  assert.equal(A.identificar({persona:'el Arquitecto'}),'Carlos Silva');
  const html=leer('./windows95/demo-consejo.html');
  assert.match(html,/#video,#adaptacionVideo\{display:block;width:min\(46%,170px\);aspect-ratio:9\/16;/);
  assert.match(html,/id="adaptacionRealista"/);
  assert.match(leer('./windows95/cabeza-adaptacion.js'),/idea\.videoRealista/);
});
