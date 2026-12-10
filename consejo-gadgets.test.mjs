// Carlos 10-dic-2026: gadgets de los consejeros OFF por defecto en las dos mesas; se encienden en el menú oculto de la H.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';

const cargar = (storage) => {
  const ctx = { localStorage: storage }; ctx.globalThis = ctx;
  vm.runInNewContext(readFileSync(new URL('./assets/consejo-gadgets.js', import.meta.url), 'utf8'), ctx);
  return ctx.ConsejoGadgets;
};
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m }; };

test('carga limpia: todos los gadgets apagados en las dos mesas', () => {
  const G = cargar(mem());
  assert.equal(G.estado.encendidos().length, 0);
  assert.equal(G.visibles('leyendas', G.estado).length, 0);
  assert.equal(G.visibles('coetaneos', G.estado).length, 0);
  for (const id of ['tesla', 'buzz', 'dgx', 'portatil', 'ipod', 'lampara', 'manzana', 'mickey', 'radio', 'sable', 'ferrariland']) assert.equal(G.estado.activo(id), false, id);
});

test('encender uno, todos y persistir en localStorage', () => {
  const st = mem();
  const G = cargar(st);
  G.estado.set('tesla', true);
  assert.deepEqual([...G.visibles("coetaneos", G.estado).map((g) => g.id)], ["tesla"]);
  assert.equal(G.visibles('coetaneos', G.estado, { placas: true }).length, 0, 'el Tesla va donde la placa: con placas no sale');
  assert.deepEqual(JSON.parse(st.m[G.KEY]), ['tesla']);
  const G2 = cargar(st);
  assert.equal(G2.estado.activo('tesla'), true);
  G2.estado.todos(true, 'leyendas');
  assert.equal(G2.estado.todosDe('leyendas'), true);
  assert.equal(G2.estado.todosDe('coetaneos'), false);
  G2.estado.todos(false);
  assert.equal(G2.estado.encendidos().length, 0);
  st.m[G.KEY] = '{roto'; assert.equal(cargar(st).estado.encendidos().length, 0);
});

test('catálogo: cada gadget con su consejero de la mesa y su recurso en disco', () => {
  const G = cargar(mem());
  const quien = Object.fromEntries(G.GADGETS.map((g) => [g.id, g.persona]));
  assert.equal(quien.tesla, 'Elon Musk');
  assert.equal(quien.buzz, 'John Lasseter');
  for (const g of G.GADGETS) {
    if (g.tipo === 'cabecera') continue;
    assert.ok(existsSync(new URL('./' + g.src, import.meta.url)), g.src);
    if (g.tipo === 'parche') for (const k of ['x', 'y', 'w', 'h']) assert.ok(g[k] > 0 && g[k] + (k === 'x' ? g.w : k === 'y' ? g.h : 0) <= 100.5, g.id + '.' + k);
  }
});

test('la H del menú: nunca mientras se escribe ni con modificadores', () => {
  const G = cargar(mem());
  const en = (sel) => ({ closest: (q) => (q.split(',').some((s) => s.startsWith(sel)) ? {} : null) });
  const fuera = { closest: () => null };
  assert.equal(G.esTeclaH({ key: 'h', target: fuera }), true);
  assert.equal(G.esTeclaH({ key: 'H', target: fuera }), true);
  assert.equal(G.esTeclaH({ key: 'h', target: en('input') }), false);
  assert.equal(G.esTeclaH({ key: 'h', target: en('textarea') }), false);
  assert.equal(G.esTeclaH({ key: 'h', target: { closest: () => null, isContentEditable: true } }), false);
  assert.equal(G.esTeclaH({ key: 'h', metaKey: true, target: fuera }), false);
  assert.equal(G.esTeclaH({ key: 'h', ctrlKey: true, target: fuera }), false);
  assert.equal(G.esTeclaH({ key: 'j', target: fuera }), false);
});

test('index carga gadgets antes del globo y el menú H; el globo pinta solo los encendidos', () => {
  const idx = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const a = idx.indexOf('assets/consejo-gadgets.js'), b = idx.indexOf('council-globo.js?v='), c = idx.indexOf('assets/consejo-menu-h.js');
  assert.ok(a > 0 && a < b && b < c);
  const globo = readFileSync(new URL('./council-globo.js', import.meta.url), 'utf8');
  assert.match(globo, /G\.visibles\(gen, G\.estado/);
  assert.doesNotMatch(globo, /const ATREZO = \{/);
  const cab = readFileSync(new URL('./assets/consejo-cabecera.js', import.meta.url), 'utf8');
  assert.match(cab, /gadgetOn\('ferrariland'\)/);
  const menu = readFileSync(new URL('./assets/consejo-menu-h.js', import.meta.url), 'utf8');
  assert.match(menu, /G\.esTeclaH\(e\)/);
});
