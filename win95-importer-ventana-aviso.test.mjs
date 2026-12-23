// Prueba real de Carlos (10-dic-2026, r517): «¿por qué dice pendiente de confirmar la sesión si estoy dentro?».
// La cookie de sesión de admira.studio es SameSite=Lax: no viaja en un iframe de admira.live, así que el visor siempre pedía login
// y solo el primer Short (importado en una ventana propia) salía confirmado. Ahora la importación va por ventana y esa ventana
// (que sí tiene la sesión) avisa por postMessage con origen verificado: sesión, inicio, resultado con id de Stock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as I from './win95-importer-lib.mjs';
import { crearImporter } from './win95-importer-panel.mjs';

const A = 'LYH6KEhfGvc', B = 'aaaaaaaaaa1', C = 'bbbbbbbbbb2';
const aviso = (type, videoId, extra = {}) => ({ source: 'admira-studio-importer', v: 1, type, videoId, ...extra });

test('esAvisoImporter: solo admira.studio, forma exacta y id de YouTube de 11 caracteres', () => {
  assert.equal(I.esAvisoImporter('https://www.admira.studio', aviso('result', A, { ok: true })), true);
  assert.equal(I.esAvisoImporter('https://admira.studio', aviso('session', A)), true);
  assert.equal(I.esAvisoImporter('https://evil.example', aviso('result', A, { ok: true })), false, 'origen ajeno');
  assert.equal(I.esAvisoImporter('https://www.admira.studio.evil.example', aviso('result', A)), false);
  assert.equal(I.esAvisoImporter('https://www.admira.studio', { ...aviso('result', A), source: 'otro' }), false);
  assert.equal(I.esAvisoImporter('https://www.admira.studio', aviso('hack', A)), false);
  assert.equal(I.esAvisoImporter('https://www.admira.studio', aviso('result', 'corto')), false);
  assert.equal(I.esAvisoImporter('https://www.admira.studio', null), false);
});

test('tanda: sesión → importando (confirmado) → en Stock con id; no se queda en «pide sesión»', () => {
  let t = I.crearTanda([A, B], 1000);
  t = I.enviar(t, 1000).tanda;
  let r = I.alAvisoImporter(t, aviso('session', A, { sesion: true })); t = r.tanda;
  assert.equal(r.evento, 'sesion-ok');
  assert.equal(I.vistaEstado(t.items[A]).txt, 'importando… (confirmado por el Importer)');
  r = I.alAvisoImporter(t, aviso('result', A, { ok: true, id: '1796929772104-umbt25' })); t = r.tanda;
  assert.equal(r.evento, 'en-stock');
  assert.equal(t.actual, null);
  assert.equal(I.vistaEstado(t.items[A]).txt, '✓ en Stock · id 1796929772104-umbt25');
  // lo que luego traiga el índice no lo pisa
  assert.deepEqual(I.conStock(t, [{ id: A, stockId: 'otro' }]).nuevos, []);
  // la siguiente se puede enviar
  assert.equal(I.enviar(t, 2000).id, B);
});

test('tanda: sin sesión en la ventana → pendiente (con motivo); tras reabrirla vuelve a «enviado» y se confirma', () => {
  let t = I.enviar(I.crearTanda([A], 0), 0).tanda;
  let r = I.alAvisoImporter(t, aviso('result', A, { ok: false, reason: 'sesion' })); t = r.tanda;
  assert.equal(r.evento, 'sesion');
  assert.match(I.vistaEstado(t.items[A]).txt, /pendiente de confirmar en Stock · pide sesión en la ventana/);
  t = I.reenviar(t, 5);
  assert.equal(t.items[A].estado, 'enviado');
  t = I.alAvisoImporter(t, aviso('result', A, { ok: true, id: 'X1' })).tanda;
  assert.equal(I.resumen(t).terminada, true);
});

test('tanda: el visor sin cookie y la ventana cerrada dicen qué pasa; un fallo del Importer es final y no se inventa Stock', () => {
  let t = I.enviar(I.crearTanda([A, B], 0), 0).tanda;
  assert.match(I.vistaEstado(I.alPedirSesion(t, 'visor').items[A]).txt, /el visor no recibe tu sesión: usa la ventana/);
  assert.match(I.vistaEstado(I.alPedirSesion(t, 'cerrada').items[A]).txt, /ventana cerrada o bloqueada/);
  const r = I.alAvisoImporter(t, aviso('result', A, { ok: false, reason: 'importacion', error: 'Los nodos de importación no responden' }));
  assert.equal(r.evento, 'error');
  assert.equal(I.vistaEstado(r.tanda.items[A]).txt, 'falló en el Importer: Los nodos de importación no responden');
  assert.equal(I.resumen(r.tanda).errores, 1);
  assert.equal(r.tanda.actual, null);
  assert.equal(I.enviar(r.tanda, 9).id, B, 'sigue con el siguiente');
  // avisos de vídeos que no son de la tanda se ignoran
  assert.equal(I.alAvisoImporter(t, aviso('result', C, { ok: true, id: 'Z' })).evento, null);
});

