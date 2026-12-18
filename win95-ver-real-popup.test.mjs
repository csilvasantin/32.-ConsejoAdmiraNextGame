// Demo Ventiladores · «Ver real»: ventana Win95 movible con la cámara del equipo de la pestaña activa del Gemelo digital
// (Carlos, 18-dic-2026: «se ha perdido la funcionalidad de Ver real (que era una ventana popup movible con la cam del equipo…)»).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('ventana: «Ver real» abre la ventana propia #verreal, movible, y sigue quitando la vista previa', () => {
  assert.match(html, /<div id="verreal" class="win dlg"/);
  assert.match(html, /qs\('#vgReal'\)\.addEventListener\('click',function\(\)\{ vgSync\(true\); vrToggle\(\); \}\);/);
  assert.match(html, /makeDraggable\(qs\('\.tb',w\),w\); if\(typeof attachResize==='function'\) attachResize\(w\);/);
  // El maximizar de #verreal solo lo cablea wireWinChrome (mismo fallo que #932).
  assert.doesNotMatch(html, /data-max="verreal"[^\n]*addEventListener/);
  // Cambiar de pestaña del gemelo cambia la cámara; cerrar la demo cierra «Ver real».
  assert.match(html, /function vgElegir\(clave\)\{[^\n]*if\(VR\.abierto\) vrTick\(\); \}/);
  assert.match(html, /function closeDemoVentiladores\(\)\{[^\n]*vrCerrar\(\); \}/);
  // La cámara del 05 es ojos.jpg con el pase «consejo».
  assert.match(html, /vrApi\('05'\)\+'\/ojos\.jpg/);
});

