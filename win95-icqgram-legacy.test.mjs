import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { onRequest as middleware } from './functions/_middleware.js';
import { onRequest as config } from './functions/icqgram-legacy/config.js';
import { emitir, COOKIE } from './functions/_puerta.js';
import { esRutaSuperprotegida } from './functions/_zona-superprotegida.js';
import * as L from './win95-icqgram-legacy-lib.mjs';

const O = 'https://www.admira.live';
const SECRETO = 'secreto-de-prueba-icqgram-legacy-0123456789';
const ENV = { PUERTA_FIRMA: SECRETO, TELEGRAM_API_ID: '12345', TELEGRAM_API_HASH: 'ab'.repeat(16) };
const cookie = async (t, s) => COOKIE + '=' + (await emitir(SECRETO, t, s)).valor;
const req = (c, extra = {}, method = 'POST') => new Request(O + L.RUTA_CONFIG, { method, headers: { Origin: O, 'X-ICQGram-Legacy': '1', ...(c ? { Cookie: c } : {}), ...extra } });
const cadena = (request, env = ENV) => middleware({ request, env, next: () => config({ request, env }) });
const privada = (r) => { assert.match(r.headers.get('cache-control'), /no-store/); assert.match(r.headers.get('x-robots-tag'), /noindex/); };
const almacen = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('Legacy es Zona Superprotegida y falla cerrado', async () => {
  assert.ok(esRutaSuperprotegida(L.RUTA_CONFIG));
  assert.ok(esRutaSuperprotegida('/icqgram-legacy/telegram-mtproto.mjs'));
  for (const f of [(r, e) => cadena(r, e), (request, env) => config({ request, env })]) {
    let r = await f(req(null, { Referer: O + '/windows95/', Authorization: 'Bearer ' + 'x'.repeat(40) }), ENV);
    assert.equal(r.status, 401); privada(r);
    r = await f(req(COOKIE + '=abc.' + 'a'.repeat(43)), ENV);
    assert.equal(r.status, 401);
    for (const t of ['kiosco', 'dispositivo', 'invitado', 'agente']) {
      r = await f(req(await cookie(t, 'alguien@example.com')), ENV);
      assert.ok([401, 403].includes(r.status), t + ' ' + r.status); privada(r);
      assert.ok(!(await r.text()).includes(ENV.TELEGRAM_API_HASH));
    }
    r = await f(req(await cookie('persona', 'a@example.com')), {});
    assert.equal(r.status, 503);
  }
});

test('solo POST desde el propio sitio', async () => {
  const c = await cookie('persona', 'a@example.com');
  assert.equal((await cadena(req(c, {}, 'GET'))).status, 405);
  assert.equal((await cadena(req(c, { Origin: 'https://evil.example' }))).status, 403);
  assert.equal((await cadena(req(c, { 'Sec-Fetch-Site': 'same-site' }))).status, 403);
  assert.equal((await cadena(req(c, { 'X-ICQGram-Legacy': '' }))).status, 403);
  assert.equal((await cadena(req(await cookie('persona', 'a'.repeat(80) + '@example.com')))).status, 403);
});

test('sin credenciales lo dice y no entrega clave', async () => {
  const r = await cadena(req(await cookie('persona', 'a@example.com')), { PUERTA_FIRMA: SECRETO, TELEGRAM_API_HASH: 'mal' });
  privada(r);
  const d = await r.json();
  assert.equal(d.configurado, false);
  assert.deepEqual(d.faltan, ['TELEGRAM_API_ID', 'TELEGRAM_API_HASH']);
  assert.equal(d.clave, undefined); assert.equal(d.apiHash, undefined);
});

test('cada usuario tiene su clave y no puede abrir la sesión de otro', async () => {
  const pide = async (e) => (await cadena(req(await cookie('persona', e)))).json();
  const a = await pide('a@example.com'), a2 = await pide('A@example.com'), b = await pide('b@example.com');
  assert.equal(a.apiId, 12345); assert.deepEqual(a, a2);
  assert.notEqual(a.clave, b.clave); assert.notEqual(a.usuario, b.usuario);
  const st = almacen();
  const va = await L.crearBoveda({ ...a, almacen: st }), vb = await L.crearBoveda({ ...b, almacen: st });
  await va.guardar('sesion-secreta-de-a');
  assert.ok(![...st.m.values()].join().includes('sesion-secreta'));
  assert.equal(await va.leer(), 'sesion-secreta-de-a');
  assert.equal(vb.hay(), false);
  st.setItem(L.PREFIJO + b.usuario, st.getItem(L.PREFIJO + a.usuario));
  assert.equal(await vb.leer(), null);
  va.borrar(); assert.equal(va.hay(), false);
  va.olvidar(); await assert.rejects(va.guardar('x'));
});

test('pedirConfig distingue denegado y fallo', async () => {
  assert.equal((await L.pedirConfig(async () => new Response('no', { status: 403 }))).denegado, true);
  assert.deepEqual(await L.pedirConfig(async () => new Response('x', { status: 500 })), { ok: false, status: 500 });
  assert.equal((await L.pedirConfig(async () => new Response('<html>', { status: 200 }))).ok, false);
});

test('utilidades', () => {
  assert.equal(L.normalizarTelefono('+34 600-00 00 00'), '+34600000000');
  assert.equal(L.normalizarTelefono('0034600000000'), '+34600000000');
  assert.equal(L.normalizarTelefono('600000000'), '');
  assert.match(L.textoError({ codigo: 'FLOOD_WAIT_%d', segundos: 30 }), /30 s/);
  assert.ok(L.sesionCaducada({ codigo: 'AUTH_KEY_UNREGISTERED', http: 401 }));
  assert.ok(!L.sesionCaducada({ codigo: 'SESSION_PASSWORD_NEEDED', http: 401 }));
  assert.equal(L.cuerpo({ adjunto: 'Foto', texto: 'hola' }), '[Foto] hola');
  assert.deepEqual(L.fusionar([{ id: 2 }, { id: 1 }], [{ id: 2 }]).map((m) => m.id), [1, 2]);
  assert.equal(L.filtrar([{ nombre: 'José' }], 'jose').length, 1);
  assert.equal(L.totalNoLeidos([{ noLeidos: 2 }, { noLeidos: 3 }]), 5);
});

test('la interfaz no vuelca HTML, no registra y está aislada de los consejeros', () => {
  const leer = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
  const ui = leer('./win95-icqgram-legacy-ui.mjs'), todo = ui + leer('./win95-icqgram-legacy-lib.mjs') + leer('./src/icqgram-legacy/adaptador.mjs') + leer('./functions/icqgram-legacy/config.js');
  assert.doesNotMatch(todo, /innerHTML|outerHTML|insertAdjacentHTML|console\.|\/api\/chat|sendReal/);
  assert.match(ui, /e\.isTrusted\) enviar/);
  assert.match(leer('./windows95/index.html'), /src="\/win95-icqgram-legacy-ui\.mjs/);
  assert.ok(fs.existsSync(new URL('./icqgram-legacy/telegram-mtproto.mjs', import.meta.url)));
});
