import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { onRequestGet, calcularFalta, limpiarPanel } from './functions/api/consejo/ideas-desarrollo-panel.js';
import { COOKIE, emitir } from './functions/_puerta.js';
import { ideasDiaHtml, creacionesHtml } from './win95-calendario-ui.mjs';

async function fixture() {
  const data = new Map([
    ['ideas-consejeros:v1', JSON.stringify({ v: 1, ideas: [{
      pieza: 3338, consejero: 'John Lasseter', titulo: 'Microrrelatos de los Admiritos', dia: '2026-12-31',
      hora: '2026-12-31T02:12:22+01:00',
      primerEncargo: { desde: '7-ene-2027', hasta: '8-ene-2027' },
    }] })],
    ['ideas-consejeros:desarrollo:v1', JSON.stringify({ v: 1, porPieza: { 3338: {
      encargo: 8689, etiqueta: '#8689.12.31', estado: 'pending', agente: 'Trinity', personaAgente: 'Trinity',
      equipo: 'AdmiraNeXT01', cuando: '2026-12-31T11:16:43.736Z',
    } }, descartes: {} })],
    ['ideas-consejeros:desarrollo:tiempos:v1', JSON.stringify({ v: 1, porPieza: { 3338: { encargo: 8689, inicio: '2026-12-31T11:16:43.736Z', fin: '' } } })],
    ['win95:calendario:bitacora:v1:2026-12-31', JSON.stringify([
      { id: 'encargo-2026-12-31-encargo-8689', ts: Date.parse('2026-12-31T11:25:57Z'), titulo: 'Encargo 8689', resumen: 'Guion preparado', siguientePaso: 'Revisar las PR', pasoHecho: false },
      { id: 'otro', ts: Date.parse('2026-12-31T11:25:58Z'), titulo: 'Encargo 86890', resumen: 'No corresponde' },
    ])],
    ['consumos:pulso:v1:_maquinas', JSON.stringify(['AdmiraNeXT01'])],
    ['consumos:pulso:v1:AdmiraNeXT01', JSON.stringify({ maquina: 'AdmiraNeXT01', ts: Date.parse('2026-12-31T12:00:00Z'), agentes: [] })],
  ]);
  const escrituras = [], llamadas = [];
  const env = {
    PUERTA_FIRMA: randomBytes(32).toString('hex'),
    ADMIRA_TELEGRAM_PANEL_KEY: 'clave-privada-de-prueba',
    RECORTE_KV: {
      async get(k) { return data.has(k) ? data.get(k) : null; },
      async put(k, v) { escrituras.push(k); data.set(k, v); },
    },
  };
  const item = {
    id: 8689, etiqueta: '#8689.12.31', status: 'terminado_sin_publicar',
    target_persona: 'Trinity', target_machine: 'admiranext01',
    ts: Date.parse('2026-12-31T11:16:43Z') / 1000,
    ack_at: Date.parse('2026-12-31T11:16:44Z') / 1000,
    done_at: Date.parse('2026-12-31T11:26:19Z') / 1000,
  };
  const detalle = {
    item: { ...item, respuesta: 'Pendiente de aprobar. https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/1129 clave-privada-de-prueba 192.168.1.20' },
    evidencias: [{ captured_at: Date.parse('2026-12-31T11:25:01Z'), titulo: 'Captura', image: 'https://example.com/image.png?sig=firmada' }],
  };
  let caido = false;
  const fetchImpl = async (url, opts = {}) => {
    url = String(url);
    llamadas.push({ url, method: opts.method || 'GET' });
    if (caido) throw new Error('sin conexión');
    if (url.includes('/api/public/inbox')) return Response.json({ items: [item] });
    if (url === 'https://bot.yokup.com/api/bot-inbox/8689') return Response.json(detalle);
    if (url === 'https://bot.yokup.com/api/presence') return Response.json({ presence: [
      { persona: 'Trinity', machine: 'AdmiraNeXT01', updated: Date.parse('2026-12-31T12:00:00Z') / 1000, ip: '10.0.0.1' },
      { persona: 'Trinity', machine: 'MacStudio', updated: Date.parse('2026-12-31T12:00:01Z') / 1000, task: 'Otra tarea no relacionada' },
    ] });
    if (url.includes('api.github.com')) return Response.json([{
      number: 1129, title: 'Guion #3338', state: 'open', draft: true,
      html_url: 'https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/1129',
      head: { ref: 'trinity/8689-microrrelatos' }, body: 'Documentos › Demos',
      created_at: '2026-12-31T11:25:25Z',
    }]);
    return Response.json({}, { status: 404 });
  };
  const pedir = async (tipo = 'persona', pieza = '3338') => {
    const headers = {};
    if (tipo) {
      const c = await emitir(env.PUERTA_FIRMA, tipo, 'test@example.invalid');
      headers.cookie = COOKIE + '=' + c.valor;
    }
    const r = await onRequestGet({
      request: new Request('https://www.admira.live/api/consejo/ideas-desarrollo-panel?pieza=' + pieza, { headers }),
      env, fetchImpl, ahora: Date.parse('2026-12-31T12:01:00Z'),
    });
    return { status: r.status, body: await r.json(), headers: r.headers };
  };
  return { pedir, data, escrituras, llamadas, item, detalle, caer: () => { caido = true; } };
}

test('el panel exige sesión y rechaza kioscos e invitados', async () => {
  const f = await fixture();
  for (const tipo of [null, 'kiosco', 'invitado']) assert.equal((await f.pedir(tipo)).status, 401);
  assert.equal(f.llamadas.length, 0);
  assert.equal((await f.pedir('persona', 'abc')).status, 400);
  assert.equal((await f.pedir('persona', '999')).status, 404);
});