test('Chrome: Ver real abre, se mueve, sigue la pestaña del gemelo y se cierra', async t => {
  const { createServer } = await import('node:http');
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
  let chromium = null;
  for (const m of ['playwright-core', '/workspace/sd-flota-pw/node_modules/playwright-core/index.mjs']) {
    try { ({ chromium } = await import(m)); break; } catch (e) {}
  }
  if (!chrome || !chromium) { t.skip('sin Chrome o playwright-core'); return; }
  const raiz = new URL('./', import.meta.url).pathname;
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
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
    const pedidos = [];
    // Imagen JPEG mínima (1×1) para simular la cámara y los previos.
    const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==', 'base64');
    await p.route(u => !u.href.startsWith(base), r => {
      const u = r.request().url();
      if (/pc-cocina\/api\/ojos\.jpg/.test(u)) {
        pedidos.push({ u, auth: r.request().headers()['authorization'] || '' });
        return r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-ojos-at, x-ojos-edad', 'x-ojos-at': String(Date.now()), 'x-ojos-edad': '500' }, body: JPEG });
      }
      if (/\/miniatura\/[1-9]\.jpg/.test(u)) return r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPEG });
      return r.abort();
    });
    // El pase «consejo» llega de la ventana de admira.store: se simula sin abrirla.
    await p.addInitScript(() => {
      window.open = function () {
        setTimeout(() => window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.admira.store', data: { type: 'admira:supercomputer:pase', maquina: 'consejo', pase: 'gm_prueba', exp: Math.floor(Date.now() / 1000) + 3600 } })), 30);
        return { closed: false, close() {} };
      };
    });
    const errores = [];
    p.on('pageerror', e => errores.push(String(e)));
    await p.goto(base + '/windows95/index.html?mode=interactive', { waitUntil: 'load' });
    await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
    await p.waitForFunction(() => !!window.Win95Entreno, null, { timeout: 20000 });
    await p.evaluate(() => window.AdmiritoDemos.lanzar({ id: 'ventiladores', action: 'demo-universidad-entreno' }));
    await p.waitForTimeout(1500);
    const visible = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; }, sel);
    const gemelo = (abrir) => p.evaluate((a) => { const abierto = getComputedStyle(document.querySelector('#vgPanel')).display !== 'none'; if (abierto !== a) document.querySelector('#vgVer').click(); }, abrir);
    await gemelo(true);
    await p.evaluate(() => document.querySelector('#vg05').click());
    await p.waitForTimeout(300);

    assert.equal(await visible('#verreal'), false, 'cerrada al principio');
    await p.evaluate(() => document.querySelector('#vgReal').click());
    await p.waitForTimeout(800);
    assert.equal(await visible('#verreal'), true, 'Ver real abre la ventana');
    assert.equal(await p.evaluate(() => document.querySelector('#vrTitulo').textContent), 'Ver real · AdmiraNeXT05');
    assert.equal(await p.evaluate(() => document.querySelector('#vgReal').getAttribute('aria-pressed')), 'true');
    assert.ok(pedidos.length >= 1, 'pide ojos.jpg del 05');
    assert.equal(pedidos[0].auth, 'Bearer gm_prueba', 'con el pase consejo');
    assert.equal(await p.evaluate(() => { const i = document.querySelector('#vrImg'); return !i.hidden && i.src.startsWith('blob:'); }), true, 'enseña el fotograma de la cámara');

    // Movible por la barra de título.
    const antes = await p.evaluate(() => { const r = document.querySelector('#verreal').getBoundingClientRect(); return { l: r.left, t: r.top }; });
    const tb = await p.evaluate(() => { const r = document.querySelector('#verreal .tb').getBoundingClientRect(); return { x: r.left + 80, y: r.top + r.height / 2 }; });
    await p.mouse.move(tb.x, tb.y); await p.mouse.down(); await p.mouse.move(tb.x - 150, tb.y + 90, { steps: 8 }); await p.mouse.up();
    await p.waitForTimeout(200);
    const desp = await p.evaluate(() => { const r = document.querySelector('#verreal').getBoundingClientRect(); return { l: r.left, t: r.top }; });
    assert.ok(Math.abs(desp.l - antes.l) > 100 && Math.abs(desp.t - antes.t) > 50, 'la ventana se mueve: ' + JSON.stringify({ antes, desp }));

    // Maximizar una sola vez (no maximiza y restaura en el mismo clic).
    await p.evaluate(() => document.querySelector('#verreal [data-max="verreal"]').click());
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => document.querySelector('#verreal').classList.contains('max')), true, 'maximiza');
    await p.evaluate(() => document.querySelector('#verreal [data-max="verreal"]').click());
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => document.querySelector('#verreal').classList.contains('max')), false, 'restaura');

    // Cambiar a la pestaña 01: la ventana sigue al gemelo.
    await p.evaluate(() => document.querySelector('#vg01').click());
    await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => document.querySelector('#vrTitulo').textContent), 'Ver real · AdmiraNeXT01');
    assert.equal(await p.evaluate(() => document.querySelector('#vrMinis').hidden), false, '01: previos de los ventiladores');
    await p.evaluate(() => document.querySelector('#vg05').click());
    await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => document.querySelector('#vrTitulo').textContent), 'Ver real · AdmiraNeXT05');
    assert.equal(await p.evaluate(() => document.querySelector('#vrMinis').hidden), true);

    // Segundo clic en Ver real: se cierra.
    await p.evaluate(() => document.querySelector('#vgReal').click());
    await p.waitForTimeout(300);
    assert.equal(await visible('#verreal'), false, 'segundo clic cierra');
    assert.equal(await p.evaluate(() => document.querySelector('#vgReal').getAttribute('aria-pressed')), 'false');

    // La × la cierra; cerrar la demo también.
    await p.evaluate(() => document.querySelector('#vgReal').click());
    await p.waitForTimeout(300);
    assert.equal(await visible('#verreal'), true);
    await p.evaluate(() => document.querySelector('#verreal [data-close="verreal"]').click());
    await p.waitForTimeout(200);
    assert.equal(await visible('#verreal'), false, 'la × cierra');
    await p.evaluate(() => document.querySelector('#vgReal').click());
    await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('#vdCerrar').click());
    await p.waitForTimeout(300);
    assert.equal(await visible('#verreal'), false, 'cerrar la demo cierra Ver real');

    // El maximizar de Demo Ventiladores sigue funcionando (#932).
    const maxAntes = await p.evaluate(()=>document.querySelector('#ventdemo').classList.contains('max'));
    await p.evaluate(() => window.AdmiritoDemos.lanzar({ id: 'ventiladores', action: 'demo-universidad-entreno' }));
    await p.waitForTimeout(800);
    await p.evaluate(() => document.querySelector('#ventdemo [data-max="ventdemo"]').click());
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => document.querySelector('#ventdemo').classList.contains('max')), !maxAntes, '#932 maximizar/restaurar una sola vez por clic');
    assert.deepEqual(errores, [], 'sin errores de JavaScript');
  } finally { await b.close(); srv.close(); }
});
