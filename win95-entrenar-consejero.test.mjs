import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from './functions/api/win95/entrenar.js';
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from './functions/_puerta.js';
import { HASHTAGS_CONSEJEROS, ESPECIALIDADES_CONSEJEROS, especialidadDeTag } from './win95-emision-lib.mjs';
import * as L from './win95-entrenar-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');
const ytData = readFileSync(join(root, 'entrenar-youtube.fixture.json'), 'utf8');
const ytHtml = '<html><script>var ytInitialData = ' + ytData + ';</script></html>';
const FIRMA = 'f'.repeat(64);

async function cookie() { return COOKIE_PUERTA + '=' + (await emitirPuerta(FIRMA, 'agente', 'woz')).valor; }
function req(qs, c) { return new Request('https://www.admira.live/api/win95/entrenar' + qs, { headers: c ? { cookie: c } : {} }); }
const indice = { items: [
  { id: '1796900444446-lujij3', type:'video', motor: 'yt-dlp', prompt: 'https://www.youtube.com/watch?v=5J-47F8Hrdw', tags: ['csilva'] },
  { id: 'x2', type:'image', motor: 'local', prompt: 'foto.png' },
  { id: 'x3', type:'video', motor: 'yt-dlp', prompt: 'https://www.youtube.com/shorts/_srGSdIYRgI', thumbnail: 'https://img.youtube.com/vi/_srGSdIYRgI/hqdefault.jpg' },
] };
function fetchMock(log, { youtube = ytHtml, stockOk = true, api: apiResp } = {}) {
  return async (u) => {
    const s = String(u); log.push(s);
    if (s.startsWith('https://stock.admira.store/stock/index.json')) return stockOk ? Response.json(indice) : new Response('x', { status: 500 });
    if (s.startsWith('https://www.youtube.com/results')) return new Response(youtube, { status: 200 });
    if (s.startsWith('https://www.googleapis.com/youtube/v3/search')) return Response.json(apiResp.search);
    if (s.startsWith('https://www.googleapis.com/youtube/v3/videos')) return Response.json(apiResp.videos);
    return new Response('no', { status: 404 });
  };
}

test('especialidades: mapa editable junto a HASHTAGS_CONSEJEROS (sin Carlo Ratti)', () => {
  for (const p of Object.keys(ESPECIALIDADES_CONSEJEROS)) assert.ok(HASHTAGS_CONSEJEROS[p], p);
  assert.equal(ESPECIALIDADES_CONSEJEROS['Carlo Ratti'], undefined, 'Carlo Ratti ya no es consejero');
  assert.equal(especialidadDeTag('cratti'), null);
  for (const [p, e] of Object.entries(ESPECIALIDADES_CONSEJEROS)) { assert.ok(e.especialidad && e.consulta, p); }
  assert.equal(especialidadDeTag('#CSILVA').persona, 'Carlos Silva');
  assert.match(especialidadDeTag('csilva').consulta, /digital signage/);
  assert.equal(especialidadDeTag('sjobs').consulta, 'Apple keynote product launch');
  assert.equal(especialidadDeTag('hackeo'), null);
});

test('lib: ids, duraciones, vistas', () => {
  assert.equal(L.idYoutube('https://www.youtube.com/watch?v=HIdPR2XiuXc&t=3'), 'HIdPR2XiuXc');
  assert.equal(L.idYoutube('https://youtu.be/HIdPR2XiuXc'), 'HIdPR2XiuXc');
  assert.equal(L.idYoutube('https://www.youtube.com/shorts/_srGSdIYRgI'), '_srGSdIYRgI');
  assert.equal(L.idYoutube('https://img.youtube.com/vi/_srGSdIYRgI/hqdefault.jpg'), '_srGSdIYRgI');
  assert.equal(L.idYoutube('https://example.com/x'), '');
  assert.equal(L.duracionSeg('4:02'), 242); assert.equal(L.duracionSeg('1:02:03'), 3723); assert.equal(L.duracionSeg('PT4M2S'), 242); assert.equal(L.duracionSeg(''), 0);
  assert.equal(L.duracionTxt(3723), '1:02:03'); assert.equal(L.duracionTxt(62), '1:02');
  assert.equal(L.vistasNum('1,7\u00a0M visualizaciones'), 1700000); assert.equal(L.vistasNum('17 K'), 17000); assert.equal(L.vistasNum('27.060 visualizaciones'), 27060); assert.equal(L.vistasNum('2 mil'), 2000);
});

