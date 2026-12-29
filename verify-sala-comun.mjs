
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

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
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
const errores = [];
p.on('pageerror', e => errores.push(String(e)));
const posts = [];
const T = (h, m) => '2026-12-29T' + h + ':' + m + ':00Z';
const sala = [
  { id: 'c:g1', tipo: 'carlos', de: 'Carlos Silva', para: 'Leyendas y Actuales', para_bando: 'ambos', texto: 'Buenos días a todos', ts: T('08','00'), hora: '29/12 09:00' },
  { id: 'r:g1', tipo: 'respuesta', de: 'Mira Murati', persona: 'murati', de_bando: 'actuales', para: 'Carlos Silva', responde_a: 'c:g1', texto: 'Buenos días, Carlos (respuesta al grupo)', ts: T('08','01'), hora: '29/12 09:01' },
  { id: 'c:p1', tipo: 'carlos', de: 'Carlos Silva', para: 'Mira Murati', para_bando: 'murati', texto: 'Mira, ¿cómo va la logística?', ts: T('08','05'), hora: '29/12 09:05' },
  { id: 'r:p1', tipo: 'respuesta', de: 'Mira Murati', persona: 'murati', de_bando: 'actuales', para: 'Carlos Silva', responde_a: 'c:p1', texto: 'Va según el calendario.', ts: T('08','06'), hora: '29/12 09:06' },
  { id: 'c:p2', tipo: 'carlos', de: 'Carlos Silva', para: 'Steve Jobs', para_bando: 'jobs', texto: 'Jobs, revisa la demo', ts: T('08','07'), hora: '29/12 09:07' },
];
const hilos = { murati: [
  { id: 'h-m1', rol: 'carlos', texto: 'Mensaje 1:1 anterior para Mira', ts: T('07','00'), hora: '08:00' },
  { id: 'h-m2', rol: 'murati', texto: 'Respuesta 1:1 de Mira', ts: T('07','01'), hora: '08:01' },
], jobs: [] };
await p.route(u => !u.href.startsWith(base) || u.pathname.startsWith('/api/'), r => {
  const req = r.request(), u = new URL(req.url());
  const json = (d, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(d) });
  if (u.pathname === '/api/chat/sala-comun') {
    if (req.method() === 'POST') { const body = JSON.parse(req.postData() || '{}'); posts.push({ url: u.pathname, body }); return json({ ok: true, tema: { id: 'c:' + body.msg_id, tipo: 'carlos', de: 'Carlos Silva', para: body.destino, para_bando: body.destino, texto: body.texto, ts: new Date().toISOString(), hora: 'ahora' }, entregados: 1, total: 1 }, 201); }
    return json({ ok: true, mensajes: sala, bandeja: 'ok' });
  }
  if (u.pathname === '/api/chat/hilo') return json({ ok: true, turnos: hilos[u.searchParams.get('persona')] || [] });
  if (u.pathname === '/api/chat/enviar') { const body = JSON.parse(req.postData() || '{}'); posts.push({ url: u.pathname, body }); return json({ ok: true, turno: { id: body.msg_id, encargo: 999 } }, 201); }
  if (u.pathname === '/api/chat/sesion') return json({ ok: true });
  if (u.pathname.startsWith('/api/')) return json({ ok: false }, 404);
  return r.abort();
});
await p.goto(base + '/windows95/index.html?mode=interactive', { waitUntil: 'load' });
await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
await p.waitForTimeout(2500);
let n = 0;
const stub = () => p.evaluate(() => {
  let k = 0;
  window.Vuelta95.icqgTest({ credencial: () => 'SESION', nuevoId: () => 'ver-' + Date.now() + '-' + (++k), nombreSesion: () => 'Carlos',
    leerHilo: (persona) => fetch('/api/chat/hilo?persona=' + persona).then(r => r.json()).then(d => ({ status: 200, ok: true, turnos: d.turnos })),
    enviarTurno: (persona, texto, msgId) => fetch('/api/chat/enviar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ persona, texto, msg_id: msgId }) }).then(r => r.json().then(d => ({ status: r.status, turno: d.turno }))) });
});
await stub();
const res = {};
async function abrirSala(p){ await p.evaluate(() => { const ic=document.querySelector('#icq'); if (ic) ic.style.display='block'; const row=document.querySelector('#clist .crow[data-id="c-sala"]'); row.dispatchEvent(new MouseEvent('dblclick',{bubbles:true})); }); await p.waitForTimeout(500); }
const opciones = () => p.evaluate(() => { const s = document.querySelector('#salaUno'); if (!s) return null; return [...s.children].map(c => c.tagName === 'OPTGROUP' ? { grupo: c.label, ops: [...c.children].map(o => o.textContent) } : c.textContent); });
const pestanas = () => p.evaluate(() => [...document.querySelectorAll('#salaTabs .stab')].map(b => ({ t: b.textContent, on: b.classList.contains('on'), nuevo: b.classList.contains('nuevo') })));
const hist = () => p.evaluate(() => document.querySelector('#icqHist').innerText);
const pulsar = (txt) => p.evaluate((t) => [...document.querySelectorAll('#icqOpts .btn')].find(b => b.textContent === t).click(), txt);
const elegir = (v) => p.evaluate((v) => { const s = document.querySelector('#salaUno'); s.value = v; s.dispatchEvent(new Event('change')); }, v);

await abrirSala(p);
await p.waitForTimeout(1200);
res.todos = await opciones();
await pulsar('Actuales'); res.actuales = await opciones();
await pulsar('Leyendas'); res.leyendas = await opciones();
await pulsar('Todos'); res.todos2 = await opciones();
res.salaAntes = (await hist()).slice(0, 400);

await pulsar('Actuales');
await elegir('murati');
await p.waitForTimeout(1200);
res.pestanasMira = await pestanas();
res.histMira = await hist();
res.aviso = await p.evaluate(() => document.querySelector('#salaPrivAviso')?.textContent);
res.estado = await p.evaluate(() => document.querySelector('#icqSt').textContent);

await p.evaluate(() => document.querySelector('#salaTabs [data-pest="sala"]').click());
await pulsar('Leyendas');
res.leyendas2 = await opciones();
await elegir('jobs');
await p.waitForTimeout(800);
res.pestanasJobs = await pestanas();
sala.push({ id: 'r:p9', tipo: 'respuesta', de: 'Mira Murati', persona: 'murati', de_bando: 'actuales', para: 'Carlos Silva', responde_a: 'c:p1', texto: 'Nueva respuesta privada de Mira', ts: new Date().toISOString(), hora: 'ahora' });
await p.waitForTimeout(8000);
res.noLeidos = await pestanas();
res.histJobs = await hist();

// enviar desde la pestaña de Jobs (sin hilo? jobs tiene hilo) → /api/chat/enviar persona jobs
await p.fill('#icqReal', 'Hola Jobs, solo para ti');
await p.click('#icqSend');
await p.waitForTimeout(800);

// cambiar a Mira y enviar
await p.evaluate(() => document.querySelector('#salaTabs [data-pest="murati"]').click());
await p.waitForTimeout(500);
res.histMira2 = await hist();
await p.waitForTimeout(21000);
await p.fill('#icqReal', 'Mira, privado');
await p.keyboard.press('Enter').catch(()=>{});
await p.evaluate(() => { const i = document.querySelector('#icqReal'); if (i.value) document.querySelector('#icqSend').click(); });
await p.waitForTimeout(800);
res.posts = posts;

// Ive: sin hilo → tema dirigido en la sala
await p.evaluate(() => document.querySelector('#salaTabs [data-pest="sala"]').click());
await pulsar('Actuales');
await elegir('ive');
await p.waitForTimeout(500);
await p.fill('#icqReal', 'Jony, solo para ti');
await p.click('#icqSend');
await p.waitForTimeout(800);
res.posts2 = posts.slice();
res.pestanasIve = await pestanas();
res.histIve = await hist();

await p.evaluate(() => document.querySelector('#salaTabs [data-pest="murati"]').click());
await p.waitForTimeout(600);
// ampliar ventana para la captura
await p.evaluate(() => { const w = document.querySelector('#icqc'); w.style.width = '620px'; w.style.height = '420px'; w.style.left = '300px'; w.style.top = '120px'; });
await p.waitForTimeout(300);
await p.screenshot({ path: raiz + 'verify-sala-comun.png' });

await p.evaluate(() => { document.querySelector('#clist .crow[data-id="c-huang"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})); });
await p.waitForTimeout(800);
res.desdeLista = await pestanas();
res.histHuang = await hist();
// cerrar Jobs
await p.evaluate(() => document.querySelector('#salaTabs [data-cerrar="jobs"]').click());
res.trasCerrarJobs = await pestanas();
// persistencia
const guardado = await p.evaluate(() => localStorage.getItem('admira-win95-icq-sala-pestanas'));
res.guardado = guardado;
await p.reload({ waitUntil: 'load' });
await p.evaluate(() => { document.documentElement.classList.remove('gate-locked'); document.getElementById('admira-gate')?.remove(); });
await p.waitForTimeout(2500);
await stub();
await abrirSala(p);
await p.waitForTimeout(1500);
res.trasRecarga = await pestanas();
res.histRecarga = await hist();
res.errores = errores;
const nombres = (l) => l.map(x => typeof x === 'string' ? x : x.grupo + ':' + x.ops.join(','));
assert.deepEqual(nombres(res.todos), ['Uno en concreto…', 'Leyendas:Steve Jobs,Steve Wozniak,Walt Disney,George Lucas', 'Actuales:Elon Musk,Jensen Huang,Mira Murati,John Lasseter,Jony Ive']);
assert.deepEqual(res.actuales, ['Uno en concreto…', 'Elon Musk', 'Jensen Huang', 'Mira Murati', 'John Lasseter', 'Jony Ive']);
assert.deepEqual(res.leyendas, ['Uno en concreto…', 'Steve Jobs', 'Steve Wozniak', 'Walt Disney', 'George Lucas']);
assert.deepEqual(res.leyendas2, res.leyendas);
assert.deepEqual(res.pestanasMira.map(x => x.t), ['Sala común', 'Mira Murati×']);
assert.ok(res.pestanasMira[1].on);
assert.ok(!res.histMira.includes('respuesta al grupo') && !res.histMira.includes('Jobs'), 'la pestaña privada no mezcla grupo ni otros consejeros');
assert.ok(res.histMira.includes('Respuesta 1:1 de Mira') && res.histMira.includes('Va según el calendario.'));
assert.deepEqual(res.pestanasJobs.map(x => x.t), ['Sala común', 'Mira Murati×', 'Steve Jobs×']);
assert.equal(res.histJobs.trim(), 'Carlos Silva → Steve Jobs: (29/12 09:07)\nJobs, revisa la demo');
assert.ok(res.noLeidos.some(x => x.t === 'Mira Murati (1)×' && x.nuevo), 'no leídos en la pestaña inactiva');
assert.deepEqual(res.posts2.map(x => [x.url, x.body.persona || x.body.destino]), [['/api/chat/enviar', 'jobs'], ['/api/chat/enviar', 'murati'], ['/api/chat/sala-comun', 'ive']]);
assert.ok(res.desdeLista.some(x => x.t === 'Jensen Huang×' && x.on), 'abrir desde la lista abre su pestaña');
assert.ok(!res.trasCerrarJobs.some(x => x.t.startsWith('Steve Jobs')), 'cerrar pestaña');
assert.deepEqual(res.trasRecarga.map(x => x.t), res.trasCerrarJobs.map(x => x.t), 'las pestañas persisten al recargar');
assert.ok(res.trasRecarga.find(x => x.t === 'Jensen Huang×').on, 'la pestaña activa persiste');
assert.deepEqual(res.errores, []);
console.log('OK sala común: filtro del desplegable y pestañas privadas verificados en Chrome');
await b.close(); srv.close();
