import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { crearServidor } from '../src/index.js';
import { identidadAgente } from '../src/yokup.js';
import { puedeAdjuntarEvidencia, textoDirigidoA, encargoEnLatido, encargoEnPresencia } from '../src/flota.js';

const AHORA = 1_796_474_400; // 5-dic-2026 ~13:40 Madrid
const TEXTO_8145 = `[consejo-tg] AdmiraNeXT Web → Walt Disney · CCO · leyendas
Levantar en 3D el plano de PortAventura Park. Ejecuta Trinity en Mac Studio, revisa Walt.`;

const DISNEY = { persona: 'Disney', machine: 'GrokBot', runtime: 'Grok', model: '', agent: 'DisneyGrokBot', tipo: 'consejero' };
const encargo8145 = { encargo: 8145, persona: 'Cypher', maquina: 'grokbotbox', texto: TEXTO_8145 };

test('texto dirigido: flecha a Walt Disney o «revisa Walt»; una mención no basta', () => {
  assert.equal(textoDirigidoA(TEXTO_8145, 'Disney'), true);
  assert.equal(textoDirigidoA('revisa Walt antes de publicar', 'Disney'), true);
  assert.equal(textoDirigidoA('→ Musk · CEO · coetáneos', 'Musk'), true);
  assert.equal(textoDirigidoA('el estilo de Walt Disney World no se usa', 'Disney'), false);
  assert.equal(textoDirigidoA(TEXTO_8145, 'Jobs'), false);
  assert.equal(textoDirigidoA('', 'Disney'), false);
});

test('puedeAdjuntarEvidencia: destinatario+máquina, latido vigente, presencia vigente o texto dirigido; si no, no', () => {
  const dest = { persona: 'Oraculo', maquina: 'macmini', encargo: 5848, texto: 'haz esto' };
  const ora = identidadAgente('Oraculo', 'MacMini');
  assert.equal(puedeAdjuntarEvidencia({ identidad: ora, encargo: dest, ahoraS: AHORA }).ok, true);
  assert.equal(puedeAdjuntarEvidencia({ identidad: ora, encargo: dest, ahoraS: AHORA }).via, 'destinatario');
  assert.equal(puedeAdjuntarEvidencia({ identidad: ora, encargo: { ...dest, persona: 'Trinity' }, ahoraS: AHORA }).ok, false);
  assert.equal(puedeAdjuntarEvidencia({ identidad: ora, encargo: { ...dest, maquina: 'MacBookPro16' }, ahoraS: AHORA }).ok, false);

  const latido = { modo: 'trabajando', encargo: 8145, hasta: AHORA + 3600, caducado: false };
  const r = puedeAdjuntarEvidencia({ identidad: DISNEY, encargo: { ...encargo8145, texto: 'sin flecha ni nombre' }, latido, presencia: [], ahoraS: AHORA });
  assert.equal(r.ok, true); assert.equal(r.via, 'latido'); assert.equal(r.adjuntado_por, 'DisneyGrokBot');
  assert.equal(puedeAdjuntarEvidencia({ identidad: DISNEY, encargo: encargo8145, latido: { ...latido, caducado: true, modo: 'reposo', hasta: AHORA - 1 }, presencia: [], ahoraS: AHORA }).via, 'texto');
  assert.equal(puedeAdjuntarEvidencia({ identidad: DISNEY, encargo: { ...encargo8145, texto: 'sin destinario' }, latido: { ...latido, caducado: true, modo: 'reposo' }, presencia: [], ahoraS: AHORA }).ok, false);
  const pres = [{ persona: 'Disney', encargo: 8145, updated: AHORA - 60 }];
  assert.equal(puedeAdjuntarEvidencia({ identidad: DISNEY, encargo: { ...encargo8145, texto: 'nada' }, latido: null, presencia: pres, ahoraS: AHORA }).via, 'presencia');
  assert.equal(puedeAdjuntarEvidencia({ identidad: DISNEY, encargo: { ...encargo8145, texto: 'nada' }, latido: null, presencia: [{ persona: 'Disney', encargo: 8145, updated: AHORA - 3600 }], ahoraS: AHORA }).ok, false);
  assert.equal(encargoEnLatido(latido, 8145, AHORA), true);
  assert.equal(encargoEnLatido({ ...latido, hasta: AHORA - 1 }, 8145, AHORA), false);
  assert.equal(encargoEnPresencia(pres[0], 'Disney', 8145, AHORA), true);
});