test('lib: expertise (editada > EXPERTISE_CONSEJEROS > Leyendas creatividad / actuales tecnología) y consulta', () => {
  assert.equal(L.expertiseDe('sjobs'), 'creatividad'); assert.equal(L.expertiseDe('jhuang'), 'tecnología'); assert.equal(L.expertiseDe('csilva'), 'creatividad');
  assert.equal(L.expertiseDe('sjobs', { sjobs: 'diseño' }), 'diseño');
  assert.equal(L.expertiseDe('sjobs', { sjobs: 'diseño' }, { sjobs: 'storytelling' }), 'storytelling');
  assert.equal(L.expertiseDe('sjobs', null, { sjobs: '  <b>x</b> ' }), 'b x /b');
  assert.equal(L.construirConsulta('creatividad', 'Apple keynote product launch'), 'creatividad Apple keynote product launch');
  assert.equal(L.construirConsulta('Apple', 'Apple keynote'), 'Apple keynote');
  assert.equal(L.PERIODO_DEFECTO, 'todos'); assert.equal(L.PERIODOS.todos.sp, 'EgIQCQ==');
});

test('lib: lee resultados de YouTube (videoRenderer, lockupViewModel y Shorts)', () => {
  const v = L.videosDeYtData(L.ytInitialData(ytHtml));
  assert.ok(v.length >= 6);
  for (const x of v) { assert.match(x.id, /^[A-Za-z0-9_-]{11}$/); assert.ok(x.titulo); }
  assert.ok(v.some((x) => x.id === 'vOsf1K1c_4s' && x.duracion === 68 && x.canal));
  assert.ok(v.some((x) => x.id === '5J-47F8Hrdw' && x.duracion > 0 && x.vistas > 0));
  const sh = v.filter((x) => x.short);
  assert.ok(sh.length >= 5 && sh.every((x) => x.titulo && /^[A-Za-z0-9_-]{11}$/.test(x.id)));
  assert.ok(sh.some((x) => x.id === 'KuOoyEEhQSg' && x.vistas > 1000));
  assert.equal(L.ytInitialData('<html>consent</html>'), null);
});

test('lib: candidatos sin duplicados del Stock, puntuados y con los recomendados marcados', () => {
  const v = L.videosDeYtData(L.ytInitialData(ytHtml));
  const st = L.idsEnStock(indice);
  assert.ok(st.has('5J-47F8Hrdw') && st.has('_srGSdIYRgI'));
  const c = L.candidatos(v, st);
  assert.ok(!c.some((x) => x.id === '5J-47F8Hrdw'), 'quita lo que ya está en el Stock');
  assert.ok(c.filter((x) => x.recomendado).length <= L.RECOMENDADOS && c.filter((x) => x.recomendado).length >= 1);
  for (let i = 1; i < c.length; i++) assert.ok(c[i - 1].puntos >= c[i].puntos);
  assert.ok(c.every((x) => x.short || x.duracion <= L.SHORT_MAX), 'solo vídeos cortos');
  assert.ok(c.some((x) => x.short && x.recomendado), 'recomienda Shorts');
  const largo = L.candidatos([{ id: 'aaaaaaaaaaa', titulo: 'largo', duracion: 3600, vistas: 1e9 }, { id: 'bbbbbbbbbbb', titulo: 'corto', duracion: 120, vistas: 10 }], new Map());
  assert.deepEqual(largo.map((x) => x.id), ['bbbbbbbbbbb'], 'una hora no va a un ventilador');
});

test('lib: handoff idéntico al de la extensión AdmiraStudioImporter, con el hashtag del consejero', () => {
  const u = new URL(L.urlImportador({ id: 'HIdPR2XiuXc', titulo: 'SONY' }, '#csilva', 'Carlos Silva'));
  assert.equal(u.origin + u.pathname, 'https://www.admira.studio/stock.html');
  assert.equal(u.searchParams.get('importSource'), 'chrome');
  assert.equal(u.searchParams.get('importUrl'), 'https://www.youtube.com/watch?v=HIdPR2XiuXc');
  assert.equal(u.searchParams.get('importFormat'), 'video');
  assert.equal(u.searchParams.get('importAutostart'), '1');
  assert.equal(u.searchParams.get('importTags'), 'csilva, entrenar-consejero, entrenoSilva, consejero, consejeroSilva, consejeroCarlosSilva');
  assert.match(u.searchParams.get('importComment'), /Carlos Silva #csilva/);
  assert.equal(L.urlImportador({ id: 'malo' }, 'csilva', ''), '');
  const e = L.estadoTanda(['a', 'b', 'c'], new Set(['a']));
  assert.deepEqual(e, { total: 3, hechos: 1, siguiente: 'b', completo: false });
  assert.ok(L.estadoTanda(['a'], ['a']).completo);
});

test('API: sin sesión 401; hashtag fuera de la lista 400', async () => {
  const env = { PUERTA_FIRMA: FIRMA };
  assert.equal((await api.onRequestGet({ request: req('?tag=csilva'), env, fetch: fetchMock([]) })).status, 401);
  assert.equal((await api.onRequestGet({ request: req('?tag=evil', await cookie()), env, fetch: fetchMock([]) })).status, 400);
});

test('API: búsqueda pública (sin clave) quita lo ya importado y no expone nada raro', async () => {
  const log = [];
  const r = await api.onRequestGet({ request: req('?tag=sjobs&periodo=mes', await cookie()), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock(log) });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.ok, true); assert.equal(d.buscador, 'youtube-publico'); assert.equal(d.persona, 'Steve Jobs'); assert.equal(d.tag, 'sjobs'); assert.equal(d.periodo, 'mes');
  assert.equal(d.yaEnStock, 1);
  assert.ok(d.candidatos.length > 0 && !d.candidatos.some((c) => c.id === '5J-47F8Hrdw'));
  const yt = log.find((u) => u.startsWith('https://www.youtube.com/results'));
  assert.match(yt, /search_query=creatividad%20Apple%20keynote%20product%20launch/); assert.match(yt, /sp=EgQIBBAJ/);
  assert.equal(d.expertise, 'creatividad'); assert.equal(d.formato, 'shorts');
  const log2 = [];
  await api.onRequestGet({ request: req('?tag=jhuang&expertise=' + encodeURIComponent('robótica'), await cookie()), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock(log2) });
  assert.match(log2.find((u) => u.includes('youtube.com/results')), /search_query=rob%C3%B3tica%20NVIDIA/);
  assert.match(log2.find((u) => u.includes('youtube.com/results')), /sp=EgIQCQ%3D%3D/);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
});