/* ── Panel con DOM mínimo: la ventana avisa y el panel confirma sin mirar el visor ── */
function entorno() {
  const nodos = {};
  const el = (n) => nodos[n] || (nodos[n] = { style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', className: '', children: [], addEventListener() {}, querySelector() { return { style: {} }; }, appendChild() {} });
  const raiz = { style: {}, innerHTML: '', addEventListener() {}, querySelector(s) { const m = /data-im="([^"]+)"/.exec(s); return m ? el(m[1]) : { style: {} }; } };
  const abiertas = [];
  const ventana = { closed: false, location: { href: '' } };
  const msgs = [];
  const win = { open: (u, n) => { abiertas.push({ u, n }); ventana.location.href = u; return ventana; }, addEventListener: (t, f) => msgs.push(f), localStorage: { getItem: () => null }, fetch: async () => ({ status: 200, json: async () => ({ ok: true }) }) };
  const doc = { getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } };
  return { raiz, abiertas, ventana, msgs, win, doc, el };
}

test('panel: importar abre UNA ventana de admira.studio (gesto del usuario) y los avisos verificados confirman cada Short', async () => {
  const e = entorno();
  const imp = crearImporter({ crearCuaderno: () => ({ setConsejero() {} }), document: e.doc, window: e.win, root: e.raiz, now: () => 1000, fetch: e.win.fetch, releer: () => Promise.resolve() });
  await imp.abrir({ persona: 'Elon Musk', hashtag: 'emusk' });
  const st = imp.estado;
  st.candidatos = [{ id: A, titulo: 'SpaceX Starship Vuelo 15', canal: 'x', url: 'u', miniatura: 'm' }, { id: B, titulo: 'Lanzan cohete Starship', canal: 'x', url: 'u', miniatura: 'm' }];
  st.sel = new Set([A, B]);
  st.via = 'ventana'; // alternativa por ventana (la importación por defecto es en el servidor)
  const onMsg = e.msgs[0];
  assert.ok(onMsg, 'el panel escucha mensajes');
  imp.importar();
  assert.equal(e.abiertas.length, 1);
  assert.equal(e.abiertas[0].n, 'admira-importer');
  assert.match(e.abiertas[0].u, /^https:\/\/www\.admira\.studio\/stock\.html\?importSource=chrome&importUrl=.*LYH6KEhfGvc/);
  assert.equal(st.tanda.items[A].estado, 'enviado');
  // mensaje de un origen ajeno: ignorado
  onMsg({ origin: 'https://evil.example', data: aviso('result', A, { ok: true, id: 'X' }), source: e.ventana });
  assert.equal(st.tanda.items[A].estado, 'enviado');
  // la ventana de admira.studio avisa: sesión y resultado
  onMsg({ origin: 'https://www.admira.studio', data: aviso('session', A, { sesion: true }), source: e.ventana });
  assert.equal(st.tanda.items[A].estado, 'importando');
  assert.equal(st.tanda.items[A].confirmado, true);
  onMsg({ origin: 'https://www.admira.studio', data: aviso('result', A, { ok: true, id: '1796929772104-umbt25' }), source: e.ventana });
  assert.equal(st.tanda.items[A].estado, 'enstock');
  assert.equal(st.tanda.items[A].stockId, '1796929772104-umbt25');
  assert.ok(!st.log.some((x) => /pide sesión/.test(x.texto)), 'no aparece «pide sesión» si la ventana confirma');
  // el segundo se manda a la MISMA ventana (sin abrir otra, sin gesto) tras la pausa
  await new Promise((r) => setTimeout(r, 1700));
  assert.equal(e.abiertas.length, 1, 'no se abre otra ventana');
  assert.match(e.ventana.location.href, /aaaaaaaaaa1/);
  assert.equal(st.tanda.items[B].estado, 'enviado');
  clearInterval(st.poll);
});

test('panel y HTML: aviso claro en el visor, ventana por defecto y mensajes con origen verificado', () => {
  const p = readFileSync('win95-importer-panel.mjs', 'utf8');
  assert.match(p, /Abre Stock en ventana\.<\/b> El navegador bloquea la sesión de admira\.studio dentro de admira\.live/);
  assert.match(p, /via: 'servidor'/);
  assert.match(p, /IL\.esAvisoImporter\(e\.origin, e\.data\)/);
  assert.match(p, /win\.open\(url, VENTANA_IMPORTADOR\)/);
  const h = readFileSync('windows95/index.html', 'utf8');
  assert.match(h, /win95-importer-panel\.mjs\?v=20261218-contenido/);
  assert.match(h, /win95-importer-lib\.mjs\?v=20261210-columnas/);
});
