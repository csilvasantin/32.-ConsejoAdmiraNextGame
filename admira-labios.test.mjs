// Labios de los consejeros en admira.live (Carlos, 17-12-2026 · pt1350u): la misma solución que PortAventuraNeXT
// (6 visemas por sílaba, mandíbula/barba, parpadeo y micro-movimiento de cabeza) en la home (Leyendas y Coetáneos),
// la Sala de voz, la ficha del consejero, la Reunión, la Escena 0 y la página de Voces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const raiz = new URL('./', import.meta.url).pathname;
const leer = f => readFileSync(raiz + f, 'utf8');
const motor = leer('assets/admira-labios.js');

// Carga el motor en un «window» mínimo para leer las tablas.
function tablas() {
  const win = { addEventListener() {}, removeEventListener() {} };
  new Function('window', 'document', motor)(win, undefined);
  return win.ADMIRA_LABIOS;
}

test('el motor calibra a mano los 12 consejeros con cara en las dos salas', () => {
  const A = tablas();
  assert.deepEqual(Object.keys(A.SCENE_FACES.leyendas).sort(), ['Carlos Silva', 'Dieter Rams', 'George Lucas', 'Steve Jobs', 'Steve Wozniak', 'Walt Disney', 'Warren Buffett']);
  assert.deepEqual(Object.keys(A.SCENE_FACES.coetaneos).sort(), ['Carlos Silva', 'Elon Musk', 'Jensen Huang', 'John Lasseter', 'Jony Ive', 'Mira Murati', 'Ryan Reynolds']);
  for (const [gen, caras] of Object.entries(A.SCENE_FACES)) {
    const sc = A.SCENES[gen];
    for (const [p, F] of Object.entries(caras)) {
      const [mx, my] = F.m;
      assert.ok(mx > 0 && mx < sc.w && my > 0 && my < sc.h, p + ': boca dentro de la sala');
      assert.ok(F.chin > my + 8 && F.chin < my + 40, p + ': mentón bajo la boca');
      assert.ok(F.hw >= 8 && F.hw <= 22 && F.jw > F.hw && F.drop > 3 && F.drop < 8, p + ': medidas de boca y mandíbula');
      assert.ok(F.eyes.length >= 1 && F.eyes.every(([x, y, rx, ry]) => y < my - 15 && y > my - 50 && Math.abs(x - mx) < 30 && rx > 2 && ry > 1), p + ': ojos encima de la boca');
      // el recorte de consejo-vacio de cada consejero contiene su cara entera
      const c = A.CUTOUTS[p];
      assert.ok(c && (c.gen === gen || (p === 'Carlos Silva' && gen === 'coetaneos')) && existsSync(raiz + 'assets/consejo-vacio/' + c.file + '.webp'), p + ': recorte');
      if (!(p === 'Carlos Silva' && gen === 'coetaneos')) assert.ok(mx - F.jw > c.x && mx + F.jw < c.x + c.w && F.eyes[0][1] > c.y && F.chin < c.y + c.h, p + ': cara dentro del recorte');
      // el cuadrado de trabajo (256 px) deja la boca en la mitad inferior y no se sale de la sala
      const t = A.specFor(gen, p);
      assert.ok(t.crop[0] >= 0 && t.crop[1] >= 0 && t.crop[0] + t.crop[2] <= sc.w && t.crop[1] + t.crop[2] <= sc.h, p + ': recorte de trabajo dentro de la sala');
      assert.ok(t.F.m[1] > 110 && t.F.m[1] < 230 && t.F.hw > 14 && t.F.hw < 40, p + ': escala de retrato');
    }
  }
  assert.equal(A.persona('Jobs'), 'Steve Jobs'); assert.equal(A.persona('musk'), 'Elon Musk'); assert.equal(A.persona('Ive'), 'Jony Ive');
  assert.equal(A.CEL_FPS, 12, 'animación clásica on twos a 12 fps');
  for (const [, caras] of Object.entries(A.SCENE_FACES)) {
    for (const p of Object.keys(caras)) {
      assert.ok(A.CELS[p] && existsSync(raiz + 'assets/labios-cels/' + A.CELS[p][0] + '.webp'), p + ': tira WebP de 6 celdas');
    }
  }
  assert.equal(A.persona('Howard Schultz'), '');
  assert.deepEqual(A.sourceOf('/assets/consejo-vacio/coetaneos-mira-murati.webp', 'x'), { gen: 'coetaneos', persona: 'Mira Murati', ox: 384, oy: 266, w: 167, h: 211 });
  assert.equal(A.sourceOf('/assets/council-leyendas-sin-carlos.jpg?v=1', 'Steve Jobs').gen, 'leyendas');
  assert.equal(A.sourceOf('/assets/council-coetaneos.jpg', 'Steve Jobs'), null, 'Jobs no está en Coetáneos');
});

