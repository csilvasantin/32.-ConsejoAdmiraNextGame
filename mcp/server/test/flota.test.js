import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { crearServidor } from '../src/index.js';
import { identidadPorClave } from '../src/yokup.js';
import { personaCanonica, esConsejero } from '../src/flota.js';
import { sillaCanonica } from '../src/sillas.js';

// FLT-2038: hablar con la flota desde el MCP. Sin red: el worker admira-telegram se
// sustituye por un fetch falso que guarda el encargo y devuelve su estado.

const AHORA = 1_800_000_000_000;
const KEYS = {
  'clave-de-morfeo-macmini-xxxxxxxxxx': { persona: 'Morfeo', machine: 'MacMini', runtime: 'Claude Code', model: 'Fable 5.1' },
  'clave-de-jobs-xxxxxxxxxxxxxxxxxxxx': { persona: 'Jobs' },
  'clave-de-lucas-xxxxxxxxxxxxxxxxxxx': { persona: 'Lucas' },
  'clave-de-disney-xxxxxxxxxxxxxxxxxx': { persona: 'Disney' },
};
const ENV = { MCP_KEYS: JSON.stringify(KEYS), ADMIRA_TELEGRAM_PANEL_KEY: 'panel', ADMIRA_TELEGRAM_URL: 'https://telegram.test', VERSION: 'v.05.09.2026.r1.00:00' };

function fetchFalso(peticiones, estado) {
  estado.encargos = {}; estado.siguiente = 2100;
  return async (url, init = {}) => {
    const u = String(url); const method = init.method || 'GET';
    let body = null; if (init.body && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch { body = init.body; } }
    peticiones.push({ url: u, method, headers: init.headers || {}, body });
    const ok = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
    if (u.endsWith('/api/presence') && method === 'GET') {
      return ok([
        { persona: 'Morfeo', machine: 'MacMini', runtime: 'Claude Code', focus: 'FLT-2038', updated: AHORA / 1000 - 30 },
        { persona: 'Smith', machine: 'MacMini', runtime: 'Claude Code', updated: AHORA / 1000 - 60 },
        { persona: 'Smith', machine: 'MacBookPro16', runtime: 'Claude Code', updated: AHORA / 1000 - 20 },
        { persona: 'NeoMBP16', machine: 'MacBook Pro 16', runtime: 'Claude Code', updated: AHORA / 1000 - 4000 },   // viejo: no sale
        { persona: 'Oráculo', machine: 'MacMini', runtime: 'Codex', updated: AHORA / 1000 - 5 },
        { persona: 'Lucas', machine: 'GrokBot', runtime: 'Grok', updated: AHORA / 1000 - 5 },                      // consejero: en su bloque
      ]);
    }
    if (u.endsWith('/api/bot-inbox') && method === 'POST') {
      if ((init.headers || {}).authorization !== 'Bearer panel') return ok({ ok: false, error: 'unauthorized' }, 401);
      const id = estado.siguiente++;
      estado.encargos[id] = { id, ts: AHORA / 1000, from_name: `status-web · ${body.from}`, target_persona: body.target_persona, target_machine: body.target_machine, task_id: `task-web-${id}`, text: body.text, status: 'pending', project_id: body.project_id || null };
      return ok({ ok: true, id, ts: AHORA / 1000, task_id: `task-web-${id}`, owner_verified: true, project_id: body.project_id || null });
    }
    const st = u.match(/\/api\/bot-inbox\/(\d+)\/status$/);
    if (st && method === 'POST') {
      const x = estado.encargos[Number(st[1])]; if (!x) return ok({ ok: false, error: 'no existe' }, 404);
      Object.assign(x, { status: body.status, note: body.respuesta || x.note }); return ok({ ok: true, item: x });
    }
    const m = u.match(/\/api\/bot-inbox\/(\d+)$/);
    if (m && method === 'GET') {
      if ((init.headers || {}).authorization !== 'Bearer panel') return ok({ ok: false, error: 'unauthorized' }, 401);
      const x = estado.encargos[Number(m[1])]; return x ? ok({ ok: true, item: x }) : ok({ ok: false, error: 'encargo no encontrado' }, 404);
    }
    return new Response('{"ok":false,"error":"ruta de prueba desconocida"}', { status: 404 });
  };
}

