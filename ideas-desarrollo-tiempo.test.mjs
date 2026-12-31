import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { onRequestGet, onRequestPost } from './functions/api/consejo/ideas-consejeros.js';
import { onRequestGet as calendario } from './functions/api/win95/calendario/diario.js';
import { COOKIE, emitir } from './functions/_puerta.js';
import { validarIdea } from './ideas-consejeros-lib.mjs';
import { vistaTiempoDesarrollo } from './ideas-desarrollo-tiempo.mjs';
import { creacionesHtml, ideasDiaHtml, ordenarCreaciones } from './win95-calendario-ui.mjs';
import { KV_TIEMPOS } from './functions/_ideas-desarrollo-tiempos.mjs';

const ORIGEN = 'https://www.admira.live';

async function fixture(desarrollo = {}) {
  const data = new Map();
  const idea = validarIdea({
    pieza: 99001, consejero: 'Jony Ive', dia: '2026-12-31', hora: '2026-12-31T01:05:00+01:00',
    original: { titulo: 'Short', texto: 'Contenido original.' }, adaptacion: 'Adaptación de prueba.',
    titulo: 'Idea de prueba', resumen: 'Resumen original de la idea para probar sus horas.',
    primerEncargo: { agente: 'trinity', equipo: 'admiranext01', entrega: 'cli',
      desde: '7-ene-2027', hasta: '8-ene-2027', texto: 'Construir el prototipo.', hechoCuando: 'Prototipo visible.' }
  }).idea;
  data.set('ideas-consejeros:v1', JSON.stringify({ v: 1, ideas: [idea] }));
  data.set('ideas-consejeros:desarrollo:v1', JSON.stringify({ v: 1, porPieza: desarrollo, descartes: {} }));
  let escrituras = 0;
  const env = {
    PUERTA_FIRMA: randomBytes(32).toString('hex'), SUPERUSERS: 'super@example.invalid',
    ADMIRA_TELEGRAM_PANEL_KEY: 'clave-simulada',
    RECORTE_KV: {
      async get(k) { return data.has(k) ? data.get(k) : null; },
      async put(k, v) { escrituras++; data.set(k, String(v)); },
      async list({ prefix }) { return { keys: [...data.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
    },
  };
  const c = await emitir(env.PUERTA_FIRMA, 'persona', 'super@example.invalid');
  const headers = { cookie: COOKIE + '=' + c.valor, origin: ORIGEN };
  const f = { data, env, items: [], posts: 0, escrituras: () => escrituras, fallo: false };
  f.fetchImpl = async (url, opts = {}) => {
    if (opts.method === 'POST') { f.posts++; return Response.json({ ok: true, id: 12345, etiqueta: '#12345' }); }
    if (f.fallo) return new Response('no', { status: 503 });
    return Response.json({ items: f.items });
  };
  f.get = async (q) => {
    const r = await onRequestGet({ request: new Request(ORIGEN + '/api/consejo/ideas-consejeros?' + q, { headers }), env, fetchImpl: f.fetchImpl });
    assert.equal(r.status, 200);
    return r.json();
  };
  f.post = async (body) => {
    const r = await onRequestPost({ request: new Request(ORIGEN + '/api/consejo/ideas-consejeros', {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body)
    }), env, fetchImpl: f.fetchImpl });
    return r.json();
  };
  f.fila = async () => (await f.get('filtro=ideas&dia=2026-12-31')).ideas.find(i => i.pieza === 99001);
  f.calendario = async () => {
    const r = await calendario({ request: new Request(ORIGEN + '/api/win95/calendario/diario?dia=2026-12-31', { headers }), env, fetchImpl: f.fetchImpl });
    assert.equal(r.status, 200);
    return (await r.json()).ideasDia.find(i => i.pieza === 99001);
  };
  return f;
}

const legado = { encargo: 12345, etiqueta: '#12345', estado: 'pending', agente: 'Trinity', personaAgente: 'Trinity' };
const seg = (iso) => Date.parse(iso) / 1000;

test('horas de Madrid, fechas de otros días, horario de verano y duración', () => {
  const ahora = Date.parse('2026-12-31T12:00:00Z');
  const activo = { estado: 'en desarrollo', inicio: '2026-12-31T11:16:43Z', fin: '' };
  assert.equal(vistaTiempoDesarrollo(activo, ahora).texto, 'en desarrollo desde 12:16');
  assert.match(vistaTiempoDesarrollo(activo, ahora).detalle, /Duración: 43 min \(en curso\)/);
  const fin = { ...activo, estado: 'desarrollada', fin: '2026-12-31T12:40:43Z' };
  assert.equal(vistaTiempoDesarrollo(fin, ahora).texto, 'desarrollada · 12:16 → 13:40');
  assert.match(vistaTiempoDesarrollo(fin, ahora).detalle, /Duración: 1 h 24 min/);
  assert.equal(vistaTiempoDesarrollo({ estado: 'desarrollada', inicio: '2026-12-30T21:15:00Z', fin: '2026-12-30T23:10:00Z' }, ahora).texto,
    'desarrollada · 30-dic 22:15 → 00:10');
  assert.equal(vistaTiempoDesarrollo({ estado: 'en desarrollo', inicio: '2026-07-01T10:00:00Z' }, Date.parse('2026-07-01T11:00:00Z')).texto,
    'en desarrollo desde 12:00');
  assert.equal(vistaTiempoDesarrollo({ estado: 'en desarrollo', inicio: '', fin: '' }, ahora).texto, 'en desarrollo (inicio sin dato)');
  assert.match(vistaTiempoDesarrollo({ estado: 'desarrollada', inicio: activo.inicio, fin: '' }, ahora).texto, /fin sin dato/);
});

test('registra el inicio al desarrollar; terminar sin publicar no finaliza la idea', async () => {
  const f = await fixture();
  const antes = Date.now();
  const finPrueba = Math.floor(antes / 1000) * 1000 + 600000;
  const r = await f.post({ op: 'desarrollar', pieza: 99001, confirmar: true });
  assert.equal(r.ok, true);
  const guardado = JSON.parse(f.data.get('ideas-consejeros:desarrollo:v1')).porPieza['99001'];
  assert.ok(Date.parse(guardado.inicio) >= antes);
  const dup = await f.post({ op: 'desarrollar', pieza: 99001, confirmar: true });
  assert.equal(dup.duplicado, true);
  assert.equal(f.posts, 1);

  f.items = [{ id: 12345, status: 'terminado_sin_publicar', ts: seg('2026-12-31T11:16:43Z'), done_at: finPrueba / 1000 }];
  let fila = await f.fila();
  assert.equal(fila.estado, 'en desarrollo');
  assert.equal(fila.tiempoDesarrollo.inicio, guardado.inicio);
  assert.equal(fila.tiempoDesarrollo.fin, '');

  f.items[0].status = 'done';
  fila = await f.fila();
  assert.equal(fila.estado, 'desarrollada');
  assert.equal(fila.tiempoDesarrollo.fin, new Date(finPrueba).toISOString());
  assert.equal(JSON.parse(f.data.get(KV_TIEMPOS)).porPieza['99001'].fin, fila.tiempoDesarrollo.fin);
  const escrituras = f.escrituras();
  await f.fila();
  assert.equal(f.escrituras(), escrituras, 'no reescribe si no cambia nada');
  assert.deepEqual((await f.calendario()).tiempoDesarrollo, fila.tiempoDesarrollo);
  assert.deepEqual((await f.get('demo=pieza&pieza=99001')).tiempoDesarrollo.inicio, fila.tiempoDesarrollo.inicio);
  assert.equal((await f.get('')).desarrollos['99001'].tiempoDesarrollo.estado, 'desarrollada');
  assert.equal((await f.get('filtro=ideas&dia=todas')).ideas.find(i => i.pieza === 99001).estado, 'desarrollada');

  f.fallo = true;
  assert.equal((await f.fila()).tiempoDesarrollo.fin, new Date(finPrueba).toISOString());
  f.fallo = false;
  f.items[0].status = 'in_progress';
  fila = await f.fila();
  assert.equal(fila.estado, 'en desarrollo');
  assert.equal(fila.tiempoDesarrollo.fin, '');
  assert.equal(f.posts, 1);
});

test('ideas anteriores: usa cuando, después la creación del encargo, y nunca inventa horas', async () => {
  const f = await fixture({ 99001: { ...legado, cuando: '2026-12-31T11:16:43.736Z' } });
  f.items = [{ id: 12345, status: 'in_progress', ts: seg('2026-12-31T11:16:40Z') }];
  assert.equal((await f.fila()).tiempoDesarrollo.inicio, '2026-12-31T11:16:43.736Z');

  const g = await fixture({ 99001: { ...legado } });
  g.items = f.items;
  assert.equal((await g.fila()).tiempoDesarrollo.inicio, '2026-12-31T11:16:40.000Z');
  g.fallo = true;
  assert.equal((await g.fila()).tiempoDesarrollo.inicio, '2026-12-31T11:16:40.000Z');

  const h = await fixture({ 99001: { ...legado } });
  const fila = await h.fila();
  assert.equal(fila.tiempoDesarrollo.inicio, '');
  assert.match(creacionesHtml('ideas', { ok: true, ideas: [fila] }), /en desarrollo \(inicio sin dato\)/);
  assert.match(ideasDiaHtml({ ok: true, ideasDia: [fila] }), /en desarrollo \(inicio sin dato\)/);
});

test('una demo enlazada finaliza la idea y conserva su hora registrada', async () => {
  const f = await fixture({ 99001: { ...legado, cuando: '2026-12-31T11:16:43Z' } });
  const doc = JSON.parse(f.data.get('ideas-consejeros:v1'));
  doc.ideas[0].demo = '/windows95/demo-prueba-inexistente.html';
  doc.ideas[0].demoCreada = '2026-12-31T12:00:00Z';
  f.data.set('ideas-consejeros:v1', JSON.stringify(doc));
  const fila = await f.fila();
  assert.equal(fila.estado, 'demo');
  assert.equal(fila.tiempoDesarrollo.estado, 'desarrollada');
  assert.equal(fila.tiempoDesarrollo.fin, '2026-12-31T12:00:00.000Z');
});

test('Estado ordena por tipo y después cronológicamente', () => {
  const fila = (pieza, estado, inicio = '') => ({ pieza, estado, ...(inicio ? { tiempoDesarrollo: { estado: estado === 'demo' ? 'desarrollada' : estado, inicio, fin: '' } } : {}) });
  const filas = [
    fila(1, 'demo', '2026-12-31T09:00:00Z'),
    fila(2, 'en desarrollo', '2026-12-31T10:00:00Z'),
    fila(3, 'sin desarrollar'),
    fila(4, 'en desarrollo'),
    fila(5, 'en desarrollo', '2026-12-30T22:00:00Z'),
    fila(6, 'desarrollada', '2026-12-31T08:00:00Z'),
    fila(7, 'descartada'),
  ];
  assert.deepEqual(ordenarCreaciones(filas, 'ideas', { col: 'estado', dir: 1 }).map(f => f.pieza), [3, 5, 2, 4, 6, 1, 7]);
  assert.deepEqual(ordenarCreaciones(filas, 'ideas', { col: 'estado', dir: -1 }).map(f => f.pieza), [7, 1, 6, 4, 2, 5, 3]);
});
