// Demo Ventiladores · Entreno: Expertise editable y Contenido = búsqueda en internet para entrenar (Carlos, 18-dic-2026):
// «el campo Expertise tiene que ser editable y Contenido tenemos que poder poner lo que hay que buscar en internet para
// entrenarlo, por ejemplo info de The Economist y a traves del plugin de admira.studio importer cargamos 6 videos»
import { fileURLToPath } from 'node:url';
// + «hagamoslo siempre por defecto con shorts».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as api from './functions/api/win95/entrenar.js';
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from './functions/_puerta.js';
import * as L from './win95-entrenar-lib.mjs';
import * as U from './win95-universidad-entreno-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');
const panel = readFileSync(join(root, 'win95-importer-panel.mjs'), 'utf8');
const ytData = readFileSync(join(root, 'entrenar-youtube.fixture.json'), 'utf8');
const ytHtml = '<html><script>var ytInitialData = ' + ytData + ';</script></html>';
const FIRMA = 'f'.repeat(64);
async function cookie() { return COOKIE_PUERTA + '=' + (await emitirPuerta(FIRMA, 'agente', 'woz')).valor; }
function req(qs, c) { return new Request('https://www.admira.live/api/win95/entrenar' + qs, { headers: c ? { cookie: c } : {} }); }
const indice = { items: [{ id: 'x1', motor: 'yt-dlp', prompt: 'https://www.youtube.com/shorts/_srGSdIYRgI' }] };
function fetchMock(log) {
  return async (u) => {
    const s = String(u); log.push(s);
    if (s.startsWith('https://stock.admira.store/stock/index.json')) return Response.json(indice);
    if (s.startsWith('https://www.youtube.com/results')) return new Response(ytHtml, { status: 200 });
    return new Response('no', { status: 404 });
  };
}

test('lib: tema de Contenido («info de The Economist» → «The Economist») y guardado por hashtag', () => {
  assert.equal(L.N_CONTENIDO, 6);
  assert.equal(L.consultaContenido('info de The Economist'), 'The Economist');
  assert.equal(L.consultaContenido('The Economist'), 'The Economist');
  assert.equal(L.consultaContenido('información sobre economía mundial'), 'economía mundial');
  assert.equal(L.consultaContenido('vídeos de The Economist'), 'The Economist');
  assert.equal(L.consultaContenido('  '), '');
  let g = L.guardarBusquedaContenido(null, 'cbonomi', 'The Economist');
  assert.deepEqual(g, { '#cbonomi': 'The Economist' });
  assert.equal(L.busquedaContenidoDe(g, '#CBONOMI'), 'The Economist');
  assert.equal(U.busquedaContenidoDe(g, 'cbonomi'), 'The Economist', 'reexportado para la ventana');
  g = L.guardarBusquedaContenido(g, '#cbonomi', '');
  assert.deepEqual(g, {});
  assert.equal(L.etiquetasImport('cbonomi'), 'cbonomi, entrenar-consejero, entrenoBonomi');
});

test('API: ?tema= busca el tema escrito, recomienda 6 Shorts y nunca mete vídeos largos', async () => {
  const log = [], c = await cookie();
  const r = await api.onRequestGet({ request: req('?tag=cbonomi&tema=' + encodeURIComponent('info de The Economist') + '&q=otra&expertise=tecnolog%C3%ADa', c), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock(log) });
  const d = await r.json();
  assert.equal(r.status, 200, JSON.stringify(d));
  assert.equal(d.consulta, 'The Economist', 'el tema manda sobre q y la expertise');
  assert.equal(d.tema, 'info de The Economist');
  assert.equal(d.formato, 'shorts');
  assert.equal(d.pedidos, 6);
  const yt = log.filter((u) => u.startsWith('https://www.youtube.com/results'));
  assert.ok(yt.length >= 1);
  for (const u of yt) assert.ok(decodeURIComponent(u).includes('sp=EgIQCQ=='), 'filtro de Shorts: ' + u);
  assert.match(decodeURIComponent(yt[0]).split('+').join(' '), /search_query=The Economist&/);
  for (const v of d.candidatos) assert.ok(v.short || (v.duracion > 0 && v.duracion <= L.SHORT_MAX), 'solo Shorts: ' + v.titulo + ' ' + v.duracion);
  assert.ok(d.candidatos.filter((v) => v.recomendado).length <= 6);
  assert.equal(d.recomendados, d.candidatos.filter((v) => v.recomendado).length);
  if (yt.length > 1) { assert.equal(d.shortsExtra, 'The Economist shorts'); assert.match(decodeURIComponent(yt[1]).split('+').join(' '), /The Economist shorts/); }
});

