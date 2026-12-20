import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './win95-entrenar-comando-lib.mjs';
import { parseRunCommand, HELP_TEXT } from './win95-experto-lib.mjs';
import { HASHTAGS_CONSEJEROS } from './win95-emision-lib.mjs';
import * as api from './functions/api/win95/entrenar.js';
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from './functions/_puerta.js';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');
const panel = readFileSync(join(root, 'win95-importer-panel.mjs'), 'utf8');

test('/entrenar jobs: Steve Jobs, #sjobs y 3 vídeos (no 4)', () => {
  assert.equal(C.N_COMANDO, 3);
  for (const t of ['/entrenar jobs', 'entrenar jobs', '/ENTRENAR Jobs', '/entrenar Steve Jobs', '/entrenar #sjobs', '/entrenar sjobs']) {
    const r = parseRunCommand(t);
    assert.deepEqual([r.ok, r.action, r.error, r.persona, r.hashtag, r.n], [true, 'entrenar', false, 'Steve Jobs', 'sjobs', 3], t);
  }
});

test('vale para cualquier consejero: nombre corto, hashtag o nombre completo', () => {
  assert.equal(parseRunCommand('/entrenar woz').hashtag, 'swozniak');
  assert.equal(parseRunCommand('/entrenar wozniak').hashtag, 'swozniak');
  assert.equal(parseRunCommand('/entrenar walt').hashtag, 'wdisney');
  assert.equal(parseRunCommand('/entrenar lucas').hashtag, 'glucas');
  assert.equal(parseRunCommand('/entrenar Jony Ive').hashtag, 'jive');
  // todos los consejeros con hashtag se pueden entrenar por su nombre corto
  for (const c of C.consejerosEntrenables()) assert.equal(parseRunCommand('/entrenar ' + c.nombre).hashtag, c.hashtag, c.nombre);
  assert.equal(C.consejerosEntrenables().length, Object.keys(HASHTAGS_CONSEJEROS).length); // 18-dic-2026: el invitado coetáneo Carlo Bonomi (#cbonomi) ya tiene especialidad para poder entrenarlo
});

test('nombre desconocido, vacío o ambiguo: aviso con los nombres válidos y sin lanzar nada', () => {
  for (const t of ['/entrenar pepito', '/entrenar', '/entrenar   ', '/entrenar steve']) {
    const r = parseRunCommand(t);
    assert.deepEqual([r.ok, r.action, r.error], [true, 'entrenar', true], t);
    assert.match(r.message, /Nombres válidos: carlos, jobs, woz, walt, lucas/, t);
    assert.equal(r.hashtag, undefined);
  }
  assert.match(parseRunCommand('/entrenar pepito').message, /No hay ningún consejero llamado «pepito»/);
  assert.match(parseRunCommand('/entrenar steve').message, /Steve Jobs \(jobs\) o Steve Wozniak \(woz\)/);
});

test('no pisa otros comandos y sale en la ayuda', () => {
  assert.equal(parseRunCommand('demo').action, 'demo');
  assert.equal(parseRunCommand('/entrenamiento').action, 'unknown');
  assert.match(HELP_TEXT, /\/entrenar <nombre>/);
});