test('API: consulta propia saneada; YouTube ilegible → 502 con explicación', async () => {
  const log = [];
  await api.onRequestGet({ request: req('?tag=csilva&q=' + encodeURIComponent('<b>admira</b> pantallas'), await cookie()), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock(log) });
  assert.match(log.find((u) => u.includes('youtube.com/results')), /search_query=b%20admira%20%2Fb%20%20pantallas&/);
  const r = await api.onRequestGet({ request: req('?tag=csilva', await cookie()), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock([], { youtube: '<html>consent</html>' }) });
  assert.equal(r.status, 502); assert.match((await r.json()).error, /YOUTUBE_API_KEY/);
});

test('API: con YOUTUBE_API_KEY usa la Data API (clave solo en el servidor)', async () => {
  const log = [];
  const apiResp = {
    search: { items: [{ id: { videoId: 'AAAAAAAAAAA' }, snippet: { title: 'GPU keynote', channelTitle: 'NVIDIA', publishedAt: '2026-12-01T10:00:00Z', liveBroadcastContent: 'none' } },
      { id: { videoId: '5J-47F8Hrdw' }, snippet: { title: 'ya está', channelTitle: 'x', publishedAt: '2026-12-01', liveBroadcastContent: 'none' } }] },
    videos: { items: [{ id: 'AAAAAAAAAAA', contentDetails: { duration: 'PT2M10S' }, statistics: { viewCount: '120000' } }] },
  };
  const r = await api.onRequestGet({ request: req('?tag=jhuang', await cookie()), env: { PUERTA_FIRMA: FIRMA, YOUTUBE_API_KEY: 'k-secreta' }, fetch: fetchMock(log, { api: apiResp }) });
  const d = await r.json();
  assert.equal(d.buscador, 'youtube-data-api');
  assert.deepEqual(d.candidatos.map((c) => c.id), ['AAAAAAAAAAA']);
  assert.equal(d.candidatos[0].duracion, 130); assert.equal(d.candidatos[0].short, true); assert.equal(d.candidatos[0].recomendado, true);
  assert.ok(!JSON.stringify(d).includes('k-secreta'));
  assert.ok(log.some((u) => u.includes('videoDuration=short')));
  assert.ok(!log.some((u) => u.includes('publishedAfter=')), 'por defecto, los más adecuados sin fecha');
});

test('API: ?estado= dice qué vídeos ya están en el Stock y si llevan el hashtag', async () => {
  const r = await api.onRequestGet({ request: req('?tag=csilva&estado=5J-47F8Hrdw,_srGSdIYRgI,ZZZZZZZZZZZ,malo', await cookie()), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock([]) });
  const d = await r.json();
  assert.deepEqual(d.enStock, [{ id: '5J-47F8Hrdw', stockId: '1796900444446-lujij3', conTag: true }, { id: '_srGSdIYRgI', stockId: 'x3', conTag: false }]);
  const r2 = await api.onRequestGet({ request: req('?tag=csilva&estado=5J-47F8Hrdw', await cookie()), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock([], { stockOk: false }) });
  assert.equal(r2.status, 502);
});

test('Win95: botón «Entrenar consejero» en el panel Entreno → panel lateral del Importer (módulo propio, aislado)', () => {
  assert.match(html, /<div id="vdPanelEntreno"[\s\S]*id="ueEntrenar"[\s\S]*<div class="vd-acc">/);
  assert.match(html, /function abrirEntrenarConsejero\(\)/);
  assert.match(html, /import \* as Win95ImporterPanel from '\/win95-importer-panel\.mjs\?v=[^']+';[\s\S]*window\.Win95ImporterPanel = Win95ImporterPanel;/);
  assert.ok(!/win95-entrenar-ui/.test(html), 'la ventana suelta de Entrenar se sustituyó por el panel lateral del Importer');
  assert.match(html, /releer:function\(\)\{ return ueLeer\(\); \}/);
});
