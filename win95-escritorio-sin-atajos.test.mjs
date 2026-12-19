// Win95: por defecto el escritorio no tiene atajos; solo los iconos de las aplicaciones, Mi PC,
// la Papelera de reciclaje y las 3 carpetas (Descargas, Miscelánea, Misiones)
// (Carlos, 16-dic-2026 10:55, desde AdmiraNeXT05, t524u/t525u).
import test from 'node:test';
import { DEFAULT_ICON_POS, RIGHT_EDGE_ICONS } from './win95-desk-layout-lib.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

test('el escritorio de serie ya no incluye Léeme.txt como icono visible, pero Léeme sigue existiendo', () => {
  assert.doesNotMatch(html, /\['trash','Papelera de reciclaje'\],\['readme','Léeme\.txt'\]\]/);
  assert.match(html, /ICON_DEFS\.push\(\{id:'readme',label:'Léeme\.txt',ico:'readme',kind:'app',app:'readme',left:p\.left,top:p\.top,sinEscritorio:true\}\)/);
  assert.match(html, /var gone=!!\(st\.trashed\|\|HIDDEN\[d\.id\]\|\|\(d\.sinEscritorio&&!parent\)\);/);
  assert.match(html, /\{id:'readme',ico:'readme',label:'Léeme\.txt',fn:function\(\)\{ openApp\('readme'\); \}\}/);
});

