import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DESTINOS_ARQ, MARCA_ARQ, destinoArq, validarEnvio, textoMision, cuerpoBotInbox, accionDe, esDelArquitecto,
  desdeEncargo, construirArq, capturasDe, urlImagenSegura, aMs, ACCION_EJEMPLO,
} from "./win95-arquitecto-lib.mjs";
import { onRequestGet, onRequestPost } from "./functions/api/win95/arquitecto.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const AHORA = Date.parse("2026-11-28T19:00:00Z"); // 20:00 Madrid
const TRIN = destinoArq("trinity-macstudio");
const TEXTO = textoMision({ destino: TRIN, accion: ACCION_EJEMPLO, ahora: AHORA });

function memKV() { const m = new Map(); return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); }, m }; }

test("destinos: Trinity y Neo en MacStudio, Morfeo y Oráculo en MacMini", () => {
  assert.deepEqual(DESTINOS_ARQ.map((d) => `${d.persona}@${d.maquina}`), ["Trinity@macstudio", "Neo@macstudio", "Morfeo@macmini", "Oraculo@macmini"]);
  assert.equal(destinoArq("ORACULO-MACMINI").nombre, "Oráculo");
  assert.equal(destinoArq("jobs"), null);
});

test("validarEnvio: destinatario de la lista, acción con texto y sin secretos", () => {
  assert.equal(validarEnvio({ para: "jobs", accion: "hola mundo" }).ok, false);
  assert.equal(validarEnvio({ para: "neo-macstudio", accion: "hey" }).ok, false);
  assert.equal(validarEnvio({ para: "neo-macstudio", accion: "x".repeat(1501) }).ok, false);
  assert.equal(validarEnvio({ para: "neo-macstudio", accion: "conecta a 192.168.1.20 ya" }).ok, false);
  const v = validarEnvio({ para: "trinity-macstudio", accion: "  " + ACCION_EJEMPLO + " ", msg_id: "arq-1/x" });
  assert.equal(v.ok, true); assert.equal(v.accion, ACCION_EJEMPLO); assert.equal(v.msgId, "arq-1x");
});

