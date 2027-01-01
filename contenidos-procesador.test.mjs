import test from 'node:test';
import assert from 'node:assert/strict';
import * as cola from './functions/api/win95/contenidos-procesador.js';
import { onRequestPost } from './functions/api/win95/contenidos-acciones.js';

function entorno() {
  const m = new Map(), meta = new Map();
  const kv = {
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v, o) { m.set(k, v); if (o?.metadata) meta.set(k, o.metadata); else meta.delete(k); },
    async list({ prefix }) { return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name, ...(meta.has(name) ? { metadata: meta.get(name) } : {}) })), list_complete: true }; },
  };
  return { RECORTE_KV: kv, COUNCIL_MACHINE_TOKEN: 'prueba' };
}
const req = (body, token = 'prueba') => new Request('https://www.admira.live/api/win95/contenidos-procesador?procesador=MacStudio', {
  method: body ? 'POST' : 'GET',
  headers: { ...(token ? { 'X-Council-Token': token } : {}), 'content-type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
});

test('la cola del procesador exige el token de máquina', async () => {
  const env = entorno();
  assert.equal((await cola.onRequestGet({ request: req(null, ''), env })).status, 401);
  assert.equal((await cola.onRequestGet({ request: req(null, 'otro'), env })).status, 401);
  assert.equal((await cola.onRequestPost({ request: req({ job: 'abc' }, ''), env })).status, 401);
});

test('encolar, tomar, recuperar y terminar una transformación', async () => {
  const env = entorno();
  await env.RECORTE_KV.put('contenidos-acciones:job:fmt-antiguo', JSON.stringify({ job: 'fmt-antiguo', op: 'transformar', pieza: 'pieza-antigua', formato: '1:1', modo: 'fondo', estado: 'pendiente' }));
  const r = await onRequestPost({
    request: new Request('https://www.admira.live/api/win95/contenidos-acciones', { method: 'POST', body: JSON.stringify({ op: 'transformar', id: 'pieza-1', formato: '1:1', modo: 'fondo' }) }),
    env, sesionImpl: async () => ({ ok: true }), superImpl: async () => true,
  });
  const { job } = await r.json();
  let q = await (await cola.onRequestGet({ request: req(), env })).json();
  assert.equal(q.trabajos.length, 2);
  const post = (b) => cola.onRequestPost({ request: req({ procesador: 'MacStudio', job, ...b }), env });
  assert.equal((await post({ estado: 'procesando' })).status, 200);
  assert.equal((await post({ estado: 'procesando', procesador: 'Otro' })).status, 409);
  q = await (await cola.onRequestGet({ request: req(), env })).json();
  assert.equal(q.trabajos.find(x => x.job === job).estado, 'procesando');
  const fin = await post({ estado: 'hecha', resultado: 'nuevo-1', num: 1, ancho: 1080, alto: 1080, elemento: { titulo: 'Nuevo', medio: 'imagen', url: 'https://stock.admira.store/stock/nuevo-1/asset.jpg' } });
  assert.equal(fin.status, 200);
  q = await (await cola.onRequestGet({ request: req(), env })).json();
  assert.deepEqual(q.trabajos.map(x => x.job), ['fmt-antiguo']);
});
