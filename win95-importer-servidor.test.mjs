// Carlos (10-dic-2026, r518): «creo que no puede descargar más de uno seguido, deberíamos abrir el importador dentro de
// admira.live/windows95». La importación pasa a hacerse desde admira.live (Pages Function) con el nodo admira-tube de la flota,
// una cada vez, con pausa y 2 reintentos con espera si el fallo es pasajero, y el motivo real del nodo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from './functions/api/win95/importar.js';
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from './functions/_puerta.js';
import * as I from './win95-importer-lib.mjs';
import { crearImporter } from './win95-importer-panel.mjs';

const FIRMA = 'f'.repeat(64);
const cookie = async () => COOKIE_PUERTA + '=' + (await emitirPuerta(FIRMA, 'agente', 'woz')).valor;
const post = (body, c, origin = 'https://www.admira.live') => new Request('https://www.admira.live/api/win95/importar', { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(c ? { cookie: c } : {}) }, body: JSON.stringify(body) });
const get = (qs, c) => new Request('https://www.admira.live/api/win95/importar' + qs, { headers: c ? { cookie: c } : {} });
const stock = (items = []) => new Response(JSON.stringify({ items }), { status: 200 });

test('POST: puerta, mismo origen, lista cerrada de hashtags e id de YouTube', async () => {
  const env = { PUERTA_FIRMA: FIRMA }, c = await cookie(), f = async () => stock();
  assert.equal((await api.onRequestPost({ request: post({ tag: 'emusk', id: 'LYH6KEhfGvc' }), env, fetch: f })).status, 401);
  assert.equal((await api.onRequestPost({ request: post({ tag: 'emusk', id: 'LYH6KEhfGvc' }, c, 'https://evil.example'), env, fetch: f })).status, 403);
  assert.equal((await api.onRequestPost({ request: post({ tag: 'evil', id: 'LYH6KEhfGvc' }, c), env, fetch: f })).status, 400);
  assert.equal((await api.onRequestPost({ request: post({ tag: 'emusk', id: 'x; rm -rf' }, c), env, fetch: f })).status, 400);
});