test("textoMision: marca y acción al principio (cabe en los 140 caracteres públicos) e instrucciones de vuelta", () => {
  assert.ok(TEXTO.startsWith(MARCA_ARQ + " " + ACCION_EJEMPLO));
  assert.equal(accionDe(TEXTO.slice(0, 140)), ACCION_EJEMPLO);
  assert.equal(accionDe(TEXTO), ACCION_EJEMPLO);
  assert.match(TEXTO, /encargo_responder\(numero, ack\)/);
  assert.match(TEXTO, /yokup_evidencia\(encargo=numero/);
  assert.match(TEXTO, /sin robar el foco/);
  assert.match(TEXTO, /subTrinity · MacStudio · CLI/);
  assert.ok(TEXTO.length < 4000);
  const b = cuerpoBotInbox({ destino: TRIN, accion: ACCION_EJEMPLO, ahora: AHORA });
  assert.equal(b.target_persona, "Trinity"); assert.equal(b.target_machine, "macstudio"); assert.equal(b.materialize_mission, false);
  assert.match(b.from, /Carlos Silva · Win95 Bandeja/);
  assert.match(TEXTO, /Misión de Carlos Silva para/);
});

test("urlImagenSegura y capturasDe: solo https de hosts conocidos, sin firmas", () => {
  assert.equal(urlImagenSegura("http://api.yokup.com/a.png"), null);
  assert.equal(urlImagenSegura("https://evil.example.com/a.png"), null);
  assert.equal(urlImagenSegura("https://api.yokup.com/m/a.png?token=abc"), null);
  assert.ok(urlImagenSegura("https://api.yokup.com/fleet/media/abc.png"));
  const caps = capturasDe({ evidencias: [{ imagen: "https://api.yokup.com/fleet/media/1.png", momento: "cierre", ts: 1795900000 }, "https://evil.example.com/x.png"], note: "ver https://www.admira.live/x/flag.png" });
  assert.equal(caps.length, 2); assert.equal(caps[0].titulo, "cierre");
});

test("desdeEncargo: done con inicio, fin y duración en Madrid, resultado y capturas; ignora encargos ajenos", () => {
  assert.equal(esDelArquitecto({ text: "Titular: otra cosa" }), false);
  assert.equal(desdeEncargo({ id: 1, text: "otra cosa" }), null);
  const pub = { id: "7790", ts: "1795892400", target_persona: "Trinity", target_machine: "macstudio", status: "done", ack_at: "1795892460", done_at: "1795892700", etiqueta: "#7790.11.28", text: TEXTO.slice(0, 140) };
  const det = { ...pub, text: TEXTO, note: "Bandera de Japón:\n+------+\n|  ()  |\n+------+\nIP 10.0.0.5", evidencias: [{ imagen: "https://api.yokup.com/fleet/media/flag.png", momento: "cierre" }] };
  const f = desdeEncargo(pub, det);
  assert.equal(f.id, "arq-7790"); assert.equal(f.estado, "done"); assert.equal(f.de, "subTrinity · MacStudio · CLI"); assert.equal(f.entrega, "cli"); assert.equal(f.interfaz, "CLI");
  assert.equal(f.inicio, "28-11-2026 20:01"); assert.equal(f.fin, "28-11-2026 20:05"); assert.equal(f.duracion, "4 min");
  assert.match(f.cuerpo, /Inicio: {2}28-11-2026 20:01 \(Madrid\)/);
  assert.match(f.cuerpo, /Bandera de Japón/);
  assert.doesNotMatch(f.cuerpo, /10\.0\.0\.5/);
  assert.equal(f.capturas.length, 1);
  assert.match(f.asunto, /^Misión realizada · Crea una bandera ASCII/);
  const pend = desdeEncargo({ ...pub, status: "pending", ack_at: "None", done_at: "None" });
  assert.equal(pend.inicio, ""); assert.match(pend.cuerpo, /aún no la ha cogido/); assert.match(pend.cuerpo, /Fin: {5}—/); assert.equal(pend.para, "subTrinity · MacStudio · CLI");
  assert.equal(aMs("None"), 0);
});

test("construirArq: une bandejas, sin duplicados, más reciente arriba", () => {
  const a = { id: "1", ts: "100", target_persona: "Neo", target_machine: "macstudio", status: "ack", ack_at: "120", text: MARCA_ARQ + " uno uno" };
  const b = { id: "2", ts: "200", target_persona: "Trinity", target_machine: "macstudio", status: "pending", text: MARCA_ARQ + " dos dos" };
  const otro = { id: "3", ts: "300", target_persona: "Neo", status: "pending", text: "Titular: nada" };
  const r = construirArq({ bandejas: { Neo: [a, otro], Trinity: [b, a] }, ahora: AHORA });
  assert.deepEqual(r.items.map((x) => x.encargo), [2, 1]);
  assert.equal(r.abiertas, 2); assert.equal(r.destinos.length, 4);
});

const PUB = (persona) => ({ ok: true, items: persona === "Trinity" ? [{ id: "7790", ts: "1795892400", target_persona: "Trinity", target_machine: "macstudio", status: "done", ack_at: "1795892460", done_at: "1795892700", text: TEXTO.slice(0, 140) }] : [] });
function fetchFalso(registro) {
  return async (url, init = {}) => {
    const u = String(url);
    registro.push({ url: u, init });
    if (u.includes("googleapis") || u.includes("oauth2")) return new Response("{}", { status: 401 });
    if (u.startsWith("https://bot.yokup.com/api/public/inbox")) return new Response(JSON.stringify(PUB(new URL(u).searchParams.get("persona"))), { status: 200 });
    if (u === "https://bot.yokup.com/api/bot-inbox/7790") return new Response(JSON.stringify({ item: { id: 7790, ts: 1795892400, target_persona: "Trinity", target_machine: "macstudio", status: "done", ack_at: 1795892460, done_at: 1795892700, text: TEXTO, note: "🇯🇵 hecho" } }), { status: 200 });
    if (u === "https://bot.yokup.com/api/bot-inbox" && init.method === "POST") return new Response(JSON.stringify({ ok: true, id: 7791, etiqueta: "#7791.11.28" }), { status: 200 });
    return new Response("{}", { status: 404 });
  };
}

test("endpoint: sin sesión 401 en GET y POST, nada sale al buzón", async () => {
  const reg = [];
  const g = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/arquitecto"), env: {}, fetchImpl: fetchFalso(reg) });
  assert.equal(g.status, 401);
  const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", body: JSON.stringify({ para: "trinity-macstudio", accion: ACCION_EJEMPLO }) }), env: { ADMIRA_TELEGRAM_PANEL_KEY: "k-test" }, fetchImpl: fetchFalso(reg) });
  assert.equal(p.status, 401);
  assert.equal(reg.filter((r) => r.url.includes("bot-inbox")).length, 0);
});

test("endpoint: POST de otro origen 403", async () => {
  const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers: { Origin: "https://evil.example.com" }, body: "{}" }), env: {}, fetchImpl: fetchFalso([]) });
  assert.equal(p.status, 403);
});

