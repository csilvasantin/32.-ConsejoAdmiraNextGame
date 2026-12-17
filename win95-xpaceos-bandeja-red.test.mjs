// Win95 · XpaceOS: el icono de red de la bandeja sale siempre, pero nunca dos veces
// (Carlos, 15-dic-2026 12:42, desde AdmiraNeXT05).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('el antiguo icono de red #trayNet no se pinta nunca, ni con la clase .on (había conexión)', () => {
  assert.match(html, /#tray #trayNet,#tray #trayNet\.on\{display:none!important\}/);
  assert.doesNotMatch(html, /#trayNet\.on\{display:inline-flex\}/);
});

test('el icono de red visible es #trayXpacio (XpaceOS) y sigue siempre visible', () => {
  assert.match(html, /#trayXpacio\{display:inline-flex;/);
  assert.doesNotMatch(html, /#trayXpacio\{display:none/);
  const tray = html.slice(html.indexOf('<div id="tray">'), html.indexOf('<span id="clock">'));
  assert.equal((tray.match(/id="trayNet"/g) || []).length, 1);
  assert.equal((tray.match(/id="trayXpacio"/g) || []).length, 1);
  // mismo dibujo de dos pantallas en los dos, por eso el duplicado se veía igual
  const dibujo = el => { const i = tray.indexOf('id="' + el + '"'); return tray.slice(tray.indexOf('<svg', i), tray.indexOf('</svg>', i)); };
  assert.equal(dibujo('trayNet'), dibujo('trayXpacio'));
});

test('wireNet sigue actualizando el estado de #trayNet (título y enlace) sin volver a mostrarlo', () => {
  assert.match(html, /el\.classList\.toggle\('on',on\)/);
});

// Comprobación en Chrome headless (si hay Chrome y playwright-core en la máquina; si no, se omite).
test('Chrome: exactamente un icono de red tras arrancar y tras cambiar de skin una y otra vez (Monitor y Extended)', async t => {
  const { existsSync } = await import('node:fs');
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
  const skins = ['win95', 'generico', 'xpaceos', 'matrix', 'pa-netflix', 'pa-sony', 'pa-universal', 'pa-skydance', 'zorin', 'xero', 'nextstep', 'omarchy'];
  const contar = () => {
    const vis = el => { const cs = getComputedStyle(el), r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
    return [...document.querySelectorAll('#tray *')].filter(el => el.querySelector(':scope > svg > rect.s1') && el.querySelector(':scope > svg > rect.s2') && vis(el)).map(e => e.id);
  };
  try {
    for (const modo of ['monitor', 'extended']) {
      const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
      await p.goto(base + '/windows95/index.html?mode=interactive&skin=xpaceos' + (modo === 'extended' ? '&extended=1' : ''), { waitUntil: 'load' });
      await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
      await p.waitForTimeout(3500);
      // simular que hay conexión: wireNet pone .on en el antiguo #trayNet
      await p.evaluate(() => { document.querySelector('#trayNet').classList.add('on'); });
      assert.deepEqual(await p.evaluate(contar), ['trayXpacio'], modo + ': al arrancar');
      for (const s of [...skins, ...skins.slice().reverse(), 'xpaceos']) {
        await p.evaluate(s => { window.XpaceOS.set(s); document.querySelector('#trayNet').classList.add('on'); }, s);
        await p.waitForTimeout(300);
        await p.evaluate(() => { document.querySelector('#trayNet').classList.add('on'); });
        assert.deepEqual(await p.evaluate(contar), ['trayXpacio'], modo + ': tras cambiar a ' + s);
      }
      await p.evaluate(() => { document.querySelector('#trayNet').classList.remove('on'); });
      await p.waitForTimeout(300);
      assert.deepEqual(await p.evaluate(contar), ['trayXpacio'], modo + ': sin conexión simulada');
      await p.close();
    }
  } finally { await b.close(); srv.close(); }
});