test('API: sin tema sigue igual (expertise + especialidad, RECOMENDADOS de siempre)', async () => {
  const log = [], c = await cookie();
  const r = await api.onRequestGet({ request: req('?tag=cbonomi', c), env: { PUERTA_FIRMA: FIRMA }, fetch: fetchMock(log) });
  const d = await r.json();
  assert.equal(r.status, 200);
  assert.equal(d.tema, undefined);
  assert.equal(d.formato, 'shorts');
  assert.equal(log.filter((u) => u.startsWith('https://www.youtube.com/results')).length, 1);
});

test('ventana: fila del consejero con Expertise editable y Contenido con búsqueda + «Buscar 6 Shorts»', () => {
  for (const frag of ['<input class="ue-exp" type="text"', 'Buscar 6 Shorts</button>', 'function ueBuscarContenido(tema)', 'function ueGuardarExpertiseFila(inp)',
    'localStorage.setItem(L.CLAVE_EXPERTISE,JSON.stringify(VT.expertise))', 'if(ueTemaDe(UE.consejero.hashtag)){ ueBuscarContenido(ueTemaDe(UE.consejero.hashtag)); return; }'])
    assert.ok(html.includes(frag), frag);
  assert.ok(html.includes('placeholder=' + String.fromCharCode(34) + 'Buscar para entrenar (ej. The Economist)'));
  for (const frag of ["'&tema=' + encodeURIComponent(tema) + '&n=' + N_CONTENIDO", 'buscarTema: (tema) => buscar({ tema })']) assert.ok(panel.includes(frag), frag);
  assert.ok(!panel.includes('shorts+videos'));
});