test('POST: pide al nodo import-to-stock con #hashtag + entrenar-consejero; la clave de flota va al nodo, nunca al cliente', async () => {
  const llamadas = [];
  const f = async (u, init = {}) => {
    llamadas.push({ u: String(u), init });
    if (String(u).includes('stock/index.json')) return stock();
    return new Response(JSON.stringify({ ok: true, jobId: 'abc123', state: 'running' }), { status: 202 });
  };
  const r = await api.onRequestPost({ request: post({ tag: 'emusk', id: 'LYH6KEhfGvc', titulo: 'SpaceX Starship Vuelo 15' }, await cookie()), env: { PUERTA_FIRMA: FIRMA, ADMIRA_TUBE_KEY: 'k-flota' }, fetch: f });
  const d = await r.json();
  assert.equal(r.status, 202);
  assert.deepEqual({ ok: d.ok, job: d.job, nodo: d.nodo }, { ok: true, job: 'abc123', nodo: 0 });
  assert.ok(!JSON.stringify(d).includes('k-flota'), 'la clave no sale al navegador');
  const n = llamadas.find((x) => x.u.endsWith('/import-to-stock'));
  assert.equal(n.u, 'https://macstudio.tail48b61c.ts.net/admira/tube/import-to-stock');
  assert.equal(n.init.headers['x-admira-key'], 'k-flota');
  const body = JSON.parse(n.init.body);
  assert.deepEqual(body.tags, ['emusk', 'entrenar-consejero', 'entrenoMusk','consejero','consejeroMusk','consejeroElonMusk']);
  assert.equal(body.url, 'https://www.youtube.com/watch?v=LYH6KEhfGvc');
  assert.match(body.comment, /^Entrenar consejero · Elon Musk #emusk · SpaceX Starship Vuelo 15$/);
});

test('POST: si ya está en el Stock no se descarga; si el nodo no contesta, 502 con el motivo', async () => {
  const c = await cookie(), env = { PUERTA_FIRMA: FIRMA,PEDIDO_URL_KEY:'fixture-pedido-no-secreto' };
  const ya = await (await api.onRequestPost({ request: post({ tag: 'emusk', id: 'LYH6KEhfGvc' }, c), env, fetch: async u => String(u).includes('/pedido/entreno')?Response.json({ok:true,id:'1796929772104-umbt25',tipo:'video',consejero:'Elon Musk',tags:['emusk','entrenar-consejero','entrenoMusk','consejero','consejeroMusk','consejeroElonMusk']}):stock([{ id: '1796929772104-umbt25', type:'video', prompt: 'https://www.youtube.com/watch?v=LYH6KEhfGvc', tags: ['emusk'] }]) })).json();
  assert.deepEqual({ ya: ya.yaEnStock, s: ya.stockId }, { ya: true, s: '1796929772104-umbt25' });
  const r = await api.onRequestPost({ request: post({ tag: 'emusk', id: 'LYH6KEhfGvc' }, c), env, fetch: async (u) => { if (String(u).includes('index.json')) return stock(); throw new Error('timeout'); } });
  assert.equal(r.status, 502);
  assert.match((await r.json()).error, /nodo sin respuesta/);
});

test('GET ?job: estado del nodo con el motivo real (detail) y el id de Stock al publicar', async () => {
  const c = await cookie(), env = { PUERTA_FIRMA: FIRMA };
  assert.equal((await api.onRequestGet({ request: get('?job=abc123'), env, fetch: async () => stock() })).status, 401);
  assert.equal((await api.onRequestGet({ request: get('?job=../x', c), env, fetch: async () => stock() })).status, 400);
  assert.equal((await api.onRequestGet({ request: get('?job=abc&nodo=7', c), env, fetch: async () => stock() })).status, 400);
  const pub = await (await api.onRequestGet({ request: get('?job=abc123&nodo=0', c), env, fetch: async (u) => { assert.match(String(u), /\/status\?id=abc123$/); return new Response(JSON.stringify({ ok: true, state: 'published', size: 5263482, assetId: '1796999-x' })); } })).json();
  assert.deepEqual(I.estadoNodo(pub), { fase: 'enstock', mb: 5, totalMb: 0, stockId: '1796999-x', final: true });
  const err = await (await api.onRequestGet({ request: get('?job=abc123', c), env, fetch: async () => new Response(JSON.stringify({ ok: false, state: 'error', error: 'import-download', detail: '[youtube] Dn6ZqYx6jpg: This video is unavailable' })) })).json();
  const e = I.estadoNodo(err);
  assert.equal(e.fase, 'error');
  assert.equal(I.motivoNodo(e.error, e.detail), 'el nodo no pudo descargar el vídeo · This video is unavailable');
  assert.equal(I.reintentable(e.error, e.detail), false, 'un vídeo que no existe no se reintenta');
  assert.equal(I.reintentable('import-download', 'Requested format is not available'), true);
  assert.equal(I.reintentable('nodo sin respuesta (timeout)', ''), true);
  assert.equal(I.reintentable('import-too-large', ''), false);
});

test('lib: fases del nodo en la fila (cola, descargando MB, publicando, reintento)', () => {
  assert.deepEqual(I.estadoNodo({ ok: true, state: 'queued' }), { fase: 'cola', mb: 0, totalMb: 0, final: false });
  assert.equal(I.estadoNodo({ ok: true, state: 'running', size: 36452014 }).mb, 34.8);
  assert.equal(I.estadoNodo({ ok: true, state: 'done', size: 1048576 }).fase, 'publicando');
  let t = I.enviar(I.crearTanda(['LYH6KEhfGvc'], 0), 0).tanda;
  t = I.marcarNodo(t, 'LYH6KEhfGvc', { fase: 'descargando', mb: 34.8, intento: 1 });
  assert.equal(I.vistaEstado(t.items.LYH6KEhfGvc).txt, 'descargando en el nodo · 34.8 MB · reintento 1');
  assert.deepEqual([...I.NODO_REINTENTOS], [6000, 15000]);
  assert.equal(I.NODO_PAUSA_MS, 4000);
});

/* ── Panel: cola estricta (una termina antes de mandar la siguiente), pausa y reintentos con espera ── */
test('panel: importa en el servidor de uno en uno, reintenta lo pasajero y no reintenta lo que no existe', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const A = 'LYH6KEhfGvc', B = 'Dn6ZqYx6jpg', C = '54KeMdUDln8';
  const posts = [], fases = { abc: [] };
  let n = 0;
  const estados = {};
  const fetch = async (u, init = {}) => {
    u = String(u);
    if (init.method === 'POST') {
      const b = JSON.parse(init.body); posts.push(b.id); const job = 'j' + (++n);
      estados[job] = b.id === B ? [{ ok: false, state: 'error', error: 'import-download', detail: '[youtube] Dn6ZqYx6jpg: This video is unavailable' }]
        : b.id === C && posts.filter((x) => x === C).length === 1 ? [{ ok: false, state: 'error', error: 'import-download', detail: 'Requested format is not available' }]
          : [{ ok: true, state: 'running', size: 1048576 }, { ok: true, state: 'published', assetId: 'S-' + b.id }];
      return { status: 202, json: async () => ({ ok: true, job, nodo: 0 }) };
    }
    const m = /job=([^&]+)/.exec(u);
    if (m) { const q = estados[m[1]]; return { status: 200, json: async () => (q.length > 1 ? q.shift() : q[0]) }; }
    return { status: 200, json: async () => ({ ok: true, enStock: [] }) };
  };
  const nodos = {};
  const el = (k) => nodos[k] || (nodos[k] = { style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', addEventListener() {}, querySelector() { return { style: {} }; } });
  const root = { style: {}, innerHTML: '', addEventListener() {}, querySelector(s) { const m = /data-im="([^"]+)"/.exec(s); return m ? el(m[1]) : { style: {} }; } };
  const win = { open: () => { throw new Error('no debe abrir ventanas'); }, addEventListener() {}, localStorage: { getItem: () => null } };
  const imp = crearImporter({ crearCuaderno: () => ({ setConsejero() {} }), document: { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } }, window: win, root, fetch, now: () => Date.now(), releer: () => Promise.resolve() });
  await imp.abrir({ persona: 'Elon Musk', hashtag: 'emusk' });
  const st = imp.estado;
  st.candidatos = [A, B, C].map((id) => ({ id, titulo: 'v ' + id, canal: 'x', url: 'u', miniatura: 'm' }));
  st.sel = new Set([A, B, C]);
  const avanza = async (ms) => { for (let i = 0; i < ms / 500; i++) { t.mock.timers.tick(500); await new Promise((r) => setImmediate(r)); } };
  const hasta = async (cond, max) => { for (let ms = 0; ms <= max; ms += 500) { if (cond()) return ms; await avanza(500); } assert.fail('no ocurrió en ' + max + ' ms'); };
  imp.importar();
  await avanza(500);
  assert.deepEqual(posts, [A], 'empieza por el primero y solo el primero');
  await hasta(() => st.tanda.items[A].estado === 'enstock', 8000);
  assert.equal(st.tanda.items[A].stockId, 'S-' + A);
  assert.deepEqual(posts, [A], 'pausa antes del siguiente (no se lanza a la vez)');
  const pausa = await hasta(() => posts.length === 2, 12000);
  assert.ok(pausa >= 4000, 'al menos 4 s entre una descarga y la siguiente');
  assert.deepEqual(posts, [A, B]);
  await hasta(() => st.tanda.items[B].estado === 'error', 8000);
  assert.match(I.vistaEstado(st.tanda.items[B]).txt, /This video is unavailable/);
  assert.equal(posts.filter((x) => x === B).length, 1, 'no existe: falla sin reintentos');
  await hasta(() => posts.length === 3, 12000);
  assert.deepEqual(posts, [A, B, C]);
  await hasta(() => st.tanda.items[C].intento === 1, 8000);
  assert.equal(posts.length, 3, 'el reintento espera');
  await hasta(() => posts.length === 4, 8000);
  assert.deepEqual(posts, [A, B, C, C], 'reintenta tras la espera');
  await hasta(() => st.tanda === null, 12000);
  assert.ok(st.log.some((x) => /Reintento 1 de 2/.test(x.texto)));
  assert.ok(st.log.some((x) => /1 fallaron en el Importer/.test(x.texto)));
});
