import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as L from "./win95-streamdeck-lib.mjs";
import { parseRunCommand, HELP_TEXT } from "./win95-experto-lib.mjs";
import { listDemos } from "./win95-demos-lib.mjs";
import { onRequestGet } from "./functions/api/win95/streamdeck.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T = Date.parse("2026-12-02T12:30:00+01:00");

// Estado REAL tal como lo devuelve admira.store/objeto/stream-deck/api/estado (2-dic-2026, con la serie del deck).
const RAW = {
  ok: true, ahora: T, enLinea: true, visto: T - 900, serial: "CL00X0Y0Z000", pageId: "00000000-0000-4000-8000-000000000000",
  keyCount: 3, hash: "cdd0231bd3c37522", pageName: "admira.tv player", profileName: "Default Profile", pages: 1, pageIndex: 0, folder: false,
  keys: { "0,0": { n: "Open", u: "system.open", t: "Admira\nController", s: 1, i: 0 }, "3,3": { n: "Website", u: "website", t: "", s: 1, i: 0 } },
  reposo: { estado: "reposo", desde: T - 600000, ts: T, fuente: "streamdeck-xl", playlist: { screen: "admira-tv-streamdeck", name: "admira-tv-streamdeck" }, pieza: { title: "Honda The Cog HD" } },
};

test("normaliza el estado real: en línea, reposo, teclas con acción y SIN número de serie", () => {
  const f = L.normalizarFisico(RAW, T, 120);
  assert.equal(f.ok, true);
  assert.equal(f.enLinea, true);
  assert.equal(f.estado, "reposo");
  assert.equal(f.edadMs, 900);
  assert.equal(f.rttMs, 120);
  assert.equal(f.maquina, "AdmiraNeXT01");
  assert.equal(f.teclas.length, 2);
  assert.equal(f.teclas[0].accion, "Abrir app");
  assert.equal(f.teclas[1].accion, "Abrir web");
  assert.equal(f.emision, "Honda The Cog HD");
  const txt = JSON.stringify(f);
  assert.ok(!/CL00X0Y0Z000|serial/i.test(txt), "no se publica el número de serie");
  assert.ok(!/520724cf-9b0e/.test(txt), "ni el GUID del perfil");
});

test("sin latido reciente: SIN SEÑAL y sincronía por estados", () => {
  const viejo = L.normalizarFisico({ ...RAW, visto: T - 40000 }, T, 80);
  assert.equal(viejo.enLinea, false);
  assert.equal(L.estadoSincro(viejo, T).codigo, "sin-puente");
  assert.equal(L.estadoSincro(L.normalizarFisico({ ...RAW, visto: T - 8000 }, T), T).codigo, "retrasado");
  assert.equal(L.estadoSincro(L.normalizarFisico(RAW, T), T).codigo, "sincronizado");
  assert.equal(L.estadoSincro(L.normalizarFisico(null, T), T).codigo, "sin-datos");
  assert.equal(L.normalizarFisico({ ok: false }, T).ok, false);
});

test("limpiarTexto quita IPs, MACs, correos, claves y series", () => {
  const sucio = "ip 10.0.0.99 mac aa:bb:cc:dd:ee:ff yo@admira.com sc_" + "a".repeat(64) + " CL00X0Y0Z000";
  const l = L.limpiarTexto(sucio, 300);
  for (const x of ["10.0", "aa:bb", "@admira", "sc_aaaa", "CL00X0"]) assert.ok(!l.includes(x), x);
});

test("detecta cambios REALES: tocado, pulsaciones, página, cara y señal del puente", () => {
  const a = L.normalizarFisico(RAW, T);
  assert.deepEqual(L.detectarEventos(a, a, T), [], "sin cambios, sin eventos");
  const activo = L.normalizarFisico({ ...RAW, ahora: T + 2000, visto: T + 1500, reposo: { estado: "activo", desde: T + 1000 } }, T + 2000);
  const e1 = L.detectarEventos(a, activo, T + 2000);
  assert.equal(e1.length, 1);
  assert.match(e1[0].evento, /sale de reposo/);
  assert.equal(e1[0].ts, T + 1000, "usa el instante real de la pulsación");
  const otra = L.normalizarFisico({ ...RAW, ahora: T + 4000, visto: T + 3900, reposo: { estado: "activo", desde: T + 3500 } }, T + 4000);
  const e2 = L.detectarEventos(activo, otra, T + 4000);
  assert.equal(e2.length, 1);
  assert.equal(e2[0].evento, "Pulsación en el deck físico");
  const pag = L.normalizarFisico({ ...RAW, pageId: "ffffffff-0000-0000-0000-000000000000", pageName: "Previos", hash: "1111111111111111" }, T);
  const e3 = L.detectarEventos(a, pag, T);
  assert.deepEqual(e3.map((e) => e.evento).sort(), ["Cambio de página", "Cara actualizada"]);
  const caido = L.normalizarFisico({ ...RAW, enLinea: false }, T);
  assert.equal(L.detectarEventos(a, caido, T)[0].evento, "Puente sin señal");
});