const image = 'iVBORw0KGgoAAAAA';
function kv(consejeros) {
  return { get: async (_k, type) => (type === 'json' ? { consejeros } : JSON.stringify({ consejeros })), put: async () => {} };
}
async function fixture({ identidad, row, latidos, presence, now } = {}) {
  const calls = [];
  const item = { id: 8145, ts: AHORA - 8000, status: 'in_progress', target_persona: 'Cypher', target_machine: 'grokbotbox', task_id: 'task-web-1796469169-99p5', project_id: 'admiranext', note: '', text: TEXTO_8145, evidencias: [], ...row };
  const env = { ADMIRA_TELEGRAM_PANEL_KEY: 'panel', COUNCIL_MACHINE_TOKEN: 'machine', COUNCIL_BASE: 'https://council.test', YOKUP_API: 'https://api.yokup.com', ADMIRA_TELEGRAM_URL: 'https://bot.yokup.com', ADMIRA_LIVE_DESDE: kv(latidos || {}) };
  const fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ path, body, init });
    const ok = (x) => Response.json(x);
    if (path === '/api/bot-inbox/8145') return ok({ item });
    if (path === '/fleet/media') return ok({ url: 'https://api.yokup.com/media/fleet/mapa3d.png' });
    if (path === '/api/presence') return ok({ ok: true, presence: presence || [] });
    if (path === '/api/bot-inbox/8145/evidence') {
      assert.equal(init.headers.authorization, 'Bearer panel');
      item.evidencias.push({ id: 'evidence-walt', ...body });
      return ok({ ok: true, encargo: item.id, task_id: item.task_id, evidencia: item.evidencias.at(-1) });
    }
    throw new Error(`Unexpected request ${path}`);
  };
  const server = crearServidor(env, { fetch, now: () => (now || AHORA) * 1000 }, identidad || DISNEY);
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  const client = new Client({ name: 'evidencia-consejero-test', version: '1' });
  await client.connect(a);
  return { client, calls, item };
}
const parse = (r) => JSON.parse(r.content[0].text);

test('yokup_evidencia: un consejero con el encargo en su latido vigente puede adjuntar, y queda quién la subió', async () => {
  const { client, item, calls } = await fixture({
    latidos: { Disney: { modo: 'trabajando', mision: 'Mapa 3D', encargo: 8145, at: AHORA - 60, hasta: AHORA + 3600 } },
  });
  const r = parse(await client.callTool({ name: 'yokup_evidencia', arguments: { encargo: 8145, titulo: 'Encargo · Mapa 3D PortAventura v3 a los 12 s, Ferrari Land en curso', imagen_base64: image } }));
  assert.equal(r.ok, true); assert.equal(r.encargo, 8145);
  const ev = calls.find((c) => c.path === '/api/bot-inbox/8145/evidence').body;
  assert.equal(ev.owner, 'DisneyGrokBot');
  assert.equal(ev.adjuntado_por, 'DisneyGrokBot');
  assert.equal(ev.autorizado_por, 'latido');
  assert.equal(item.evidencias[0].owner, 'DisneyGrokBot');
  await client.close();
});

test('yokup_evidencia: si el texto va dirigido al consejero, también puede (caso #8145 → Walt Disney)', async () => {
  const { client, calls } = await fixture({ latidos: {} });
  const r = parse(await client.callTool({ name: 'yokup_evidencia', arguments: { encargo: 8145, imagen_base64: image, titulo: 'Encargo · mapa' } }));
  assert.equal(r.ok, true);
  assert.equal(calls.find((c) => c.path === '/api/bot-inbox/8145/evidence').body.autorizado_por, 'texto');
  await client.close();
});

test('yokup_evidencia: un consejero sin latido, sin presencia y sin texto dirigido sigue rechazado, sin subir', async () => {
  const { client, calls } = await fixture({
    identidad: { persona: 'Jobs', machine: 'GrokBot', runtime: 'Grok', model: '', agent: 'JobsGrokBot', tipo: 'consejero' },
    row: { text: 'Encargo interno de Cypher, sin destinatario consejero' },
    latidos: {},
  });
  const r = await client.callTool({ name: 'yokup_evidencia', arguments: { encargo: 8145, imagen_base64: image } });
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /solo el destinatario/);
  assert.ok(!calls.some((c) => c.path === '/api/bot-inbox/8145/evidence' || c.path === '/fleet/media'));
  await client.close();
});
