// r249 (Carlos, 5-dic-2026 12:11): la casilla de cada DeepAgent en /deepagents enseña su máquina real, el encargo
// en curso y la miniatura de su última prueba (proof of play).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { tituloCorto, delAgente, elegirTarea, ultimaEvidencia, fichaDe } from "./deepagents-evidencia-lib.mjs";
import { construir, onRequestGet } from "./functions/api/deepagents/evidencia.js";

const AHORA = 1796469600;
const IMG = "https://api.yokup.com/media/fleet/220da22e7577d5fd.png?yk_exp=1796558400&yk_firma=x";
const T8144 = "[entrega] equipo=macbookpro16 agente=oraculo modo=cli abrir_si_cerrada=si\nPrueba interna Jobs → Oráculo (Carlos, 5-dic-2026 12:11 Madrid): dibuja la bandera de Chipre en ASCII (fondo blanco, silueta de la isla en cobre).\n⏰ Fecha límite: hoy";
const items = [
  { id: 8144, ts: 1796469168, status: "blocked", target_persona: "Oraculo", target_machine: "macbookpro16", etiqueta: "#8144.12.05", text: "[entrega] equipo=macbookpro16 agente=oraculo modo=cli abrir_si_cerrada=si\nPrueba interna Jobs → Oráculo (Carlos, 5-dic-2026 12:11 Madrid): d" },
  { id: 8143, ts: 1796469108, status: "done", target_persona: "Oraculo", target_machine: "macbookpro16", etiqueta: "#8143.12.05", text: "x" },
  { id: 7970, ts: 1796000000, status: "blocked", target_persona: "Oraculo", target_machine: "macbookpro16", etiqueta: "#7970.11.30", text: "viejo" },
  { id: 9, ts: 1796469999, status: "pending", target_persona: "Neo", target_machine: "macstudio", text: "otro agente" },
];

test("tituloCorto: 3-8 palabras de qué es, sin [entrega] ni paréntesis", () => {
  assert.equal(tituloCorto(T8144), "dibuja la bandera de Chipre en ASCII");
  assert.equal(tituloCorto("Retoma #8107: en Win95, los encargos de consejero a DeepAgent tienen que salir como CLI").split(" ").length <= 8, true);
  assert.match(tituloCorto("uno dos tres cuatro cinco seis siete ocho nueve diez"), /^uno dos tres cuatro cinco seis siete ocho…$/);
  assert.equal(tituloCorto(""), "");
  assert.equal(tituloCorto("conéctate a 100.101.192.1 y mira"), "", "nada de IPs en la tarjeta");
});

test("elegirTarea: el en curso más reciente; si no, el más reciente de 24 h; si no, nada", () => {
  const l = delAgente(items, "Oraculo");
  assert.deepEqual(l.map((i) => i.id), [8144, 8143, 7970]);
  assert.equal(elegirTarea(l, AHORA).id, 8144);
  const conCurso = [{ id: 1, ts: 10, status: "in_progress" }, { id: 2, ts: 20, status: "done" }];
  assert.equal(elegirTarea(conCurso, AHORA).id, 1);
  assert.equal(elegirTarea([{ id: 3, ts: AHORA - 90000, status: "done" }], AHORA), null);
});

test("ultimaEvidencia: la más reciente con imagen de api.yokup.com; ignora otras URLs", () => {
  const ev = ultimaEvidencia([
    { id: 8144, etiqueta: "#8144.12.05", evidencias: [{ image: IMG, captured_at: 5, titulo: "Bandera", momento: "cierre" }, { image: "https://malo.example/x.png", captured_at: 9 }] },
    { id: 8143, evidencias: [{ image: IMG + "2", captured_at: 3 }] },
  ]);
  assert.equal(ev.encargo, 8144); assert.equal(ev.image, IMG); assert.equal(ev.titulo, "Bandera");
  // la captura de highscore (más reciente) no es la prueba; el cierre gana al proceso aunque sea más antiguo
  const mix = ultimaEvidencia([
    { id: 8146, evidencias: [{ image: IMG + "h", captured_at: 99, titulo: "#8146 · Highscore al cierre", momento: "cierre" }, { image: IMG + "p", captured_at: 98, titulo: "diagnóstico", momento: "proceso" }] },
    { id: 8144, evidencias: [{ image: IMG, captured_at: 50, titulo: "Bandera de Chipre", momento: "cierre" }] },
  ]);
  assert.equal(mix.encargo, 8144); assert.equal(mix.image, IMG); assert.equal("rango" in mix, false);
  assert.equal(ultimaEvidencia([{ id: 1, evidencias: [{ image: IMG, captured_at: 1, titulo: "Highscore real", momento: "inicio" }] }]), null);
  assert.equal(ultimaEvidencia([{ id: 1, evidencias: [] }]), null);
  assert.equal(ultimaEvidencia(null), null);
});