test("las teclas virtuales SIMULAN: cuentan pulsaciones pero no envían nada", () => {
  const f = L.normalizarFisico(RAW, T);
  let v = L.nuevoVirtual();
  let r = L.pulsarVirtual(v, 0, 0, f, T);
  assert.equal(r.v.pulsaciones, 1);
  assert.equal(r.v.enviadas, 0, "nada se manda a los players");
  assert.match(r.evento.detalle, /SIMULADA/);
  assert.match(r.evento.detalle, /Abrir app/);
  v = r.v;
  r = L.pulsarVirtual(v, 2, 5, f, T + 1);
  assert.match(r.evento.detalle, /sin acción en esta página/);
  assert.equal(L.pulsarVirtual(v, 4, 0, f, T).evento, null, "fuera del 8×4");
  assert.equal(L.pulsarVirtual(v, 0, 8, f, T).evento, null);
  const g = L.filasGemelo(f, r.v, T);
  assert.equal(g.find((x) => x.metrica === "Acciones enviadas").valor, "0 · modo simulación");
  assert.equal(g.find((x) => x.metrica === "Sincronía").valor, "Sincronizado");
});

test("retículas con las métricas del físico y del gemelo; el registro se limita", () => {
  const f = L.normalizarFisico(RAW, T, 95);
  const fi = L.filasFisico(f, T, { pulsaciones: 2, ultimaPulsacion: T - 5000, ultimaAccion: "x" });
  const nombres = fi.map((x) => x.metrica);
  for (const m of ["Conexión", "Máquina", "Último latido", "Latencia puente→nube", "Latencia nube→Win95", "Uso", "Página", "Pulsaciones detectadas", "Última acción"]) assert.ok(nombres.includes(m), m);
  assert.equal(fi.find((x) => x.metrica === "Conexión").valor, "EN LÍNEA");
  assert.ok(nombres.includes("En emisión (reposo)"));
  let reg = [];
  for (let i = 0; i < 100; i++) reg = L.anotar(reg, [{ ts: T + i, origen: "Físico", evento: "e" + i, detalle: "d" }]);
  assert.equal(reg.length, L.MAX_EVENTOS);
  assert.equal(reg[0].evento, "e99");
  assert.equal(L.filasFisico(L.normalizarFisico(null, T), T)[0].valor, "Sin datos de la nube");
});

test("Ejecutar: streamdeck / demo streamdeck abren la demo; demo sigue siendo el ratón fantasma", () => {
  for (const c of ["streamdeck", "stream deck", "/demo streamdeck", "demo StreamDeck", "Demo Stream Deck", "gemelo streamdeck", "telemetría streamdeck"]) {
    assert.equal(parseRunCommand(c).action, "streamdeck", c);
    assert.equal(L.esComandoStreamdeck(c), true, c);
  }
  assert.equal(parseRunCommand("demo").action, "demo");
  assert.equal(L.esComandoStreamdeck("demo"), false);
  assert.match(HELP_TEXT, /streamdeck/);
});

test("tecla H: alterna lo limpio, salvo al escribir o con modificadores", () => {
  assert.equal(L.esTeclaLimpia({ key: "h", target: { tagName: "DIV" } }), true);
  assert.equal(L.esTeclaLimpia({ key: "H", target: { tagName: "DIV" } }), true);
  assert.equal(L.esTeclaLimpia({ key: "h", target: { tagName: "INPUT" } }), false);
  assert.equal(L.esTeclaLimpia({ key: "h", ctrlKey: true, target: { tagName: "DIV" } }), false);
  assert.equal(L.esTeclaLimpia({ key: "j", target: { tagName: "DIV" } }), false);
});

test("Documentos: «Demo StreamDeck» en la lista de demos con su icono", () => {
  const d = listDemos().find((x) => x.id === "streamdeck");
  assert.equal(d.label, "Demo StreamDeck");
  assert.equal(d.action, "demo-streamdeck");
  assert.equal(d.ico, "demoSD");
  assert.ok(existsSync(join(raiz, "windows95/icons/demo-streamdeck-32.png")));
});

