import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emitir, COOKIE } from './functions/_puerta.js';
import { onRequestGet, onRequestPost } from './functions/api/win95/admiradesk.js';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const api = readFileSync(new URL('./functions/api/win95/admiradesk.js', import.meta.url), 'utf8');
const url = 'https://example.test/api/win95/admiradesk';
const envioProhibido = async () => assert.fail('Se intentó contactar con un servicio externo');

async function contexto(tipo, body, cambios = {}, origen = new URL(url).origin) {
  const almacen = new Map();
  const env = {
    PUERTA_FIRMA: crypto.randomUUID(),
    RECORTE_KV: { get: (k) => almacen.get(k), put: (k, v) => almacen.set(k, v) },
    ...cambios,
  };
  const headers = { Origin: origen };
  if (tipo) {
    const { valor } = await emitir(env.PUERTA_FIRMA, tipo, 'prueba');
    headers.Cookie = COOKIE + '=' + valor;
  }
  const request = body === undefined ? new Request(url, { headers }) :
    new Request(url, { method: 'POST', headers, body: JSON.stringify(body) });
  return { request, env, fetchImpl: envioProhibido };
}

test('Configuración conserva Dispositivos AdmiraNeXT y retira el acceso antiguo a AdmiraDesk', () => {
  const settings = html.slice(html.indexOf("} else if(kind==='settings'){"), html.indexOf("} else if(kind==='find'){"));
  assert.doesNotMatch(settings, /AdmiraDesk|openAdmiraDesk/);
  assert.match(settings, /Dispositivos AdmiraNeXT….*openEnergia/);
  assert.match(settings, /Pantalla/);
  // La ventana sin enlazar y la API siguen disponibles para sus consumidores.

  const dialogo = html.slice(html.indexOf('<div id="admiradeskw"'), html.indexOf('<div id="dispw"'));
  assert.match(dialogo, /class="win dlg"/);
  assert.match(dialogo, /Arranque del PC no configurado/);
  assert.equal([...dialogo.matchAll(/disabled aria-label="Arrancar AdmiraNeXT0[1-5]"/g)].length, 5);
  const js = html.slice(html.indexOf('function openAdmiraDesk'), html.indexOf('function dispApply'));
  assert.match(js, /w\.style\.display=w\.getAttribute\('data-display'\)\|\|'flex';\s*addTask\('admiradeskw'[^\n]*\n\s*focusWin\(w\)/);
  assert.match(html, /id="admiradeskw"[^>]*data-display="flex"/);
  assert.match(js, /makeDraggable/);
  assert.match(js, /Simulacro \(DRY\) · No se envían órdenes reales/);
  assert.match(js, /\[\['resume','Encender'\],\['standby','Apagar'\]\]/);
  assert.match(js, /r\.status===401[\s\S]*?cargarGoogle\(login/);
  assert.match(js, /credentials:'same-origin'/);
  assert.match(js, /\/api\/win95\/admiradesk/);
  assert.match(html, /#admiradeskw\{[^}]*max-height:428px/);
  assert.match(html, /#admiradeskw #admiradeskPlayersWrap\{[^}]*overflow:auto/);
  assert.match(html, /id="admiradeskPlayersWrap"/);
  assert.match(html, /#admiradeskw \.admiradesk-todos,#admiradeskw \.admiradesk-panel,#admiradeskw #admiradeskRefresh\{flex:none\}/);
  assert.match(html, /id="admiradeskEncenderTodos"/);
  assert.match(html, /id="admiradeskApagarTodos"/);
  assert.match(js, /admiraDeskRequest\(\{todos:true,cmd:'resume'\}\)/);
  assert.match(js, /askBox\('Apagar todos'/);
  assert.match(js, /admiraDeskRequest\(\{todos:true,cmd:'standby'\}\)/);
  assert.doesNotMatch(js, /dry:d\.dry/);
  assert.doesNotMatch(js + api, /Mac Studio|Mac Mini|macstudio|macmini|PANEL_/i);
  assert.doesNotMatch(js + api, /\/api\/lanzadera|lanzadera\/pulsar/);
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find((m) => m[1].includes('function openAdmiraDesk'));
  assert.doesNotThrow(() => new Function(script[1]));
});

test('GET y POST exigen sesión y las sesiones de solo lectura solo pueden consultar', async () => {
  const orden = { id: 'admiranext01-a', cmd: 'standby' };
  assert.equal((await onRequestGet(await contexto())).status, 401);
  assert.equal((await onRequestPost(await contexto(null, orden))).status, 401);
  for (const tipo of ['kiosco', 'agente']) {
    const r = await onRequestGet(await contexto(tipo));
    assert.equal(r.status, 200);
    assert.equal((await r.json()).puedeMandar, false);
    assert.equal((await onRequestPost(await contexto(tipo, orden))).status, 403);
  }
  assert.equal((await onRequestPost(await contexto('persona', orden, {}, 'https://otro.example'))).status, 403);
});

test('DRY por defecto, inventario exacto y último comando simulado sin llamadas externas', async () => {
  const orden = { id: 'admiranext01-a', cmd: 'standby' };
  const post = await contexto('persona', orden);
  const get = { ...post, request: new Request(url, { headers: post.request.headers }) };
  const r = await onRequestGet(get);
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
  const d = await r.json();
  assert.equal(d.dry, true);
  assert.equal(d.puedeMandar, true);
  assert.deepEqual(d.experiencias.map(({ id, nombre }) => [id, nombre]), [
    ['admiranext01-a', 'AdmiraNeXT01'],
    ['admiranext02-a', 'AdmiraNeXT02'],
    ['admiranext03-a', 'AdmiraNeXT03'],
    ['admiranext04-a', 'AdmiraNeXT04'],
    ['admiranext05-a', 'AdmiraNeXT05'],
    ['admiranext01-b', 'Philips 01V'],
    ['admiranext05-b', 'Philips 05V'],
    ['terminator-philips', 'Philips Terminator (horizontal)'],
  ]);
  assert.ok(d.experiencias.every((e) => e.estado === 'desconocido' && e.ultimoSimulado === null));
  assert.deepEqual(await (await onRequestPost(post)).json(), { ok: true, dry: true });
  const actualizado = await (await onRequestGet(get)).json();
  assert.equal(actualizado.experiencias[0].ultimoSimulado, 'standby');
  assert.equal(actualizado.experiencias[0].estado, 'desconocido');
});

test('en vivo solo se admite el contrato de AdmiraDesk y se descarta el cuerpo remoto', async () => {
  const vivo = { LANZADERA_EN_VIVO: '1' };
  const orden = { id: 'admiranext05-b', cmd: 'resume' };
  for (const invalida of [{ ...orden, id: 'admiranext03-b' }, { ...orden, cmd: 'reboot' }]) {
    assert.equal((await onRequestPost(await contexto('persona', invalida, vivo))).status, 400);
  }
  const dry = await contexto('persona', { ...orden, dry: true }, vivo);
  assert.deepEqual(await (await onRequestPost(dry)).json(), { ok: true, dry: true });
  const c = await contexto('persona', orden, vivo);
  const llamadas = [];
  c.fetchImpl = async (destino, opciones) => {
    llamadas.push([destino, opciones.method, JSON.parse(opciones.body)]);
    return new Response('respuesta interna');
  };
  const r = await onRequestPost(c);
  assert.deepEqual(await r.json(), { ok: true, dry: false });
  assert.deepEqual(llamadas, [['https://api.admira.store/locations/cmd', 'POST', { ...orden, screen: orden.id }]]);
});

test('Encender todos y Apagar todos cubren las 8 experiencias y en vivo no tocan PCs', async () => {
  const vivo = { LANZADERA_EN_VIVO: '1' };
  assert.equal((await onRequestPost(await contexto('persona', { todos: true, cmd: 'reboot' }, vivo))).status, 400);
  const dryPost = await contexto('persona', { todos: true, cmd: 'standby' });
  const dryGet = { ...dryPost, request: new Request(url, { headers: dryPost.request.headers }) };
  const dryRes = await (await onRequestPost(dryPost)).json();
  assert.equal(dryRes.ok, true);
  assert.equal(dryRes.dry, true);
  assert.equal(dryRes.resultados.length, 8);
  assert.ok(dryRes.resultados.every((r) => r.ok));
  const actualizado = await (await onRequestGet(dryGet)).json();
  assert.ok(actualizado.experiencias.every((e) => e.ultimoSimulado === 'standby'));
  const c = await contexto('persona', { todos: true, cmd: 'resume' }, vivo);
  const llamadas = [];
  c.fetchImpl = async (destino, opciones) => {
    llamadas.push([destino, opciones.method, JSON.parse(opciones.body)]);
    return new Response('ok');
  };
  const r = await onRequestPost(c);
  const d = await r.json();
  assert.deepEqual(d.ok, true);
  assert.equal(d.dry, false);
  assert.equal(d.resultados.length, 8);
  assert.deepEqual(llamadas.map(([, , body]) => body), [
    ['admiranext01-a', 'admiranext02-a', 'admiranext03-a', 'admiranext04-a', 'admiranext05-a', 'admiranext01-b', 'admiranext05-b', 'terminator-philips'].map((id) => ({ id, screen: id, cmd: 'resume' })),
  ].flat());
  assert.ok(llamadas.every(([destino]) => destino === 'https://api.admira.store/locations/cmd'));
  const ids = llamadas.map(([, , body]) => body.id);
  assert.equal(ids.length, 8);
  assert.doesNotMatch(ids.join(' '), /macstudio|macmini|panel|pc-/i);
});

test('si alguna experiencia no confirma en un Apagar todos, el resto sigue y se informa del parcial', async () => {
  const c = await contexto('persona', { todos: true, cmd: 'standby' }, { LANZADERA_EN_VIVO: '1' });
  let i = 0;
  c.fetchImpl = async () => {
    i += 1;
    return new Response(i === 3 ? 'fail' : 'ok', { status: i === 3 ? 500 : 200 });
  };
  const r = await onRequestPost(c);
  assert.equal(r.status, 502);
  const d = await r.json();
  assert.equal(d.ok, false);
  assert.equal(d.error, 'orden_parcial');
  assert.equal(d.resultados.filter((x) => x.ok).length, 7);
  assert.equal(d.resultados[2].ok, false);
  assert.equal(d.resultados[2].id, 'admiranext03-a');
});
