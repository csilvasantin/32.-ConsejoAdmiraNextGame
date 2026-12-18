// Consejero que aprende · demo «Consejero Jobs» / «Consejero Disney» (Carlos, 16-dic-2026, Morfeo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as A from './win95-consejero-aprende-lib.mjs';
import * as U from './win95-universidad-entreno-lib.mjs';
import * as api from './functions/api/win95/emision.js';
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from './functions/_puerta.js';
import { demoById, listDemos, listEntrenos, ENTRENOS, parseOrdenDemo } from './win95-demos-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8').replace(/\r\n/g, '\n');

const url = (id, ext = 'mp4') => 'https://stock.admira.store/stock/' + id + '/asset.' + ext;
const vid = (id, dia, tags, extra = {}) => ({ id, type: 'video', title: 'Vídeo ' + id, url: url(id), tags, createdAt: '2026-12-' + dia + 'T10:00:00.000Z', ...extra });

test('hashtags: #consejero<Nombre> y #consejero<Apellido>; Steve es Jobs (como #ideaSteve) y Wozniak es #consejeroWoz', () => {
  assert.deepEqual(A.hashtagsAprende('Walt Disney'), ['consejeroWalt', 'consejeroDisney', 'consejeroWaltDisney']);
  assert.deepEqual(A.hashtagsAprende('Steve Jobs'), ['consejeroSteve', 'consejeroJobs', 'consejeroSteveJobs']);
  assert.deepEqual(A.hashtagsAprende('Steve Wozniak'), ['consejeroWozniak', 'consejeroWoz', 'consejeroSteveWozniak']);
  assert.deepEqual(A.tagsAprende('Elon Musk'), ['consejeroelon', 'consejeromusk', 'consejeroelonmusk']);
  assert.equal(A.textoHashtags('Walt Disney'), '#consejeroWalt o #consejeroDisney');
  assert.deepEqual(A.hashtagsAprende('Nadie'), []);
  assert.equal(A.personaDeHashtag('#SJobs'), 'Steve Jobs');
  assert.equal(A.personaDeHashtag('winamp'), null);
  assert.deepEqual(A.tagsIdentificados('Steve Jobs'), ['sjobs', 'stevejobs', 'entrenojobs']);
});

const STOCK = [
  vid('rel-viejo', '10', ['consejerojobs', 'good']),
  { id: 'rel-img', type: 'image', title: 'Foto', url: url('rel-img', 'jpg'), tags: ['ConsejeroSteve'], createdAt: '2026-12-12T10:00:00.000Z' },
  vid('suyo-1', '11', ['sjobs', 'entrenojobs']),
  vid('suyo-2', '09', ['stevejobs']),
  { id: 'suyo-img', type: 'image', title: 'Boceto', url: url('suyo-img', 'png'), tags: ['stevejobs'], createdAt: '2026-12-13T10:00:00.000Z' },
  { id: 'ficha', type: 'image', title: 'Ficha', url: url('ficha', 'png'), tags: ['sjobs', 'fichas-entreno', 'entreno-consejero'], createdAt: '2026-12-14T10:00:00.000Z' },
  vid('oculto', '15', ['consejerojobs'], { oculto: true }),
  { id: 'capsula-sin-video', type: 'capsula', title: 'Cápsula', url: 'https://stock.admira.store/stock/x/index.html', tags: ['consejerojobs'], createdAt: '2026-12-15T10:00:00.000Z' },
  vid('u1', '16', ['good']), vid('u2', '15', []), vid('u3', '14', []), vid('u4', '13', []), vid('u5', '12', []), vid('u6', '08', []), vid('u7', '07', []),
  vid('de-elon', '16', ['consejeroelon']),
  { id: 'retrato', type: 'image', title: 'Retrato', url: url('retrato', 'png'), tags: ['demo-ventiladores'], createdAt: '2026-12-16T09:00:00.000Z' },
  { id: 'audio', type: 'audio', title: 'Audio', url: url('audio', 'mp3'), tags: [], createdAt: '2026-12-16T11:00:00.000Z' },
];