test("construir: tarea + proof of play de cada agente, con la llave de panel solo en el servidor", async () => {
  const vistos = [];
  const f = async (url, o = {}) => {
    vistos.push([String(url), (o.headers || {}).authorization || ""]);
    const u = new URL(url);
    if (u.pathname.endsWith("/api/public/inbox")) return { ok: true, json: async () => ({ ok: true, items: items.filter((i) => i.target_persona === u.searchParams.get("persona")) }) };
    const id = Number(u.pathname.split("/").pop());
    return { ok: true, json: async () => ({ ok: true, item: { id, text: id === 8144 ? T8144 : "x", evidencias: id === 8144 ? [{ image: IMG, captured_at: 1796469332793, titulo: "Bandera de Chipre", momento: "cierre", inbox_id: 8144 }] : [] } }) };
  };
  const r = await construir({ env: { ADMIRA_TELEGRAM_PANEL_KEY: "llave-de-prueba" }, fetchImpl: f, ahoraS: AHORA });
  assert.equal(r.ok, true);
  const o = r.agentes.Oraculo;
  assert.equal(o.tarea.encargo, 8144); assert.equal(o.tarea.estado, "blocked"); assert.equal(o.tarea.maquina, "macbookpro16");
  assert.equal(o.tarea.titulo, "dibuja la bandera de Chipre en ASCII");
  assert.equal(o.evidencia.image, IMG); assert.equal(o.evidencia.encargo, 8144);
  assert.equal(r.agentes.Neo.tarea.encargo, 9);
  assert.equal(r.agentes.Trinity.tarea, null);
  assert.ok(vistos.some(([u, a]) => u.includes("/bot-inbox/8144") && a === "Bearer llave-de-prueba"));
  assert.ok(!JSON.stringify(r).includes("llave-de-prueba"), "la llave nunca sale en la respuesta");
  assert.ok(vistos.length <= 50, "tope de subpeticiones del Worker");
});

test("construir sin llave de panel: sigue dando la tarea y avisa del detalle que falta", async () => {
  const f = async (url) => ({ ok: true, json: async () => ({ ok: true, items: items.filter((i) => i.target_persona === new URL(url).searchParams.get("persona")) }) });
  const r = await construir({ env: {}, fetchImpl: f, ahoraS: AHORA });
  assert.equal(r.agentes.Oraculo.tarea.encargo, 8144);
  assert.equal(r.agentes.Oraculo.evidencia, null);
  assert.ok(r.sin_detalle > 0);
});

test("la bandeja caída no rompe: ok=false y fichas vacías", async () => {
  const r = await construir({ env: {}, fetchImpl: async () => ({ ok: false }), ahoraS: AHORA });
  assert.equal(r.ok, false); assert.equal(r.agentes.Oraculo.tarea, null);
});

test("el endpoint es privado: sin sesión, 401", async () => {
  const res = await onRequestGet({ request: new Request("https://www.admira.live/api/deepagents/evidencia"), env: {}, fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  assert.equal(res.status, 401);
});

function cargaEstado() {
  const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL("./assets/deepagents-estado.js", import.meta.url), "utf8"), ctx);
  return ctx.DeepAgentsEstado;
}
const ORACULO = {
  agente: "Oráculo", maquina: "MacMini", maquinas: ["MacMini", "MacBook Pro 16"],
  superficies: [{ tipo: "cli", maquina: "MacBookPro16", fuente: "pulso" }, { tipo: "cli", maquina: "MacMini", fuente: "pulso" }],
  queHace: { tipo: "en_curso", id: "#8144", maquina: "MBP16", otraMaquina: true },
};

test("máquina por defecto: la del trabajo real si hay latido allí; si no, la fija", () => {
  const DA = cargaEstado();
  const fijo = DA.fijoDe("Oraculo");
  assert.equal(fijo.maquina, "MacMini");
  const ev = { tarea: { encargo: 8144, estado: "blocked", maquina: "macbookpro16", ts: AHORA } };
  assert.equal(DA.maquinaPredeterminada(ORACULO, fijo, ev, AHORA + 600), "MacBookPro16");
  // sin ev: la API de la flota (queHace en curso en otra máquina)
  assert.equal(DA.maquinaPredeterminada(ORACULO, fijo, null, AHORA), "MacBookPro16");
  // el encargo es de hace más de 24 h → la fija
  assert.equal(DA.maquinaPredeterminada(ORACULO, fijo, { tarea: { maquina: "macbookpro16", ts: AHORA - 90000 } }, AHORA), "MacMini");
  // el agente no tiene latido en esa máquina → la fija (no se inventa)
  const sinMBP = { ...ORACULO, maquinas: ["MacMini"], superficies: [{ tipo: "cli", maquina: "MacMini", fuente: "pulso" }], queHace: null };
  assert.equal(DA.maquinaPredeterminada(sinMBP, fijo, ev, AHORA), "MacMini");
  assert.equal(DA.maquinaPredeterminada(null, fijo, ev, AHORA), "MacMini");
  // Neo en su MacStudio de siempre no cambia
  assert.equal(DA.maquinaPredeterminada({ agente: "Neo", maquina: "MacStudio", superficies: [] }, DA.fijoDe("Neo"), { tarea: { maquina: "macstudio", ts: AHORA } }, AHORA), "MacStudio");
});

test("tarea vacía: «#8144 · dibuja la bandera de Chipre en ASCII · bloqueado»", () => {
  const DA = cargaEstado();
  assert.equal(DA.tareaDeEncargo({ encargo: 8144, titulo: "dibuja la bandera de Chipre en ASCII", estado: "blocked" }), "#8144 · dibuja la bandera de Chipre en ASCII · bloqueado");
  assert.equal(DA.tareaDeEncargo({ encargo: 8150, titulo: "", estado: "in_progress" }), "#8150 · en curso");
  assert.equal(DA.tareaDeEncargo(null), "");
});

test("la ficha pinta tarea, estado y miniatura clicable (index.html carga las versiones nuevas)", () => {
  const js = readFileSync(new URL("./deepagents/deepagents.js", import.meta.url), "utf8");
  assert.match(js, /DA\.maquinaPredeterminada\(t, fijo, ev\)/);
  assert.match(js, /DA\.tareaDeEncargo\(ev && ev\.tarea\)/);
  assert.match(js, /el\("a", "ag-prueba"\)/);
  assert.match(js, /fetch\(EVIDENCIA/);
  const html = readFileSync(new URL("./deepagents/index.html", import.meta.url), "utf8");
  assert.match(html, /deepagents\.js\?v=20261205-r249-prueba/);
  assert.match(html, /deepagents-estado\.js\?v=20261205-r249-prueba/);
});
