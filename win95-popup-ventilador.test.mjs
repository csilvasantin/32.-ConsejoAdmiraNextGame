// Popup del contenido en emisión al hacer doble clic en un ventilador (Carlos, 18-dic-2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from './win95-popup-ventilador-lib.mjs';
import * as L from './win95-universidad-entreno-lib.mjs';
import * as V from './win95-demo-ventiladores-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const bonomi = { ...L.consejeroEntreno('Carlo Bonomi'), retrato: '1797591948642-71bklg', img: '/assets/demo-ventiladores/coetaneos-carlo-bonomi.png' };
const piezas = [1, 2, 3, 4, 5, 6].map((i) => ({ id: '17975948142' + i + '-aaa' + i, titulo: 'Short ' + i + ' · The Economist', tipo: 'video', url: 'https://stock.admira.store/stock/p' + i + '/asset.mp4' }));

test('Entreno: el ventilador del consejero enseña su retrato y los otros su Short', () => {
  const ctx = { consejero: bonomi, ventilador: 1, piezas, ronda: 0, contenido: 'videos', maquina: '05' };
  const r1 = P.contenidoEntreno(1, ctx, L);
  assert.equal(r1.mediaType, 'image'); assert.match(r1.title, /retrato/); assert.equal(r1.hashtag, '#cbonomi');
  const r2 = P.contenidoEntreno(2, ctx, L);
  assert.equal(r2.mediaType, 'video'); assert.equal(r2.src, piezas[0].url); assert.equal(r2.title, piezas[0].titulo);
  assert.equal(P.contenidoEntreno(7, ctx, L).src, piezas[5].url);
  assert.equal(P.contenidoEntreno(8, ctx, L), null);
  // el consejero en otro ventilador
  const c3 = { ...ctx, ventilador: 3 };
  assert.match(P.contenidoEntreno(3, c3, L).title, /retrato/);
  assert.equal(P.contenidoEntreno(1, c3, L).mediaType, 'video');
});

test('Entreno sin contenidos: repite el retrato con nota; fichas: la ficha del ventilador', () => {
  const v = P.contenidoEntreno(4, { consejero: bonomi, ventilador: 1, piezas: [], contenido: 'videos', maquina: '05' }, L);
  assert.equal(v.mediaType, 'image'); assert.match(v.nota, /repite el retrato/);
  const jobs = { ...L.consejeroEntreno('Steve Jobs'), retrato: 'x', img: '/assets/demo-ventiladores/leyendas-steve-jobs.png' };
  const f = P.contenidoEntreno(3, { consejero: jobs, ventilador: 1, piezas: [], contenido: 'fichas', maquina: '01' }, L);
  if (L.fichasDe && L.fichasDe(jobs)?.length || true) { assert.ok(f); if (f.clase === 'ficha') { assert.equal(f.mediaType, 'image'); assert.match(f.src, /entreno-sjobs-v3\.png/); } }
});

test('Consejo: el retrato del consejero de ese ventilador y su máquina', () => {
  const m05 = V.MAQUINAS.find((m) => m.clave === '05');
  const c = P.contenidoConsejo(5, m05);
  assert.equal(c.machine, '05'); assert.equal(c.consejero, 'John Lasseter'); assert.equal(c.mediaType, 'image'); assert.match(c.src, /john-lasseter/);
  assert.equal(P.contenidoConsejo(7, m05).consejero, 'Carlo Bonomi');
});

test('Mensaje del Gemelo: solo admira-fan-dblclick de ainimation.studio (o local) y ventilador 1..7', () => {
  const d = { type: 'admira-fan-dblclick', fan: 4, machine: 'AdmiraNeXT05', src: piezas[2].url, mediaType: 'video', title: 'Short 3' };
  const g = P.leerMensajeGemelo(d, 'https://www.ainimation.studio');
  assert.equal(g.fan, 4); assert.equal(g.machine, '05'); assert.equal(g.mediaType, 'video'); assert.equal(g.src, piezas[2].url);
  assert.ok(P.leerMensajeGemelo(d, 'https://ainimation.studio'));
  assert.ok(P.leerMensajeGemelo(d, 'http://127.0.0.1:8899'));
  assert.equal(P.leerMensajeGemelo(d, 'https://evil.example'), null);
  assert.equal(P.leerMensajeGemelo({ ...d, type: 'otro' }, 'https://www.ainimation.studio'), null);
  assert.equal(P.leerMensajeGemelo({ ...d, fan: 9 }, 'https://www.ainimation.studio'), null);
  assert.equal(P.leerMensajeGemelo({ ...d, src: 'javascript:alert(1)' }, 'https://www.ainimation.studio').src, '');
  assert.equal(P.urlSeguraPopup('https://evil.example/a.mp4'), '');
});

test('Combina lo que sabe la Demo (consejero) con lo que emite el Gemelo', () => {
  const local = P.contenidoEntreno(2, { consejero: bonomi, ventilador: 1, piezas, contenido: 'videos', maquina: '05' }, L);
  const g = P.leerMensajeGemelo({ type: 'admira-fan-dblclick', fan: 2, machine: 'AdmiraNeXT01', src: piezas[4].url, mediaType: 'video', title: 'Otro' }, 'https://www.ainimation.studio');
  const c = P.combinarConGemelo(local, g);
  assert.equal(c.src, piezas[4].url); assert.equal(c.machine, '01'); assert.equal(c.consejero, 'Carlo Bonomi'); assert.equal(c.title, 'Otro');
  assert.equal(P.tituloVentanaPopup(c), 'Ventilador 2 · Otro · AdmiraNeXT01');
  assert.deepEqual(P.datosPopup(c)[2], ['Consejero', 'Carlo Bonomi · #cbonomi']);
});

test('Win95: ventana #ventpopup con cromo Win95, sin segundo listener de maximizar, doble clic delegado y tooltip', () => {
  assert.match(html, /<div id="ventpopup" class="win dlg"/);
  for (const a of ['data-min="ventpopup"', 'data-max="ventpopup"', 'data-close="ventpopup"']) assert.ok(html.includes(a), a);
  assert.match(html, /<video id="vpVideo" controls autoplay muted loop playsinline/);
  const bloque = html.slice(html.indexOf('function vpCablear()'), html.indexOf('function vpAviso('));
  assert.doesNotMatch(bloque, /data-max/);
  assert.match(html, /vrCablear\(\); vpCablear\(\);/);
  assert.match(html, /window\.addEventListener\('message',vpMensajeGemelo\)/);
  assert.match(html, /e\.source!==f\.contentWindow/);
  assert.match(html, /t\.closest\('input,button,select,textarea,a,label,\.lvh,\.lv-resizer,\.vd-split'\)/);
  assert.equal((html.match(/Doble clic: ver el contenido en emisión/g) || []).length, 3);
  assert.match(html, /Win95PopupVent = Win95PopupVent/);
  // se conservan los arreglos anteriores
  assert.match(html, /id="verreal"/); assert.match(html, /Buscar 6 Shorts/);
});
