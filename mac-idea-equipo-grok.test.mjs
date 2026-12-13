// Misión de cada idea escrita por Grok (Carlos, 13-dic-2026 08:29): una vez por idea, bajo demanda, con tope diario y cerrojo.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KV_KEY, LIMITE_DIARIO, MAX_INTENTOS, ESPERA_REINTENTO_MS, MAX_GENERAR, asignar, encargoMision, validarMision, aplicarGrok, necesitaGrok, vistaEquipo, normalizarEstado } from "./win95-idea-equipo-lib.mjs";
import { onRequestGet, _olvidarMemoria, hayGrok, diaMadrid, PREFIJO_DIA, PREFIJO_LOCK } from "./functions/api/win95/idea-equipo.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { IA_ACTIVA } from "./win95-idea-adjuntos-lib.mjs";

const FIRMA = "z".repeat(48);
const lista = Array.from({ length: 6 }, (_, i) => "1797" + String(900 - i).padStart(9, "0") + "-g" + i);
const stock = { items: lista.map((id, i) => ({ id, num: 2400 - i, title: "Idea número " + i + " con agentes de IA", comment: "Idea número " + i + "\n#ideaSteve", tags: i === 0 ? ["ideasteve", "good", "idea"] : ["good", "idea"] })) };
const f = async (u) => (String(u).includes("stock") ? new Response(JSON.stringify(stock), { status: 200 }) : new Response("no", { status: 404 }));
const MISION = "Quiero que la idea se entienda de un vistazo, así que hay que reducirla a una sola promesa clara. Con Walt Disney buscamos la emoción y con Mira Murati fijamos qué hace y qué no hace la IA. Sabremos que ha mejorado cuando alguien nuevo la entienda enseguida.";
function montar({ clave = true, grok = async () => ({ content: MISION, llm: "grok-4.6" }) } = {}) {
  const kv = new Map(); const store = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } };
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: store, ...(clave ? { XAI_API_KEY: "xai-clave-de-prueba" } : {}) };
  const llamadas = [];
  const generarImpl = async (enc) => { llamadas.push(enc); return grok(enc); };
  let t = Date.UTC(2026, 11, 13, 8, 0, 0);
  const ir = async (generar = [], opc = {}) => {
    const puerta = await emitir(FIRMA, "agente", "woz");
    const url = "https://www.admira.live/api/win95/idea-equipo?ids=" + lista.join(",") + (generar.length ? "&generar=" + generar.join(",") : "");
    const r = await onRequestGet({ request: new Request(url, { headers: { Cookie: COOKIE + "=" + puerta.valor } }), env, fetchImpl: f, generarImpl: opc.sinImpl ? undefined : generarImpl, ahoraImpl: () => t });
    return r.json();
  };
  return { kv, env, llamadas, ir, avanzar: (ms) => { t += ms; }, ahora: () => t };
}

test("la IA de pago del resto del módulo de ideas sigue desactivada (PR #831/#833 intactos)", () => {
  assert.equal(IA_ACTIVA, false);
});

test("sin tocar nada: sin ?generar= no se llama a Grok y las pendientes salen con misión vacía (la UI dice «pensando»)", async () => {
  _olvidarMemoria(); const m = montar();
  const d = await m.ir([]);
  assert.equal(m.llamadas.length, 0);
  assert.equal(d.equipos[lista[0]].mision, "");
  assert.equal(d.equipos[lista[0]].pendiente, true);
  assert.equal(d.grok.disponible, true);
});

test("genera solo la idea visible y la siguiente (máximo " + MAX_GENERAR + "), no las 6 de golpe", async () => {
  _olvidarMemoria(); const m = montar();
  const d = await m.ir([lista[0], lista[1], lista[2], lista[3]]);
  assert.equal(m.llamadas.length, MAX_GENERAR);
  assert.equal(d.grok.generadas, 2);
  assert.equal(d.equipos[lista[0]].motor, "grok");
  assert.equal(d.equipos[lista[0]].mision, MISION);
  assert.equal(d.equipos[lista[1]].motor, "grok");
  assert.equal(d.equipos[lista[2]].pendiente, true);
  assert.equal(d.equipos[lista[2]].mision, "");
});

test("una sola vez por idea: no se regenera, ni al repetir ni tras la espera", async () => {
  _olvidarMemoria(); const m = montar();
  await m.ir([lista[0]]);
  assert.equal(m.llamadas.length, 1);
  m.avanzar(3 * 3600 * 1000);
  const d = await m.ir([lista[0]]);
  assert.equal(m.llamadas.length, 1);
  assert.equal(d.equipos[lista[0]].motor, "grok");
  assert.equal(JSON.parse(m.kv.get(KV_KEY)).equipos[lista[0]].motor, "grok");
});

