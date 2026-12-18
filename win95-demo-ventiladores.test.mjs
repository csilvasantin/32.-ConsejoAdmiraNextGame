import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAQUINAS, escenaDemo, esDemo, guardarPrevio, enlaceConsejo, CLAVE_PREVIO } from './win95-demo-ventiladores-lib.mjs';
import { CONSEJEROS } from './consejo-sillas-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');

test('01 = Leyendas y 05 = Coetáneos, 7 ventiladores cada uno; Carlos Silva en el 7.º del 01 y el invitado Carlo Bonomi en el 7.º del 05', () => {
  const [uno, cinco] = MAQUINAS;
  assert.equal(uno.nombre, 'AdmiraNeXT01');
  assert.equal(cinco.nombre, 'AdmiraNeXT05');
  assert.deepEqual(uno.fans.map((f) => f.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(cinco.fans.map((f) => f.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(uno.fans[6].persona, 'Carlos Silva'); assert.equal(cinco.fans[6].persona, 'Carlo Bonomi'); assert.equal(cinco.fans[6].rol, 'Invitado');
  const leyendas = new Set(CONSEJEROS.map((c) => c.leyendas));
  const coetaneos = new Set(CONSEJEROS.map((c) => c.coetaneos));
  for (const f of uno.fans) if (f.persona !== 'Carlos Silva') assert.ok(leyendas.has(f.persona), f.persona);
  for (const f of cinco.fans) if (f.persona !== 'Carlo Bonomi') assert.ok(coetaneos.has(f.persona) || f.persona === 'Carlos Silva', f.persona);
  assert.ok(cinco.fans.some((f) => f.persona === 'Carlos Silva') === false, 'Carlos ya no está de serie en el 05');
  for (const m of MAQUINAS) for (const f of m.fans) {
    assert.match(f.id, /^[A-Za-z0-9-]{1,80}$/);
    assert.ok(existsSync(join(root, f.img)), f.img);
  }
  // 14: desde el 18-dic-2026 Carlos solo está en el 7.º del 01 y el 7.º del 05 es del invitado Carlo Bonomi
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
  assert.match(html, /\{accion:'activar',escena:L\.escenaDemo\(m,/);
  assert.match(html, /accion:'desactivar',previo:previo\[m\.clave\]\|\|undefined,demo:previo\[m\.clave\]\?L\.escenaDemo\(m,null\):undefined/);
  assert.doesNotMatch(html, /m\.api\+'\/escena'/, 'ya no se manda la escena suelta');
  // Desactivar ya no exige que el navegador recuerde nada: pide el pase y llama a las dos máquinas.
  assert.doesNotMatch(html, /Este navegador no guardó lo de antes/);
  assert.match(html, /function vdRefrescar\(\)/);
});

import { textoOrden, textoAplicada, confirmaEstado, motivoFallo } from './win95-demo-ventiladores-lib.mjs';

test('t156u: Gemelo 01 y Gemelo 05 son los gemelos de admira.store (detrás del login), a la derecha de Cerrar', () => {
  assert.equal(MAQUINAS[0].gemelo, 'https://www.admira.store/supercomputer/');
  assert.equal(MAQUINAS[1].gemelo, 'https://www.admira.store/supercomputer/pc-cocina/');
  assert.ok(html.indexOf('id="vdCerrar"') < html.indexOf('id="vdGemelo01"'));
  assert.ok(html.indexOf('id="vdGemelo01"') < html.indexOf('id="vdGemelo05"'));
  assert.match(html, /id="vdGemelo01"[^>]*>Gemelo 01/);
  assert.match(html, /id="vdGemelo05"[^>]*>Gemelo 05/);
  assert.match(html, /vdAbrirGemelo\('01'\)/);
  assert.match(html, /vdAbrirGemelo\('05'\)/);
  assert.match(html, /window\.open\(m\.gemelo,'_blank','noopener'\)/);
  assert.doesNotMatch(MAQUINAS.map((m) => m.gemelo).join(' '), /ainimation/, 'el gemelo público de AInimation no es el de estos botones');
});

test('t156u: acuse por máquina y confirmación con demo.activa del /estado', () => {
  const ok = [{ nombre: 'AdmiraNeXT01', ok: true }, { nombre: 'AdmiraNeXT05', ok: true }];
  assert.equal(textoOrden(ok), 'Orden enviada a AdmiraNeXT01 ✓ · Orden enviada a AdmiraNeXT05 ✓');
  assert.equal(
    textoAplicada('activar', ok.map((r) => ({ ...r, aplicada: true }))),
    'Orden enviada a AdmiraNeXT01 ✓ · Orden enviada a AdmiraNeXT05 ✓ · la demo está activa en AdmiraNeXT01 y AdmiraNeXT05 · llega a los ventiladores en unos segundos'
  );
  assert.equal(
    textoAplicada('desactivar', ok.map((r) => ({ ...r, aplicada: true }))),
    'Orden enviada a AdmiraNeXT01 ✓ · Orden enviada a AdmiraNeXT05 ✓ · la playlist anterior ha vuelto en AdmiraNeXT01 y AdmiraNeXT05'
  );
  assert.equal(textoOrden([{ nombre: 'AdmiraNeXT01', ok: false, status: 401 }]), 'Orden a AdmiraNeXT01 ✗ (pase caducado: vuelve a pulsar)');
  assert.equal(motivoFallo({ status: 0 }), 'sin red');
  assert.deepEqual(confirmaEstado('activar', { demo: { activa: true, conPrevio: true } }), { aplicada: true, activa: true });
  assert.deepEqual(confirmaEstado('desactivar', { demo: { activa: false } }), { aplicada: true, activa: false });
  assert.deepEqual(confirmaEstado('activar', { demo: { activa: false } }), { aplicada: false, activa: false });
  assert.equal(confirmaEstado('activar', null).error, 'sin estado');
  assert.equal(
    textoAplicada('activar', [{ nombre: 'AdmiraNeXT01', ok: true, aplicada: true }, { nombre: 'AdmiraNeXT05', ok: true, aplicada: false }]),
    'AdmiraNeXT01 ✓ (demo activa) · Orden enviada a AdmiraNeXT05 ✓, pero el estado aún no lo confirma'
  );
  assert.match(html, /function vdBusy\(/);
  assert.match(html, /function vdConfirmar\(/);
  assert.match(html, /classList\.toggle\('vd-busy'/);
  assert.match(html, /\['vdActivar','vdDesactivar'\]/);
});

test('menú de consejeros (H): Carlo Ratti ya no es consejero (10-dic-2026) y lo guardado con él vuelve a Carlos', async () => {
  const L = await import('./win95-demo-ventiladores-lib.mjs');
  const cinco = L.MAQUINAS[1];
  assert.equal(cinco.fans[6].persona, 'Carlo Bonomi');
  assert.equal(L.consejeroPorNombre('Carlo Ratti'), null);
  assert.ok(!L.CONSEJEROS_VENTILADOR.some((c) => /Ratti/.test(c.persona)));
  const e = L.elegirConsejero({}, '05', 7, 'Carlo Ratti');
  assert.deepEqual(e, {});
  // lo guardado antes con Ratti se descarta
  assert.deepEqual(L.leerEleccion({ '05': { '7': 'Carlo Ratti' } }), {});
  // elegir a otro consejero sigue funcionando y se recuerda
  let e2 = L.elegirConsejero({}, '05', 7, 'Elon Musk');
  assert.deepEqual(e2, { '05': { '7': 'Elon Musk' } });
  assert.equal(L.maquinaConEleccion(cinco, e2).fans[6].persona, 'Elon Musk');
  // volver a Bonomi (de serie desde el 18-dic-2026) = de serie; Carlos sigue pudiendo elegirse en el menú H
  e2 = L.elegirConsejero(e2, '05', 7, 'Carlo Bonomi');
  assert.deepEqual(e2, {});
  e2 = L.elegirConsejero(e2, '05', 7, 'Carlos Silva');
  assert.deepEqual(e2, { '05': { '7': 'Carlos Silva' } });
  // lo guardado se sanea
  assert.deepEqual(L.leerEleccion({ '05': { '7': 'Nadie', '9': 'Elon Musk' }, '99': { '1': 'Elon Musk' } }), {});
  assert.deepEqual(L.leerEleccion(null), {});
});

test('menú de consejeros (H): la ventana Demo Ventiladores lo abre con la tecla H y lo recuerda', () => {
  assert.match(html, /id="vdConsejeros"/);
  assert.match(html, /id="vdSerie"/);
  assert.match(html, /e\.key!=='h'&&e\.key!=='H'/);
  assert.match(html, /vdMenuToggle\(\)/);
  assert.match(html, /admira\.demoVentiladores\.eleccion|CLAVE_ELECCION/);
});
