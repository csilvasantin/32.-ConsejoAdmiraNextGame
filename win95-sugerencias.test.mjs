import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sugerenciasPara, proyectoDe, pendientesDe, validarSugerencia, validarSugerencias, lineaSugerencia, componerAccion, esRuido, N_SUGERENCIAS } from "./win95-sugerencias-lib.mjs";
import { onRequestGet } from "./functions/api/win95/sugerencias.js";
import { onRequestPost } from "./functions/api/win95/arquitecto.js";
import { textoMision, destinoArq, accionDe } from "./win95-arquitecto-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const AHORA = Date.parse("2026-11-29T09:00:00Z");
const s = (h) => Math.floor((AHORA - h * 3600e3) / 1000);
const ENC = [
  { id: 7810, status: "pending", ts: s(2), text: "[win95-arquitecto] Crea una bandera ASCII de Brasil" },
  { id: 7809, status: "pending", ts: s(3), text: "[chat-coetaneos] Steve Jobs → Neo" },
  { id: 7706, status: "pending", ts: s(30), text: "Morfeo, soy Jensen. Es sobre «Vuelta al 95» (admira.live/windows95). Carlos ha decidido…" },
  { id: 7707, status: "pending", ts: s(20), text: "Seguimiento del #7706: ¿la has cogido? Vuelta al 95 en windows95" },
  { id: 7650, status: "in_progress", ts: s(40), text: "Titular: ICQGram — que el contador de misiones de Win95 salga de una sola fuente" },
  { id: 7600, status: "done", ts: s(50), text: "Winamp en Win95: tags legibles" },
  { id: 7601, status: "cancelled", ts: s(5), text: "StreamDeck gemelo Terminator" },
];
const OBJ = { proyectos: [
  { id: "admiranext", nombre: "AdmiraNeXT", activo: true, objetivos: { a: "Main en verde: arreglar cache-buster.test", b: "Catálogo único de demos que lean el hub y Documentos del Win95 (#584)", c: "Que la Demo Matrix abra la demo tras Deus" } },
  { id: "dia-a-dia", nombre: "Día a día", activo: true, objetivos: { a: "Congelar seguimientos de Trinity. Lo lleva Jobs.", b: "—", c: "Que Smith mida la carga de admira.store" } },
] };

test("proyecto: el que más sale en sus encargos reales; el foco declarado manda; si no hay datos, el reparto por defecto", () => {
  const r = sugerenciasPara("morfeo-macmini", { encargos: ENC, objetivos: OBJ, ahora: AHORA });
  assert.equal(r.ok, true); assert.equal(r.proyecto, "Win95 Xperience"); assert.equal(r.fuente, "encargos");
  assert.equal(proyectoDe("Neo", { foco: { proyecto: "StreamDeck Terminator" } }).proyecto.id, "streamdeck");
  assert.equal(proyectoDe("Oraculo", { encargos: [] }).fuente, "defecto");
});

