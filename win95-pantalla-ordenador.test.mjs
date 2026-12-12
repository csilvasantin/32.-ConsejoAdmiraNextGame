import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ORDENADORES, PANTALLA_COMPARTIDA, PC_KEY, normalizarPc, leerPc, guardarPc, pcDesdeUrl, pcActual, pantallaDe, urlProtectorTv, resumenPantalla,
} from './win95-pantalla-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const cfg = JSON.parse(readFileSync(new URL('./windows95/pantallas-ordenador.json', import.meta.url), 'utf8'));
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('hay tres ordenadores del lab y la compartida de respaldo', () => {
  assert.deepEqual(ORDENADORES.map((o) => o.id), ['macstudio', 'macmini', 'mbp14']);
  assert.equal(PANTALLA_COMPARTIDA.screen, 'virtual-win95');
  assert.equal(normalizarPc('Admira-MacStudio'), 'macstudio');
  assert.equal(normalizarPc('mbp-14'), 'mbp14');
  assert.equal(normalizarPc('AdmiraNeXT01'), 'compartida');
  assert.equal(normalizarPc(null), 'compartida');
});

test('sin elegir ordenador, la URL es exactamente la compartida de siempre', () => {
  const canal = /channelUrl:'([^']+)'/.exec(html)[1];
  assert.equal(urlProtectorTv('compartida'), canal);
  assert.equal(urlProtectorTv(pcActual(mem())), canal);
});

test('cada ordenador pide su propia pantalla virtual, con piezas fijas o con su hashtag', () => {
  const vistas = new Set();
  for (const o of ORDENADORES) {
    const u = new URL(urlProtectorTv(o.id, cfg));
    assert.equal(u.origin + u.pathname, 'https://admira.tv/canal.html');
    assert.equal(u.searchParams.get('screen'), 'virtual-win95-' + o.id);
    assert.equal(u.searchParams.get('playerType'), 'virtual');
    assert.equal(u.searchParams.get('circuit'), 'itcrowd-win95');
    assert.ok(u.searchParams.get('ids'), 'tiene piezas de prueba ' + o.id);
    vistas.add(u.searchParams.get('ids'));
  }
  assert.equal(vistas.size, 3, 'cada ordenador lleva contenido distinto');
  const sinIds = new URL(urlProtectorTv('macmini', { pantallas: { macmini: { ids: [] } } }));
  assert.equal(sinIds.searchParams.get('tag'), 'win95-macmini');
  assert.equal(sinIds.searchParams.get('ids'), null);
});

test('la config no puede cambiar de pantalla ni colar ids raros: solo virtual-win95-<ordenador>', () => {
  const mala = { pantallas: { macstudio: { screen: 'tienda-fisica-01', tag: 'MAL TAG!', ids: ['ok-1', 'x y', '../../z', 'b2'] } } };
  const p = pantallaDe('macstudio', mala);
  assert.equal(p.screen, 'virtual-win95-macstudio');
  assert.equal(p.tag, 'win95-macstudio');
  assert.deepEqual(p.ids, ['ok-1', 'b2']);
  assert.equal(pantallaDe('tienda-fisica-01', mala).screen, 'virtual-win95');
  for (const o of ORDENADORES) assert.match(pantallaDe(o.id, cfg).screen, /^virtual-win95-[a-z0-9]+$/);
});

test('el ordenador se guarda en el navegador, también desde ?pc= de la URL', () => {
  const s = mem();
  assert.equal(leerPc(s), 'compartida');
  assert.equal(pcDesdeUrl('?pc=macmini', s), 'macmini');
  assert.equal(s.getItem(PC_KEY), 'macmini');
  assert.equal(pcActual(s), 'macmini');
  assert.equal(pcDesdeUrl('?pc=otro', s), null);
  assert.equal(pcActual(s), 'macmini');
  assert.equal(guardarPc(s, 'compartida'), 'compartida');
  assert.equal(s.getItem(PC_KEY), null);
  const t = mem(); t.setItem('vuelta95.esteEquipo', 'mbp14');
  assert.equal(pcActual(t), 'mbp14');
});

test('el resumen dice qué pantalla y qué contenido usa', () => {
  assert.match(resumenPantalla('macstudio', cfg), /virtual-win95-macstudio/);
  assert.match(resumenPantalla('macstudio', cfg), /pieza\(s\) fija\(s\)/);
  assert.match(resumenPantalla('mbp14', { pantallas: {} }), /#win95-mbp14/);
  assert.match(resumenPantalla('compartida'), /compartida/);
});

test('Win95: desplegable de ordenador en Propiedades de Pantalla, guardado y URL del protector', () => {
  assert.match(html, /<select id="dispSsPc"/);
  for (const v of ['compartida', 'macstudio', 'macmini', 'mbp14']) assert.match(html, new RegExp('<option value="' + v + '">'));
  assert.match(html, /id="dispSsPcHint"/);
  assert.match(html, /fr\.src=ssTvUrl\(\);/);
  assert.match(html, /L\.guardarPc\(window\.localStorage,qs\('#dispSsPc'\)\.value\)/);
  assert.match(html, /Win95Pantalla\.pcDesdeUrl\(location\.search, window\.localStorage\)/);
  assert.match(html, /fetch\('\/windows95\/pantallas-ordenador\.json'/);
});

test('las piezas de prueba son tres y distintas', () => {
  const ids = ORDENADORES.map((o) => cfg.pantallas[o.id].ids.join(','));
  assert.equal(new Set(ids).size, 3);
  assert.ok(ids.every(Boolean));
});
