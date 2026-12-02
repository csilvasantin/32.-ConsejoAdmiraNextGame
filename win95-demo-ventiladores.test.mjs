import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAQUINAS, escenaDemo, esDemo, guardarPrevio, enlaceConsejo, CLAVE_PREVIO } from './win95-demo-ventiladores-lib.mjs';
import { CONSEJEROS } from './consejo-sillas-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');

test('01 = Leyendas y 05 = Coetáneos, 7 ventiladores cada uno, con Carlo Ratti en el 05', () => {
  const [uno, cinco] = MAQUINAS;
  assert.equal(uno.nombre, 'AdmiraNeXT01');
  assert.equal(cinco.nombre, 'AdmiraNeXT05');
  assert.deepEqual(uno.fans.map((f) => f.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(cinco.fans.map((f) => f.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(cinco.fans.some((f) => f.persona === 'Carlo Ratti'));
  const leyendas = new Set(CONSEJEROS.map((c) => c.leyendas));
  const coetaneos = new Set(CONSEJEROS.map((c) => c.coetaneos));
  for (const f of uno.fans) if (f.persona !== 'Carlos Silva') assert.ok(leyendas.has(f.persona), f.persona);
  for (const f of cinco.fans) assert.ok(coetaneos.has(f.persona), f.persona);
  for (const m of MAQUINAS) for (const f of m.fans) {
    assert.match(f.id, /^[A-Za-z0-9-]{1,80}$/);
    assert.ok(existsSync(join(root, f.img)), f.img);
  }
  assert.equal(new Set(MAQUINAS.flatMap((m) => m.fans.map((f) => f.id))).size, 14);
});

test('la escena de la demo es independiente, una pieza por ventilador, y conserva el audio', () => {
  const e = escenaDemo(MAQUINAS[1], { modo: 'secuencia', piezas: ['x'], audio: { ventilador: 3 } });
  assert.equal(e.modo, 'independiente');
  assert.equal(Object.keys(e.ids).length, 7);
  assert.deepEqual(e.ids['7'], [MAQUINAS[1].fans[6].id]);
  assert.deepEqual(e.audio, { ventilador: 3 });
  assert.ok(esDemo(MAQUINAS[1], e));
  assert.equal(esDemo(MAQUINAS[0], e), false);
});

test('lo de antes no se pisa con la propia demo', () => {
  const antes = { modo: 'secuencia', piezas: ['a'] };
  let p = guardarPrevio({}, MAQUINAS[1], antes);
  assert.deepEqual(p['05'], antes);
  p = guardarPrevio(p, MAQUINAS[1], escenaDemo(MAQUINAS[1], antes));
  assert.deepEqual(p['05'], antes);
});

test('el pase es el «consejo» de admira.store y el Win95 la abre desde Documentos', () => {
  assert.equal(enlaceConsejo('https://www.admira.live'), 'https://www.admira.store/supercomputer/pc-cocina/api/enlace?o=https%3A%2F%2Fwww.admira.live&m=consejo');
  assert.equal(CLAVE_PREVIO, 'admira.demoVentiladores.previo');
  assert.match(html, /if\(d\.action==='demo-ventiladores'\)\{ openDemoVentiladores\(\); return; \}/);
  assert.match(html, /id="ventdemo"/);
  assert.match(html, /win95-demo-ventiladores-lib\.mjs\?v=/);
  assert.match(html, /e\.data\.maquina!=='consejo'/);
  assert.ok(existsSync(join(root, 'windows95/icons/demo-ventiladores-32.png')));
});

test('t155u: Activar y Desactivar van a /demo (la instantánea de lo de antes la guarda el servidor)', () => {
  assert.match(html, /fetch\(m\.api\+'\/demo',\{method:'POST'/);
  assert.match(html, /\{accion:'activar',escena:L\.escenaDemo\(/);
  assert.match(html, /accion:'desactivar',previo:previo\[m\.clave\]\|\|undefined,demo:previo\[m\.clave\]\?L\.escenaDemo\(m,null\):undefined/);
  assert.doesNotMatch(html, /m\.api\+'\/escena'/, 'ya no se manda la escena suelta');
  // Desactivar ya no exige que el navegador recuerde nada: pide el pase y llama a las dos máquinas.
  assert.doesNotMatch(html, /Este navegador no guardó lo de antes/);
  assert.match(html, /function vdRefrescar\(\)/);
});
