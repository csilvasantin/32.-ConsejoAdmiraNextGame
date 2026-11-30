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

test('Configuración abre AdmiraDesk debajo de Barra de tareas, con cinco teclas de panel deshabilitadas', () => {
  assert.match(html, /Barra de tareas\.\.\.[^\n]*\n\s*item\('startSettings','AdmiraDesk…',function\(\)\{ openAdmiraDesk\(\); \}\);/);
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
  assert.match(html, /#admiradeskw \.admiradesk-panel,#admiradeskw #admiradeskRefresh\{flex:none\}/);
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
