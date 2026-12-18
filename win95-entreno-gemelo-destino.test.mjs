// Demo Ventiladores · Entreno: con el Gemelo digital abierto, su máquina es el destino por defecto (Carlos, 18-dic-2026:
// «si tengo el gemelo digital abierto de AdmiraNeXT05 o el 01 no me lo cambies… por defecto lo estas poniendo en el 01»).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as U from './win95-universidad-entreno-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('lib: maquinaGemeloAbierto / maquinaDestinoEntreno', () => {
  assert.equal(U.maquinaGemeloAbierto({ abierto: true, clave: '05' }), '05');
  assert.equal(U.maquinaGemeloAbierto({ abierto: true, clave: '01' }), '01');
  assert.equal(U.maquinaGemeloAbierto({ abierto: false, clave: '05' }), null);
  assert.equal(U.maquinaGemeloAbierto({ abierto: true, clave: 'xx' }), null);
  assert.equal(U.maquinaGemeloAbierto(null), null);
  const buffett = U.consejeroEntreno('Warren Buffett'), musk = U.consejeroEntreno('Elon Musk');
  assert.equal(U.maquinaDestinoEntreno(buffett, null, { abierto: true, clave: '05' }), '05');
  assert.equal(U.maquinaDestinoEntreno(musk, null, { abierto: true, clave: '01' }), '01');
  assert.equal(U.maquinaDestinoEntreno(buffett, null, { abierto: false, clave: '05' }), '01');
  assert.equal(U.maquinaDestinoEntreno(musk, null, null), '05');
  assert.equal(U.maquinaDestinoEntreno(musk, '01', { abierto: false }), '01');
});