test("ventana: limpia por defecto (como pulsar H), cabezales ordenables, teclas virtuales simuladas, sin IPs", () => {
  assert.match(html, /<div id="sdtwin" class="win dlg sd-limpio"/);
  assert.match(html, /#sdtwin\.sd-limpio \.sd-bar,#sdtwin\.sd-limpio \.sd-pie\{display:none\}/);
  assert.match(html, /r\.action==='streamdeck'\)\{ openSdTwin\(\{limpio:true\}\)/);
  assert.match(html, /d\.action==='demo-streamdeck'\)\{ openSdTwin\(\{limpio:true\}\)/);
  assert.match(html, /item\('demoSD','Demo StreamDeck…'/);
  for (const g of ["sd-fisico", "sd-gemelo", "sd-eventos"]) assert.match(html, new RegExp("'" + g + "'"));
  assert.match(html, /wireGridSort\(box,id,sdPintar,def\)/);
  assert.match(html, /Teclas virtuales SIMULADAS/);
  assert.match(html, /import \* as Win95StreamDeck from '\/win95-streamdeck-lib\.mjs/);
  assert.match(html, /fr\.src='about:blank'/, "al cerrar, el 3D deja de consumir");
  const bloque = html.slice(html.indexOf("var SDT={"), html.indexOf("var MATRIX_DEMO="));
  assert.ok(bloque.length > 3000);
  assert.ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|serial|Bearer|sc_/.test(bloque), "nada de IPs, series ni claves en el cliente");
  assert.ok(!/position:fixed|z-index:\s*[1-9]\d{3,}/.test(html.slice(html.indexOf("#sdtwin{flex-direction"), html.indexOf("#asistf.win{"))), "nada fijo por encima de los players");
});

// ---- servidor ----
const KV = () => { const m = new Map(); return { get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); } }; };
async function cookie(tipo = "persona") {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-win95-streamdeck-0123456789abcdef";
  return { firma, c: `${COOKIE}=${(await emitir(firma, tipo, "arquitecto")).valor}` };
}
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
function nube(visto) {
  return async (url) => {
    if (String(url).endsWith("/api/estado")) return new Response(JSON.stringify({ ...RAW, visto: visto ?? RAW.visto }), { status: 200, headers: { "content-type": "application/json" } });
    if (String(url).endsWith("/api/face.png")) return new Response(PNG, { status: 200, headers: { "content-type": "image/png", etag: '"abc"' } });
    return new Response("no", { status: 404 });
  };
}

test("API: sin sesión, 401 y no se toca la nube", async () => {
  let llamado = false;
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck"), env: { PUERTA_FIRMA: "x".repeat(40) }, fetchImpl: async () => { llamado = true; return new Response("{}"); } });
  assert.equal(r.status, 401);
  assert.equal(llamado, false);
  const c = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck?cara=1"), env: { PUERTA_FIRMA: "x".repeat(40) }, fetchImpl: async () => { llamado = true; return new Response(PNG); } });
  assert.equal(c.status, 401);
  assert.equal(llamado, false);
});

test("API: con sesión devuelve la telemetría normalizada, privada y sin serie/IP/clave", async () => {
  const { firma, c } = await cookie();
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck", { headers: { Cookie: c } }), env: { PUERTA_FIRMA: firma, CONSUMOS_KV: KV() }, fetchImpl: nube(), ahora: T });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /no-store/);
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.fisico.enLinea, true);
  assert.equal(j.fisico.maquina, "AdmiraNeXT01");
  assert.equal(typeof j.rttMs, "number");
  assert.ok(!/CL00X0Y0Z000|10\.0|sc_[a-f0-9]{16}/.test(JSON.stringify(j)));
});

test("API: nube caída → ok con «sin datos», y la cara se sirve como PNG privado", async () => {
  const { firma, c } = await cookie();
  const caida = async () => { throw new Error("red"); };
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck", { headers: { Cookie: c } }), env: { PUERTA_FIRMA: firma }, fetchImpl: caida, ahora: T });
  const j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.fisico.ok, false);
  const cara = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck?cara=1", { headers: { Cookie: c } }), env: { PUERTA_FIRMA: firma }, fetchImpl: nube(), ahora: T });
  assert.equal(cara.status, 200);
  assert.equal(cara.headers.get("content-type"), "image/png");
  assert.match(cara.headers.get("cache-control"), /no-store/);
  assert.equal((await cara.arrayBuffer()).byteLength, PNG.byteLength);
  const sin = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck?cara=1", { headers: { Cookie: c } }), env: { PUERTA_FIRMA: firma }, fetchImpl: caida });
  assert.equal(sin.status, 502);
});

test("el servidor solo LEE: únicas llamadas son GET a admira.store (no manda nada al deck ni a los players)", async () => {
  const { firma, c } = await cookie();
  const vistos = [];
  const f = async (url, init) => { vistos.push([String(url), (init && init.method) || "GET"]); return nube()(url); };
  await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck", { headers: { Cookie: c } }), env: { PUERTA_FIRMA: firma }, fetchImpl: f, ahora: T });
  await onRequestGet({ request: new Request("https://www.admira.live/api/win95/streamdeck?cara=1", { headers: { Cookie: c } }), env: { PUERTA_FIRMA: firma }, fetchImpl: f, ahora: T });
  assert.ok(vistos.length >= 2);
  for (const [u, m] of vistos) { assert.equal(m, "GET"); assert.match(u, /^https:\/\/www\.admira\.store\/objeto\/stream-deck\/api\/(estado|face\.png)$/); }
  const src = readFileSync(join(raiz, "functions/api/win95/streamdeck.js"), "utf8");
  assert.ok(!/onRequestPost|onRequestPut|method:\s*"P/.test(src));
});