test("3 sugerencias: pendientes de su proyecto (sin ecos, sin misiones del Arquitecto ni chats), luego roadmap, luego propuesta", () => {
  const r = sugerenciasPara("morfeo-macmini", { encargos: ENC, objetivos: OBJ, ahora: AHORA });
  assert.equal(r.sugerencias.length, N_SUGERENCIAS);
  assert.deepEqual(r.sugerencias.map((x) => x.tipo), ["pendiente", "pendiente", "roadmap"]);
  assert.deepEqual(r.sugerencias.slice(0, 2).map((x) => x.ref).sort(), ["#7650", "#7706"]);
  assert.ok(!r.sugerencias.some((x) => /bandera|#7707|#7810|#7809/i.test(x.accion + x.ref)));
  assert.match(r.sugerencias[2].accion, /Documentos del Win95|Demo Matrix/);
  for (const x of r.sugerencias) { assert.ok(x.id && x.titulo && x.asunto && x.accion.length >= 5); }
});

test("sin pendientes: roadmap del proyecto y propuestas marcadas «propuesta»; nunca la bandera ASCII", () => {
  const r = sugerenciasPara("trinity-macstudio", { encargos: [], objetivos: null, ahora: AHORA });
  assert.equal(r.sugerencias.length, 3);
  assert.ok(r.sugerencias.every((x) => x.tipo === "propuesta" && x.ref === "propuesta"));
  assert.ok(!r.sugerencias.some((x) => /bandera/i.test(x.accion)));
  assert.equal(esRuido("[prueba vigilante] Crea una bandera ASCII"), true);
});

test("roadmap: fuera las mejoras que un consejero se apunta («Lo lleva…») o que son de otro agente", () => {
  const r = sugerenciasPara("trinity-macstudio", { encargos: [{ id: 1, status: "pending", ts: s(1), text: "Vigilante del MacStudio: latido" }], objetivos: OBJ, ahora: AHORA });
  assert.ok(!r.sugerencias.some((x) => /Lo lleva|Smith/.test(x.accion)));
});

test("pendientesDe: un seguimiento de otro encargo abierto es el mismo hilo", () => {
  const p = pendientesDe(ENC.map((e) => ({ encargo: e.id, estado: e.status, cuandoMs: e.ts * 1000, texto: e.text })), AHORA);
  assert.ok(p.some((e) => e.encargo === 7706)); assert.ok(!p.some((e) => e.encargo === 7707));
});

test("la sugerencia elegida queda escrita en el encargo, sin romper la acción ni el recorte público", () => {
  assert.equal(validarSugerencia({ id: "x" }), null);
  const v = validarSugerencia({ id: "enc-7706<script>", tipo: "pendiente", ref: "#7706", editada: true });
  assert.equal(v.id, "enc-7706script");
  const linea = lineaSugerencia(v);
  assert.match(linea, /encargo pendiente #7706 \[enc-7706script\] \(texto retocado\)/);
  const t = textoMision({ destino: destinoArq("morfeo-macmini"), accion: "Retoma el encargo #7706", ahora: AHORA, origen: linea });
  assert.equal(accionDe(t), "Retoma el encargo #7706");
  assert.match(t, /Sugerencia elegida por Carlos/);
});

async function sesionPersona() {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-sugerencias-0123456789abcdef";
  const cookie = (await emitir(firma, "persona", "arquitecto")).valor;
  return { firma, cookie: `${COOKIE}=${cookie}` };
}

test("POST /api/win95/arquitecto lleva la sugerencia al bot-inbox y la devuelve", async () => {
  const { firma, cookie } = await sesionPersona();
  let enviado = null;
  const fetchImpl = async (url, opts) => { enviado = JSON.parse(opts.body); return new Response(JSON.stringify({ ok: true, id: 9001 }), { status: 200 }); };
  const req = new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers: { cookie, Origin: "https://www.admira.live", "content-type": "application/json" },
    body: JSON.stringify({ para: "morfeo-macmini", accion: "Retoma el encargo #7706", msg_id: "t1", sugerencia: { id: "enc-7706", tipo: "pendiente", ref: "#7706" } }) });
  const r = await onRequestPost({ request: req, env: { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test" }, fetchImpl });
  const j = await r.json();
  assert.equal(r.status, 201); assert.equal(j.ok, true); assert.equal(j.sugerencia, "enc-7706");
  assert.ok(enviado.text.startsWith("[win95-arquitecto] Retoma el encargo #7706"));
  assert.match(enviado.text, /encargo pendiente #7706 \[enc-7706\]/);
});

test("GET /api/win95/sugerencias con sesión: 3 sugerencias del proyecto con la bandeja pública y el roadmap del KV", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = { get: async (k) => (k === "consejo:objetivos-abc:v1" ? JSON.stringify(OBJ) : null) };
  const fetchImpl = async (url) => (String(url).includes("persona=Morfeo") ? new Response(JSON.stringify({ items: ENC }), { status: 200 }) : new Response("{}", { status: 404 }));
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/sugerencias?para=morfeo-macmini", { headers: { cookie } }), env: { PUERTA_FIRMA: firma, CONSUMOS_KV: kv }, fetchImpl });
  const j = await r.json();
  assert.equal(j.ok, true); assert.equal(j.agente, "Morfeo"); assert.equal(j.sugerencias.length, 3);
  const bad = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/sugerencias?para=jobs", { headers: { cookie } }), env: { PUERTA_FIRMA: firma }, fetchImpl });
  assert.equal(bad.status, 400);
});

test("GET /api/win95/sugerencias: detrás del login y con destino válido", async () => {
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/sugerencias?para=neo-macstudio"), env: {}, fetchImpl: async () => new Response("{}", { status: 401 }) });
  assert.equal(r.status, 401);
});

test("Win95: el compositor pinta 3 sugerencias que se marcan como casillas (1, 2 o 3); Ctrl/Cmd+Enter solo envía con texto", () => {
  assert.match(html, /var SUG_URL='\/api\/win95\/sugerencias'/);
  assert.match(html, /id="arqSgL" role="listbox" tabindex="0"/);
  assert.match(html, /setAttribute\('aria-multiselectable','true'\)/);
  assert.match(html, /if\(vacio&&hay\) sugAlternar\(\); else enviarArq\(\);/);
  assert.match(html, /if\(e\.key==='Enter'\|\|e\.key===' '\)\{ e\.preventDefault\(\); sugAlternar\(\);/);
  assert.match(html, /o\.addEventListener\('click',function\(\)\{ SUG\.i=i; sugAlternar\(i\); \}\)/);
  assert.match(html, /qs\('#arqPara'\)\.addEventListener\('change'/);
  assert.match(html, /sugerencias:sugEnvio\(txt\)/);
  assert.doesNotMatch(html, /SUG\.elegida|sugAceptar/);
  assert.doesNotMatch(html, /placeholder="[^"]*bandera ASCII/);
});

test("varias sugerencias: se juntan en el cuerpo en el orden de la lista y todas quedan anotadas en el encargo", () => {
  const xs = [{ accion: "Retoma el encargo #7706" }, { accion: "Mejora b) de AdmiraNeXT" }, { accion: "Propuesta X" }];
  assert.equal(componerAccion([xs[0]]), "Retoma el encargo #7706");
  assert.equal(componerAccion(xs), "Misiones (3), en este orden:\n1) Retoma el encargo #7706\n2) Mejora b) de AdmiraNeXT\n3) Propuesta X");
  assert.equal(componerAccion([]), "");
  // El navegador compone igual que la librería.
  assert.match(html, /'Misiones \('\+xs\.length\+'\), en este orden:\\n'\+xs\.map\(function\(x,i\)\{ return \(i\+1\)\+'\) '\+x\.accion; \}\)\.join\('\\n'\)/);
  const v = validarSugerencias([{ id: "enc-1", tipo: "pendiente", ref: "#1" }, { id: "enc-1", tipo: "pendiente", ref: "#1" }, { id: "abc-a", tipo: "roadmap", ref: "AdmiraNeXT a)" }, { id: "p1", tipo: "propuesta" }, { id: "p2", tipo: "propuesta" }]);
  assert.deepEqual(v.map((x) => x.id), ["enc-1", "abc-a", "p1"]);
  assert.equal(validarSugerencias({ id: "solo", tipo: "propuesta" }).length, 1);
  const l = lineaSugerencia(v);
  assert.match(l, /^Sugerencias elegidas por Carlos en la Bandeja \(3\): encargo pendiente #1 \[enc-1\]; roadmap AdmiraNeXT a\) \[abc-a\]; propuesta del proyecto \[p1\]\.$/);
});

test("POST con 2 sugerencias marcadas: las dos llegan al encargo y vuelven en la respuesta", async () => {
  const { firma, cookie } = await sesionPersona();
  let enviado = null;
  const fetchImpl = async (url, opts) => { enviado = JSON.parse(opts.body); return new Response(JSON.stringify({ ok: true, id: 9002 }), { status: 200 }); };
  const req = new Request("https://www.admira.live/api/win95/arquitecto", { method: "POST", headers: { cookie, Origin: "https://www.admira.live", "content-type": "application/json" },
    body: JSON.stringify({ para: "trinity-macstudio", accion: componerAccion([{ accion: "Retoma el encargo #7748" }, { accion: "Que el vigilante publique un latido" }]), msg_id: "t2",
      sugerencias: [{ id: "enc-7748", tipo: "pendiente", ref: "#7748" }, { id: "prop-flota-1", tipo: "propuesta", ref: "propuesta" }] }) });
  const r = await onRequestPost({ request: req, env: { PUERTA_FIRMA: firma, ADMIRA_TELEGRAM_PANEL_KEY: "k-test" }, fetchImpl });
  const j = await r.json();
  assert.equal(r.status, 201); assert.deepEqual(j.sugerencias, ["enc-7748", "prop-flota-1"]);
  assert.ok(enviado.text.startsWith("[win95-arquitecto] Misiones (2), en este orden:"));
  assert.match(enviado.text, /\[enc-7748\]; propuesta del proyecto \[prop-flota-1\]/);
});
