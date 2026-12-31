import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { onRequestGet, onRequestPost } from './functions/api/consejo/ideas-consejeros.js';
import { onRequestGet as calendario } from './functions/api/win95/calendario/diario.js';
import { COOKIE, emitir } from './functions/_puerta.js';
import { validarIdea, SEMILLA } from './ideas-consejeros-lib.mjs';
import { KV_EDICIONES } from './ideas-edicion-lib.mjs';
import { esPublico } from './functions/_puerta.js';

const ORIGEN = 'https://www.admira.live';
const URL_API = ORIGEN + '/api/consejo/ideas-consejeros';

async function fixture({ pdfReal = false } = {}) {
  const data = new Map();
  const idea = validarIdea({
    pieza: 99001, consejero: 'Jony Ive', dia: '2026-12-31', hora: '2026-12-31T01:05:00+01:00',
    titulo: 'Idea original de prueba', lema: 'lema inicial',
    resumen: 'Resumen original de la idea para probar su edición.',
    original: { titulo: 'Short', canal: 'Canal', texto: 'Contenido original del vídeo.' },
    adaptacion: 'Adaptación original de la idea a las tiendas.',
    primerEncargo: { agente: 'trinity', equipo: 'admiranext01', entrega: 'cli', pata: 'admira.store',
      desde: '7-ene-2027', hasta: '8-ene-2027', texto: 'Construir el prototipo original.', hechoCuando: 'Prototipo original visible.' }
  }).idea;
  idea.pdf = '/api/consejo/ideas-consejeros?pdf=99001';
  idea.tanda = 'prueba';
  data.set('ideas-consejeros:v1', JSON.stringify({ v: 1, ideas: [idea] }));
  const pdfBytes = pdfReal ? readFileSync(new URL('./windows95/presentaciones/ideaia/ideaia-3292-digital-signage-idiomas.pdf', import.meta.url)) : Buffer.from('%PDF-1.4\n% prueba\n%%EOF\n');
  data.set('ideas-consejeros:pdf:99001', pdfBytes.toString('base64'));
  let lecturas = 0;
  const env = {
    PUERTA_FIRMA: randomBytes(32).toString('hex'),
    SUPERUSERS: 'super@example.invalid',
    ADMIRA_TELEGRAM_PANEL_KEY: 'clave-simulada',
    RECORTE_KV: {
      async get(k) { lecturas++; return data.has(k) ? data.get(k) : null; },
      async put(k, v) { data.set(k, typeof v === 'string' ? v : String(v)); },
      async list({ prefix }) { return { keys: [...data.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }; },
    },
  };
  const cookies = {};
  for (const [k, email] of Object.entries({ super: 'super@example.invalid', normal: 'normal@example.invalid' })) {
    const c = await emitir(env.PUERTA_FIRMA, 'persona', email);
    cookies[k] = COOKIE + '=' + c.valor;
  }
  const enviados = [];
  const fetchImpl = async (url, opts = {}) => {
    if (opts.method === 'POST') {
      enviados.push(JSON.parse(opts.body));
      return Response.json({ ok: true, id: 12345, etiqueta: '#12345' });
    }
    return Response.json({ items: [] });
  };
  const headers = (who) => who ? { cookie: cookies[who], origin: ORIGEN } : { origin: ORIGEN };
  const get = (q, who = 'super') => onRequestGet({ request: new Request(URL_API + '?' + q, { headers: headers(who) }), env, fetchImpl });
  const post = (body, who = 'super') => onRequestPost({
    request: new Request(URL_API, { method: 'POST', headers: { ...headers(who), 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    env, fetchImpl,
  });
  return { data, idea, env, pdfBytes, get, post, enviados, fetchImpl, cookies, lecturas: () => lecturas };
}

test('editar exige sesión, superusuario y confirmación', async () => {
  const f = await fixture();
  const body = { op: 'editar', pieza: 99001, revision: 0, confirmar: true, cambios: { titulo: 'Otro' } };
  assert.equal((await f.post(body, null)).status, 401);
  assert.equal((await f.get('editar=99001', null)).status, 401);
  assert.equal(f.lecturas(), 0);
  assert.equal((await f.post(body, 'normal')).status, 403);
  assert.equal((await f.get('editar=99001', 'normal')).status, 403);
  assert.equal((await f.post({ ...body, confirmar: false })).status, 400);
  assert.equal(f.data.has(KV_EDICIONES), false);
  assert.equal(esPublico('/windows95/editar-idea.js'), false);
});

test('guardar conserva original, PDF e historial; Ejecutar usa la versión editada', async () => {
  const f = await fixture({ pdfReal: true });
  const inicial = await (await f.get('editar=99001')).json();
  assert.equal(inicial.revision, 0);
  assert.equal(inicial.planFuente, 'pdf');
  assert.equal(inicial.contenido.plan.length, 7);
  assert.equal(inicial.contenido.plan[0].desde, '7-ene-2027');

  const cambios = {
    titulo: 'Título mejorado', adaptacion: 'Adaptación nueva, más sencilla y eficiente.',
    resumen: 'Resumen nuevo que explica la versión mejorada.',
    plan: [{ accion: 'Preparar un único piloto.', pata: 'admira.store', responsable: 'Neo', desde: '11-ene-2027', hasta: '12-ene-2027', hechoCuando: 'Piloto terminado.' }],
    primerEncargo: { agente: 'neo', equipo: 'macstudio', entrega: 'desktop', pata: 'admira.app',
      desde: '11-ene-2027', hasta: '12-ene-2027', texto: 'Instrucciones editadas del encargo.', hechoCuando: 'Resultado editado comprobado.' },
  };
  const r = await f.post({ op: 'editar', pieza: 99001, revision: 0, confirmar: true, cambios });
  const d = await r.json();
  assert.equal(r.status, 200, JSON.stringify(d));
  assert.equal(d.revision, 1);

  const r2 = await f.post({ op: 'editar', pieza: 99001, revision: 1, confirmar: true, cambios: { lema: 'lema mejorado' } });
  assert.equal(r2.status, 200);
  const guardado = JSON.parse(f.data.get(KV_EDICIONES)).porPieza['99001'];
  assert.equal(guardado.original.titulo, f.idea.titulo);
  assert.equal(guardado.original.plan.length, 7);
  assert.equal(guardado.historial.length, 2);
  assert.equal(guardado.historial[0].quien, 'super@example.invalid');
  assert.ok(Date.parse(guardado.historial[0].cuando));
  assert.equal(JSON.parse(f.data.get('ideas-consejeros:v1')).ideas[0].titulo, f.idea.titulo);

  const uno = await (await f.get('demo=pieza&pieza=99001')).json();
  assert.equal(uno.consejeros[0].idea.titulo, 'Título mejorado');
  assert.equal(uno.consejeros[0].idea.adaptacion, cambios.adaptacion);
  assert.equal(uno.consejeros[0].idea.edicion.revision, 2);
  assert.match(uno.consejeros[0].idea.audio, /Título mejorado/);
  assert.doesNotMatch(JSON.stringify(uno), /super@example/);

  const diario = await (await f.get('filtro=ideas&dia=2026-12-31')).json();
  assert.equal(diario.ideas.find(i => i.pieza === 99001).titulo, 'Título mejorado');
  assert.equal(diario.ideas.find(i => i.pieza === 99001).edicion.revision, 2);

  const cal = await calendario({ request: new Request(ORIGEN + '/api/win95/calendario/diario?fecha=2026-12-31&dia=2026-12-31', { headers: { cookie: f.cookies.super } }), env: f.env, fetchImpl: f.fetchImpl });
  const cald = await cal.json();
  if (cald.ok && cald.ideasDia) {
    const fila = cald.ideasDia.find(i => i.pieza === 99001);
    assert.ok(fila, JSON.stringify(cald).slice(0, 500));
    assert.equal(fila.titulo, 'Título mejorado');
    assert.equal(fila.edicion.revision, 2);
  } else {
    assert.fail('calendario: ' + cal.status + ' ' + JSON.stringify(cald).slice(0, 500));
  }

  const pdf = await f.get('pdf=99001');
  assert.deepEqual(Buffer.from(await pdf.arrayBuffer()), f.pdfBytes);

  const obsoleto = await f.post({ op: 'editar', pieza: 99001, revision: 0, confirmar: true, cambios: { titulo: 'Pisaría cambios' } });
  assert.equal(obsoleto.status, 409);

  const reg = await f.post({ op: 'registrar', idea: f.idea });
  assert.equal(reg.status, 200);
  assert.equal((await (await f.get('demo=pieza&pieza=99001')).json()).consejeros[0].idea.titulo, 'Título mejorado');

  const ex = await f.post({ op: 'desarrollar', pieza: 99001, confirmar: true });
  const ed = await ex.json();
  assert.equal(ex.status, 200, JSON.stringify(ed));
  assert.equal(f.enviados.length, 1);
  const payload = f.enviados[0];
  assert.equal(payload.target_machine, 'macstudio');
  for (const t of ['Título mejorado', 'Adaptación nueva', 'Preparar un único piloto.', 'Instrucciones editadas del encargo.', 'Resultado editado comprobado.', '11-ene-2027', 'Win95 › Inicio › Documentos › Demos']) {
    assert.ok(payload.text.includes(t), t);
  }
  assert.equal(ed.desarrollo.agente, 'Neo');
});

test('editar valida con las reglas existentes y admite ideas semilla', async () => {
  const f = await fixture();
  for (const cambios of [
    { titulo: '' },
    { resumen: 'corto' },
    { adaptacion: '' },
    { primerEncargo: { equipo: 'admiranext03' } },
    { primerEncargo: { agente: 'desconocido' } },
    { primerEncargo: { desde: '12-ene-2027', hasta: '8-ene-2027' } },
    { plan: [{ accion: '' }] },
    { pdf: '/otro.pdf' },
  ]) {
    const r = await f.post({ op: 'editar', pieza: 99001, revision: 0, confirmar: true, cambios });
    assert.equal(r.status, 400, JSON.stringify(cambios));
  }
  assert.equal(f.data.has(KV_EDICIONES), false);

  const semilla = SEMILLA[0];
  const r = await f.post({ op: 'editar', pieza: semilla.pieza, revision: 0, confirmar: true, cambios: { titulo: 'Semilla editada' } });
  assert.equal(r.status, 200, await r.text());
  const d = await (await f.get('filtro=ideas&dia=' + semilla.dia)).json();
  assert.equal(d.ideas.find(i => i.pieza === semilla.pieza).titulo, 'Semilla editada');
});