test('muestra el estado vivo, actividad, presencia y PR sin escribir ni exponer secretos', async () => {
  const f = await fixture();
  const antes = [...f.data];
  const r = await f.pedir();
  assert.equal(r.status, 200);
  const d = r.body;
  assert.equal(d.agente, 'Trinity');
  assert.equal(d.maquina, 'AdmiraNeXT01');
  assert.equal(d.encargo.numero, 8689);
  assert.equal(d.encargo.estado, 'terminado_sin_publicar');
  assert.equal(d.fin, '');
  assert.deepEqual(d.falta.pendientes, ['falta publicar', 'falta demo Win95']);
  assert.equal(d.falta.porcentaje, null);
  assert.equal(d.falta.eta, '');
  assert.equal(d.falta.desde, '7-ene-2027');
  assert.equal(d.falta.hasta, '8-ene-2027');
  assert.equal(d.presencia.maquina, 'AdmiraNeXT01');
  assert.equal(d.presencia.reciente, true);
  assert.ok(d.pulso);
  assert.equal(d.prs[0].numero, 1129);
  assert.equal(d.prs[0].estado, 'borrador');
  assert.equal(d.demo, null);
  assert.equal(d.demoEnPr, 1129);
  assert.ok(d.actividades.some((a) => a.texto === 'Evidencia: Captura'));
  assert.ok(!JSON.stringify(d).includes('No corresponde'));
  assert.ok(!JSON.stringify(d).includes('Otra tarea no relacionada'));
  for (const secreto of ['clave-privada-de-prueba', '192.168.1.20', '10.0.0.1', 'sig=firmada', 'example.com/image']) assert.ok(!JSON.stringify(d).includes(secreto), secreto);
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.deepEqual(f.escrituras, []);
  assert.deepEqual([...f.data], antes);
  assert.ok(f.llamadas.every((x) => x.method === 'GET'));

  const ideas = JSON.parse(f.data.get('ideas-consejeros:v1'));
  ideas.ideas[0].demo = '/windows95/demo-prueba.html';
  f.data.set('ideas-consejeros:v1', JSON.stringify(ideas));
  f.item.status = 'done';
  f.detalle.item.status = 'done';
  const final = (await f.pedir()).body;
  assert.equal(final.demo.url, '/windows95/demo-prueba.html');
  assert.deepEqual(final.falta.pendientes, []);
});

test('si fallan las fuentes conserva el estado guardado y avisa', async () => {
  const f = await fixture();
  f.caer();
  const d = (await f.pedir()).body;
  assert.equal(d.encargo.estado, 'pending');
  assert.equal(d.presencia, null);
  assert.ok(d.avisos.length > 0);
});

test('cuánto falta solo usa progreso y fechas registrados', () => {
  const vacio = calcularFalta({ item: {}, idea: { plan: [{ accion: 'Diseñar' }] }, estado: 'in_progress' });
  assert.equal(vacio.porcentaje, null);
  assert.equal(vacio.pasos, null);
  assert.equal(vacio.eta, '');
  const plan = calcularFalta({ item: { steps: [{ titulo: 'Uno', done: true }, { titulo: 'Dos', done: false }] }, estado: 'in_progress' });
  assert.equal(plan.porcentaje, 50);
  assert.deepEqual(plan.pasos.pendientes, ['Dos']);
  const informado = calcularFalta({ item: { progress_percent: 0, eta: '15:30', deadline: '2027-01-08' }, estado: 'in_progress' });
  assert.equal(informado.porcentaje, 0);
  assert.equal(informado.eta, '15:30');
  assert.ok(informado.limite);
  assert.equal(calcularFalta({ item: { porcentaje: 180 } }).porcentaje, null);
  assert.ok(!limpiarPanel('Bearer abcdefghijklmnop token=secreto123 2001:db8:85a3::8a2e:370:7334').includes('secreto123'));
});

test('solo el estado en desarrollo se marca como acceso al panel', () => {
  const activo = { pieza: 3338, titulo: 'Activa', estado: 'en desarrollo', desarrollo: { encargo: 8689 }, tiempoDesarrollo: { estado: 'en desarrollo', inicio: '2026-12-31T11:16:43Z', fin: '' } };
  const hecha = { pieza: 3339, titulo: 'Hecha', estado: 'desarrollada', desarrollo: { encargo: 8690 }, tiempoDesarrollo: { estado: 'desarrollada', inicio: '2026-12-31T11:00:00Z', fin: '2026-12-31T11:30:00Z' } };
  const nueva = { pieza: 3340, titulo: 'Nueva', estado: 'sin desarrollar' };
  const html = ideasDiaHtml({ ok: true, ideasDia: [activo, hecha, nueva] });
  assert.equal((html.match(/data-idea-desarrollo=/g) || []).length, 1);
  assert.match(html, /data-idea-desarrollo="3338"/);
});

test('la tabla del Diario solo abre el panel desde ideas en desarrollo', () => {
  const activo = { pieza: 3338, tipo: 'idea', titulo: 'Activa', creada: '2026-12-31T02:00:00Z', estado: 'en desarrollo', desarrollo: { encargo: 8689 }, tiempoDesarrollo: { estado: 'en desarrollo', inicio: '', fin: '' } };
  const hecha = { ...activo, pieza: 3339, estado: 'desarrollada', tiempoDesarrollo: { estado: 'desarrollada', inicio: '', fin: '' } };
  const html = creacionesHtml('ideas', { ok: true, ideas: [activo, hecha] }, null, Date.parse('2026-12-31T12:00:00Z'));
  assert.equal((html.match(/data-idea-desarrollo=/g) || []).length, 1);
  assert.match(html, /data-idea-desarrollo="3338"/);
});
