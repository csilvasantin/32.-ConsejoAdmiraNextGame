import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONSEJEROS as PRESENCIA } from './win95-presencia-lib.mjs';
import { CONSEJEROS_BANDEJA } from './win95-bandeja-lib.mjs';
import { CONSEJEROS_ICQ } from './win95-misiones-lib.mjs';
import { CONSEJEROS as SILLAS_CONSEJO } from './consejo-sillas-lib.mjs';
import {
  CONSEJEROS_MAIL, CONSEJEROS_ACTUALES, CONSEJEROS_LEYENDAS, SIN_CONSEJERO, GRUPOS_MAIL,
  DEEPAGENT_A_CONSEJERO, consejeroPorTexto, consejeroPorDeepAgent, resolverConsejeroMision,
  contarMisionesConsejero, esMisionDeSeleccion, consejeroPorId,
} from './win95-misiones-consejeros-lib.mjs';
import { mailSubfolderRowHtml } from './win95-mail-folders-lib.mjs';
import { desdeEncargo, MARCA_ARQ } from './win95-arquitecto-lib.mjs';

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, 'windows95/index.html'), 'utf8');

test('el censo de carpetas coincide con ICQGram, la Bandeja y CONSEJEROS_ICQ (5+4)', () => {
  assert.equal(CONSEJEROS_ACTUALES.length, 5);
  assert.equal(CONSEJEROS_LEYENDAS.length, 4);
  assert.deepEqual(CONSEJEROS_ACTUALES.map((c) => c.nombre), ['Elon Musk', 'Jensen Huang', 'Mira Murati', 'John Lasseter', 'Jony Ive']);
  assert.deepEqual(CONSEJEROS_LEYENDAS.map((c) => c.nombre), ['Steve Jobs', 'Steve Wozniak', 'Walt Disney', 'George Lucas']);
  assert.deepEqual(CONSEJEROS_MAIL.map((c) => c.id).sort(), PRESENCIA.map((c) => c.persona).sort());
  assert.deepEqual(
    CONSEJEROS_MAIL.filter((c) => c.cuenta === 'actuales').map((c) => c.id).sort(),
    PRESENCIA.filter((c) => c.cuenta === 'actuales').map((c) => c.persona).sort(),
  );
  const bandeja = [...CONSEJEROS_BANDEJA].map((s) => s.toLowerCase()).sort();
  assert.deepEqual(CONSEJEROS_MAIL.map((c) => c.id).sort(), bandeja);
  assert.deepEqual(CONSEJEROS_MAIL.map((c) => c.id).sort(), CONSEJEROS_ICQ.map((c) => c.persona).sort());
  // El Consejo completo tiene 8+8 sillas: no se inventan aquí las que no están en Win95.
  assert.equal(SILLAS_CONSEJO.length, 8);
  assert.ok(SILLAS_CONSEJO.some((s) => s.rol === 'CFO' && s.coetaneos === null), 'CFO coetánea vacante');
  assert.ok(CONSEJEROS_MAIL.some((c) => c.id === 'ive' && c.nombre === 'Jony Ive'));
  assert.ok(!CONSEJEROS_MAIL.some((c) => c.id === 'porat' || c.id === 'reynolds' || c.id === 'y'));
});

test('los grupos son Consejeros actuales (abierto) y Legendarios (plegado)', () => {
  assert.deepEqual(GRUPOS_MAIL.map((g) => [g.id, g.nombre, g.abiertoPorDefecto]), [
    ['actuales', 'Consejeros actuales', true],
    ['legendarios', 'Legendarios', false],
  ]);
});

test('resolverConsejeroMision: campo, texto, DeepAgent del censo, o Sin consejero', () => {
  assert.equal(resolverConsejeroMision({ consejero: 'Mira Murati' }).id, 'murati');
  assert.equal(resolverConsejeroMision({ creado_por: 'Elon Musk' }).id, 'musk');
  assert.equal(resolverConsejeroMision({ accion: 'Encargo de Steve Jobs: revisar el icono' }).id, 'jobs');
  assert.equal(resolverConsejeroMision({ nombre: 'Trinity', de: 'Carlos (Arquitecto)' }).id, 'murati');
  assert.equal(resolverConsejeroMision({ target_persona: 'Cypher' }).id, 'huang');
  assert.equal(resolverConsejeroMision({ para: 'Merovingio · MacMini' }).id, 'musk');
  assert.equal(resolverConsejeroMision({ nombre: 'Mouse' }).id, 'lasseter');
  assert.equal(resolverConsejeroMision({ nombre: 'Arquitecto', de: 'Carlos (Arquitecto)' }).id, 'ive');
  assert.equal(resolverConsejeroMision({ para: 'Arquitecto · MacStudio' }).id, 'ive');
  assert.equal(resolverConsejeroMision({ consejero: 'Jony Ive' }).id, 'ive');
  // «Carlos (Arquitecto)» es la firma del compositor, no el DeepAgent.
  assert.equal(resolverConsejeroMision({ de: 'Carlos (Arquitecto)', accion: 'abre la ventana' }).id, SIN_CONSEJERO.id);
  assert.equal(resolverConsejeroMision({ de: 'Carlos Silva', accion: 'abre la ventana' }).id, SIN_CONSEJERO.id);
  // Oráculo ya no tiene silla (CFO coetánea vacante).
  assert.equal(resolverConsejeroMision({ nombre: 'Oraculo', de: 'Carlos (Arquitecto)' }).id, SIN_CONSEJERO.id);
  // «Ive» no se come «admira.live» ni «Olivetti».
  assert.equal(resolverConsejeroMision({ accion: 'publica en admira.live el recorte de Olivetti' }).id, SIN_CONSEJERO.id);
  assert.equal(resolverConsejeroMision({ nombre: 'Neo', para: 'Neo · MacStudio' }).id, SIN_CONSEJERO.id);
  // Dos consejeros en el mismo texto: no se elige uno al azar.
  assert.equal(resolverConsejeroMision({ accion: 'Jobs y Disney revisan el arte' }).id, SIN_CONSEJERO.id);
  assert.equal(consejeroPorTexto('jensen').id, 'huang');
  assert.equal(consejeroPorDeepAgent('trinitymbp16').id, 'murati');
  assert.equal(consejeroPorId('sin-consejero').nombre, 'Sin consejero');
  assert.deepEqual(Object.keys(DEEPAGENT_A_CONSEJERO).sort(), ['arquitecto', 'cypher', 'merovingio', 'mouse', 'trinity']);
});