async function cliente(clave) {
  const peticiones = [], estado = {};
  const server = crearServidor(ENV, { fetch: fetchFalso(peticiones, estado), now: () => AHORA }, identidadPorClave(clave, ENV));
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  const client = new Client({ name: 'claude-code-de-prueba', version: '2.0' });
  await client.connect(a);
  return { client, peticiones, estado };
}
const res = (r) => JSON.parse(r.content[0].text);

test('la persona se reconoce con o sin apellido y con acento', () => {
  assert.equal(personaCanonica('Oráculo'), 'Oraculo');
  assert.equal(personaCanonica('OraculoMacMini'), 'Oraculo');
  assert.equal(personaCanonica('neo'), 'Neo');
  assert.equal(personaCanonica('Steve Jobs'), null);   // el diccionario usa el apellido
  assert.equal(personaCanonica('jobs'), 'Jobs');
  assert.equal(personaCanonica('Y'), 'Y');
  assert.equal(personaCanonica('yokup'), null);
  assert.equal(sillaCanonica('Y'), 'Y');
  assert.equal(sillaCanonica('Trinity'), null);
  assert.equal(sillaCanonica('Cypher'), null);
  assert.equal(sillaCanonica('Disney'), 'Disney');
  assert.ok(esConsejero('Wozniak') && esConsejero('Y') && !esConsejero('Morfeo'));
});

test('una clave de agente de la flota identifica persona, equipo y runtime sin declarar nada', () => {
  const id = identidadPorClave('clave-de-morfeo-macmini-xxxxxxxxxx', ENV);
  assert.deepEqual(id, { persona: 'Morfeo', machine: 'MacMini', runtime: 'Claude Code', model: 'Fable 5.1', agent: 'MorfeoMacMini', tipo: 'agente' });
  assert.equal(identidadPorClave('clave-de-jobs-xxxxxxxxxxxxxxxxxxxx', ENV).tipo, 'consejero');
  assert.equal(identidadPorClave('clave-que-no-existe', ENV), null);
});

test('agentes_vivos agrupa por persona y equipo, deja fuera los latidos viejos y lista los consejeros aparte', async () => {
  const { client } = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  const v = res(await client.callTool({ name: 'agentes_vivos', arguments: {} }));
  assert.deepEqual(v.agentes.map((a) => a.persona), ['Morfeo', 'Oraculo', 'Smith']);
  assert.deepEqual(v.agentes.find((a) => a.persona === 'Smith').maquinas.map((m) => m.maquina), ['MacMini', 'MacBookPro16']);
  assert.ok(v.sin_senal.includes('Neo') && v.sin_senal.includes('Trinity'));
  assert.equal(v.consejeros.length, 10);
  assert.deepEqual(v.consejeros.map((c) => [c.persona, c.silla, c.maquina]), [['Wozniak', 'CTO', 'MacBookAirPlata'], ['Jobs', 'CEO', 'MacBookAirAzul'], ['Lucas', 'CSO', 'MacBookAirRosa'], ['Disney', 'CCO', 'MacBookAirCrema'], ['Musk', 'CEO', 'GrokBot'], ['Huang', 'CTO', 'GrokBot'], ['Murati', 'COO', 'GrokBot'], ['Lasseter', 'CCO', 'GrokBot'], ['Ive', 'CDO', 'GrokBot'], ['Y', 'CTO', 'GrokBot']], 'silla ↔ MacBook Air, y Musk, Huang, Murati e Y sin Mac');
  assert.deepEqual(v.consejeros.find((c) => c.persona === 'Musk').deepagent, 'Merovingio');
  assert.equal(v.consejeros.find((c) => c.persona === 'Musk').deepagent_maquina, 'MacMini');
  assert.equal(v.consejeros.find((c) => c.persona === 'Huang').deepagent, 'Cypher');
  assert.equal(v.consejeros.find((c) => c.persona === 'Huang').deepagent_maquina, 'GrokBotBox');
  assert.equal(v.consejeros.find((c) => c.persona === 'Huang').deepagent_runtime, 'DeepAgents');
  assert.equal(v.consejeros.find((c) => c.persona === 'Huang').deepagent_model, 'nvidia/nemotron-3-ultra-550b-a55b');
  assert.equal(v.consejeros.find((c) => c.persona === 'Murati').deepagent, 'Trinity');
  assert.equal(v.consejeros.find((c) => c.persona === 'Murati').deepagent_maquina, 'GrokBotBox');
  assert.ok(v.sin_senal.includes('Merovingio'), 'Merovingio es agente de la flota: sin latido sale en sin_senal');
  assert.ok(v.sin_senal.includes('Cypher'), 'Cypher es agente de la flota: sin latido sale en sin_senal');
  assert.ok(!v.agentes.some((a) => a.persona === 'Lucas'));
});

