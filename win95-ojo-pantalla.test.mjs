import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  IDEA_OJO, PANTALLAS_OJO, configPorDefecto, normalizarConfig, normalizarMuestra,
  camaraOnline, agregarHistorial, actualizarAlertas, expandirSemaforo, etiquetaEstado,
} from './win95-ojo-pantalla-lib.mjs';
import { listDemos, demoById, parseOrdenDemo } from './win95-demos-lib.mjs';
import { onRequestGet, onRequestPost } from './functions/api/win95/ojo-pantalla.js';

const leer = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('win95-ojo-pantalla: metadata, quads por defecto y validación', () => {
  assert.equal(IDEA_OJO.pieza, 3298);
  assert.equal(IDEA_OJO.autor, 'Steve Wozniak');
  assert.equal(PANTALLAS_OJO.length, 2);
  const cfg = configPorDefecto();
  assert.equal(cfg.regiones.palacio.length, 4);
  assert.equal(cfg.regiones.fnac.length, 4);

  // Quad fuera de rango se ignora y cae al valor por defecto
  const bad = normalizarConfig({ intervaloSeg: 5, regiones: { palacio: [[2, 0], [0, 0], [0, 0], [0, 0]] } });
  assert.equal(bad.intervaloSeg, 10);
  assert.deepEqual(bad.regiones.palacio, cfg.regiones.palacio);
});

test('win95-ojo-pantalla: historial 24h y transiciones de alertas', () => {
  const t0 = 1_767_000_000_000;
  const m1 = normalizarMuestra({
    pantallas: {
      palacio: { semaforo: 'verde', estado: 'ok', brillo: 88.4, contraste: 42.1, pctNegro: 12.0, diff: 6.5, congeladaSeg: 0, motivo: 'Encendida y con movimiento' },
      fnac: { semaforo: 'verde', estado: 'ok', brillo: 92.0, contraste: 45.2, pctNegro: 10.5, diff: 7.2, congeladaSeg: 0, motivo: 'Encendida y con movimiento' },
    },
  }, t0);
  let hist = agregarHistorial([], m1, t0);
  assert.equal(hist.length, 1);
  assert.equal(expandirSemaforo(hist[0].palacio.s), 'verde');

  const t1 = t0 + 30_000;
  const m2 = normalizarMuestra({
    pantallas: {
      palacio: { semaforo: 'rojo', estado: 'negro', brillo: 6.2, contraste: 2.1, pctNegro: 97.4, diff: 0.4, congeladaSeg: 30, motivo: 'Pantalla en negro' },
      fnac: { semaforo: 'verde', estado: 'ok', brillo: 90.0, contraste: 44.0, pctNegro: 11.0, diff: 5.8, congeladaSeg: 0, motivo: 'Encendida y con movimiento' },
    },
  }, t1);
  hist = agregarHistorial(hist, m2, t1);
  // Cambio de semáforo siempre crea punto nuevo aunque hayan pasado < 120s
  assert.equal(hist.length, 2);
  assert.equal(expandirSemaforo(hist[1].palacio.s), 'rojo');

  const alertas = actualizarAlertas([], m1, m2, t1);
  assert.equal(alertas.length, 1);
  assert.equal(alertas[0].pantalla, 'palacio');
  assert.equal(alertas[0].de, 'verde');
  assert.equal(alertas[0].a, 'rojo');
  assert.equal(etiquetaEstado('negro'), 'Pantalla en negro');
  assert.equal(camaraOnline(t1, t1 + 30_000), true);
  assert.equal(camaraOnline(t1, t1 + 120_000), false);
});

test('win95-ojo-pantalla: registrada en Win95 Demos, privada, noindex y fuera del sitemap', () => {
  const d = demoById('ojo-pantalla');
  assert.ok(d, 'ojo-pantalla debe existir en DEMOS');
  assert.equal(d.label, 'Ojo de pantalla');
  assert.equal(d.url, '/windows95/demo-ojo-pantalla.html');
  assert.equal(d.action, 'demo-ojo-pantalla');
  assert.ok(listDemos().some((x) => x.id === 'ojo-pantalla'));

  const voz = parseOrdenDemo('Admirito abre la demo ojo de pantalla');
  assert.equal(voz.ok, true);
  assert.equal(voz.demo.id, 'ojo-pantalla');

  const html = leer('./windows95/demo-ojo-pantalla.html');
  assert.match(html, /noindex/);
  assert.match(html, /3298/);
  assert.match(html, /Steve Wozniak/);

  const hdr = leer('./_headers');
  assert.match(hdr, /\/windows95\/demo-ojo-pantalla\.html\s+Cache-Control: private, no-store\s+X-Robots-Tag: noindex/);

  const sm = leer('./sitemap.xml');
  assert.doesNotMatch(sm, /demo-ojo-pantalla/);
});

test('win95-ojo-pantalla: API rechaza anónimos con 401', async () => {
  const reqGet = new Request('https://www.admira.live/api/win95/ojo-pantalla');
  const resGet = await onRequestGet({ request: reqGet, env: {} });
  assert.equal(resGet.status, 401);

  const reqPost = new Request('https://www.admira.live/api/win95/ojo-pantalla', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://www.admira.live' },
    body: JSON.stringify({ accion: 'muestra' }),
  });
  const resPost = await onRequestPost({ request: reqPost, env: {} });
  assert.equal(resPost.status, 401);
});

test('win95-ojo-pantalla: el iframe llena la ventana de Win95 como Demo Consejo', () => {
  const idx = leer('./windows95/index.html');
  assert.ok(idx.includes('#demoojopantallawin>.body{position:absolute;left:3px;right:3px;top:22px;bottom:3px;display:block;padding:0;overflow:hidden'));
  assert.ok(idx.includes('#demoojopantallawin>.body>#demoojopantallaframe{position:absolute;inset:0;width:100%;height:100%'));
});
