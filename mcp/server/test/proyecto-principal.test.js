import test from 'node:test';
import assert from 'node:assert/strict';
import { leerTodos, leerUno, definir, asegurarInicial, vistaProyecto, canonico, CLAVE_PROYECTO, VALOR_INICIAL, INICIAL_POR, CONSEJEROS_PROYECTO } from '../src/proyecto-principal.js';
import { manejar } from '../src/index.js';

const kvFalso = () => { const m = new Map(); return { m, get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); } }; };

test('valor inicial de Jobs y los demás vacíos, sin inventar nombres', async () => {
  const kv = kvFalso();
  const d = await leerTodos(kv, 1000);
  assert.equal(d.consejeros.Jobs.valor, VALOR_INICIAL.Jobs);
  assert.equal(d.consejeros.Jobs.actualizado_por, INICIAL_POR);
  assert.ok(kv.m.has(CLAVE_PROYECTO));
  for (const p of CONSEJEROS_PROYECTO) {
    if (p === 'Jobs') continue;
    assert.equal(d.consejeros[p].valor, '');
    assert.equal(d.consejeros[p].actualizado_en, null);
  }
  const otra = await leerTodos(kv, 2000);
  assert.equal(otra.consejeros.Jobs.actualizado_en, 1000); // no se reescribe
});

test('vistaProyecto: valor definido manda; si no, el dominio como reserva', () => {
  const jobs = { persona: 'Jobs', proyecto: 'admira.live' };
  const v = vistaProyecto(jobs, { valor: 'Lanzadera AdmiraXperience Planeta' });
  assert.equal(v.visible, 'Lanzadera AdmiraXperience Planeta');
  assert.equal(v.definido, true);
  assert.equal(v.reserva, 'admira.live');
  const woz = vistaProyecto({ persona: 'Wozniak', proyecto: 'xpaceos.com' }, { valor: '' });
  assert.equal(woz.visible, 'xpaceos.com');
  assert.equal(woz.definido, false);
  const elon = vistaProyecto({ persona: 'Musk', proyecto: '' }, null);
  assert.equal(elon.visible, '');
  assert.equal(elon.definido, false);
});

test('definir guarda histórico corto y no admite correos; vacío borra el valor', async () => {
  const kv = kvFalso();
  const a = await definir(kv, 'Wozniak', 'XpaceOS', 'Carlos · /consejeros', 10);
  assert.equal(a.valor, 'XpaceOS');
  const b = await definir(kv, 'woz', 'admira.store', 'Grok Bot · Wozniak', 20);
  assert.equal(b.valor, 'admira.store');
  assert.equal(b.historico.length, 1);
  assert.equal(b.historico[0].valor, 'XpaceOS');
  const c = await definir(kv, 'Wozniak', '', 'Carlos · /consejeros', 30);
  assert.equal(c.valor, '');
  assert.equal(c.historico.at(-1).valor, 'admira.store');
  await assert.rejects(() => definir(kv, 'Jobs', 'escribe a carlos@admira.com', 'Carlos · /consejeros', 40));
  await assert.rejects(() => definir(kv, 'Ive', 'algo', 'Carlos · /consejeros', 40));
});

test('GET /consejeros/proyecto es público; POST exige silla o panel', async () => {
  const kv = kvFalso();
  const env = { ADMIRA_LIVE_DESDE: kv, ADMIRA_TELEGRAM_PANEL_KEY: 'panel-key-de-prueba-32chars!!', MCP_KEYS: JSON.stringify({ 'clave-jobs-de-prueba-24ch!!': { persona: 'Jobs' } }) };
  const get = await manejar(new Request('https://mcp.admira.live/consejeros/proyecto'), env);
  assert.equal(get.status, 200);
  const d = await get.json();
  assert.equal(d.consejeros.Jobs.valor, VALOR_INICIAL.Jobs);
  const uno = await manejar(new Request('https://mcp.admira.live/consejeros/proyecto/Wozniak'), env);
  assert.equal((await uno.json()).valor, '');

  const no = await manejar(new Request('https://mcp.admira.live/consejeros/proyecto', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ persona: 'Jobs', proyecto: 'x' }) }), env);
  assert.equal(no.status, 401);

  const panel = await manejar(new Request('https://mcp.admira.live/consejeros/proyecto', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer panel-key-de-prueba-32chars!!' }, body: JSON.stringify({ persona: 'Lucas', proyecto: 'pixeria.com', actualizado_por: 'Carlos · /consejeros' }) }), env);
  assert.equal(panel.status, 200);
  assert.equal((await panel.json()).actualizado_por, 'Carlos · /consejeros');

  const silla = await manejar(new Request('https://mcp.admira.live/consejeros/proyecto', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer clave-jobs-de-prueba-24ch!!' }, body: JSON.stringify({ persona: 'Jobs', proyecto: 'Lanzadera AdmiraXperience Planeta' }) }), env);
  // mismo valor que el inicial → sin_cambio o el mismo
  assert.equal(silla.status, 200);

  const ajeno = await manejar(new Request('https://mcp.admira.live/consejeros/proyecto', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer clave-jobs-de-prueba-24ch!!' }, body: JSON.stringify({ persona: 'Disney', proyecto: 'no' }) }), env);
  assert.equal(ajeno.status, 403);

  const propio = await manejar(new Request('https://mcp.admira.live/consejeros/proyecto', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer clave-jobs-de-prueba-24ch!!' }, body: JSON.stringify({ persona: 'Jobs', proyecto: 'Consejo de Silicio' }) }), env);
  const cuerpo = await propio.json();
  assert.equal(propio.status, 200);
  assert.equal(cuerpo.valor, 'Consejo de Silicio');
  assert.equal(cuerpo.actualizado_por, 'Grok Bot · Jobs');
});