test('ventana: el código alinea el destino con el gemelo abierto y no lo cambia al elegir consejero', () => {
  assert.match(html, /function ueGemeloDestino\(\)/);
  assert.match(html, /UE\.maquinaClave=manual\?maquina:\(gem\|\|maquina\|\|L\.maquinaDe\(UE\.consejero\)\.clave\);/);
  assert.match(html, /function vgElegir\(clave\)\{[^\n]*ueAlinearGemelo\(VG\.clave\)/);
  assert.match(html, /if\(VG\.abierto&&VD\.modo==='entreno'\) ueAlinearGemelo\(VG\.clave\);/);
  assert.doesNotMatch(html, /if\(VG\.abierto&&VD\.modo==='entreno'&&UE\.maquinaClave\) VG\.clave=UE\.maquinaClave;/);
  assert.match(html, /win95-universidad-entreno-lib\.mjs\?v=20261218-gemelo-destino/);
});

test('Chrome: elegir consejero con el gemelo abierto mantiene la máquina del gemelo', async t => {
  const { createServer } = await import('node:http');
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
  let chromium = null;
  for (const m of ['playwright-core', '/workspace/sd-flota-pw/node_modules/playwright-core/index.mjs']) {
    try { ({ chromium } = await import(m)); break; } catch (e) {}
  }
  if (!chrome || !chromium) { t.skip('sin Chrome o playwright-core'); return; }
  const raiz = new URL('./', import.meta.url).pathname;
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
  const srv = createServer((req, res) => {
    let f = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (f.endsWith('/')) f += 'index.html';
    try { const b = readFileSync(raiz + f.slice(1)); res.writeHead(200, { 'content-type': tipos[(f.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(b); }
    catch (e) { res.writeHead(404); res.end(''); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox'] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    // Nada sale a la red: ni órdenes a los ventiladores ni gemelos reales.
    await p.route(u => !u.href.startsWith(base), r => r.abort());
    await p.goto(base + '/windows95/index.html?mode=interactive', { waitUntil: 'load' });
    await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
    await p.waitForFunction(() => !!window.Win95Entreno && typeof window.Win95Entreno.maquinaGemeloAbierto === 'function', null, { timeout: 20000 });
    const st = () => p.evaluate(() => ({ maq: document.querySelector('#ueMaquina').value, gem: document.querySelector('#ventdemo .vg-maq.on')?.getAttribute('data-clave'), gemAbierto: getComputedStyle(document.querySelector('#vgPanel')).display !== 'none', cons: document.querySelector('#ueConsejero').value }));
    const elegir = (persona) => p.evaluate((n) => { const s = document.querySelector('#ueConsejero'); s.value = n; s.dispatchEvent(new Event('change', { bubbles: true })); }, persona);
    const tab = (clave) => p.evaluate((c) => { document.querySelector('#vg' + c).click(); }, clave);
    const gemelo = (abrir) => p.evaluate((a) => { const abierto = getComputedStyle(document.querySelector('#vgPanel')).display !== 'none'; if (abierto !== a) document.querySelector('#vgVer').click(); }, abrir);

    const abrir = (modo) => p.evaluate((m) => window.AdmiritoDemos.lanzar({ id: 'ventiladores', action: m }), modo);
    await abrir('demo-universidad-entreno');
    await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#ventdemo')).display !== 'none'), true, 'Demo Ventiladores abierta');

    // Gemelo abierto en 05: elegir Warren Buffett (Leyenda) sigue en 05 y el gemelo sigue en 05.
    await gemelo(true); await tab('05'); await p.waitForTimeout(300);
    let s = await st(); assert.equal(s.gemAbierto, true); assert.equal(s.gem, '05'); assert.equal(s.maq, '05', 'pestaña 05 alinea destino');
    await elegir('Warren Buffett'); await p.waitForTimeout(300);
    s = await st(); assert.equal(s.cons, 'Warren Buffett'); assert.equal(s.maq, '05', 'Buffett con gemelo 05'); assert.equal(s.gem, '05', 'gemelo no cambia');

    // Cambiar pestaña a 01 alinea el destino; elegir Elon Musk (Coetáneo) sigue en 01.
    await tab('01'); await p.waitForTimeout(300);
    s = await st(); assert.equal(s.maq, '01'); assert.equal(s.gem, '01');
    await elegir('Elon Musk'); await p.waitForTimeout(300);
    s = await st(); assert.equal(s.maq, '01', 'Musk con gemelo 01'); assert.equal(s.gem, '01');

    // Elegir a mano otra máquina en «Ventiladores de» se respeta y el gemelo la sigue.
    await p.evaluate(() => { const s = document.querySelector('#ueMaquina'); s.value = '05'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(300);
    s = await st(); assert.equal(s.maq, '05', 'elección manual'); assert.equal(s.gem, '05', 'gemelo sigue la elección manual');

    // Abrir Entreno con el gemelo ya abierto en 05: destino 05 aunque el consejero guardado sea una Leyenda.
    await elegir('Walt Disney'); await p.waitForTimeout(200);
    await p.evaluate(() => { document.querySelector('#ventdemo .vd-modo[data-modo="consejo"]').click(); document.querySelector('#ventdemo .vd-modo[data-modo="entreno"]').click(); });
    await p.waitForTimeout(500);
    s = await st(); assert.equal(s.gemAbierto, true); assert.equal(s.gem, '05'); assert.equal(s.maq, '05', 'abrir Entreno respeta gemelo');

    // Sin gemelo abierto: vuelve el destino por grupo del consejero.
    await gemelo(false); await p.waitForTimeout(200);
    await elegir('Warren Buffett'); await p.waitForTimeout(300);
    s = await st(); assert.equal(s.gemAbierto, false); assert.equal(s.maq, '01', 'sin gemelo, Leyenda → 01');
    await elegir('Elon Musk'); await p.waitForTimeout(300);
    s = await st(); assert.equal(s.maq, '05', 'sin gemelo, Coetáneo → 05');

    // Abrir el gemelo (que quedó en 05) con una Leyenda elegida: destino pasa a la máquina del gemelo.
    await elegir('Warren Buffett'); await gemelo(true); await p.waitForTimeout(300);
    s = await st(); assert.equal(s.maq, s.gem, 'abrir gemelo alinea destino');
  } finally { await b.close(); srv.close(); }
});
