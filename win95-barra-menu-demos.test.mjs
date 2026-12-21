// Win95: botón derecho en los botones de programa de la barra de tareas (Restaurar, Minimizar, Maximizar, Cerrar)
// y nombres de la carpeta Inicio > Documentos > Demos sin «Demo » delante; «Modo Supervisión»
// (Carlos, 16-dic-2026, desde AdmiraNeXT01).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { listDemos } from './win95-demos-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('la barra de tareas tiene el menú Win95 Restaurar, Minimizar, Maximizar, Cerrar', () => {
  assert.match(html, /<div id="taskmenu" class="win cmenu"[^>]*hidden>/);
  for (const [id, txt] of [['tkm-restore', 'Restaurar'], ['tkm-min', 'Minimizar'], ['tkm-max', 'Maximizar']]) {
    assert.match(html, new RegExp('id="' + id + '" role="menuitem">' + txt + '<'));
  }
  assert.match(html, /id="tkm-close" role="menuitem"><b>Cerrar<\/b>/);
  assert.match(html, /wireDisplayProps\(\); wireTaskbarProps\(\); wireTaskMenu\(\);/);
});

test('el menú se abre con el botón derecho sobre cualquier botón de programa y desactiva lo que no aplica', () => {
  assert.match(html, /tasks\.addEventListener\('contextmenu',function\(e\)\{\s*var btn=e\.target\.closest&&e\.target\.closest\('\.task'\);/);
  assert.match(html, /dis\('tkm-restore', !\(st\.min\|\|st\.max\)\);/);
  assert.match(html, /dis\('tkm-min', st\.min\);/);
  assert.match(html, /dis\('tkm-max', st\.max\|\|!st\.w\);/);
  assert.match(html, /#taskmenu \.mi2\.dis\.hl\{background:transparent;color:#808080\}/);
});

test('las acciones usan el gestor común: maximizar/restaurar, minimizar y el botón × de cada ventana', () => {
  assert.match(html, /if\(!w\.classList\.contains\('max'\)\) winMaximize\(w\);/);
  assert.match(html, /if\(w&&w\.classList\.contains\('max'\)\) winRestore\(w\);/);
  assert.match(html, /if\(!t\.min\) minimize\(k\);/);
  assert.match(html, /var b=wmBotones\(w\)\.cerrar;\s*if\(b\)\{ try\{ b\.click\(\); \}/);
});

test('Demos: las etiquetas no empiezan por «Demo » y los id no cambian', () => {
  const esperado = {
    admiranext: 'AdmiraNeXT', portaventuranext: 'PortAventuraNeXT', 'tienda-stranger-things': 'Tienda Virtual Stranger Things',
    'xtore-segmentado': 'Zapatillas', matrix: 'Matrix', hackeo: 'Hackeo', ventiladores: 'Ventiladores', 'dooh-gracia': 'DOOH Gràcia',
    'sincro-philips07': 'Sincro Philips07', streamdeck: 'StreamDeck', callaocitylights: 'CallaoCityLights', palacioprensa4d: 'PalacioPrensa4D', 'contenido-autonomo': 'Modo Supervisión', 'portaventuranext-04': 'PortAventuraNeXT (AdmiraNeXT04)',
  };
  const lista = listDemos();
  assert.deepEqual(Object.fromEntries(lista.map(d => [d.id, d.label])), esperado);
  for (const d of lista) assert.doesNotMatch(d.label, /^Demo /);
  assert.equal(lista.find(d => d.id === 'contenido-autonomo').url, '/windows95/demo-contenido-autonomo.html');
  assert.equal(lista.find(d => d.id === 'xtore-segmentado').action, 'demo-zapatillas');
});

test('los accesos directos antiguos arrastrados desde Demos se ven con el nombre nuevo', () => {
  assert.match(html, /function atajoDemoNombreVisible\(def\)\{/);
  assert.match(html, /el\.lastChild\.textContent=atajoDemoNombreVisible\(def\);/);
});

// Comprobación en Chrome headless (si hay Chrome y playwright-core; si no, se omite).
test('Chrome: menú del botón derecho en la barra en las 11 skins, Monitor y Extended; nombres de Demos', async t => {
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
  const fallos = [];
  const estadoMenu = () => { const m = document.querySelector('#taskmenu'); const r = m.getBoundingClientRect();
    return { abierto: !m.hidden && getComputedStyle(m).display !== 'none' && r.width > 0, dentro: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
      items: [...m.querySelectorAll('.mi2')].map(i => i.textContent + (i.classList.contains('dis') ? '*' : '')) }; };
  const estadoWin = id => { const w = document.getElementById(id); return { visible: getComputedStyle(w).display !== 'none', max: w.classList.contains('max'),
    tarea: [...document.querySelectorAll('#tasks .task')].some(x => x.textContent.trim() === (id === 'brw' ? 'Netscape Navigator' : id)) }; };
  try {
    for (const modo of ['monitor', 'extended']) {
      const p = await b.newPage({ viewport: modo === 'extended' ? { width: 1920, height: 800 } : { width: 1400, height: 900 } });
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      if (modo === 'extended') await p.addInitScript(() => { try { localStorage.setItem('admira-win95-extended', '1'); } catch (e) {} });
      await p.goto(base + '/windows95/index.html?mode=interactive' + (modo === 'extended' ? '&extended=1' : ''), { waitUntil: 'load' });
      await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
      await p.waitForTimeout(4000);
      if (modo === 'extended') assert.ok(await p.evaluate(() => document.documentElement.classList.contains('crt-extended')), 'modo Extended activo');
      for (const skin of skins) {
        const tag = modo + '/' + skin;
        await p.evaluate(s => { window.XpaceOS.set(s); }, skin);
        await p.waitForTimeout(500);
        // abrir Netscape (doble clic en su icono) y esperar a que acabe «Conectar a»
        await p.evaluate(() => { document.getElementById('ic-browser').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
        await p.waitForTimeout(6500);
        const tareas = await p.evaluate(() => [...document.querySelectorAll('#tasks .task')].map(x => x.textContent.trim()));
        if (!tareas.includes('Netscape Navigator')) { fallos.push(tag + ': no se abrió Netscape ' + JSON.stringify(tareas)); continue; }
        // en NeXTSTEP la barra de tareas está oculta: el botón del programa es la baldosa del Dock (o su miniventana)
        const abrir = async () => {
          if (skin === 'nextstep') {
            const mini = p.locator('#nxMinis .nx-mini[title="Netscape Navigator"]');
            if (await mini.count()) await mini.first().click({ button: 'right' });
            else await p.locator('#nxApps .nx-tile[data-app="web"]').click({ button: 'right' });
          } else {
            await p.locator('#tasks .task', { hasText: 'Netscape Navigator' }).first().click({ button: 'right' });
          }
          await p.waitForTimeout(200); return p.evaluate(estadoMenu);
        };
        let m = await abrir();
        if (!m.abierto || !m.dentro) fallos.push(tag + ': menú no visible o fuera de pantalla ' + JSON.stringify(m));
        if (JSON.stringify(m.items) !== JSON.stringify(['Restaurar*', 'Minimizar', 'Maximizar', 'Cerrar'])) fallos.push(tag + ': entradas ' + JSON.stringify(m.items));
        await p.click('#tkm-max'); await p.waitForTimeout(400);
        let w = await p.evaluate(estadoWin, 'brw');
        if (!w.max || !w.visible) fallos.push(tag + ': Maximizar no maximiza');
        m = await abrir();
        if (JSON.stringify(m.items) !== JSON.stringify(['Restaurar', 'Minimizar', 'Maximizar*', 'Cerrar'])) fallos.push(tag + ': entradas maximizada ' + JSON.stringify(m.items));
        await p.click('#tkm-restore'); await p.waitForTimeout(400);
        w = await p.evaluate(estadoWin, 'brw');
        if (w.max || !w.visible) fallos.push(tag + ': Restaurar no restaura');
        await abrir(); await p.click('#tkm-min'); await p.waitForTimeout(400);
        w = await p.evaluate(estadoWin, 'brw');
        if (w.visible) fallos.push(tag + ': Minimizar no minimiza');
        m = await abrir();
        if (JSON.stringify(m.items) !== JSON.stringify(['Restaurar', 'Minimizar*', 'Maximizar', 'Cerrar'])) fallos.push(tag + ': entradas minimizada ' + JSON.stringify(m.items));
        await p.click('#tkm-max'); await p.waitForTimeout(400);
        w = await p.evaluate(estadoWin, 'brw');
        if (!w.max || !w.visible) fallos.push(tag + ': Maximizar desde minimizada');
        await abrir(); await p.click('#tkm-restore'); await p.waitForTimeout(400);
        w = await p.evaluate(estadoWin, 'brw');
        if (w.max || !w.visible) fallos.push(tag + ': Restaurar tras maximizar desde minimizada');
        // otra ventana: Napster
        await p.evaluate(() => { const el = document.getElementById('ic-p2p'); el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); }); await p.waitForTimeout(800);
        const nap = p.locator('#tasks .task', { hasText: 'Napster' }).first();
        if (await nap.count()) {
          if (skin === 'nextstep') await p.locator('#nxApps .nx-tile[data-app="nap"]').click({ button: 'right' });
          else await nap.click({ button: 'right' });
          await p.waitForTimeout(200);
          await p.click('#tkm-close'); await p.waitForTimeout(500);
          const nv = await p.evaluate(() => getComputedStyle(document.getElementById('nap')).display !== 'none' || [...document.querySelectorAll('#tasks .task')].some(x => /Napster/.test(x.textContent)));
          if (nv) fallos.push(tag + ': Cerrar no cierra Napster');
        } else fallos.push(tag + ': no se abrió Napster');
        await abrir(); await p.click('#tkm-close'); await p.waitForTimeout(600);
        const quedan = await p.evaluate(() => [...document.querySelectorAll('#tasks .task')].map(x => x.textContent.trim()));
        w = await p.evaluate(estadoWin, 'brw');
        if (w.visible || quedan.includes('Netscape Navigator')) fallos.push(tag + ': Cerrar no cierra Netscape ' + JSON.stringify(quedan));
        // cerrar lo que quede (p. ej. «Conectar a») con su propio menú
        for (let i = 0; i < 4; i++) {
          const resto = p.locator('#tasks .task');
          if (!(await resto.count())) break;
          // limpieza: se pulsa el botón × de cada ventana que quede
          await p.evaluate(() => { const t = document.querySelector('#tasks .task'); const lab = t.textContent.trim();
            const w = lab === 'Conectar a' ? document.getElementById('dunX') : null; if (w) w.click(); else t.click(); });
          await p.waitForTimeout(300);
          await p.evaluate(() => { document.querySelectorAll('.win, .skin').forEach(w => { if (getComputedStyle(w).display === 'none' || w.classList.contains('cmenu')) return; const x = w.querySelector('.tb [data-close], .tb .x.gap, .atb [data-close], #ampClose'); if (x) x.click(); }); });
        }
      }
      // Demos
      await p.evaluate(() => { window.XpaceOS.set('win95'); });
      await p.click('#start'); await p.waitForTimeout(300);
      await p.locator('#smenu .mi', { hasText: 'Documentos' }).first().hover(); await p.waitForTimeout(500);
      await p.locator('#sub .mi[data-carpeta="demos"]').hover(); await p.waitForTimeout(600);
      const demos = await p.evaluate(() => [...document.querySelectorAll('#sub2 .mi')].map(i => i.getAttribute('data-app') + ':' + i.lastChild.textContent));
      assert.deepEqual(demos, ['admiranext:AdmiraNeXT', 'portaventuranext:PortAventuraNeXT', 'tienda-stranger-things:Tienda Virtual Stranger Things', 'xtore-segmentado:Zapatillas', 'matrix:Matrix', 'hackeo:Hackeo', 'ventiladores:Ventiladores', 'dooh-gracia:DOOH Gràcia', 'sincro-philips07:Sincro Philips07', 'streamdeck:StreamDeck', 'callaocitylights:CallaoCityLights', 'palacioprensa4d:PalacioPrensa4D', 'contenido-autonomo:Modo Supervisión', 'portaventuranext-04:PortAventuraNeXT (AdmiraNeXT04)'], modo + ': nombres de Demos');
      assert.deepEqual(errs, [], modo + ': errores de página');
      await p.close();
    }
  } finally { await b.close(); srv.close(); }
  assert.deepEqual(fallos, []);
});
