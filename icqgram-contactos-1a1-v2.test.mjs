import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "./functions/api/chat/enviar.js";
import { onRequestGet as leer, onRequestPost as responder } from "./functions/api/chat/hilo.js";
import { onRequestGet as meta } from "./functions/api/chat/icqgram-meta.js";
import { claveMeta } from "./icqgram-adjuntos-lib.mjs";
import { claveAdjunto } from "./functions/api/chat/adjunto.js";

function entorno() {
  const mem = new Map();
  const kv = { get: async k => mem.has(k) ? mem.get(k) : null, put: async (k, v) => { mem.set(k, v); } };
  const env = { RECORTE_KV: kv, CONSUMOS_LECTURAS_TOKEN: "tok-prueba", ADMIRA_TELEGRAM_PANEL_KEY: "k".repeat(30) };
  const enviados = [];
  let estado = { status: "pending" };
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    if (u.includes("/api/presence")) return Response.json({ presence: [
      { persona: "SmithMacMini", machine: "MacMini", updated: Math.floor(Date.now() / 1000) },
      { persona: "NiobeMacMini", machine: "MacMini", updated: Math.floor(Date.now() / 1000) }
    ] });
    if (u.includes("bot-inbox") && init.method === "POST") {
      const b = JSON.parse(init.body); enviados.push(b);
      return Response.json({ ok: true, id: 900 + enviados.length });
    }
    const m = u.match(/bot-inbox\/(\d+)$/);
    if (m) return Response.json({ item: { id: Number(m[1]), ...estado } });
    return Response.json({});
  };
  const headers = { "X-Council-Token": "tok-prueba", "content-type": "application/json" };
  let n = 0;
  async function enviar(body) {
    mem.delete("chat:rate:v1:caja");
    const request = new Request("https://www.admira.live/api/chat/enviar", { method: "POST", headers, body: JSON.stringify({ msg_id: "prueba-" + (++n) + "-0001", canal: "win95", privado: true, ...body }) });
    return onRequestPost({ request, env, fetchImpl });
  }
  return { mem, env, enviados, fetchImpl, headers, enviar, setEstado(e) { estado = e; } };
}

test("los demás DeepAgents reciben su mensaje solo en su propio hilo y máquina", async () => {
  const e = entorno();
  const esperados = [
    ["whiterabbit", "WhiteRabbit", ""], ["smith", "Smith", "macmini"], ["merovingio", "Merovingio", "macmini"],
    ["niobe", "Niobe", "macmini"], ["cypher", "Cypher", "grokbotbox"], ["neo", "Neo", "macstudio"]
  ];
  for (const [p, inbox, machine] of esperados) {
    const r = await e.enviar({ persona: p, texto: "privado " + p });
    assert.equal(r.status, 201, p);
    const b = e.enviados.at(-1);
    assert.equal(b.target_persona, inbox);
    assert.equal(b.target_machine, machine);
    assert.equal(b.grokbot, undefined);
    assert.equal(b.mensaje.privado, true);
    const doc = JSON.parse(e.mem.get("chat:hilo:v1:" + p));
    assert.equal(doc.turnos.length, 1);
    assert.equal(doc.turnos[0].texto, "privado " + p);
    assert.equal(!!doc.turnos[0].en_cola, !machine);
  }
  assert.equal([...e.mem.keys()].some(k => k.startsWith("icqgram:sala")), false);
  const r = await meta({ request: new Request("https://www.admira.live/api/chat/icqgram-meta?chat=hilo:smith", { headers: e.headers }), env: e.env, fetchImpl: e.fetchImpl });
  assert.equal(r.status, 200);
});

test("un privado sin destinatario o desconocido no se envía a nadie", async () => {
  const e = entorno();
  for (const persona of [undefined, "", "desconocido"]) {
    const r = await e.enviar({ persona, texto: "no enviar" });
    assert.equal(r.status, 400);
  }
  assert.equal(e.enviados.length, 0);
  assert.equal([...e.mem.keys()].filter(k => k.startsWith("chat:hilo")).length, 0);
});

test("imágenes y notas de voz privadas llegan solo al destinatario y muestran lectura", async () => {
  const e = entorno();
  const img = "a".repeat(32), voz = "b".repeat(32), legacy = "c".repeat(32);
  e.mem.set(claveMeta(img), JSON.stringify({ id: img, nombre: "foto.png", tipo: "image/png", clase: "imagen", bytes: 10 }));
  e.mem.set(claveMeta(voz), JSON.stringify({ id: voz, nombre: "voz.webm", tipo: "audio/webm", clase: "audio", bytes: 10 }));
  e.mem.set(claveAdjunto(legacy), "imagen");
  for (const body of [{ adjunto: img }, { adjunto: voz }, { imagen: "/api/chat/adjunto?id=" + legacy }]) {
    const r = await e.enviar({ persona: "smith", ...body });
    assert.equal(r.status, 201);
  }
  assert.ok(e.enviados.every(b => b.target_persona === "Smith"));
  assert.ok(e.enviados[0].text.includes("/api/chat/icqgram-archivo?id=" + img));
  assert.ok(e.enviados[1].text.includes("/api/chat/icqgram-archivo?id=" + voz));
  assert.ok(e.enviados[2].text.includes("/api/chat/adjunto?id=" + legacy));
  assert.deepEqual([...e.mem.keys()].filter(k => k.startsWith("chat:hilo")), ["chat:hilo:v1:smith"]);
  assert.equal([...e.mem.keys()].some(k => k.startsWith("icqgram:sala")), false);

  const get = async () => (await (await leer({ request: new Request("https://www.admira.live/api/chat/hilo?persona=smith", { headers: e.headers }), env: e.env, fetchImpl: e.fetchImpl })).json()).turnos;
  let ts = await get();
  assert.equal(ts[0].entrega, "entregado");
  assert.equal(ts[0].leido_en, undefined);
  e.setEstado({ status: "ack", ack_at: Math.floor(Date.now() / 1000) });
  ts = await get();
  assert.equal(ts[0].encargo_estado, "ack");
  assert.ok(ts[0].leido_en);
  const r = await responder({ request: new Request("https://www.admira.live/api/chat/hilo", { method: "POST", headers: e.headers, body: JSON.stringify({ persona: "smith", rol: "smith", origen: "rutina", texto: "leído", msg_id: "enc-901-resp" }) }), env: e.env });
  assert.equal(r.status, 201);
});
