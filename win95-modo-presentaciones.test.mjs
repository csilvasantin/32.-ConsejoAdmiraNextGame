import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ACTION, LABEL, MAQUINA, PANTALLAS, URL_CONSEJO, URL_DIGITALSIGNAGE, ORDEN_VIDA_MS,
  chromeKioskArgsMac, estadoVacio, encolar, ordenPara, anotarAcuse, resumen,
} from './win95-modo-presentaciones-lib.mjs';
import { onRequestGet, onRequestPost } from './functions/api/win95/presentaciones.js';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('Inicio → Configuración trae «Modo presentaciones…» y abre el flujo', () => {
  assert.equal(LABEL, 'Modo presentaciones…');
  assert.equal(ACTION, 'modo-presentaciones');
  const sub = html.slice(html.indexOf("} else if(kind==='settings'){"), html.indexOf("} else if(kind==='find'){"));
  assert.match(sub, /item\('demoAdmira','Modo presentaciones…',function\(\)\{ openModoPresentaciones\(\); \}\);/);
  assert.match(sub, /Sincro Philips07…/);   // el resto del submenú sigue igual
  assert.match(sub, /Demo Zapatillas…/);
  assert.match(html, /function openModoPresentaciones\(\)/);
  assert.match(html, /\/api\/win95\/presentaciones/);
  assert.match(html, /win95-modo-presentaciones-lib\.mjs\?v=/);
});

test('Philips = Consejo de admira.live; Pizarra = digitalsignage.ai; en el MacBookAirRosa', () => {
  assert.equal(MAQUINA, 'MacBookAirRosa');
  const p = Object.fromEntries(PANTALLAS.map((x) => [x.id, x]));
  assert.equal(p.philips.url, URL_CONSEJO);
  assert.match(URL_CONSEJO, /^https:\/\/www\.admira\.live\/\?autonomo=leyendas/);
  assert.equal(p.pizarra.url, URL_DIGITALSIGNAGE);
  assert.equal(p.philips.busca, '86BDL');
  assert.equal(p.pizarra.busca, 'Pizarra');
});

test('kiosco del Mac: pantalla completa, perfil propio y posición de la pantalla', () => {
  const a = chromeKioskArgsMac({ perfilDir: '/Users/x/.demo-terminator/philips', x: -207, y: -1080, url: URL_CONSEJO });
  assert.ok(a.includes('--kiosk'));
  assert.ok(a.includes('--user-data-dir=/Users/x/.demo-terminator/philips'));
  assert.ok(a.includes('--window-position=-207,-1080'));
  assert.ok(a.includes('--window-size=1920,1080'));
  assert.equal(a[a.length - 1], URL_CONSEJO);
  assert.throws(() => chromeKioskArgsMac({ url: URL_CONSEJO }), /perfil/);
  assert.throws(() => chromeKioskArgsMac({ perfilDir: '/p', url: 'http://x' }), /https/);
});

test('cola: orden viva solo para el MacBookAirRosa, caduca a los 3 min, acuse cierra con resultado', () => {
  const t = 1_765_000_000_000;
  const { estado, orden } = encolar(estadoVacio(), { quien: 'persona', ahora: t });
  assert.equal(orden.estado, 'pendiente');
  assert.equal(ordenPara(estado, 'AdmiraNeXT01', t), null);
  const o = ordenPara(estado, 'MacBookAirRosa', t + 1000);
  assert.equal(o.id, orden.id);
  assert.equal(o.pantallas.length, 2);
  assert.equal(ordenPara(estado, 'MacBookAirRosa', t + ORDEN_VIDA_MS + 1), null);
  assert.equal(resumen(estado, t + ORDEN_VIDA_MS + 1).fase, 'caducada');
  assert.equal(anotarAcuse(estado, { orden: 'otra', ok: true }, t).error, 'orden desconocida');
  const r = anotarAcuse(estado, { orden: orden.id, ok: true, pantallas: { philips: 'ok', pizarra: 'ok' } }, t + 5000);
  assert.equal(r.estado.orden.estado, 'hecha');
  assert.equal(ordenPara(r.estado, 'MacBookAirRosa', t + 6000), null);
  assert.match(resumen(r.estado, t + 6000).texto, /^Listo\. Philips 86BDL3650Q: el Consejo .* digitalsignage\.ai a pantalla completa/);
  assert.equal(anotarAcuse(r.estado, { orden: orden.id, ok: true }, t + 7000).error, 'orden ya cerrada');
  const parcial = anotarAcuse(estado, { orden: orden.id, ok: false, pantallas: { philips: 'ok', pizarra: 'sin_pantalla' } }, t + 5000);
  assert.match(resumen(parcial.estado, t + 6000).texto, /Pizarra terminator: no conectada/);
});