test('mismo motor que PortAventuraNeXT: 6 visemas, sílabas ES/EN, mandíbula, parpadeo, cabeza y reduced-motion', () => {
  const A = tablas();
  for (const v of ['rest', 'MBP', 'FV', 'S', 'E', 'I', 'A', 'O', 'U']) assert.ok(A.VIS[v], v);
  const es = A.timeline('Hola, mamá. Fíjate', 'es').map(e => e.v);
  assert.ok(es.includes('MBP') && es.includes('FV') && es.includes('A') && es.includes('O'));
  assert.equal(es.at(-1), 'rest');
  assert.ok(A.timeline('the future', 'en').some(e => e.v === 'FV'));
  assert.ok(A.timeline('hola', 'es', 1, false).at(-1).v !== 'rest', 'sin cola de reposo para palabras del bocadillo');
  assert.match(motor, /prefers-reduced-motion: reduce/);
  assert.match(motor, /bajada máxima|bajan con la apertura/);
  assert.match(motor, /parpadeo natural/);
  assert.match(motor, /micro-movimiento de cabeza|balanceo/);
});

test('la home, la Sala de voz, la ficha, la Reunión, la Escena 0 y Voces cargan el motor', () => {
  const inc = /assets\/admira-labios\.js\?v=20261217-cartoon/;
  const home = leer('index.html');
  assert.ok(home.indexOf('assets/admira-labios.js') > 0 && home.indexOf('assets/admira-labios.js') < home.indexOf('council-speech.js?v='), 'antes de council-speech');
  for (const f of ['sala-voz/index.html', 'consejero.html', 'reunion.html', 'escena0/index.html', 'voces/index.html']) assert.match(leer(f), inc, f);
  assert.match(leer('council-speech.js'), /createVisemeRenderer\(options\) \|\| createMouthRenderer\(options\)/);
  assert.match(leer('council-speech.js'), /mouth\.draw\(persona, level, \{ text: target, index: cursor - 1, pace \}\)/);
  assert.match(leer('sala-voz/sala-voz.js'), /labiosHabla\("retrato"/);
  assert.match(leer('sala-voz/sala-voz.js'), /labiosHabla\("espera-foto"/);
  assert.match(leer('consejero.html'), /setupLabios\(c\);/);
  assert.match(leer('reunion.html'), /labiosTurno\(c, avEl\);/);
  assert.match(leer('escena0/escena0.js'), /labiosTexto\(persona, texto, msLectura\(texto\)/);
  assert.match(leer('council-grokbot.css'), /body\.mouths-off \.admira-labios\{display:none!important\}/);
  // consejeros-voces.js avisa a las caras de cada locución (audio del servidor o speechSynthesis)
  const v = leer('consejeros-voces.js');
  assert.match(v, /labios\("habla", quien, \{ texto: texto, duracionMs:/);
  assert.match(v, /labios\("palabra", quien/);
  assert.match(v, /labios\("calla", lq\)/);
});

// Chrome headless: calibración (el reposo es idéntico al arte y el cambio cae en la boca), animación y vuelta a reposo,
// la home con CouncilSpeech y el bus de voz.
test('Chrome: los 12 consejeros hablan en su sala, vuelven a reposo y la boca cae donde está la boca', async t => {
  const { createServer } = await import('node:http');
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
  let chromium = null;
  for (const m of ['playwright-core', '/workspace/sd-flota-pw/node_modules/playwright-core/index.mjs']) {
    try { ({ chromium } = await import(m)); break; } catch (e) {}
  }
  if (!chrome || !chromium) { t.skip('sin Chrome o playwright-core'); return; }
  const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
  const SALA = '<!doctype html><html lang="es"><meta charset="utf-8"><body style="margin:0">' +
    '<div class="council-image" style="position:relative;width:1360px"><img id="council-img" style="width:100%;display:block"></div>' +
    '<script src="/assets/admira-labios.js"></' + 'script><script src="/council-speech.js"></' + 'script></body></html>';
  const srv = createServer((req, res) => {
    let f = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (f === '/__labios__') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(SALA); return; }
    try { const b = readFileSync(raiz + f.slice(1)); res.writeHead(200, { 'content-type': tipos[(f.match(/\.[a-z]+$/) || [''])[0]] || 'application/octet-stream' }); res.end(b); }
    catch (e) { res.writeHead(404); res.end(''); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox'] });
  try {
    const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + '/__labios__');
    const r = await p.evaluate(async () => {
      const A = window.ADMIRA_LABIOS, sleep = ms => new Promise(r => setTimeout(r, ms));
      const img = document.getElementById('council-img'), out = {};
      for (const gen of ['leyendas', 'coetaneos']) {
        img.src = '/assets/council-' + gen + '.jpg'; await img.decode();
        for (const persona of Object.keys(A.SCENE_FACES[gen])) {
          const a = A.attach(img, persona, { container: img.parentElement, bus: false });
          const res = { vis: new Set(), maxOpen: 0 };
          a.talk('Hola, me parece fantástico que lo probemos juntos', { duration: 1600, lang: 'es' });
          for (let i = 0; i < 40 && !a.labios.ready(); i++) await sleep(25);
          res.ready = a.labios.ready(); res.shown = a.canvas.style.display === 'block';
          // el lienzo cubre la cara: la boca calibrada cae dentro del lienzo
          const cr = a.canvas.getBoundingClientRect(), ir = img.getBoundingClientRect(), F = A.SCENE_FACES[gen][persona];
          const k = ir.width / A.SCENES[gen].w, mx = ir.left + F.m[0] * k, my = ir.top + F.m[1] * k;
          res.cubre = mx > cr.left + cr.width * .2 && mx < cr.right - cr.width * .2 && my > cr.top + cr.height * .4 && my < cr.bottom - cr.height * .05;
          const t0 = performance.now();
          while (performance.now() - t0 < 1700) { const s = a.labios.state(); res.vis.add(s.vis); res.maxOpen = Math.max(res.maxOpen, s.open); await sleep(16); }
          for (let i = 0; i < 60 && a.canvas.style.display === 'block'; i++) await sleep(50);
          const s = a.labios.state(); res.rest = !s.talking && s.open < .02; res.hidden = a.canvas.style.display === 'none';
          // calibración: en reposo el lienzo reproduce el arte (sin costura) y la «A» solo cambia píxeles junto a la boca
          const L = a.labios, c = a.canvas;
          L.pose('rest');
          const base0 = document.createElement('canvas'); base0.width = base0.height = 512;
          const bx = base0.getContext('2d', { willReadFrequently: true }); const t = A.specFor(gen, persona);
          bx.drawImage(img, t.crop[0], t.crop[1], t.crop[2], t.crop[2], 0, 0, 512, 512);
          const art = bx.getImageData(0, 0, 512, 512).data, rest = c.getContext('2d').getImageData(0, 0, 512, 512).data;
          let d = 0, n = 0; for (let i = 0; i < art.length; i += 4) { if (rest[i + 3] < 250) continue; d += Math.abs(art[i] - rest[i]) + Math.abs(art[i + 1] - rest[i + 1]) + Math.abs(art[i + 2] - rest[i + 2]); n++; }
          res.restDiff = d / Math.max(1, n) / 3;
          L.pose('A'); const open = c.getContext('2d').getImageData(0, 0, 512, 512).data;
          let sx = 0, sy = 0, w = 0; for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4; const dd = Math.abs(open[i] - rest[i]) + Math.abs(open[i + 1] - rest[i + 1]) + Math.abs(open[i + 2] - rest[i + 2]); if (dd > 60) { sx += x; sy += y; w++; } }
          res.cambioX = sx / w / 2 - t.F.m[0]; res.cambioY = sy / w / 2 - t.F.m[1]; res.cambio = w;
          L.pose('rest', { blink: 1 }); const bl = c.getContext('2d').getImageData(0, 0, 512, 512).data;
          let ew = 0, ey = 0; for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4; if (Math.abs(bl[i] - rest[i]) + Math.abs(bl[i + 1] - rest[i + 1]) + Math.abs(bl[i + 2] - rest[i + 2]) > 40) { ey += y; ew++; } }
          res.parpadeoY = ew ? ey / ew / 2 - Math.min(...t.F.eyes.map(e => e[1])) : 999;
          res.vis = [...res.vis]; out[persona] = res; a.destroy();
        }
      }
      // home: CouncilSpeech con texto (sin audio) y luego el bus de voz
      img.src = '/assets/council-leyendas.jpg'; await img.decode();
      const sp = CouncilSpeech.create({ scene: img.parentElement, image: img, reducedMotion: false });
      sp.select('Walt Disney'); const tok = sp.begin({ persona: 'Walt Disney' }); sp.update(tok, 'Hola Carlos, la magia está en los detalles.', { final: true });
      let homeMax = 0, homeVis = new Set(), homeShown = false; const t1 = performance.now();
      while (performance.now() - t1 < 1500) { const cv = document.querySelector('canvas.admira-labios[data-persona="Walt Disney"]'); if (cv && cv.style.display === 'block') homeShown = true; await sleep(16); }
      const home = { shown: homeShown, snapshot: sp.snapshot().state };
      window.dispatchEvent(new CustomEvent('admira:labios', { detail: { accion: 'habla', persona: 'Steve Jobs', texto: 'Uno más. Una cosa más.', duracionMs: 1500, lang: 'es' } }));
      await sleep(400); const cvJ = document.querySelector('canvas.admira-labios[data-persona="Steve Jobs"]');
      home.bus = !!cvJ && cvJ.style.display === 'block';
      window.dispatchEvent(new CustomEvent('admira:labios', { detail: { accion: 'calla', persona: 'Steve Jobs' } }));
      await sleep(2600); home.busRest = cvJ && cvJ.style.display === 'none';
      return { out, home };
    });
    for (const [persona, x] of Object.entries(r.out)) {
      assert.ok(x.ready && x.shown && x.cubre, persona + ': cargado y encima de su cara ' + JSON.stringify(x));
      assert.ok(x.maxOpen > .3, persona + ': abre la boca al hablar ' + x.maxOpen);
      assert.ok(x.vis.filter(v => v !== 'rest').length >= 4, persona + ': varios visemas ' + x.vis);
      assert.ok(x.rest && x.hidden, persona + ': vuelve a reposo y se retira');
      assert.ok(x.restDiff < 6, persona + ': reposo idéntico al arte (diff ' + x.restDiff.toFixed(2) + ')');
      assert.ok(x.cambio > 200 && Math.abs(x.cambioX) < 12 && x.cambioY > -4 && x.cambioY < 30, persona + ': la «A» cambia la boca, no otra zona ' + JSON.stringify([x.cambio, x.cambioX, x.cambioY]));
      assert.ok(Math.abs(x.parpadeoY) < 8, persona + ': el parpadeo cae en los ojos ' + x.parpadeoY);
    }
    assert.ok(r.home.shown, 'home: Disney articula el bocadillo');
    assert.ok(r.home.bus && r.home.busRest, 'home: la voz (bus) mueve a Jobs y lo devuelve a reposo');
    // reduced-motion: sin movimiento en la home
    const q = await b.newPage(); await q.emulateMedia({ reducedMotion: 'reduce' }); await q.goto(base + '/__labios__');
    const quieto = await q.evaluate(async () => {
      const img = document.getElementById('council-img'); img.src = '/assets/council-leyendas.jpg'; await img.decode();
      const sp = CouncilSpeech.create({ scene: img.parentElement, image: img }); sp.select('Steve Jobs');
      const tok = sp.begin({ persona: 'Steve Jobs' }); sp.update(tok, 'Hola a todos.', { final: true });
      await new Promise(r => setTimeout(r, 600));
      return [...document.querySelectorAll('canvas.admira-labios')].every(c => c.style.display !== 'block');
    });
    assert.ok(quieto, 'prefers-reduced-motion: sin labios animados');
    assert.deepEqual(errs, []);
  } finally { await b.close(); srv.close(); }
});