test('Chrome: Carlo Bonomi · Expertise editable y «The Economist» en Contenido lanza 6 Shorts al Importer', async t => {
  const { createServer } = await import('node:http');
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(existsSync);
  let chromium = null;
  for (const m of ['playwright-core', '/workspace/sd-flota-pw/node_modules/playwright-core/index.mjs']) { try { ({ chromium } = await import(m)); break; } catch (e) {} }
  if (!chrome || !chromium) { t.skip('sin Chrome o playwright-core'); return; }
  const raiz = fileURLToPath(new URL('./', import.meta.url));
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
  const srv = createServer((rq, res) => {
    let f = decodeURIComponent(new URL(rq.url, 'http://x').pathname);
    if (f.endsWith('/')) f += 'index.html';
    try { const b = readFileSync(join(raiz, f.slice(1))); res.writeHead(200, { 'content-type': tipos[(f.match(/.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(b); }
    catch (e) { res.writeHead(404); res.end(''); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox'] });
  const pedidas = [];
  try {
    const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
    await p.route(u => !u.href.startsWith(base) || u.href.includes('/api/'), r => {
      if (r.request().url().includes('/api/win95/entrenar')) {
        pedidas.push(r.request().url());
        const shorts = ['aaaaaaaaaa1','aaaaaaaaaa2','aaaaaaaaaa3','aaaaaaaaaa4','aaaaaaaaaa5','aaaaaaaaaa6','aaaaaaaaaa7'].map((id, i) => ({ id, url: 'https://www.youtube.com/watch?v=' + id, titulo: 'The Economist · Short ' + (i + 1), canal: 'The Economist', duracion: 60, duracionTxt: '1:00', vistas: 1000 * (7 - i), short: true, miniatura: '', recomendado: i < 6 }));
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, persona: 'Carlo Bonomi', tag: 'cbonomi', consulta: 'The Economist', tema: 'The Economist', formato: 'shorts', pedidos: 6, recomendados: 6, encontrados: 7, yaEnStock: 0, candidatos: shorts, aviso: '' }) });
      }
      return r.abort();
    });
    await p.goto(base + '/windows95/index.html?mode=interactive&crt=0', { waitUntil: 'load' });
    await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
    await p.waitForFunction(() => !!window.Win95Entreno && !!window.Win95ImporterPanel, null, { timeout: 20000 });
    await p.evaluate(() => window.AdmiritoDemos.lanzar({ id: 'ventiladores', action: 'demo-universidad-entreno' }));
    await p.waitForFunction(() => getComputedStyle(document.querySelector('#ventdemo')).display !== 'none', null, { timeout: 5000 });
    // En headless sin sesión la demo se cierra sola hacia los 2 s; se mantiene visible para la prueba.
    await p.evaluate(() => { const w = document.querySelector('#ventdemo'); window.__keep = setInterval(() => { if (w.style.display === 'none') w.style.display = 'block'; }, 100); });
    await p.evaluate(() => { const s = document.querySelector('#ueConsejero'); s.value = 'Carlo Bonomi'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(300);
    const fila = '#ueLista .lvr.ue-edit';
    assert.equal(await p.locator(fila + ' input.ue-exp').count(), 1, 'Expertise editable en la fila de Carlo');
    assert.equal(await p.locator(fila + ' input.ue-busca').count(), 1, 'Contenido editable');
    assert.match(await p.locator(fila).innerText().catch(() => '') + await p.locator(fila + ' td, ' + fila + ' div').allInnerTexts().then(a => a.join(' ')), /Carlo Bonomi/);

    await p.fill(fila + ' input.ue-exp', 'Economía, geopolítica, inversión');
    await p.press(fila + ' input.ue-exp', 'Enter');
    await p.waitForTimeout(300);
    const exp = await p.evaluate(() => JSON.parse(localStorage.getItem('admira:ventiladores:expertise') || '{}'));
    assert.equal(exp['#cbonomi'], 'Economía, geopolítica, inversión');
    assert.equal(await p.inputValue(fila + ' input.ue-exp'), 'Economía, geopolítica, inversión');

    await p.fill(fila + ' input.ue-busca', 'The Economist');
    if (process.env.CAPTURAS) { await p.screenshot({ path: process.env.CAPTURAS + '/carlo-expertise-contenido-fila.png' }); }
    await p.evaluate(() => document.querySelector('#ueLista .ue-busca-btn').click());
    await p.waitForTimeout(1200);
    const tema = await p.evaluate(() => JSON.parse(localStorage.getItem('admira:ventiladores:contenido-busqueda') || '{}'));
    assert.equal(tema['#cbonomi'], 'The Economist');
    const u = pedidas.find(x => x.includes('tema='));
    assert.ok(u, 'se pidió /api/win95/entrenar con tema: ' + pedidas.join(' '));
    const qp = new URL(u).searchParams;
    assert.equal(qp.get('tema'), 'The Economist'); assert.equal(qp.get('n'), '6'); assert.equal(qp.get('tag'), 'cbonomi');
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#imPanel')).display !== 'none'), true, 'Importer abierto');
    const marcados = await p.locator('#imPanel input[data-id]:checked').count();
    assert.equal(marcados, 6, '6 Shorts marcados');
    if (process.env.CAPTURAS) { await p.screenshot({ path: process.env.CAPTURAS + '/carlo-expertise-contenido-importer.png' }); }
    // Persistencia: se vuelve a pintar la tabla desde localStorage.
    await p.evaluate(() => { const s = document.querySelector('#ueConsejero'); s.value = 'Steve Jobs'; s.dispatchEvent(new Event('change', { bubbles: true })); s.value = 'Carlo Bonomi'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(300);
    assert.equal(await p.inputValue(fila + ' input.ue-exp'), 'Economía, geopolítica, inversión', 'expertise conservada');
    assert.equal(await p.inputValue(fila + ' input.ue-busca'), 'The Economist', 'búsqueda conservada');
  } finally { await b.close(); srv.close(); }
});