test('agente_encargar a un agente elige su máquina (Oráculo: su casa, el Mac Mini, desde el 17-10-2026) y firma con la identidad de la clave', async () => {
  const { client, estado, peticiones } = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Oráculo', texto: 'Revisa el ranking rojo de yokup y di qué prueba falla.', proyecto_id: 'yokup' } }));
  assert.equal(r.ok, true); assert.equal(r.encargo, 2100); assert.equal(r.etiqueta, '#2100.01.15'); assert.equal(r.persona, 'Oraculo'); assert.equal(r.maquina, 'macmini'); assert.equal(r.de, 'MorfeoMacMini');
  const post = peticiones.find((p) => p.method === 'POST');
  assert.equal(post.headers.authorization, 'Bearer panel');
  assert.deepEqual(post.body, { text: 'Revisa el ranking rojo de yokup y di qué prueba falla.', target_persona: 'Oraculo', target_machine: 'macmini', from: 'MorfeoMacMini', project_id: 'yokup', materialize_mission: true });
  assert.equal(estado.encargos[2100].target_machine, 'macmini');
});

test('si la persona late en dos equipos y se indica uno, manda ese; sin señal, queda en cola sin equipo', async () => {
  const { client } = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  const a = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Smith', maquina: 'MacBookPro16', texto: 'Comprueba la parrilla del canal.' } }));
  assert.equal(a.maquina, 'macbookpro16'); assert.equal(a.mision_en_yokup, false, 'sin proyecto es conversación');
  const b = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Link', texto: 'Cuando despiertes, revisa el MBP14.' } }));
  assert.equal(b.maquina, null); assert.match(b.nota, /no late/);
  const t = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Trinity', texto: 'Casa MacStudio (Carlos 21-10-2026).' } }));
  assert.equal(t.maquina, 'macstudio');
});

test('Merovingio se encarga en la GrokBot box; Elon y Elon Musk llegan a la silla Musk', async () => {
  const { client, peticiones } = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  const m = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Merovingio', maquina: 'GrokBotBox', texto: 'Corre esto con Grok CLI en la caja de Musk.' } }));
  assert.equal(m.persona, 'Merovingio'); assert.equal(m.maquina, 'grokbotbox');
  const elon = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Elon Musk', texto: 'Revisa el primer principio de este encargo.' } }));
  assert.equal(elon.persona, 'Musk'); assert.equal(elon.maquina, 'grokbot');
  const alias = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'el Merovingio', maquina: 'GrokBotBox', texto: 'El artículo también te nombra.' } }));
  assert.equal(alias.persona, 'Merovingio');
  const jobs = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Jobs', maquina: 'grokbot', texto: 'el equipo de despertar no es la silla de Musk' } }));
  assert.equal(jobs.persona, 'Jobs'); assert.equal(jobs.maquina, 'grokbot');
  const cypher = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Cypher', maquina: 'GrokBotBox', texto: 'Corre esto con DeepAgents en la caja de Huang.' } }));
  assert.equal(cypher.persona, 'Cypher'); assert.equal(cypher.maquina, 'grokbotbox');
  const jensen = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Jensen Huang', texto: 'Revisa el cómputo de este encargo.' } }));
  assert.equal(jensen.persona, 'Huang'); assert.equal(jensen.maquina, 'grokbot');
  const jensenCorto = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Jensen', texto: 'El alias corto también llega a la silla.' } }));
  assert.equal(jensenCorto.persona, 'Huang'); assert.equal(jensenCorto.maquina, 'grokbot');
  const post = peticiones.filter((p) => p.method === 'POST' && String(p.url).endsWith('/api/bot-inbox'));
  assert.equal(post[0].body.target_persona, 'Merovingio'); assert.equal(post[0].body.target_machine, 'grokbotbox');
  assert.equal(post[1].body.target_persona, 'Musk'); assert.equal(post[1].body.target_machine, 'grokbot');
});

test('a un consejero va al equipo grokbot y avisa de que se le despierta por webhook', async () => {
  const { client } = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Wozniak', texto: '¿Qué opinas del MCP como bandeja única de la flota?' } }));
  assert.equal(r.maquina, 'grokbot'); assert.match(r.nota, /webhook/);
});

