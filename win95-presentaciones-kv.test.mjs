import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { onRequestGet } from './functions/api/consejo/ideas-consejeros.js';
import { COOKIE, emitir } from './functions/_puerta.js';
import { PDF_IDEAIA } from './win95-presentaciones-lib.mjs';

const pdf = Buffer.from('%PDF-1.4\n% prueba\n%%EOF\n');
function idea(pieza, extra = {}) {
  return { pieza, consejero: 'Steve Wozniak', titulo: 'Idea ' + pieza, dia: '2026-12-31', hora: '2026-12-31T01:00:00+01:00', ...extra };
}
async function fixture() {
  const data = new Map();
  const ideas = [];
  for (let n = 3334; n <= 3343; n++) { ideas.push(idea(n)); data.set('ideas-consejeros:pdf:' + n, pdf.toString('base64')); }
  ideas.push(idea(Number(PDF_IDEAIA[0].id.slice(6))), idea(3400), idea(3401, { emailPrivado: true }), idea(3402), idea(3343, { titulo: 'Última versión' }));
  for (const n of [Number(PDF_IDEAIA[0].id.slice(6)), 3401, 3402, 3499]) data.set('ideas-consejeros:pdf:' + n, pdf.toString('base64'));
  data.set('ideas-consejeros:v1', JSON.stringify({ v: 1, ideas }));
  data.set('ideas-consejeros:desarrollo:v1', JSON.stringify({ v: 1, porPieza: {}, descartes: { 3402: {} } }));
  let lecturas = 0;
  const env = {
    PUERTA_FIRMA: randomBytes(32).toString('hex'),
    RECORTE_KV: {
      async get(k) { lecturas++; return data.has(k) ? data.get(k) : null; },
      async list({ prefix, cursor }) {
        lecturas++;
        const keys = [...data.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name }));
        const start = Number(cursor || 0), end = Math.min(start + 4, keys.length);
        return { keys: keys.slice(start, end), list_complete: end === keys.length, cursor: end === keys.length ? undefined : String(end) };
      },
    },
  };
  const c = await emitir(env.PUERTA_FIRMA, 'persona', 'prueba@example.invalid');
  const get = (q, auth = true) => onRequestGet({
    request: new Request('https://www.admira.live/api/consejo/ideas-consejeros?' + q, { headers: auth ? { cookie: COOKIE + '=' + c.valor } : {} }),
    env, fetchImpl: async () => new Response('', { status: 401 }),
  });
  return { data, ideas, env, get, lecturas: () => lecturas };
}

test('Presentaciones descubre los PDF de KV con paginación, sin duplicar ni mostrar ideas privadas o descartadas', async () => {
  const f = await fixture();
  const r = await f.get('presentaciones=1');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control'), /private.*no-store/);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  const d = await r.json();
  assert.deepEqual(d.presentaciones.map(p => p.id), Array.from({ length: 10 }, (_, i) => 'ideaia' + (3343 - i)));
  assert.match(d.presentaciones[0].label, /Última versión/);
  for (const p of d.presentaciones) {
    assert.match(p.pdf, /^\/api\/consejo\/ideas-consejeros\?pdf=\d+$/);
    const doc = await f.get(p.pdf.split('?')[1]);
    assert.equal(doc.status, 200);
    assert.equal(doc.headers.get('content-type'), 'application/pdf');
    assert.deepEqual(Buffer.from(await doc.arrayBuffer()), pdf);
  }
  f.ideas.push(idea(3500));
  f.data.set('ideas-consejeros:v1', JSON.stringify({ v: 1, ideas: f.ideas }));
  f.data.set('ideas-consejeros:pdf:3500', pdf.toString('base64'));
  assert.equal((await (await f.get('presentaciones=1')).json()).presentaciones[0].id, 'ideaia3500');
});

test('Presentaciones guardadas y sus PDF exigen sesión antes de leer KV', async () => {
  const f = await fixture();
  for (const q of ['presentaciones=1', ...Array.from({ length: 10 }, (_, i) => 'pdf=' + (3334 + i))]) {
    const r = await f.get(q, false);
    assert.equal(r.status, 401);
  }
  assert.equal(f.lecturas(), 0);
});

test('un fallo de KV devuelve error recuperable sin inventar presentaciones', async () => {
  const f = await fixture();
  f.env.RECORTE_KV.list = async () => { throw new Error('fallo'); };
  const r = await f.get('presentaciones=1');
  assert.equal(r.status, 503);
});
