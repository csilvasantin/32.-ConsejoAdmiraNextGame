import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dispositivoPuede, emitir } from './functions/_puerta.js';
import { invitadoPuede } from './functions/_invitado.js';
import { KEY_DISPOSITIVOS, sujetoDe, _olvidarDispositivos } from './functions/_dispositivos.js';
import { onRequestGet, onRequestPost } from './functions/api/win95/callao-3d.js';
import { demoById } from './win95-demos-lib.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'windows95/index.html'), 'utf8');
const SECRET = 'clave-prueba-puerta-callao-3d-0123456789abcdef';

function makeKv() {
  const m = new Map();
  return {
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { m.set(k, v); },
  };
}

test('dispositivo e invitado pueden cargar /assets/xpaceos/win95-elementos-org-lib.mjs (evita Demos en Cargando…)', () => {
  assert.equal(dispositivoPuede('/assets/xpaceos/win95-elementos-org-lib.mjs'), true);
  assert.equal(dispositivoPuede('/assets/xpaceos/xpaceos-skins.js'), true);
  assert.equal(invitadoPuede('/assets/xpaceos/win95-elementos-org-lib.mjs'), true);
  assert.equal(dispositivoPuede('/assets/xpaceos/../../secret.js'), false);
});

test('Win95ElementosOrg y Win95Demos se cargan en bloques <script type="module"> separados', () => {
  const idxOrg = html.indexOf('/assets/xpaceos/win95-elementos-org-lib.mjs');
  const idxDemos = html.indexOf('/win95-demos-lib.mjs?v=20261222-modohackeo');
  assert.ok(idxOrg > 0 && idxDemos > idxOrg, 'ambos módulos presentes en orden');
  const between = html.slice(idxOrg, idxDemos);
  assert.match(between, /<\/script>\s*<script type="module">/, 'bloques module independientes');
});

test('Callao 3D (Unreal · AdmiraNeXT01) está en Inicio › Documentos › Demos', () => {
  const d = demoById('callao-3d-unreal');
  assert.ok(d, 'entrada callao-3d-unreal en DEMOS');
  assert.equal(d.action, 'demo-callao-3d');
  assert.match(d.label, /Callao 3D.*Unreal.*AdmiraNeXT01/);
});

test('/api/win95/callao-3d: rechaza sin sesión, encola orden y confirma desde AdmiraNeXT01', async () => {
  _olvidarDispositivos();
  const kv = makeKv();
  const env = { PUERTA_FIRMA: SECRET, RECORTE_KV: kv };
  const ahora = Math.floor(Date.now() / 1000);

  // Sin cookie → 401
  const rUnauth = await onRequestGet({ request: new Request('https://www.admira.live/api/win95/callao-3d'), env, fetchImpl: async () => new Response('', { status: 401 }) });
  assert.equal(rUnauth.status, 401);

  // Persona encola lanzamiento remoto
  const tokPersona = await emitir(SECRET, 'persona', 'csilva@admira.com', ahora, ahora);
  const rLanzar = await onRequestPost({
    request: new Request('https://www.admira.live/api/win95/callao-3d', {
      method: 'POST',
      headers: { Cookie: '__Host-admira_puerta=' + tokPersona.valor, Origin: 'https://www.admira.live', 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: 'lanzar', modo: 'visita' }),
    }),
    env,
    ahora: 1_700_000_000_000,
  });
  assert.equal(rLanzar.status, 200);
  const dLanzar = await rLanzar.json();
  assert.equal(dLanzar.ok, true);
  assert.equal(dLanzar.puente.estado, 'pendiente');
  assert.equal(dLanzar.puente.modo, 'visita');
  assert.ok(dLanzar.puente.id);

  // Modo inválido → 400
  const rBad = await onRequestPost({
    request: new Request('https://www.admira.live/api/win95/callao-3d', {
      method: 'POST',
      headers: { Cookie: '__Host-admira_puerta=' + tokPersona.valor, Origin: 'https://www.admira.live', 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: 'lanzar', modo: 'cmd.exe' }),
    }),
    env,
  });
  assert.equal(rBad.status, 400);

  // Dispositivo 01 (vigente en KV) confirma resultado
  await kv.put(KEY_DISPOSITIVOS, JSON.stringify({ '01': { h: 'a'.repeat(64), gen: 1, alta: ahora } }));
  const tokDisp01 = await emitir(SECRET, 'dispositivo', sujetoDe('01', 1), ahora, ahora);

  const rRes = await onRequestPost({
    request: new Request('https://www.admira.live/api/win95/callao-3d', {
      method: 'POST',
      headers: { Cookie: '__Host-admira_puerta=' + tokDisp01.valor, Origin: 'https://www.admira.live', 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: 'resultado', id: dLanzar.puente.id, ok: true, detalle: 'CallaoCityLights.exe lanzado' }),
    }),
    env,
    ahora: 1_700_000_002_000,
  });
  assert.equal(rRes.status, 200);
  const dRes = await rRes.json();
  assert.equal(dRes.puente.estado, 'lanzado');
  assert.equal(dRes.puente.online, true);
});