test('relacionados (#consejero…), identificados (lo ya suyo, solo vídeo) y últimos (relleno sin retratos ni lo de otro consejero)', () => {
  const rel = A.relacionados(STOCK, 'Steve Jobs');
  assert.deepEqual(rel.map((p) => p.id), ['rel-img', 'rel-viejo']);
  assert.deepEqual(rel.map((p) => p.etiqueta), ['#consejeroSteve', '#consejeroJobs']);
  assert.equal(rel[0].tipo, 'imagen'); assert.equal(rel[0].origen, 'consejero');
  const ide = A.identificados(STOCK, 'Steve Jobs', { excluir: rel.map((p) => p.id) });
  assert.deepEqual(ide.map((p) => p.id), ['suyo-1', 'suyo-2']);
  const ult = A.ultimos(STOCK, { excluir: [...rel, ...ide].map((p) => p.id) });
  assert.deepEqual(ult.map((p) => p.id), ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7']);
  assert.deepEqual(A.vivos(STOCK, ['u3', 'no-existe', 'oculto', 'u3', '../x']).map((p) => p.id), ['u3']);
  assert.deepEqual(A.leerConservar('a-1, b-2,,../x,a-1'), ['a-1', 'b-2']);
});

test('demo recién lanzada: lo de #consejero primero, luego lo suyo y el resto con los últimos del Stock', () => {
  const rel = A.relacionados(STOCK, 'Steve Jobs');
  const ide = A.identificados(STOCK, 'Steve Jobs', { excluir: rel.map((p) => p.id) });
  const resp = { relacionados: rel, identificados: ide, ultimos: A.ultimos(STOCK, { excluir: [...rel, ...ide].map((p) => p.id) }), conservar: [] };
  const c = A.calcular(resp, {});
  assert.deepEqual(A.idsHuecos(c.huecos), ['rel-img', 'rel-viejo', 'suyo-1', 'suyo-2', 'u1', 'u2']);
  assert.deepEqual(A.idsHuecos(c.relleno), ['u1', 'u2', 'u3', 'u4', 'u5', 'u6']);
  assert.match(A.textoAprende('Steve Jobs', c.huecos), /2 con #consejeroSteve o #consejeroJobs, 2 que ya eran suyos en el Stock y 2 de los últimos del Stock/);
});

test('aprender: lo nuevo con el hashtag sustituye a un relleno sin mover los otros ventiladores; lo nuevo del Stock sin hashtag no cambia nada', () => {
  const persona = 'Walt Disney';
  const ult = (ids) => ids.map((id) => ({ id, titulo: id, origen: 'ultimos' }));
  // Sin nada identificado: los 6 últimos.
  let c = A.calcular({ relacionados: [], identificados: [], ultimos: ult(['a', 'b', 'c', 'd', 'e', 'f', 'g']), conservar: [] }, {});
  assert.deepEqual(A.idsHuecos(c.huecos), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.match(A.textoAprende(persona, c.huecos), /6 de los últimos del Stock/);
  let g = A.leerAprende(A.guardable(persona, c), persona);
  assert.deepEqual(g.relleno, ['a', 'b', 'c', 'd', 'e', 'f']);
  // Llega contenido nuevo al Stock sin hashtag: el relleno está congelado.
  c = A.calcular({ relacionados: [], identificados: [], ultimos: ult(['nuevo', 'a', 'b', 'c', 'd', 'e']), conservar: ult(g.relleno) }, g);
  assert.deepEqual(A.idsHuecos(c.huecos), ['a', 'b', 'c', 'd', 'e', 'f']);
  // Llega uno con #consejeroWalt: entra donde estaba el más antiguo de los últimos (f, ventilador 7); el resto no se mueve.
  const antes = c.huecos;
  g = A.leerAprende(A.guardable(persona, c), persona);
  c = A.calcular({ relacionados: [{ id: 'walt1', titulo: 'Walt 1', origen: 'consejero', etiqueta: '#consejeroWalt' }], identificados: [], ultimos: ult(['nuevo', 'a']), conservar: ult(g.relleno) }, g);
  assert.deepEqual(A.idsHuecos(c.huecos), ['a', 'b', 'c', 'd', 'e', 'walt1']);
  const cambios = A.sustituciones(antes, c.huecos);
  assert.equal(cambios.length, 1); assert.equal(cambios[0].hueco, 5);
  assert.equal(A.textoSustitucion(cambios, [2, 3, 4, 5, 6, 7]), 'V7: «Walt 1» (#consejeroWalt) en lugar de «f»');
  assert.ok(A.cambiaron(antes, c.huecos)); assert.ok(!A.cambiaron(c.huecos, c.huecos));
  // Un segundo: sustituye a e (ventilador 6).
  g = A.leerAprende(A.guardable(persona, c), persona);
  c = A.calcular({ relacionados: [{ id: 'walt2', origen: 'consejero' }, { id: 'walt1', origen: 'consejero' }], identificados: [], ultimos: [], conservar: ult(g.relleno) }, g);
  assert.deepEqual(A.idsHuecos(c.huecos), ['a', 'b', 'c', 'd', 'walt2', 'walt1']);
  // Si una pieza congelada desaparece del Stock, su hueco lo toma el siguiente del relleno (e vuelve) y el relleno se completa con los últimos de ahora.
  g = A.leerAprende(A.guardable(persona, c), persona);
  c = A.calcular({ relacionados: [{ id: 'walt2', origen: 'consejero' }, { id: 'walt1', origen: 'consejero' }], identificados: [], ultimos: ult(['z']), conservar: ult(['a', 'c', 'd', 'e', 'f']) }, g);
  assert.deepEqual(A.idsHuecos(c.huecos), ['a', 'e', 'c', 'd', 'walt2', 'walt1']);
  assert.deepEqual(A.idsHuecos(c.relleno), ['a', 'c', 'd', 'e', 'f', 'z']);
  // Lo guardado de otro consejero no cuenta.
  assert.deepEqual(A.leerAprende(A.guardable('Walt Disney', c), 'Steve Jobs'), { persona: 'Steve Jobs', relleno: [], huecos: [] });
});

test('escena: retrato en el ventilador 1 y una pieza de cada hueco en el 2…7 (la del Entreno de siempre)', () => {
  const jobs = U.consejeroEntreno('Steve Jobs');
  const huecos = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((id) => ({ id }));
  const e = U.escenaEntreno(U.maquinaDe(jobs, '05'), jobs, huecos, 0, null, 1);
  assert.deepEqual(e, { modo: 'independiente', ids: { 1: [jobs.retrato], 2: ['h1'], 3: ['h2'], 4: ['h3'], 5: ['h4'], 6: ['h5'], 7: ['h6'] } });
  assert.equal(U.contenidoEntreno(jobs, 'aprende', 0), 'aprende');
  assert.ok(U.CONTENIDOS_ENTRENO.includes('aprende'));
  assert.equal(U.Aprende.CONTENIDO, 'aprende');
});

test('Universidad › Entrenos: un «Consejero <Nombre>» por consejero, fuera de Demos, por voz y en la ventana', () => {
  // Carlos 16-dic-2026: «creamos otra carpeta que sea Universidad y dentro Entrenos con los diferentes consejeros».
  assert.equal(ENTRENOS.length, 14);
  assert.deepEqual(listEntrenos().map((e) => e.label).slice(0, 4), ['Consejero Silva', 'Consejero Jobs', 'Consejero Woz', 'Consejero Disney']);
  assert.ok(listEntrenos().every((e) => e.action === 'consejero-aprende' && e.maquina === '05' && e.persona));
  for (const [id, persona] of [['consejero-jobs', 'Steve Jobs'], ['consejero-disney', 'Walt Disney'], ['consejero-woz', 'Steve Wozniak'], ['consejero-murati', 'Mira Murati']]) {
    const d = demoById(id);
    assert.equal(d.action, 'consejero-aprende'); assert.equal(d.persona, persona); assert.equal(d.maquina, '05');
    assert.equal(listDemos().find((x) => x.id === id), undefined, 'ya no está en Demos');
  }
  assert.equal(parseOrdenDemo('Admirito, lanza la demo consejero Jobs').demo.id, 'consejero-jobs');
  assert.equal(parseOrdenDemo('demo consejero walt').demo.id, 'consejero-disney');
  assert.equal(parseOrdenDemo('demo consejero woz').demo.id, 'consejero-woz');
  assert.equal(parseOrdenDemo('demo entreno murati').demo.id, 'consejero-murati');
  assert.equal(parseOrdenDemo('demo entreno').demo.id, 'ventiladores', '«entreno» a secas sigue siendo la Demo Ventiladores');
  assert.equal(listDemos().find((x) => x.id === 'ventiladores').persona, undefined);
  assert.match(html, /var carpU=item\('folder','Universidad',null,false,'universidad'\)/);
  assert.match(html, /function showUniversidadSub\(anchor\)\{[\s\S]*?data-carpeta2','entrenos'[\s\S]*?<span>Entrenos<\/span>/);
  assert.match(html, /function showEntrenosSub\(anchor\)\{[\s\S]*?D\.listEntrenos\(\)[\s\S]*?openStartDemo\(e\)/);
  assert.match(html, /<div id="sub3" class="win"><\/div>/);
  assert.match(html, /if\(d\.action==='consejero-aprende'\)\{ openConsejeroAprende\(d\); return; \}/);
  assert.match(html, /data-contenido="aprende"/);
  assert.match(html, /function openConsejeroAprende\(d\)\{[\s\S]*?var pase=vdPase\(\);[\s\S]*?ueActivar\(\);/);
  assert.match(html, /function uePararRotacion\(\)\{[^\n]*uaParar\(\); \}/);
  assert.match(html, /win95-universidad-entreno-lib\.mjs\?v=20261218-gemelo-destino/);
});

const FIRMA = 'z'.repeat(48);
test('GET /api/win95/emision?lista=aprende&tag=sjobs: lee el índice del Stock y devuelve relacionados, identificados, últimos y conservar', async () => {
  const e = { PUERTA_FIRMA: FIRMA };
  const puerta = await emitirPuerta(FIRMA, 'agente', 'morfeo');
  const req = (qs, cookie = COOKIE_PUERTA + '=' + puerta.valor) => new Request('https://www.admira.live/api/win95/emision' + qs, { headers: cookie ? { Cookie: cookie } : {} });
  const nada = async () => { throw new Error('no debería leer nada'); };
  assert.equal((await api.onRequestGet({ request: req('?lista=aprende&tag=sjobs', ''), env: e, fetch: nada })).status, 401);
  for (const q of ['?lista=aprende', '?lista=aprende&tag=winamp', '?lista=aprende&tag=otro']) assert.equal((await api.onRequestGet({ request: req(q), env: e, fetch: nada })).status, 400, q);
  const llamadas = [];
  const indice = [...STOCK, vid('externa', '16', ['consejerojobs'], { url: 'https://example.com/x.mp4' })];
  const fake = async (u) => { llamadas.push(String(u)); return new Response(JSON.stringify({ items: indice }), { status: 200 }); };
  const r = await api.onRequestGet({ request: req('?lista=aprende&tag=%23SJobs&conservar=u3,u9,../x'), env: e, fetch: fake });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.ok, true); assert.equal(d.lista, 'aprende'); assert.equal(d.tag, 'sjobs'); assert.equal(d.persona, 'Steve Jobs');
  assert.deepEqual(d.hashtags, ['#consejeroSteve', '#consejeroJobs', '#consejeroSteveJobs']);
  assert.deepEqual(d.relacionados.map((p) => p.id), ['rel-img', 'rel-viejo']);
  assert.deepEqual(d.identificados.map((p) => p.id), ['suyo-1', 'suyo-2']);
  assert.deepEqual(d.ultimos.slice(0, 2).map((p) => p.id), ['u1', 'u2']);
  assert.deepEqual(d.conservar.map((p) => p.id), ['u3']);
  assert.ok(llamadas.every((u) => u === 'https://stock.admira.store/stock/index.json'));
  const caido = await api.onRequestGet({ request: req('?lista=aprende&tag=sjobs'), env: e, fetch: async () => { throw new Error('caído'); } });
  assert.equal(caido.status, 502);
});