function kvMem() {
  const m = new Map();
  return { m, async get(k) { return m.get(k) || null; }, async put(k, v) { m.set(k, v); } };
}
const req = (method, url, body, headers = {}) => new Request(url, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
const U = 'https://www.admira.live/api/win95/presentaciones';

test('API: lanzar exige sesión de persona; el kiosco recoge y confirma', async () => {
  const env = { CHAT_KV: kvMem() };
  const sinSesion = async () => ({ ok: false, status: 401 });
  const persona = async () => ({ ok: true, tipo: 'persona' });
  const kiosco = async (r, e, f, { escritura }) => (escritura ? { ok: false, status: 403 } : { ok: true, tipo: 'kiosco' });

  assert.equal((await onRequestPost({ request: req('POST', U, { accion: 'lanzar' }), env, sesionImpl: sinSesion })).status, 401);
  assert.equal((await onRequestPost({ request: req('POST', U, { accion: 'lanzar' }), env, sesionImpl: kiosco })).status, 403);
  assert.equal((await onRequestPost({ request: req('POST', U, { accion: 'lanzar' }, { Origin: 'https://evil.example' }), env, sesionImpl: persona })).status, 403);

  const l = await onRequestPost({ request: req('POST', U, { accion: 'lanzar' }, { Origin: 'https://www.admira.live' }), env, sesionImpl: persona });
  assert.equal(l.status, 200);
  const lj = await l.json();
  assert.equal(lj.fase, 'pendiente');

  const g = await onRequestGet({ request: req('GET', U + '?maquina=MacBookAirRosa'), env, sesionImpl: kiosco });
  const gj = await g.json();
  assert.equal(gj.orden.id, lj.id);

  const a = await onRequestPost({ request: req('POST', U, { accion: 'acuse', orden: lj.id, ok: true, pantallas: { philips: 'ok', pizarra: 'ok' } }), env, sesionImpl: kiosco });
  assert.equal(a.status, 200);
  const s = await (await onRequestGet({ request: req('GET', U), env, sesionImpl: persona })).json();
  assert.equal(s.fase, 'hecha');
  assert.equal((await (await onRequestGet({ request: req('GET', U + '?maquina=MacBookAirRosa'), env, sesionImpl: kiosco })).json()).orden, null);
});

test('los scripts del Mac no imprimen la llave y usan perfiles propios', () => {
  const lz = readFileSync(new URL('./ops/sala-terminator/modo-presentaciones.sh', import.meta.url), 'utf8');
  const vg = readFileSync(new URL('./ops/sala-terminator/vigilante-presentaciones.sh', import.meta.url), 'utf8');
  assert.match(lz, /\.demo-terminator/);
  assert.match(lz, /--kiosk/);
  assert.match(lz, /open -g -n -a "Google Chrome"/);
  assert.match(vg, /--data-urlencode "k@\$LLAVE"/);
  assert.doesNotMatch(lz + vg, /echo[^\n]*\$K\b|cat "\$LLAVE"/);
});