test("endpoint con sesión de persona: POST crea el encargo con la llave solo en servidor; GET devuelve la vuelta", async () => {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-arquitecto-0123456789abcdef";
  const cookie = (await emitir(firma, "persona", "arquitecto")).valor;
  const nombre = COOKIE;
  const reg = [];
  const env = { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test", CHAT_KV: memKV() };
  const headers = { cookie: `${nombre}=${cookie}`, Origin: "https://www.admira.live", "content-type": "application/json" };
  const p = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers, body: JSON.stringify({ para: "trinity-macstudio", accion: ACCION_EJEMPLO, msg_id: "arq-t1" }) }), env, fetchImpl: fetchFalso(reg) });
  const j = await p.json();
  assert.equal(p.status, 201); assert.equal(j.encargo, 7791); assert.equal(j.para, "subTrinity · MacStudio · CLI");
  const post = reg.find((r) => r.init.method === "POST");
  const body = JSON.parse(post.init.body);
  assert.equal(body.target_persona, "Trinity"); assert.equal(body.target_machine, "macstudio");
  assert.ok(body.text.startsWith(MARCA_ARQ));
  assert.equal(JSON.stringify(j).includes("k-test"), false);
  const dup = await onRequestPost({ request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers, body: JSON.stringify({ para: "trinity-macstudio", accion: ACCION_EJEMPLO, msg_id: "arq-t1" }) }), env, fetchImpl: fetchFalso(reg) });
  assert.equal((await dup.json()).duplicado, true);
  assert.equal(reg.filter((r) => r.init.method === "POST").length, 1);
  const g = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/arquitecto", { headers }), env, fetchImpl: fetchFalso(reg) });
  const d = await g.json();
  assert.equal(g.status, 200);
  const vuelta = d.items.find((item) => item.encargo === 7790);
  assert.equal(vuelta.estado, "done");
  assert.match(vuelta.cuerpo, /hecho/); assert.equal(vuelta.inicio, "28-11-2026 20:01");
  assert.equal(d.items.find((item) => item.id === "dir-publicado-739").estado, "done");
  assert.equal(JSON.stringify(d).includes("k-test"), false);
});

test("Win95: «Nuevo mensaje» abre el compositor real y la Bandeja tiene «Misiones a DeepAgents»", () => {
  assert.doesNotMatch(html, /El módem está ocupado bajando el adjunto/);
  assert.match(html, /qs\('#mlNew'\)\.addEventListener\('click',function\(\)\{ openArq\(\); \}\)/);
  assert.match(html, /<div id="arq" class="win"/);
  for (const v of ["trinity-macstudio", "neo-macstudio", "morfeo-macmini", "oraculo-macmini"]) assert.match(html, new RegExp(`<option value="${v}"`));
  assert.match(html, /id="mfArq"[^>]*>.*Misiones a DeepAgents/);
  assert.match(html, /var ARQ_URL='\/api\/win95\/arquitecto'/);
  assert.match(html, /credentials:'same-origin'/);
  assert.match(html, /wireArq\(\);/);
  assert.match(html, /MAILS=arqMailsEntrada\(\)\.concat/);
  // Sin secretos en el cliente.
  assert.doesNotMatch(html, /ADMIRA_TELEGRAM_PANEL_KEY|bot\.yokup\.com\/api\/bot-inbox/);
});

