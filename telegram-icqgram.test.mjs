import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as webhook from "./functions/api/telegram/icqgram.js";
import * as sync from "./functions/api/telegram/icqgram-sync.js";
import * as sala from "./functions/api/chat/sala-comun.js";

const SECRETO = "s".repeat(64), CRON = "c".repeat(64), CARLOS = 111111, OTRO = 222222;
const TOKEN = "999999:token-falso-solo-para-pruebas";

function entorno() {
  const m = new Map();
  let writes = 0;
  const store = {
    get: async (k) => m.has(k) ? m.get(k) : null,
    put: async (k, v) => { writes++; m.set(k, String(v)); },
  };
  const env = { RECORTE_KV: store, ICQGRAM_TELEGRAM_BOT_TOKEN: TOKEN, ICQGRAM_TELEGRAM_WEBHOOK_SECRET: SECRETO, ICQGRAM_TELEGRAM_USER_ID: String(CARLOS), ICQGRAM_TELEGRAM_CRON_SECRET: CRON, ADMIRA_TELEGRAM_PANEL_KEY: "k".repeat(30), CONSUMOS_LECTURAS_TOKEN: "m".repeat(40) };
  const estado = { env, m, enviados: [], encargos: new Map(), miembros: new Map(), fallarEnvio: false, update: 100, mid: 500, get writes() { return writes; } };
  estado.f = async (url, opts = {}) => {
    const u = String(url), body = opts.body ? (opts.body instanceof FormData ? null : JSON.parse(opts.body)) : null;
    const json = (d, status = 200) => new Response(JSON.stringify(d), { status });
    if (u.startsWith("https://api.telegram.org/bot" + TOKEN + "/")) {
      const metodo = u.split("/").pop();
      if (metodo === "getChatMemberCount") return json({ ok: true, result: estado.miembros.get(String(body.chat_id)) || 2 });
      if (metodo === "getChatMember") {
        const presente = estado.presencia ? estado.presencia.get(String(body.chat_id) + ":" + String(body.user_id)) : undefined;
        return json({ ok: true, result: { status: presente === false ? "left" : "member" } });
      }
      if (metodo === "sendPhoto") {
        if (estado.fallarEnvio) return json({ ok: false, error_code: 500 }, 500);
        const id = ++estado.mid;
        const data = Object.fromEntries([...opts.body.entries()].filter(([k]) => k !== "photo"));
        if (data.reply_parameters) data.reply_parameters = JSON.parse(data.reply_parameters);
        estado.enviados.push({ ...data, text: data.caption, foto: opts.body.get("photo").type, message_id: id });
        return json({ ok: true, result: { message_id: id } });
      }
      if (metodo === "sendMessage") {
        if (estado.fallarEnvio && !/^(Enviado|Mensaje en cola)/.test(body.text)) return json({ ok: false, error_code: 500 }, 500);
        const id = ++estado.mid;
        estado.enviados.push({ ...body, message_id: id });
        return json({ ok: true, result: { message_id: id } });
      }
    }
    const extraBot = Object.entries(estado.bots || {}).find(([, token]) => u.startsWith("https://api.telegram.org/bot" + token + "/"));
    if (extraBot) {
      const metodo = u.split("/").pop();
      if (estado.fallarPropio) return json({ ok: false, error_code: 403 }, 403);
      if (metodo === "sendMessage") {
        const id = ++estado.mid;
        estado.enviados.push({ ...body, bot: extraBot[0], message_id: id });
        return json({ ok: true, result: { message_id: id } });
      }
      throw new Error("Operación no permitida para bot de consejero: " + metodo);
    }
    if (u === "https://bot.yokup.com/api/bot-inbox" && opts.method === "POST") {
      const id = 1000 + estado.encargos.size;
      estado.encargos.set(id, { id, ...body, status: "pending" });
      return json({ ok: true, id });
    }
    if (u.startsWith("https://bot.yokup.com/api/bot-inbox/")) {
      const item = estado.encargos.get(Number(u.split("/").pop()));
      return item ? json({ item }) : json({}, 404);
    }
    if (u.includes("/consejero/mensajes")) return json({ ok: true, mensajes: [] });
    return json({ ok: true });
  };
  estado.send = async (text, { from = CARLOS, chat = null, secret = SECRETO, extra = {}, update_id, context, header = true } = {}) => {
    const id = update_id || ++estado.update;
    const c = chat || { id: from, type: "private" };
    const headers = { "content-type": "application/json" };
    if (header) headers["X-Telegram-Bot-Api-Secret-Token"] = secret;
    const request = new Request("https://www.admira.live/api/telegram/icqgram", {
      method: "POST", headers,
      body: JSON.stringify({ update_id: id, message: { message_id: id + 1000, from: { id: from, is_bot: false }, chat: c, text, ...extra } }),
    });
    return webhook.onRequest({ request, env, fetchImpl: estado.f, context });
  };
  estado.sync = (token = CRON) => sync.onRequest({ request: new Request("https://www.admira.live/api/telegram/icqgram-sync", { method: "POST", headers: { authorization: "Bearer " + token } }), env, fetchImpl: estado.f });
  estado.libera = () => {
    for (const k of ["icqgram:sala:v1", "icqgram:sala:deepagents:v1"]) {
      if (!m.has(k)) continue;
      const d = JSON.parse(m.get(k));
      for (const t of d.temas) t.ts = new Date(Date.now() - 30000).toISOString();
      m.set(k, JSON.stringify(d));
    }
  };
  estado.doc = (k = "icqgram:sala:v1") => JSON.parse(m.get(k) || '{"temas":[],"respuestas":[]}');
  return estado;
}
const ACT = { id: -1001, type: "supergroup", title: "Consejo · Actuales" };
const LEY = { id: -1002, type: "group", title: "Consejo · Leyendas" };