test('a un consejero NO principal no se le despierta el Grok Bot: va sin equipo, por su apellido, y la nota dice Nemotron (encargo 5674)', async () => {
  const { client, peticiones } = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  for (const [dicho, apellido, nombre] of [['Mira', 'Murati', 'Mira Murati'], ['Murati', 'Murati', 'Mira Murati'], ['Jony', 'Ive', 'Jony Ive'], ['Lucas', 'Lucas', 'George Lucas'], ['Walt Disney', 'Disney', 'Walt Disney']]) {
    const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: dicho, texto: '¿Qué harías tú con la red de pantallas?' } }));
    assert.equal(r.persona, apellido, dicho); assert.equal(r.consejero, nombre); assert.equal(r.grokbot, false); assert.equal(r.maquina, null);
    assert.match(r.nota, /no se despierta su Grok Bot/); assert.match(r.nota, /Nemotron 3 Ultra \(gratis\)/); assert.doesNotMatch(r.nota, /webhook/);
  }
  const post = peticiones.filter((p) => p.method === 'POST' && String(p.url).endsWith('/api/bot-inbox'));
  assert.deepEqual(post.map((p) => p.body.target_persona), ['Murati', 'Murati', 'Ive', 'Lucas', 'Disney']);
  assert.ok(post.every((p) => p.body.target_machine === '' && p.body.grokbot === undefined), 'sin equipo grokbot y sin pedir Grok Bot');
});

test('los nueve no principales están definidos, ningún principal se cuela y Carlos (el humano) no se desvía a Cypher', async () => {
  const { CONSEJEROS_NEMOTRON, consejeroNemotron } = await import('../src/flota.js');
  assert.equal(CONSEJEROS_NEMOTRON.length, 9);
  for (const n of ['Musk', 'Elon', 'Huang', 'Jensen', 'Jobs', 'Steve', 'Wozniak', 'Woz', 'Neo', 'Cypher', 'Carlos', 'Silva', 'Carlos Silva', 'Ratti', 'carlo ratti', 'Cook', 'Tim Cook', 'Porat', 'Ruth Porat', 'Shotwell', 'Gwynne', '']) assert.equal(consejeroNemotron(n), null, n);
  for (const n of ['Buffett', 'Rams', 'Schultz', 'Lasseter', 'Reynolds']) assert.ok(consejeroNemotron(n), n);
});

test('encargo_estado devuelve el estado legible y la respuesta cuando está hecho', async () => {
  const { client, estado } = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Smith', texto: 'Dime la versión de control.' } }));
  let e = res(await client.callTool({ name: 'encargo_estado', arguments: { encargo: r.encargo } }));
  assert.equal(e.estado, 'pending'); assert.match(e.lectura, /pendiente/);
  Object.assign(estado.encargos[r.encargo], { status: 'done', ack_at: AHORA / 1000 + 5, done_at: AHORA / 1000 + 40, note: 'v.05.09.2026.r19.16:05 · verificado con curl' });
  e = res(await client.callTool({ name: 'encargo_estado', arguments: { encargo: r.encargo } }));
  assert.equal(e.estado, 'done'); assert.equal(e.respuesta, 'v.05.09.2026.r19.16:05 · verificado con curl'); assert.ok(e.acuse && e.cierre);
  const nada = await client.callTool({ name: 'encargo_estado', arguments: { encargo: 999999 } });
  assert.equal(nada.isError, true);
});

test('sin identidad se puede encargar igual y se firma como MCP admira.live; una persona desconocida se rechaza', async () => {
  const { client } = await cliente('clave-que-no-existe');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Morfeo', texto: 'Publica el sello de hoy.' } }));
  assert.equal(r.de, 'MCP admira.live');
  const mal = await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Gandalf', texto: 'Nada.' } });
  assert.equal(mal.isError, true); assert.match(mal.content[0].text, /persona desconocida/);
});

test('las instrucciones del servidor distinguen agente de la flota y consejero', async () => {
  const agente = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  assert.match(agente.client.getInstructions(), /ERES UN AGENTE DE LA FLOTA: en yokup eres MorfeoMacMini/);
  const consejero = await cliente('clave-de-jobs-xxxxxxxxxxxxxxxxxxxx');
  assert.match(consejero.client.getInstructions(), /ERES MIEMBRO DE LA FLOTA: en yokup eres JobsGrokBot/);
});