test("el encargo va en la voz del responsable, con título, comentario, tags, ayudantes y la regla de no inventar cifras", async () => {
  _olvidarMemoria(); const m = montar();
  await m.ir([lista[0]]);
  const enc = m.llamadas[0];
  assert.equal(enc.rol, "Steve Jobs");                       // #ideaSteve → Jobs
  assert.equal(enc.generacion, "leyendas");
  assert.match(enc.mensaje, /entre 2 y 4 frases/);
  assert.match(enc.mensaje, /no inventes cifras/);
  assert.match(enc.mensaje, /Título: Idea número 0/);
  assert.match(enc.mensaje, /contenido de terceros/);
  const e = JSON.parse(m.kv.get(KV_KEY)).equipos[lista[0]];
  for (const a of e.ayudantes) assert.ok(enc.mensaje.includes(a === "disney" ? "Walt Disney" : "("), a);
});

test("si Grok falla: plantilla de reglas, motor «reglas», y reintento solo pasados 10 minutos", async () => {
  _olvidarMemoria(); let n = 0; const m = montar({ grok: async () => { n++; if (n === 1) throw new Error("503 en xAI"); return { content: MISION, llm: "grok-4.6" }; } });
  const d1 = await m.ir([lista[0]]);
  assert.equal(d1.grok.fallidas, 1);
  assert.equal(d1.equipos[lista[0]].motor, "reglas");
  assert.ok(d1.equipos[lista[0]].mision.length > 20);          // la plantilla se ve
  assert.equal(d1.equipos[lista[0]].pendiente, false);
  assert.equal(d1.equipos[lista[0]].reintentable, false);
  await m.ir([lista[0]]); assert.equal(n, 1);                  // aún no toca
  m.avanzar(ESPERA_REINTENTO_MS + 1000);
  const d2 = await m.ir([]);
  assert.equal(d2.equipos[lista[0]].reintentable, true);
  const d3 = await m.ir([lista[0]]);
  assert.equal(n, 2);
  assert.equal(d3.equipos[lista[0]].motor, "grok");
});

test("sin clave de Grok: plantilla de reglas al momento y nada se llama", async () => {
  _olvidarMemoria(); const m = montar({ clave: false });
  assert.equal(hayGrok(m.env), false);
  const d = await m.ir([lista[0], lista[1]]);
  assert.equal(m.llamadas.length, 0);
  assert.equal(d.grok.disponible, false);
  assert.equal(d.equipos[lista[0]].motor, "reglas");
  assert.ok(d.equipos[lista[0]].mision.length > 20);
  assert.equal(d.equipos[lista[0]].pendiente, false);
});

test("tope diario: al llegar a " + LIMITE_DIARIO + " no se llama más y vale la plantilla", async () => {
  _olvidarMemoria(); const m = montar();
  m.kv.set(PREFIJO_DIA + diaMadrid(m.ahora()), String(LIMITE_DIARIO));
  const d = await m.ir([lista[0], lista[1]]);
  assert.equal(m.llamadas.length, 0);
  assert.equal(d.equipos[lista[0]].pendiente, false);
  assert.ok(d.equipos[lista[0]].mision.length > 20);
  // queda 1: solo se hace 1 aunque se pidan 2, y el contador sube
  _olvidarMemoria(); const m2 = montar();
  m2.kv.set(PREFIJO_DIA + diaMadrid(m2.ahora()), String(LIMITE_DIARIO - 1));
  await m2.ir([lista[0], lista[1]]);
  assert.equal(m2.llamadas.length, 1);
  assert.equal(m2.kv.get(PREFIJO_DIA + diaMadrid(m2.ahora())), String(LIMITE_DIARIO));
});

test("cerrojo: una idea que ya se está generando no se genera otra vez en paralelo", async () => {
  _olvidarMemoria(); const m = montar();
  m.kv.set(PREFIJO_LOCK + lista[0], String(m.ahora() - 5000));
  const d = await m.ir([lista[0]]);
  assert.equal(m.llamadas.length, 0);
  assert.equal(d.equipos[lista[0]].pendiente, true);
  m.avanzar(120000);                                          // el cerrojo caduca
  await m.ir([lista[0]]);
  assert.equal(m.llamadas.length, 1);
  assert.equal(m.kv.has(PREFIJO_LOCK + lista[0]), false);      // se suelta al terminar
});

test("dos peticiones a la vez por la misma idea: una sola llamada a Grok", async () => {
  _olvidarMemoria(); let liberar; const puerta = new Promise((r) => { liberar = r; });
  const m = montar({ grok: async () => { await puerta; return { content: MISION, llm: "grok-4.6" }; } });
  const a = m.ir([lista[0]]); const b = m.ir([lista[0]]);
  await new Promise((r) => setTimeout(r, 30)); liberar();
  await Promise.all([a, b]);
  assert.equal(m.llamadas.length, 1);
});