test('contar y filtrar por grupo o carpeta, incluida Sin consejero', () => {
  const items = [
    { consejero: 'Elon Musk' },
    { nombre: 'Trinity' },
    { nombre: 'Neo' },
    { nombre: 'Neo' },
    { accion: 'pregunta a Walt Disney' },
  ];
  const t = contarMisionesConsejero(items);
  assert.equal(t.total, 5);
  assert.equal(t.counts.musk, 1);
  assert.equal(t.counts.murati, 1);
  assert.equal(t.counts.disney, 1);
  assert.equal(t.sin, 2);
  assert.equal(t.actuales, 2);
  assert.equal(t.leyendas, 1);
  assert.equal(items.filter((m) => esMisionDeSeleccion(m, { grupo: 'actuales' })).length, 2);
  assert.equal(items.filter((m) => esMisionDeSeleccion(m, { grupo: 'legendarios' })).length, 1);
  assert.equal(items.filter((m) => esMisionDeSeleccion(m, { consejero: 'sin-consejero' })).length, 2);
  assert.equal(items.filter((m) => esMisionDeSeleccion(m, { consejero: 'murati' })).length, 1);
});

test('desdeEncargo anota el consejero: Trinity→Murati, Neo→Sin consejero', () => {
  const marca = MARCA_ARQ + ' crea una bandera ASCII de Japón';
  const tri = desdeEncargo({
    id: 7790, ts: '1795892400', target_persona: 'Trinity', target_machine: 'macstudio',
    status: 'pending', text: marca,
  });
  assert.equal(tri.consejeroId, 'murati');
  assert.equal(tri.consejero, 'Mira Murati');
  assert.equal(tri.consejeroCuenta, 'actuales');
  const neo = desdeEncargo({
    id: 7791, ts: '1795892400', target_persona: 'Neo', target_machine: 'macstudio',
    status: 'pending', text: marca,
  });
  assert.equal(neo.consejeroId, 'sin-consejero');
  assert.equal(neo.consejero, 'Sin consejero');
  assert.equal(neo.consejeroCuenta, null);
});

test('el HTML de la bandeja tiene el árbol de Misiones a DeepAgents con subgrupos', () => {
  assert.match(html, /id="mfArq"/);
  assert.match(html, /id="mfArqPm"/);
  assert.match(html, /id="mfArqSubs"/);
  assert.match(html, /id="mfArqLab"/);
  assert.match(html, /data-parent="arq"/);
  assert.match(html, /function renderArqTree\(/);
  assert.match(html, /win95-misiones-consejeros-lib\.mjs/);
  assert.doesNotMatch(html, /cursor\s*:\s*none/);
});

test('mailSubfolderRowHtml: grupo expandable y consejero anidado', () => {
  const g = mailSubfolderRowHtml(
    { id: 'actuales', nombre: 'Consejeros actuales' },
    { count: 3, expandable: true, open: true, attr: 'data-arq-grupo="actuales"', title: 'Misiones de los consejeros actuales' },
  );
  assert.match(g, /data-arq-grupo="actuales"/);
  assert.match(g, /mf-open/);
  assert.match(g, /class="mfpm"/);
  assert.match(g, /Consejeros actuales \(3\)/);
  const c = mailSubfolderRowHtml(
    { id: 'musk', nombre: 'Elon Musk' },
    { count: 2, level: 2, last: true, on: true, attr: 'data-consejero="musk"', title: 'Misiones de Elon Musk' },
  );
  assert.match(c, /mf-child2/);
  assert.match(c, /mf-last/);
  assert.match(c, / data-consejero="musk"/);
  assert.match(c, /Elon Musk \(2\)/);
});
