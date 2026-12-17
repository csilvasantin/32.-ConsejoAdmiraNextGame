// Ejecutar en todas las skins (Carlos, 14-dic-2026, desde AdmiraNeXT03):
// si el diálogo quedó minimizado, Inicio → Ejecutar… tiene que volver a mostrarlo, y Aceptar/Cancelar no pueden quedar fuera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('Inicio → Ejecutar restaura el diálogo si estaba minimizado u oculto', () => {
  const i = html.indexOf('function openRunDlg(){');
  assert.ok(i > 0);
  const fn = html.slice(i, i + 700);
  assert.match(fn, /runDlgRestaurar\(RUNDLG\)/);
  assert.match(html, /function runDlgRestaurar\(w\)\{[\s\S]*?TASKS\.rundlg[\s\S]*?toggleTask\('rundlg'\)/);
  assert.match(html, /function runDlgRestaurar\(w\)\{[\s\S]*?w\.style\.display='none'[\s\S]*?w\.style\.display=/);
  assert.match(html, /if\(RUNDLG&&!RUNDLG\.isConnected\) RUNDLG=null;/);
  assert.match(html, /qs\('#mi-run'\)\.addEventListener\('click',function\(\)\{ closeStart\(\); openRunDlg\(\); \}\);/);
});

test('el diálogo Ejecutar cabe en el escritorio y deja Aceptar/Cancelar a la vista', () => {
  assert.match(html, /function runDlgEncajar\(w\)\{/);
  assert.match(html, /runDlgEncajar\(w\);/);
  assert.match(html, /#rundlg\{display:flex!important;flex-direction:column/);
  assert.match(html, /#rundlg\[style\*="display: none"\],#rundlg\[style\*="display:none"\]\{display:none!important\}/);
  assert.match(html, /#rundlg > \.body\{flex:1 1 auto;min-height:0;overflow:auto\}/);
  assert.match(html, /#rundlg > \.acts\{flex:none\}/);
});

// Botones de skin en Ejecutar (Carlos, 16-dic-2026 12:05, desde AdmiraNeXT03): «había unos botones que han desaparecido
// que nos permitían activar win95 o NextStep o Xero o Zorin». Desde be8cbc9c (PR #875, 14-dic) el cuerpo de Ejecutar hace
// scroll y los botones quedaban debajo del campo, fuera de la vista en modo Monitor. Ahora van fijos entre el cuerpo y
// Aceptar/Cancelar. Comprobación en Chrome (si hay Chrome y playwright-core; si no, se omite), 11 skins × Monitor/Extended.
test('Chrome: Ejecutar muestra los botones de skin y cada clic cambia la skin (11 skins, Monitor y Extended)', async t => {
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
  const skins = ['win95', 'generico', 'xpaceos', 'matrix', 'pa-netflix', 'pa-sony', 'pa-universal', 'pa-skydance', 'zorin', 'xero', 'nextstep'];
  const BOTONES = ['win95', 'generico', 'nextstep', 'omarchy', 'xpaceos', 'matrix', 'zorin', 'xero', 'pa-netflix', 'pa-sony', 'pa-universal', 'pa-skydance'];
  const OBJETIVOS = ['nextstep', 'xero', 'zorin', 'win95'];
  const estado = () => {
    const w = document.getElementById('rundlg');
    const cuerpo = w && w.querySelector(':scope > .body');
    const cr = cuerpo && cuerpo.getBoundingClientRect();
    const btns = [...(w ? w.querySelectorAll('[data-xp-skin]') : [])].map(e => {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      return { s: e.dataset.xpSkin, w: r.width, h: r.height, top: r.top, bottom: r.bottom,
        visible: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight,
        alcanzable: !!(hit && (hit === e || e.contains(hit))) };
    });
    return { skin: window.XpaceOS ? window.XpaceOS.current() : 'win95', btns, cuerpo: cr && [cr.top, cr.bottom] };
  };
  const abrir = async (skin, modo) => {
    const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
    const p = await ctx.newPage();
    if (modo === 'extended') await p.addInitScript(() => { try { localStorage.setItem('admira-win95-extended', '1'); } catch (e) {} });
    await p.goto(base + '/windows95/index.html?mode=interactive&skin=' + skin, { waitUntil: 'load' });
    await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
    await p.waitForTimeout(4000);
    return { ctx, p };
  };
  const abrirEjecutar = async p => {
    await p.evaluate(() => { const w = document.getElementById('rundlg'); if (!w) document.querySelector('#start')?.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { if (!document.getElementById('rundlg') || getComputedStyle(document.getElementById('rundlg')).display === 'none') document.querySelector('#mi-run')?.click(); });
    await p.waitForSelector('#rundlg [data-xp-skin]', { timeout: 5000 });
    await p.mouse.click(5, 5).catch(() => {});   // cierra el menú Inicio si sigue abierto, sin tocar Ejecutar
    await p.waitForTimeout(500);
  };
  try {
    for (const modo of ['monitor', 'extended']) for (const skin of skins) {
      const { ctx, p } = await abrir(skin, modo);
      const et = modo + ' ' + skin;
      await abrirEjecutar(p);
      let st = await p.evaluate(estado);
      assert.deepEqual(st.btns.map(x => x.s), BOTONES, et + ': botones de skin');
      for (const x of st.btns) {
        assert.ok(x.visible, et + ': botón ' + x.s + ' visible (' + JSON.stringify(x) + ')');
        assert.ok(x.alcanzable, et + ': botón ' + x.s + ' no tapado (' + JSON.stringify(x) + ')');
      }
      for (const obj of OBJETIVOS) {
        await p.click('#rundlg [data-xp-skin="' + obj + '"]', { timeout: 5000 });
        await p.waitForTimeout(900);
        await abrirEjecutar(p);
        st = await p.evaluate(estado);
        assert.equal(st.skin, obj, et + ': clic en ' + obj + ' cambia la skin');
        for (const x of st.btns) assert.ok(x.visible && x.alcanzable, et + ' → ' + obj + ': botón ' + x.s + ' visible');
      }
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
});