test("textoMision y validarEnvio: imágenes en el texto del CLI, acción corta solo si hay adjuntos", () => {
  assert.equal(validarEnvio({ para: "neo-macstudio", accion: "" }).ok, false);
  const v = validarEnvio({ para: "neo-macstudio", accion: "", _nImagenes: 1 });
  assert.equal(v.ok, true);
  assert.equal(v.accion, "🖼 Imagen adjunta");
  const url = "https://www.admira.live/api/chat/adjunto?id=" + "ab".repeat(16);
  const tx = textoMision({ destino: TRIN, accion: ACCION_EJEMPLO, ahora: AHORA, imagenes: [url] });
  assert.match(tx, /Imágenes adjuntas/);
  assert.match(tx, /\/api\/chat\/adjunto\?id=ab/);
  assert.match(tx, /ruta: \/api\/chat\/adjunto\?id=/);
  assert.ok(tx.startsWith(MARCA_ARQ + " " + ACCION_EJEMPLO));
  assert.equal(accionDe(tx), ACCION_EJEMPLO);
  const b = cuerpoBotInbox({ destino: TRIN, accion: ACCION_EJEMPLO, ahora: AHORA, imagenes: [url] });
  assert.deepEqual(b.mensaje.imagenes, [url]);
  assert.doesNotMatch(JSON.stringify(b), /token=|Bearer /);
});


test("manual (t1480u): equipo y modo elegidos viajan en el encargo real, sin pasar por Herramientas", async () => {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-arquitecto-0123456789abcdef";
  const cookie = (await emitir(firma, "persona", "arquitecto")).valor;
  const reg = [];
  const env = { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test", CHAT_KV: memKV() };
  const headers = { cookie: `${COOKIE}=${cookie}`, Origin: "https://www.admira.live", "content-type": "application/json" };
  const envio = (cuerpo) => onRequestPost({ request: new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers, body: JSON.stringify(cuerpo) }), env: { ...env, CHAT_KV: memKV() }, fetchImpl: fetchFalso(reg) });
  const p = await envio({ agente: "neo", equipo: "mbp16", entrega: "desktop", abrir_si_cerrada: true, accion: ACCION_EJEMPLO, msg_id: "arq-man1" });
  const j = await p.json();
  assert.equal(p.status, 201); assert.equal(j.manual, true); assert.equal(j.modo, "Desktop App"); assert.equal(j.abrirSiCerrada, true);
  const body = JSON.parse(reg.find((r) => r.init.method === "POST").init.body);
  assert.equal(body.target_persona, "Neo"); assert.equal(body.target_machine, "macbookpro16");
  assert.match(body.text, /\[entrega\] equipo=macbookpro16 agente=neo modo=desktop abrir_si_cerrada=si/);
  const cli = await envio({ agente: "trinity", equipo: "admiranext02", entrega: "cli", abrir_si_cerrada: false, accion: ACCION_EJEMPLO, msg_id: "arq-man2" });
  assert.equal(cli.status, 201);
  const b2 = JSON.parse(reg.filter((r) => r.init.method === "POST")[1].init.body);
  assert.equal(b2.target_machine, "admiranext02");
  assert.match(b2.text, /modo=cli abrir_si_cerrada=no/);
  const mal = await envio({ agente: "neo", equipo: "no-existe", entrega: "cli", accion: ACCION_EJEMPLO, msg_id: "arq-man3" });
  assert.ok(mal.status >= 400 && mal.status < 500);
});