test("validarMision: 2-4 frases, sin markdown y SIN cifras inventadas", () => {
  assert.equal(validarMision(MISION).ok, true);
  assert.equal(validarMision("Una sola frase larga que no llega a ser una misión de verdad aunque tenga mucho texto.").ok, false);
  const n = validarMision("Hay que llegar a 5000 visitas en 3 días. Y así se sabe que la idea ha mejorado de verdad para todos.", "Idea con agentes");
  assert.equal(n.ok, false); assert.match(n.motivo, /cifra/);
  assert.equal(validarMision("Hay que probar la idea 2382 con calma. Y así se sabe que la idea ha mejorado de verdad para todos.", "Pieza 2382 con agentes").ok, true);
  const md = validarMision("**Misión:** Hacer la demo corta y clara para todos.\n- Medir si alguien la entiende en segundos sin ayuda.");
  assert.equal(md.ok, true); assert.doesNotMatch(md.texto, /\*\*/);
  assert.equal(validarMision("Primera frase buena y larga para pasar. Segunda frase buena y larga. Tercera frase aquí. Cuarta frase aquí. Quinta frase sobra.").texto.split(/(?<=\.)\s/).length, 4);
  assert.equal(validarMision("Mira https://x.com/a para saber más de esto. Y luego haz la demo corta para todos sin más.").ok, false);
});

test("una respuesta con cifras inventadas cuenta como fallo y se queda la plantilla", async () => {
  _olvidarMemoria(); const m = montar({ grok: async () => ({ content: "Conseguiremos 12000 usuarios en 30 días con esta idea. Será un éxito rotundo para todo el equipo.", llm: "grok-4.6" }) });
  const d = await m.ir([lista[0]]);
  assert.equal(d.equipos[lista[0]].motor, "reglas");
  assert.equal(d.grok.fallidas, 1);
});

test("si responde otro modelo que no es Grok, no se acepta", async () => {
  _olvidarMemoria(); const m = montar({ grok: async () => ({ content: MISION, llm: "nvidia-gpt-oss" }) });
  const d = await m.ir([lista[0]]);
  assert.equal(d.equipos[lista[0]].motor, "reglas");
});

test("máximo de intentos y compatibilidad con misiones de reglas guardadas en r569", () => {
  const e = { dueno: "jobs", ayudantes: ["disney", "wozniak"], via: "carga", mision: "Plantilla de r569.", creado: 1 };
  const st = normalizarEstado({ equipos: { "1797000000001-aa": e } });
  const n = st.equipos["1797000000001-aa"];
  assert.equal(n.motor, "reglas"); assert.equal(n.reglas, "Plantilla de r569."); assert.equal(necesitaGrok(n, 0), true);
  for (let i = 0; i < MAX_INTENTOS; i++) aplicarGrok(n, { ok: false }, 1000 + i);
  assert.equal(necesitaGrok(n, 1e12), false);
  assert.equal(n.mision, "Plantilla de r569.");
  assert.equal(aplicarGrok({ motor: "grok", mision: "x" }, { ok: true, texto: "y" }, 1), false);   // nunca se pisa una de Grok
});

test("el endpoint de misiones es el único que usa Grok, sin efectos externos", () => {
  const api = readFileSync(new URL("./functions/api/win95/idea-equipo.js", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.match(api, /preguntarConsejero\(env, \{ rol: enc\.rol[^}]*llm: MODELO_GROK/);
  assert.doesNotMatch(api, /telegram|deepagents|\/api\/win95\/misiones|onRequestPost|IA_ACTIVA/i);
  for (const otro of ["functions/api/win95/ideas-tag.js", "functions/api/win95/ideas.js", "win95-idea-adjuntos-lib.mjs"]) {
    assert.doesNotMatch(readFileSync(new URL("./" + otro, import.meta.url), "utf8"), /idea-equipo|preguntarConsejero/);
  }
});

test("UI: pide solo visible + siguiente (?generar=) y mantiene «pensando» mientras llega", () => {
  const mac = readFileSync(new URL("./assets/mac-hoy.js", import.meta.url), "utf8");
  assert.match(mac, /const visibleYSiguiente = \(\) =>/);
  assert.match(mac, /'&generar=' \+ encodeURIComponent\(quiero\.join\(','\)\)/);
  assert.match(mac, /v\.motor === 'grok'/);
  assert.match(mac, /export const MISION_WIP = 'Work in Progress'/);
  assert.doesNotMatch(mac, /El consejero está pensando la misión…/, 'ya no hay texto genérico: Work in Progress');
  assert.match(readFileSync(new URL("./index.html", import.meta.url), "utf8"), /assets\/mac-hoy\.js\?v=20261213-idea-wip/);
});