test("webhook cerrado sin configuración, sin secreto o con un usuario no autorizado", async () => {
  const e = entorno();
  assert.equal((await e.send("hola", { header: false })).status, 401);
  assert.equal((await e.send("hola", { secret: "x".repeat(64) })).status, 401);
  const r = await e.send("hola", { from: OTRO, chat: ACT });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ignorado, true);
  await e.send("hola", { chat: ACT, extra: { sender_chat: { id: -1001 } } });
  assert.equal(e.encargos.size, 0);
  assert.equal(e.enviados.length, 0);
  assert.equal(e.m.size, 0);
  assert.equal((await e.sync("malo")).status, 401);
  delete e.env.ICQGRAM_TELEGRAM_USER_ID;
  const cerrado = await e.send("hola");
  assert.equal(cerrado.status, 503);
  assert.match(cerrado.headers.get("cache-control"), /no-store/);
  assert.equal(e.encargos.size, 0);
});

test("grupos: actuales y leyendas, registro, duplicados y marca en Win95", async () => {
  const e = entorno();
  await e.send("¿Qué lanzamos esta semana?", { chat: ACT, update_id: 1 });
  assert.deepEqual([...e.encargos.values()].map((x) => x.target_persona), ["Musk", "Huang", "Murati", "Lasseter", "Ive"]);
  for (const x of e.encargos.values()) {
    assert.match(x.from, /vía Telegram/);
    assert.match(x.text, /vía Telegram/);
  }
  await e.send("¿Qué lanzamos esta semana?", { chat: ACT, update_id: 1 });
  assert.equal(e.encargos.size, 5);
  e.libera();
  await e.send("Ideas para la demo", { chat: LEY });
  assert.deepEqual([...e.encargos.values()].slice(5).map((x) => x.target_persona), ["Jobs", "Wozniak", "Disney", "Lucas"]);

  const r = await sala.onRequestGet({ request: new Request("https://www.admira.live/api/chat/sala-comun", { headers: { "X-Council-Token": e.env.CONSUMOS_LECTURAS_TOKEN } }), env: e.env, fetchImpl: e.f });
  const d = await r.json();
  assert.equal(d.mensajes.length, 2);
  assert.ok(d.mensajes.every((x) => x.canal === "telegram" && x.origen === "vía Telegram"));
  assert.equal(JSON.stringify(d).includes(String(CARLOS)), false);
  assert.match(readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8"), /m\.canal==='telegram'\?' · vía Telegram'/);

  const falso = await sala.onRequestPost({ request: new Request("https://www.admira.live/api/chat/sala-comun", { method: "POST", body: JSON.stringify({ texto: "falso", destino: "actuales", msg_id: "falso-1", telegram: { chat_id: 1, user_id: CARLOS } }) }), env: e.env, fetchImpl: e.f });
  assert.equal(falso.status, 401);
});

test("privado: cambiar consejo, un solo consejero y responder citando", async () => {
  const e = entorno();
  await e.send("/leyendas");
  await e.send("Hola leyendas");
  assert.equal(e.doc().temas.at(-1).destino, "leyendas");
  e.libera();
  await e.send("/actuales");
  await e.send("/a Mira revisa el calendario");
  assert.equal(e.doc().temas.at(-1).destino, "murati");
  assert.equal(e.doc().temas.at(-1).texto, "revisa el calendario");

  const enc = [...e.encargos.values()].find((x) => x.target_persona === "Murati");
  enc.status = "done"; enc.note = "Calendario revisado";
  const s = await e.sync();
  assert.equal(s.status, 200);
  const respuesta = e.enviados.find((x) => x.text.includes("Calendario revisado"));
  assert.ok(respuesta);
  assert.equal(respuesta.chat_id, CARLOS.toString());
  assert.match(respuesta.text, /^Mira Murati:\n/);
  await e.sync();
  assert.equal(e.enviados.filter((x) => x.text.includes("Calendario revisado")).length, 1);

  e.libera();
  await e.send("Gracias, sigue", { extra: { reply_to_message: { message_id: respuesta.message_id } } });
  assert.equal(e.doc().temas.at(-1).destino, "murati");
  e.libera();
  await e.send("@Steve Jobs, otra idea");
  assert.equal(e.doc().temas.at(-1).destino, "jobs");
  e.libera();
  await e.send("@Neo prepara la prueba");
  assert.equal(e.doc("icqgram:sala:deepagents:v1").temas.at(-1).destino, "neo");

  const antes = e.encargos.size;
  await e.send("@Steve ambiguo");
  await e.send("x".repeat(301));
  assert.equal(e.encargos.size, antes);
});

test("cola con límite de la sala y reintento de respuestas pendientes sin navegador", async () => {
  const e = entorno();
  await e.send("Primer mensaje", { chat: ACT });
  await e.send("Segundo mensaje", { chat: LEY });
  assert.equal(e.doc().temas.length, 1);
  assert.ok(e.enviados.some((x) => /en cola/.test(x.text)));
  e.libera();
  await e.sync();
  assert.equal(e.doc().temas.length, 2);

  const jobs = [...e.encargos.values()].find((x) => x.target_persona === "Jobs");
  jobs.status = "done"; jobs.note = "Me gusta";
  e.fallarEnvio = true;
  await e.sync();
  assert.equal(e.enviados.some((x) => x.text.includes("Me gusta")), false);
  e.fallarEnvio = false;

  // Si otra persona entra en el grupo, la respuesta privada se envía al chat privado de Carlos.
  e.miembros.set(String(LEY.id), 3);
  await e.sync();
  const out = e.enviados.find((x) => x.text.includes("Me gusta"));
  assert.ok(out);
  assert.equal(String(out.chat_id), String(CARLOS));
  assert.match(out.text, /^Steve Jobs:/);

  const antes = e.encargos.size;
  await e.send("No debe salir", { chat: LEY });
  assert.equal(e.encargos.size, antes);
});

test("respuesta directa de un consejero vuelve al grupo original", async () => {
  const e = entorno();
  const pendientes = [];
  const context = { waitUntil: (p) => pendientes.push(p) };
  await e.send("Opiniones", { chat: LEY, context });
  await Promise.all(pendientes.splice(0));
  const tema = e.doc().temas[0];
  const r = await sala.onRequestPost({
    request: new Request("https://www.admira.live/api/chat/sala-comun", {
      method: "POST", headers: { "X-Council-Token": e.env.CONSUMOS_LECTURAS_TOKEN },
      body: JSON.stringify({ tipo: "respuesta", persona: "disney", texto: "Hagámoslo mágico", responde_a: tema.id }),
    }),
    env: e.env, fetchImpl: e.f, context,
  });
  assert.equal(r.status, 201);
  await Promise.all(pendientes.splice(0));
  const out = e.enviados.find((x) => x.text.includes("Hagámoslo mágico"));
  assert.ok(out);
  assert.equal(String(out.chat_id), String(LEY.id));
  assert.equal(out.text, "Walt Disney:\nHagámoslo mágico");

  // Mensajes escritos en Win95 no se reenvían a Telegram.
  e.libera();
  await sala.onRequestPost({ request: new Request("https://www.admira.live/api/chat/sala-comun", { method: "POST", headers: { "X-Council-Token": e.env.CONSUMOS_LECTURAS_TOKEN }, body: JSON.stringify({ texto: "Solo Win95", destino: "ive", msg_id: "win95-0001" }) }), env: e.env, fetchImpl: e.f });
  const ive = [...e.encargos.values()].find((x) => x.target_persona === "Ive");
  ive.status = "done"; ive.note = "Respuesta solo Win95";
  await e.sync();
  assert.equal(e.enviados.some((x) => x.text.includes("Respuesta solo Win95")), false);
});

import { sincronizarTelegram } from "./telegram-icqgram-lib.mjs";
import * as carlosInfo from "./functions/api/council/carlos-silva-info.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { esPublico } from "./functions/_puerta.js";
import { esRutaSuperprotegida } from "./functions/_zona-superprotegida.js";

const MIRA_TOKEN = "888881:token-falso-mira-solo-para-pruebas";
const JOBS_TOKEN = "888882:token-falso-jobs-solo-para-pruebas";

test("cada consejero responde con su bot y el grupo solo admite los bots registrados", async () => {
  const e = entorno();
  e.bots = { murati: MIRA_TOKEN, jobs: JOBS_TOKEN };
  e.env.ICQGRAM_TELEGRAM_CONSEJEROS_TOKENS = JSON.stringify(e.bots);
  await e.send("Mira: hola desde actual", { chat: ACT });
  assert.equal(e.doc().temas.at(-1).destino, "murati");
  e.miembros.set(String(ACT.id), 3);
  const enc = [...e.encargos.values()].find((x) => x.target_persona === "Murati");
  enc.status = "done"; enc.note = "Aquí estoy con mi cara";
  await e.sync();
  const out = e.enviados.find((x) => x.text.includes("Aquí estoy con mi cara"));
  assert.equal(out.bot, "murati");
  assert.equal(String(out.chat_id), String(ACT.id));
  assert.ok(out.reply_parameters.message_id);

  e.libera();
  await e.send("Gracias", { chat: ACT, extra: { reply_to_message: { message_id: out.message_id, from: { id: 888881, is_bot: true } } } });
  assert.equal(e.doc().temas.at(-1).destino, "murati");

  // Una persona ajena sigue cerrando el grupo.
  e.libera();
  e.miembros.set(String(ACT.id), 4);
  const n = e.encargos.size;
  await e.send("No enviar", { chat: ACT });
  assert.equal(e.encargos.size, n);

  // Jobs no pertenece al grupo Actuales: su espacio no permite admitir otro miembro.
  // Si el bot propio no puede escribir en privado, responde el principal con el retrato.
  e.libera();
  e.fallarPropio = true;
  await e.send("/a Jobs hola en privado");
  const j = [...e.encargos.values()].find((x) => x.target_persona === "Jobs");
  j.status = "done"; j.note = "Hola Carlos";
  e.miembros.set(String(ACT.id), 3);
  await e.sync();
  const f = e.enviados.find((x) => x.text.includes("Hola Carlos"));
  assert.ok(f);
  assert.equal(f.bot, undefined);
  assert.equal(f.foto, "image/jpeg");
  assert.match(f.text, /^Steve Jobs:/);
});

test("si el consejero no recoge el encargo, responde el motor del Consejo una sola vez", async () => {
  const e = entorno();
  await e.send("/a Jobs primera prueba");
  let llamadas = 0;
  const responder = async (args) => {
    llamadas++;
    assert.equal(args.rol, "jobs");
    assert.equal(args.generacion, "leyendas");
    assert.equal(args.autorizadoPersonal, false);
    return { content: "Simplifica el producto." };
  };
  await sincronizarTelegram(e.env, e.f, responder);
  assert.equal(llamadas, 0);
  const d = e.doc();
  d.temas[0].ts = new Date(Date.now() - 120000).toISOString();
  e.m.set("icqgram:sala:v1", JSON.stringify(d));
  await sincronizarTelegram(e.env, e.f, responder);
  await sincronizarTelegram(e.env, e.f, responder);
  assert.equal(llamadas, 1);
  assert.equal(e.doc().respuestas.length, 1);
  assert.equal(e.doc().respuestas[0].via, "cloudflare-respaldo");
  assert.equal(e.enviados.filter((x) => x.text.includes("Simplifica el producto.")).length, 1);
});

test("el retrato de Carlos solo se sirve a una sesión autorizada", async () => {
  const env = { PUERTA_FIRMA: "p".repeat(64) };
  const url = "https://www.admira.live/api/council/carlos-silva-info?avatar=1";
  const sin = await carlosInfo.onRequestGet({ request: new Request(url, { headers: { Origin: "https://www.admira.live" } }), env });
  assert.equal(sin.status, 401);
  assert.match(sin.headers.get("cache-control"), /no-store/);
  for (const [tipo, esperado] of [["persona", 200], ["kiosco", 403], ["invitado", 403], ["dispositivo", 403]]) {
    const cookie = await emitir(env.PUERTA_FIRMA, tipo, "prueba");
    const r = await carlosInfo.onRequestGet({ request: new Request(url, { headers: { Cookie: COOKIE + "=" + cookie.valor } }), env });
    assert.equal(r.status, esperado, tipo);
    if (esperado === 200) {
      assert.equal(r.headers.get("content-type"), "image/webp");
      assert.match(r.headers.get("cache-control"), /no-store/);
    }
  }
  assert.equal(esPublico("/assets/cabecera/carlos-silva-sentado.webp"), false);
  assert.equal(esRutaSuperprotegida("/assets/cabecera/carlos-silva-sentado.webp"), true);
});
