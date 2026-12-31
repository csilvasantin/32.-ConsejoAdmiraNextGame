import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificar, limpiarNombre, MAX_ADJUNTO } from './icqgram-adjuntos-lib.mjs';
import * as api from './functions/api/chat/icqgram-archivo.js';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0]);

function entorno() {
  const m = new Map(), r2 = new Map();
  return {
    CONSUMOS_LECTURAS_TOKEN: 'tok-test',
    RECORTE_KV: { async get(k, t) { const v = m.get(k); if (v == null) return null; return t === 'arrayBuffer' ? v : (typeof v === 'string' ? v : new TextDecoder().decode(v)); }, async put(k, v) { m.set(k, v); } },
    OJOS_R2: { async put(k, v) { r2.set(k, v); }, async get(k) { const v = r2.get(k); return v ? { arrayBuffer: async () => v } : null; } },
    m, r2,
  };
}
const subir = (env, bytes, nombre, tipo = 'application/octet-stream', auth = true, extra = {}) => api.onRequestPost({
  env, request: new Request('https://www.admira.live/api/chat/icqgram-archivo', { method: 'POST', headers: { 'content-type': tipo, 'x-icqgram-nombre': encodeURIComponent(nombre), origin: 'https://www.admira.live', ...(auth ? { authorization: 'Bearer tok-test' } : {}), ...extra }, body: bytes }),
});

test('nombre saneado', () => {
  assert.equal(limpiarNombre('../../etc/passwd'), 'passwd');
  assert.equal(limpiarNombre('a%2Fb%5C..%5Cc.txt'), 'c.txt');
  assert.equal(limpiarNombre('<x>.pdf'), 'x.pdf');
});
test('clasificación por bytes reales', () => {
  assert.equal(clasificar({ nombre: 'f.bin', tipoDeclarado: 'application/octet-stream', bytes: PNG }).clase, 'imagen');
  assert.equal(clasificar({ nombre: 'f.gif', tipoDeclarado: '', bytes: GIF }).clase, 'gif');
  assert.equal(clasificar({ nombre: 'a.png', tipoDeclarado: 'image/png', bytes: PNG, sticker: true }).clase, 'sticker');
  assert.equal(clasificar({ nombre: 'foto.jpg.exe', tipoDeclarado: 'image/jpeg', bytes: PNG }).ok, false);
  assert.equal(clasificar({ nombre: 'inofensivo.txt', tipoDeclarado: 'text/plain', bytes: EXE }).ok, false);
  assert.equal(clasificar({ nombre: 'x.svg', tipoDeclarado: 'image/svg+xml', bytes: PNG }).ok, false);
});
test('sin sesión → 401 al subir y al leer', async () => {
  const env = entorno();
  assert.equal((await subir(env, PNG, 'a.png', 'image/png', false)).status, 401);
  const g = await api.onRequestGet({ env, request: new Request('https://www.admira.live/api/chat/icqgram-archivo?id=' + 'a'.repeat(32)) });
  assert.equal(g.status, 401);
});
test('subir y leer imagen, gif y documento', async () => {
  const env = entorno();
  const r = await subir(env, PNG, 'captura.png', 'image/png');
  assert.equal(r.status, 201);
  const { adjunto } = await r.json();
  assert.equal(adjunto.clase, 'imagen');
  assert.equal(env.r2.size, 1);
  const g = await api.onRequestGet({ env, request: new Request('https://www.admira.live/api/chat/icqgram-archivo?id=' + adjunto.id, { headers: { authorization: 'Bearer tok-test' } }) });
  assert.equal(g.status, 200);
  assert.equal(g.headers.get('content-type'), 'image/png');
  assert.match(g.headers.get('content-disposition'), /^inline/);
  assert.equal(g.headers.get('x-content-type-options'), 'nosniff');
  const pdf = await subir(env, new TextEncoder().encode('%PDF-1.4 hola'), 'informe.pdf', 'application/pdf');
  const pa = (await pdf.json()).adjunto;
  assert.equal(pa.clase, 'archivo');
  const gp = await api.onRequestGet({ env, request: new Request('https://www.admira.live/api/chat/icqgram-archivo?id=' + pa.id, { headers: { authorization: 'Bearer tok-test' } }) });
  const gd = await api.onRequestGet({ env, request: new Request("https://www.admira.live/api/chat/icqgram-archivo?id=" + pa.id + "&descargar=1", { headers: { authorization: "Bearer tok-test" } }) }); assert.match(gd.headers.get("content-disposition"), /^attachment/);
});
test('ejecutable y tamaño', async () => {
  const env = entorno();
  assert.equal((await subir(env, EXE, 'virus.txt', 'text/plain')).status, 415);
  assert.equal((await subir(env, EXE, 'programa.exe')).status, 415);
  assert.equal((await subir(env, new Uint8Array(0), 'vacio.txt')).status, 400);
  assert.equal((await subir(env, new Uint8Array(MAX_ADJUNTO + 1), 'grande.bin')).status, 413);
});
test('origen ajeno rechazado', async () => {
  const env = entorno();
  const r = await subir(env, PNG, 'a.png', 'image/png', true, { origin: 'https://malo.example' });
  assert.equal(r.status, 403);
});