test('consulta tecleada, elección de los 3 mejores y piezas del Stock', () => {
  const jobs = C.resolverConsejero('jobs').consejero;
  assert.equal(C.consultaPrevia(jobs), 'Steve Jobs creatividad Apple keynote product launch');
  assert.equal(C.consultaPrevia(jobs, { '#sjobs': 'diseño' }), 'Steve Jobs diseño Apple keynote product launch');
  assert.ok(C.consultaPrevia(C.resolverConsejero('woz').consejero).startsWith('Steve Wozniak '));
  const cands = [1, 2, 3, 4, 5].map((i) => ({ id: 'a'.repeat(10) + i, recomendado: i <= 3, apto: true }));
  assert.deepEqual(C.elegirMejores(cands).map((v) => v.id.slice(-1)), ['1', '2', '3']);
  assert.equal(C.elegirMejores([{ id: 'x', apto: true }], 3).length, 1);
  const idx = { items: [
    { id: 'n1', tags: ['sjobs', 'entrenar-consejero'], createdAt: '2026-12-11T20:00:00Z', prompt: 'https://www.youtube.com/watch?v=AAAAAAAAAAA' },
    { id: 'v1', tags: ['SJOBS', 'entrenar-consejero'], createdAt: '2026-12-10T20:00:00Z' },
    { id: 'o1', tags: ['emusk', 'entrenar-consejero'] }, { id: 'o2', tags: ['sjobs'] },
  ] };
  const piezas = C.piezasDeEntreno(idx, '#sjobs');
  assert.deepEqual(piezas.map((p) => p.id), ['n1', 'v1']);
  assert.deepEqual(C.marcarNuevas(piezas, [{ id: 'AAAAAAAAAAA', stockId: '' }]).map((p) => p.nueva), [true, false]);
  assert.deepEqual(C.marcarNuevas(piezas, [{ id: 'zzzzzzzzzzz', stockId: 'v1' }]).map((p) => p.nueva), [false, true]);
});

test('API de búsqueda: ?n=3 marca 3 recomendados; sin n, los 4 de siempre', async () => {
  const FIRMA = 'f'.repeat(64);
  const cookie = COOKIE_PUERTA + '=' + (await emitirPuerta(FIRMA, 'agente', 'woz')).valor;
  const ytData = readFileSync(join(root, 'entrenar-youtube.fixture.json'), 'utf8');
  const ytHtml = '<html><script>var ytInitialData = ' + ytData + ';</script></html>';
  const f = async (u) => String(u).startsWith('https://stock.admira.store/') ? Response.json({ items: [] }) : new Response(ytHtml, { status: 200 });
  const pide = async (q) => (await api.onRequestGet({ request: new Request('https://www.admira.live/api/win95/entrenar?tag=sjobs' + q, { headers: { cookie } }), env: { PUERTA_FIRMA: FIRMA }, fetch: f })).json();
  const con3 = await pide('&n=3'), sin = await pide(''), raro = await pide('&n=99');
  assert.equal(con3.candidatos.filter((v) => v.recomendado).length, 3);
  assert.equal(sin.candidatos.filter((v) => v.recomendado).length, Math.min(4, sin.candidatos.length));
  assert.equal(raro.candidatos.filter((v) => v.recomendado).length, Math.min(4, raro.candidatos.length));
});

test('Win95: Ejecutar lanza las tres ventanas (YouTube, Importer con el mismo panel, Stock) y reutiliza el panel de la Demo', () => {
  assert.match(html, /if\(r\.action==='entrenar'\)\{ enEntrenar\(r\); return; \}/);
  for (const id of ['entrenaryt', 'entrenarwin', 'entrenarstock']) assert.match(html, new RegExp("'" + id + "'"), id);
  assert.match(html, /\/api\/win95\/entrenar\?tag='\+encodeURIComponent\(c\.hashtag\)\+'&periodo=todos&n='\+n/);
  assert.match(html, /'&q='\+encodeURIComponent\(consultaIni\)/);
  assert.match(html, /EN\.panel\.usarBusqueda\(d,ids\);\s*EN\.panel\.importar\(\)/);
  assert.match(html, /stock\.admira\.store\/stock\/index\.json/);
  assert.match(html, /win95-entrenar-comando-lib\.mjs\?v=20261211-nombre/);
  assert.match(html, /win95-experto-lib\.mjs\?v=20261220-teamadmirer/);
  assert.match(panel, /:is\(#ventdemo,#entrenarwin\) \.vd-imp/);
  assert.match(panel, /sinPlaylist/);
  assert.match(panel, /alTerminar/);
  assert.doesNotMatch(html.slice(html.indexOf('function enEntrenar'), html.indexOf('function openSincroPhilips')), /cursor:none|\.focus\(\)|mouse/i, 'sin tocar foco ni ratón');
});