test('el acceso directo de serie «Demo PortAventuraNeXT» ya no se crea y se retira si estaba en el escritorio', () => {
  assert.doesNotMatch(html, /var def=registerItem\(\{id:id,kind:'shortcut',name:name,label:name,ico:'demoPan'/);
  assert.match(html, /function ensureDemoPortAventuraShortcut\(\)\{\s*var id='lnk-demo-portaventuranext', it=FS\[id\];\s*if\(!it\|\|it\.parent\) return;/);
});

test('«Para las Leyendas.txt» pasa a Miscelánea, salvo que el usuario lo devuelva al escritorio', () => {
  assert.match(html, /function retirarLeyendasDelEscritorio\(\)\{/);
  assert.match(html, /if\(!it\|\|it\.parent\|\|it\.enEscritorio\|\|leyendasInTrash\(\)\|\|HIDDEN\[LEYENDAS_SEED_ID\]\) return;/);
  assert.match(html, /if\(d\.id===LEYENDAS_SEED_ID&&prev&&!parent\) d\.enEscritorio=true;/);
  assert.equal((html.match(/enEscritorio:!!d\.enEscritorio/g) || []).length, 2);
  assert.match(html, /retirarLeyendasDelEscritorio\(\);\s*applyDefaultDeskIfNeeded\(\);/);
});

// Comprobación en Chrome headless (si hay Chrome y playwright-core; si no, se omite).
test('Chrome: escritorio limpio en las 11 skins (Monitor y Extended), limpieza de lo guardado y atajos del usuario', async t => {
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
  const ESPERADO = ['amp', 'browser', 'callaocitylights', 'director', 'fld-descargas', 'fld-misc', 'fld-misiones', 'inbox', 'media', 'mypc', 'p2p', 'trash'];
  const escritorio = () => [...document.querySelectorAll('#desk > .icon')].filter(e => { const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden'; }).map(e => e._def.id).sort();
  const flechas = () => [...document.querySelectorAll('#desk > .icon .lnk-arr')].length;
  const abrir = async (skin, modo) => {
    const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } });
    const p = await ctx.newPage();
    if (modo === 'extended') await p.addInitScript(() => { try { localStorage.setItem('admira-win95-extended', '1'); } catch (e) {} });
    await p.goto(base + '/windows95/index.html?mode=interactive&skin=' + skin, { waitUntil: 'load' });
    await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
    await p.waitForTimeout(5000);
    return { ctx, p };
  };
  try {
    for (const modo of ['monitor', 'extended']) for (const skin of skins) {
      const { ctx, p } = await abrir(skin, modo);
      assert.deepEqual(await p.evaluate(escritorio), ESPERADO, modo + ' ' + skin);
      assert.equal(await p.evaluate(flechas), 0, modo + ' ' + skin + ': sin flechas de acceso directo');
      await ctx.close();
    }
    // escritorio guardado de antes: acceso directo de serie + Leyendas en el escritorio + acceso directo del usuario
    const { ctx, p } = await abrir('win95', 'monitor');
    await p.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('admira-win95-notepad') || '{}');
      st.items = st.items || [];
      st.items.push({ id: 'lnk-demo-portaventuranext', kind: 'shortcut', name: 'Demo PortAventuraNeXT', parent: null, ico: 'demoPan', left: 160, top: 68, mtime: 1, target: { type: 'app', app: 'demo-pan' } });
      st.items.push({ id: 'lnk7', kind: 'shortcut', name: 'Acceso directo a Winamp', parent: null, ico: 'amp', left: 240, top: 68, mtime: 1, target: { type: 'app', app: 'amp', ico: 'amp', name: 'Winamp' }, atajoEscritorio: true });
      const l = st.items.find(i => i.id === 'doc-leyendas'); if (l) { l.parent = null; delete l.enEscritorio; }
      localStorage.setItem('admira-win95-notepad', JSON.stringify(st));
    });
    await p.reload({ waitUntil: 'load' });
    await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
    await p.waitForTimeout(5000);
    assert.deepEqual(await p.evaluate(escritorio), [...ESPERADO, 'lnk7'].sort(), 'lo de serie se retira; el acceso directo del usuario se queda');
    const ley = await p.evaluate(() => JSON.parse(localStorage.getItem('admira-win95-notepad')).items.find(i => i.id === 'doc-leyendas'));
    assert.equal(ley && ley.parent, 'fld-misc', 'Leyendas guardado en el escritorio pasa a Miscelánea');
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(5000);
    assert.deepEqual(await p.evaluate(escritorio), [...ESPERADO, 'lnk7'].sort(), 'sigue igual tras otra recarga');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
});

test('El protector queda en Configuración y no vuelve al escritorio al cargar o restaurar un perfil', () => {
  const escritorio=html.slice(html.indexOf('function buildDesktop()'),html.indexOf('function brEsCampoTexto('));
  assert.match(escritorio,/function buildDesktop/);
  assert.doesNotMatch(escritorio,/\['ssaver',/);
  assert.match(escritorio,/ICON_DEFS\.push\(\{id:'ssaver',.*sinEscritorio:true\}/);
  assert.equal(Object.hasOwn(DEFAULT_ICON_POS,'ssaver'),false);
  assert.equal(Object.hasOwn(RIGHT_EDGE_ICONS,'ssaver'),false);
  assert.doesNotMatch(html,/mi-ssaver/);
  assert.doesNotMatch(html,/item\('ssaver','Lanzar salvapantallas'/);
  assert.match(html,/kind==='settings'\)\{\s*item\('ssaver','Pantalla\.\.\.',function\(\)\{ openDisplayProps\('settings'\);/);
  assert.match(html,/add\('app:ssaver',.*'Inicio › Configuración › Pantalla',function\(\)\{ openDisplayProps\('ssaver'\);/);
  assert.match(html,/data-disptab="ssaver">Protector de pantalla/);
});

test('Winamp y Netscape conservan exactamente los PNG aprobados, sin sustitución por timeout o ajuste', async () => {
  const { createHash } = await import('node:crypto');
  const locks = [
    ['amp','icons/amp.png','9c06449c15175b449086e752c62ff99ee1472173'],
    ['browser','icono_netscape.png','8756c239de38f067fc004defca00dd2ed8841b6e']
  ];
  for (const [id,path,approved] of locks) {
    const m=html.match(new RegExp("^  "+id+":'<svg[^\\n]*?href=\"data:image/png;base64,([A-Za-z0-9+/=]+)\"",'m'));
    assert.ok(m,id+' usa el PNG fijado desde el primer render');
    const png=Buffer.from(m[1],'base64');
    const gitBlob=createHash('sha1').update('blob '+png.length).update(Buffer.from([0])).update(png).digest('hex');
    assert.equal(gitBlob,approved,id+' solo cambia si Carlos lo solicita expresamente');
    assert.deepEqual(png,readFileSync(new URL('./windows95/'+path,import.meta.url)));
  }
  assert.match(html,/Object\.keys\(f\)\.filter\(function\(k\)\{ return f\[k\]&&k!=='amp'&&k!=='browser'; \}\)/);
});