test('la clave derivada de la semilla identifica a la pareja persona+equipo y abre /mcp; otra semilla no', async () => {
  const { claveFlota, identidadPorClaveAsync } = await import('../src/yokup.js');
  const { manejar } = await import('../src/index.js');
  const env = { ...ENV, MCP_FLOTA_SEED: 'semilla-de-prueba' };
  const k = await claveFlota(env, 'Trinity', 'MacBookPro14');
  assert.equal(k.length, 40);
  assert.equal(k, await claveFlota(env, 'Trinity', 'MacBookPro14'), 'determinista');
  assert.notEqual(k, await claveFlota(env, 'Trinity', 'MacBookPro16'));
  const id = await identidadPorClaveAsync(k, env);
  assert.deepEqual(id, { persona: 'Trinity', machine: 'MacBookPro14', runtime: 'Codex', model: '', agent: 'TrinityMacBookPro14', tipo: 'agente' });
  assert.equal(await identidadPorClaveAsync(k, { ...env, MCP_FLOTA_SEED: 'otra' }), null);
  assert.equal(await identidadPorClaveAsync(k, ENV), null, 'sin semilla no hay flota');
  const r = await manejar(new Request('https://mcp.test/mcp', { method: 'POST', headers: { authorization: `Bearer ${k}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'codex', version: '1' } } }) }), env, { fetch: async () => new Response('{}') });
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.match(cuerpo.result.instructions, /ERES UN AGENTE DE LA FLOTA: en yokup eres TrinityMacBookPro14/);
});

test('mandamiento 15: consumo_reportar declara el consumo en Notificaciones de Yokup con la identidad de la clave', async () => {
  const peticiones = [], estado = {};
  const fetchBase = fetchFalso(peticiones, estado);
  const fetchConYokup = async (url, init = {}) => {
    if (String(url).endsWith('/fleet/notificacion')) { peticiones.push({ url: String(url), method: init.method, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ ok: true, id: 'NOTIF-abc', nueva: true }), { status: 200, headers: { 'content-type': 'application/json' } }); }
    return fetchBase(url, init);
  };
  const server = crearServidor({ ...ENV, YOKUP_API: 'https://yokup.test' }, { fetch: fetchConYokup, now: () => AHORA }, identidadPorClave('clave-de-jobs-xxxxxxxxxxxxxxxxxxxx', ENV));
  const [a, b] = InMemoryTransport.createLinkedPair(); await server.connect(b);
  const client = new Client({ name: 'grokbot', version: '1' }); await client.connect(a);
  const r = res(await client.callTool({ name: 'consumo_reportar', arguments: { como: 'Jobs', tokens_entrada: 120000, tokens_cache: 900000, tokens_salida: 8000, modelo: 'grok-4.6', despertares: 6, duplicados: 2, causa: 'seis webhooks por el mismo encargo' } }));
  assert.equal(r.ok, true); assert.equal(r.notificacion, 'NOTIF-abc');
  const p = peticiones.find((x) => x.url.endsWith('/fleet/notificacion'));
  assert.equal(p.body.kind, 'consumo'); assert.equal(p.body.owner, 'JobsGrokBot'); assert.equal(p.body.machine, 'GrokBot');
  assert.equal(p.body.datos.total, 1028000); assert.match(p.body.titulo, /JobsGrokBot · Grok grok-4.6 · 1.0 M tokens \(88 % caché/);
  assert.match(p.body.titulo, /6 despertares \(2 dup.\) · causa: seis webhooks/);
});

test('#2456: consumo_reportar va a api.yokup.com por fetch directo, nunca por el service binding de Telegram', async () => {
  const peticiones = [], estado = {}; const fetchBase = fetchFalso(peticiones, estado);
  const directas = [];
  const fetchDirecto = async (url, init = {}) => { if (String(url).endsWith('/fleet/notificacion')) { directas.push(String(url)); return new Response('{"ok":true,"id":"NOTIF-x","nueva":true}', { status: 200, headers: { 'content-type': 'application/json' } }); } return fetchBase(url, init); };
  const TELEGRAM = { fetch: async (url) => new Response('{"ok":false,"error":"not found"}', { status: 404 }) };   // el binding solo conoce bot.yokup.com
  const server = crearServidor({ ...ENV, TELEGRAM, YOKUP_API: 'https://yokup.test' }, { fetch: fetchDirecto, now: () => AHORA }, identidadPorClave('clave-de-jobs-xxxxxxxxxxxxxxxxxxxx', ENV));
  const [a, b] = InMemoryTransport.createLinkedPair(); await server.connect(b);
  const client = new Client({ name: 'grokbot', version: '1' }); await client.connect(a);
  const r = res(await client.callTool({ name: 'consumo_reportar', arguments: { como: 'Jobs', tokens_entrada: 1000, tokens_salida: 100 } }));
  assert.equal(r.ok, true); assert.equal(directas.length, 1);
});

test('la silla del Consejo se puede nombrar por su MacBook Air: agente_encargar(MacBookAirAzul) va a Jobs, y la máquina de otra silla se rechaza', async () => {
  const { client, peticiones } = await cliente();
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'MacBookAirAzul', texto: 'Jobs, revisa el mapa del sitio.' } }));
  assert.equal(r.persona, 'Jobs'); assert.equal(r.maquina, 'grokbot'); assert.match(r.nota, /silla CEO · MacBookAirAzul/);
  const enc = peticiones.filter((p) => p.url.endsWith('/api/bot-inbox') && p.method === 'POST').pop();
  assert.equal(enc.body.target_persona, 'Jobs');
  const mal = await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Wozniak', maquina: 'MacBookAirAzul', texto: 'esto no es tuyo' } });
  assert.equal(mal.isError, true); assert.match(mal.content[0].text, /MacBookAirAzul es la silla de Jobs, no de Wozniak/);
});

test('agente_encargar a Morfeo sin máquina va a su equipo de casa, el Mac Mini', async () => {
  const { client, peticiones } = await cliente('clave-que-no-existe');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Morfeo', texto: 'Prueba de encaminado a su casa.' } }));
  assert.equal(r.maquina, 'macmini');
  const post = peticiones.find((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST');
  assert.equal(post.body.target_machine, 'macmini');
  const mm = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Morfeo', maquina: 'MacMini', texto: 'Con máquina explícita manda la máquina.' } }));
  assert.equal(mm.maquina, 'macmini');
});

test('agente_encargar a Smith sin máquina va a su equipo de casa, el MacBook Pro 16 (no el Mac Mini)', async () => {
  const { client, peticiones } = await cliente('clave-que-no-existe');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Smith', texto: 'Prueba de encaminado a su casa.' } }));
  assert.equal(r.maquina, 'macbookpro16');
  const post = peticiones.find((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST');
  assert.equal(post.body.target_machine, 'macbookpro16');
});

test('agente_encargar a Oráculo sin máquina va a su equipo de casa, el Mac Mini', async () => {
  const { client, peticiones } = await cliente('clave-que-no-existe');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Oráculo', texto: 'Prueba de encaminado a su casa.' } }));
  assert.equal(r.maquina, 'macmini');
  const post = peticiones.find((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST');
  assert.equal(post.body.target_machine, 'macmini');
});

// Carlos, 12-nov-2026: la rutina de las 00:00 de Lucas o Disney se encarga algo a sí misma para que cuente como
// misión. Antes caía en Cypher (#7552 bloqueado, #7555 anulado) y el consejero no podía cerrarlo.
test('encargo propio: Lucas se encarga algo a sí mismo, se queda en su bandeja (sin Cypher) y lo cierra como done', async () => {
  const { client, peticiones, estado } = await cliente('clave-de-lucas-xxxxxxxxxxxxxxxxxxx');
  const r = res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Lucas', texto: '3 mejoras AdmiraNeXT para hoy' } }));
  assert.equal(r.persona, 'Lucas'); assert.equal(r.encargo_propio, true); assert.equal(r.maquina, 'grokbot');
  assert.equal(r.consejero, undefined); assert.equal(r.atiende, undefined); assert.match(r.nota, /encargo propio/); assert.doesNotMatch(r.nota, /Nemotron|lo contesta Cypher/i);
  const post = peticiones.find((p) => p.method === 'POST' && String(p.url).endsWith('/api/bot-inbox'));
  assert.equal(post.body.target_persona, 'Lucas'); assert.equal(post.body.de_consejero, 'Lucas'); assert.equal(post.body.target_machine, 'grokbot');
  const d = res(await client.callTool({ name: 'encargo_responder', arguments: { numero: r.encargo, estado: 'done', nota: 'a) b) c)' } }));
  assert.equal(d.ok, true); assert.equal(estado.encargos[r.encargo].status, 'done');
});

test('encargo propio: Disney por su nombre completo; y otro consejero que encarga a Lucas sigue por Cypher', async () => {
  const dis = await cliente('clave-de-disney-xxxxxxxxxxxxxxxxxx');
  const r = res(await dis.client.callTool({ name: 'agente_encargar', arguments: { persona: 'Walt Disney', texto: '3 mejoras PortAventuraNeXT' } }));
  assert.equal(r.persona, 'Disney'); assert.equal(r.encargo_propio, true);
  const jobs = await cliente('clave-de-jobs-xxxxxxxxxxxxxxxxxxxx');
  const o = res(await jobs.client.callTool({ name: 'agente_encargar', arguments: { persona: 'Lucas', texto: 'una idea de saga' } }));
  assert.equal(o.encargo_propio, undefined); assert.equal(o.consejero, 'George Lucas'); assert.equal(o.maquina, null);
  const p = jobs.peticiones.find((x) => x.method === 'POST'); assert.equal(p.body.de_consejero, undefined);
  const yo = res(await jobs.client.callTool({ name: 'agente_encargar', arguments: { persona: 'Jobs', texto: 'parte del día' } }));
  assert.equal(yo.encargo_propio, true); assert.equal(yo.maquina, 'grokbot');
});

test('#7796: el Mac Studio es equipo de la flota: la clave de Trinity|MacStudio y Neo|MacStudio abre identidad', async () => {
  const { claveFlota, identidadPorClaveAsync } = await import('../src/yokup.js');
  const env = { ...ENV, MCP_FLOTA_SEED: 'semilla-de-prueba' };
  const kt = await claveFlota(env, 'Trinity', 'MacStudio');
  assert.deepEqual(await identidadPorClaveAsync(kt, env), { persona: 'Trinity', machine: 'MacStudio', runtime: 'Codex', model: '', agent: 'TrinityMacStudio', tipo: 'agente' });
  const kn = await claveFlota(env, 'Neo', 'MacStudio');
  assert.equal((await identidadPorClaveAsync(kn, env)).agent, 'NeoMacStudio');
});

test('encargo #8107/#8135: consejero → DeepAgent sale sellado como CLI; Morfeo → agente y consejero → consejero no', async () => {
  const { client, peticiones } = await cliente('clave-de-jobs-xxxxxxxxxxxxxxxxxxxx');
  res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Neo', maquina: 'MacStudio', texto: 'Jobs pide a Neo una prueba.' } }));
  let post = peticiones.filter((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST').pop();
  assert.match(post.body.text, /^\[entrega\] equipo=macstudio agente=neo modo=cli abrir_si_cerrada=si\nJobs pide/);
  // «de» explícito de un consejero (Jensen → Huang) también vale aunque la clave sea de otro.
  const otro = await cliente('clave-que-no-existe');
  res(await otro.client.callTool({ name: 'agente_encargar', arguments: { persona: 'Oráculo', de: 'Jensen', texto: 'Jensen pide a Oráculo una prueba.' } }));
  post = otro.peticiones.filter((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST').pop();
  assert.match(post.body.text, /\[entrega\] equipo=macmini agente=oraculo modo=cli/);
  // Un encargo que ya trae su [entrega] (p. ej. desktop) no se toca.
  res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Neo', texto: 'Con app.\n[entrega] equipo=macstudio agente=neo modo=desktop abrir_si_cerrada=si' } }));
  post = peticiones.filter((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST').pop();
  assert.equal((post.body.text.match(/\[entrega\]/g) || []).length, 1);
  // Consejero → consejero y agente → agente: sin sello.
  res(await client.callTool({ name: 'agente_encargar', arguments: { persona: 'Wozniak', texto: 'Woz, mira esto.' } }));
  post = peticiones.filter((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST').pop();
  assert.doesNotMatch(post.body.text, /\[entrega\]/);
  const morfeo = await cliente('clave-de-morfeo-macmini-xxxxxxxxxx');
  res(await morfeo.client.callTool({ name: 'agente_encargar', arguments: { persona: 'Neo', texto: 'Morfeo pide a Neo algo.' } }));
  post = morfeo.peticiones.filter((x) => x.url.endsWith('/api/bot-inbox') && x.method === 'POST').pop();
  assert.doesNotMatch(post.body.text, /\[entrega\]/);
});
