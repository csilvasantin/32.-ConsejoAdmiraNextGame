// Pestaña «Tags» del Mac 1984 (Carlos, 13-dic-2026 12:34): etiquetas de la idea + redistribución automática del reparto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as T from './win95-idea-tags-lib.mjs';
import * as E from './win95-idea-equipo-lib.mjs';
import * as api from './functions/api/win95/idea-tags.js';
import * as eqApi from './functions/api/win95/idea-equipo.js';
import { emitir, COOKIE } from './functions/_puerta.js';

const FIRMA = 'z'.repeat(48);
const leer = (f) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8');
const ids = ['idea0001', 'idea0002', 'idea0003', 'idea0004'];
const indice = { items: ids.map((id, i) => ({ id, title: 'Idea de prueba ' + i, comment: '#idea', tags: ['good', '#idea'] })) };
const fetchFalso = async () => ({ ok: true, json: async () => indice });
const kvMem = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, m }; };
const cookie = async (tipo) => COOKIE + '=' + (await emitir(FIRMA, tipo, 'carlos')).valor;
const pedir = async (url, { metodo = 'GET', cuerpo, tipo = 'persona', origen = 'https://www.admira.live', sinSesion = false } = {}) => new Request(url, {
  method: metodo, headers: { ...(sinSesion ? {} : { Cookie: await cookie(tipo) }), ...(cuerpo ? { 'content-type': 'application/json', Origin: origen } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });

test('lib de etiquetas: normaliza, no duplica, las del Stock no se quitan, y se suman a item.tags', () => {
  assert.equal(T.limpiarTag('#ideaWoz'), 'ideaWoz');
  assert.equal(T.limpiarTag('a'), '');
  assert.equal(T.limpiarTag('mala etiqueta'), '');
  let r = T.anadir(T.estadoVacio(), 'idea0001', '#robotica', { ahora: 1 });
  assert.ok(r.ok);
  assert.equal(T.anadir(r.estado, 'idea0001', 'Robotica').ok, false, 'sin repetir aunque cambie la mayúscula');
  assert.equal(T.anadir(r.estado, 'idea0001', 'good', { yaEnStock: ['good'] }).ok, false, 'ya la tiene el Stock');
  assert.equal(T.quitar(r.estado, 'idea0001', 'good').ok, false, 'las del Stock no se quitan');
  assert.deepEqual(T.conExtras({ tags: ['a'] }, ['ideaWoz']).tags, ['a', '#ideaWoz']);
  const l = T.listarTags({ tags: ['good', '#idea'], comment: 'x #ia' }, ['ideaWoz']);
  assert.deepEqual(l.map((x) => x.origen), ['stock', 'stock', 'stock', 'añadida']);
  assert.equal(l[3].consejero, 'Steve Wozniak');
  assert.equal(T.quitar(r.estado, 'idea0001', 'robotica').ok, true);
  assert.equal(T.limpiarTag('x'.repeat(41)), '');
  let st = T.estadoVacio();
  for (let i = 0; i < T.MAX_POR_PIEZA; i++) st = T.anadir(st, 'idea0001', 'tag' + i, { ahora: 1 }).estado;
  assert.equal(T.anadir(st, 'idea0001', 'otra', {}).ok, false, 'tope por pieza');
});

test('reasignar: la etiqueta manda; sin ella, el plan; sin plan, la carga (sin contar la propia idea)', () => {
  const base = E.asignar(E.estadoVacio(), ids, { items: new Map(indice.items.map((x) => [x.id, x])), ahora: 10, indiceOk: true }).estado;
  const antes = base.equipos.idea0004;
  assert.equal(antes.via, 'carga');
  const conTag = { ...indice.items[3], tags: [...indice.items[3].tags, '#ideaLucas'] };
  const r = E.reasignar(base, 'idea0004', { item: conTag, ahora: 20 });
  assert.equal(r.estado.equipos.idea0004.dueno, 'lucas');
  assert.equal(r.estado.equipos.idea0004.via, 'etiqueta');
  assert.equal(r.cambio, antes.dueno !== 'lucas');
  assert.equal(r.estado.equipos.idea0004.motor, 'reglas');
  assert.equal(r.estado.equipos.idea0004.intentos, 0, 'Grok vuelve a escribir la misión del nuevo responsable');
  assert.ok(!r.estado.equipos.idea0004.ayudantes.includes('lucas'));
  for (const id of ids.slice(0, 3)) assert.deepEqual(r.estado.equipos[id], base.equipos[id], 'las demás ideas no se tocan');
  // quitar la etiqueta: vuelve a la regla de carga
  const v = E.reasignar(r.estado, 'idea0004', { item: indice.items[3], ahora: 30 });
  assert.equal(v.estado.equipos.idea0004.via, 'carga');
  // plan de Ideas del Consejo > carga
  const plan = { estado: 'listo', deSerie: false, dueno: { id: 'disney' }, aportes: [] };
  assert.equal(E.reasignar(base, 'idea0004', { item: indice.items[3], plan, ahora: 40 }).estado.equipos.idea0004.dueno, 'disney');
  assert.equal(E.reasignar(base, 'idea0004', { item: conTag, plan, ahora: 40 }).estado.equipos.idea0004.dueno, 'lucas', 'la etiqueta gana al plan');
  assert.equal(E.reasignar(base, 'noexiste1', { item: conTag }).cambio, false);
});

test('normalizarEstado conserva la frase de Grok (antes se perdía al releer el KV)', () => {
  const st = E.estadoVacio();
  const a = E.asignar(st, ['idea0001'], { items: new Map(), ahora: 1 }).estado;
  a.equipos.idea0001.frase = 'Una frase de prueba que explica la idea del contenido.'; a.equipos.idea0001.fraseMotor = 'grok'; a.equipos.idea0001.fraseAt = 5;
  const b = E.normalizarEstado(JSON.stringify(a));
  assert.equal(b.equipos.idea0001.frase, a.equipos.idea0001.frase);
  assert.equal(E.necesitaFrase(b.equipos.idea0001, 99), false);
});

test('API: sin sesión 401; POST de otro origen 403; sesión de agente (solo lectura) 403; pieza inventada 404', async () => {
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: kvMem() };
  assert.equal((await api.onRequestGet({ request: await pedir('https://www.admira.live/api/win95/idea-tags?id=idea0001', { sinSesion: true }), env, fetchImpl: fetchFalso })).status, 401);
  assert.equal((await api.onRequestPost({ request: await pedir('https://www.admira.live/api/win95/idea-tags', { metodo: 'POST', cuerpo: { op: 'anadir', id: 'idea0001', tag: 'x1' }, origen: 'https://malo.example' }), env, fetchImpl: fetchFalso })).status, 403);
  assert.equal((await api.onRequestPost({ request: await pedir('https://www.admira.live/api/win95/idea-tags', { metodo: 'POST', cuerpo: { op: 'anadir', id: 'idea0001', tag: 'robotica' }, tipo: 'agente' }), env, fetchImpl: fetchFalso })).status, 403);
  assert.equal((await api.onRequestPost({ request: await pedir('https://www.admira.live/api/win95/idea-tags', { metodo: 'POST', cuerpo: { op: 'anadir', id: 'inventada1', tag: 'robotica' } }), env, fetchImpl: fetchFalso })).status, 404);
  assert.equal(env.CHAT_KV.m.size, 0, 'nada guardado');
});

test('API de punta a punta: reparto inicial → añadir #ideaLucas → responsable y colaboradores cambian y quedan en KV; quitar → vuelve', async () => {
  api._olvidarMemoria();
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: kvMem() };
  const g = await eqApi.onRequestGet({ request: await pedir('https://www.admira.live/api/win95/idea-equipo?ids=' + ids.join(',')), env, fetchImpl: fetchFalso });
  const inicial = (await g.json()).equipos.idea0004;
  assert.equal(inicial.via, 'carga');
  const post = async (op, tag) => api.onRequestPost({ request: await pedir('https://www.admira.live/api/win95/idea-tags', { metodo: 'POST', cuerpo: { op, id: 'idea0004', tag } }), env, fetchImpl: fetchFalso });
  const r1 = await post('anadir', '#ideaLucas');
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.equipo.dueno.id, 'lucas');
  assert.equal(d1.equipo.via, 'etiqueta');
  assert.equal(d1.reparto.cambio, inicial.dueno.id !== 'lucas');
  assert.deepEqual(d1.tags.filter((t) => t.origen === 'añadida').map((t) => t.tag), ['ideaLucas']);
  // el KV de equipos tiene el nuevo reparto y el de etiquetas la nueva etiqueta; el índice del Stock no se tocó (solo se lee)
  assert.equal(JSON.parse(env.CHAT_KV.m.get(E.KV_KEY)).equipos.idea0004.dueno, 'lucas');
  assert.equal(JSON.parse(env.CHAT_KV.m.get(T.KV_KEY)).piezas.idea0004.tags[0].tag, 'ideaLucas');
  // una etiqueta repetida o inválida no cambia nada
  assert.equal((await post('anadir', 'ideaLucas')).status, 422);
  assert.equal((await post('anadir', 'x')).status, 422);
  // GET de la caja: etiquetas + reparto actual
  const gt = await (await api.onRequestGet({ request: await pedir('https://www.admira.live/api/win95/idea-tags?id=idea0004'), env, fetchImpl: fetchFalso })).json();
  assert.equal(gt.equipo.dueno.id, 'lucas');
  assert.ok(gt.tags.some((t) => t.tag === 'ideaLucas' && t.origen === 'añadida'));
  // una idea NUEVA con etiqueta añadida antes de repartirse también se reparte por ella
  const r2 = await post('quitar', 'ideaLucas');
  const d2 = await r2.json();
  assert.equal(d2.equipo.via, 'carga');
  assert.equal(d2.equipo.dueno.id, inicial.dueno.id, 'sin la etiqueta vuelve al reparto por carga');
  assert.equal((await post('quitar', 'good')).status, 422, 'las del Stock no se quitan');
});

test('idea-equipo suma las etiquetas añadidas al repartir ideas nuevas', async () => {
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: kvMem() };
  env.CHAT_KV.m.set(T.KV_KEY, JSON.stringify(T.anadir(T.estadoVacio(), 'idea0002', 'ideaDisney', { ahora: 1 }).estado));
  const g = await eqApi.onRequestGet({ request: await pedir('https://www.admira.live/api/win95/idea-equipo?ids=' + ids.join(',')), env, fetchImpl: fetchFalso });
  const eq = (await g.json()).equipos;
  assert.equal(eq.idea0002.dueno.id, 'disney');
  assert.equal(eq.idea0002.via, 'etiqueta');
});

test('código: solo escribe en el KV de admira.live (sin fetch de escritura)', () => {
  const a = leer('./functions/api/win95/idea-tags.js');
  assert.doesNotMatch(a, /method:\s*["'](?:POST|PUT|PATCH|DELETE)["']/);
  assert.match(a, /mismoOrigen\(request\)/);
  assert.match(a, /escritura: true/);
});

test('barra de pestañas: «Pong» pasa a «Tags» y Pong sigue en el botón de al lado (también en el overlay ampliado)', async () => {
  // Carlos, 13-12-2026 14:50: «Escritorio» pasa a «Ideas» y se quitan «Pong» y «Actualizar».
  const cp = leer('./council-preview.js');
  const iTags = cp.indexOf('data-tags-toggle'), iEsc = cp.indexOf('data-view="desktop"'), iExp = cp.indexOf('data-preview-expand');
  assert.ok(iEsc > 0 && iTags > iEsc && iExp > iTags, 'Misiones · Conversación · Ideas · Tags · ↗');
  assert.match(cp, />Tags<\/button>/);
  assert.match(cp, /data-view="desktop">Ideas<\/button>/, 'el botón del escritorio se llama Ideas');
  assert.doesNotMatch(cp, /data-view="pong"/, 'sin botón Pong');
  assert.match(cp, /else\{mac\?\.setVisible\(true\);if\(mac\?\.modoActual\(\)!=='pong'\)mac\?\.alternaPong\(\);\}/, 'el modo Pong sigue existiendo');
  assert.match(cp, /'Volver a Previos'/);
  assert.match(leer('./index.html'), /council-preview\.js\?v=20261213-previos-ideas/);
});

test('caja Tags del Mac: retro con ×, campo para añadir, confirmación al quitar y refresco del reparto', async () => {
  const mac = leer('./assets/mac-hoy.js');
  const m = await import('./assets/mac-hoy.js');
  assert.match(m.tagsCajaHtml(), /mac-idea-tags-input[\s\S]*mac-idea-tags-add/);
  assert.match(mac, /montarCajaTags\(root\);/);
  assert.match(mac, /ponerCruz\(caja, 'Cerrar los tags', cerrar\)/);
  assert.match(mac, /window\.confirm\('¿Quitar la etiqueta #'/);
  assert.match(mac, /equipoIdea\.refrescar\(idActual, d\.equipo/);
  assert.match(mac, /const refrescar = \(id, vista, pedirGrok\)/);
  assert.match(mac, /\[data-tags-toggle\]/);
  assert.equal(m.TAGS_URL, '/api/win95/idea-tags');
  assert.match(m.tagsRepartoTexto({ asignada: true, cambio: true, antes: { dueno: 'Howard Schultz' }, despues: { dueno: 'George Lucas', ayudantes: ['Steve Jobs', 'Dieter Rams'] } }), /responsable George Lucas \(antes Howard Schultz\) · colaboran Steve Jobs y Dieter Rams/);
  assert.match(m.tagsRepartoTexto({ asignada: true, cambio: false, despues: { dueno: 'Steve Jobs' } }), /sigue siendo Steve Jobs/);
  assert.match(m.tagsRepartoTexto({ asignada: false }), /aún no tiene reparto/);
  const html = leer('./index.html');
  assert.match(html, /\.mac-idea-tags-caja \{/);
  assert.match(html, /\.mac-idea-tag\.anadida/);
});
