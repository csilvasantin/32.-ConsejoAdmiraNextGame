import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { aplicar, normalizarEstado, estadoVacio, textoParaEnviar, contieneSecretoIdea, slug, CARPETA_RAIZ, KV_KEY, MAX_ENVIO_CONSEJERO } from "./win95-ideas-lib.mjs";
import { onRequestGet, onRequestPost } from "./functions/api/win95/ideas.js";
import { emitir, COOKIE } from "./functions/_puerta.js";

const dir = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(dir, "windows95/index.html"), "utf8");
const FIRMA = "z".repeat(48);
const kvMem = () => { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); }, m }; };
const cookie = async (tipo = "persona") => COOKIE + "=" + (await emitir(FIRMA, tipo, "carlos")).valor;
const req = (method, c, body) => new Request("https://www.admira.live/api/win95/ideas", {
  method, headers: { ...(c ? { Cookie: c } : {}), ...(body ? { "content-type": "application/json", Origin: "https://www.admira.live" } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

test("carpetas e ideas: crear, editar, mover, borrar", () => {
  let r = aplicar(estadoVacio(), { op: "carpeta", nombre: "Planeta 2027" }, { ahora: 1000 });
  assert.equal(r.ok, true); assert.equal(r.item.id, "planeta-2027");
  assert.equal(aplicar(r.estado, { op: "carpeta", nombre: "planeta 2027" }).ok, false);
  r = aplicar(r.estado, { op: "idea", carpeta: "planeta-2027", titulo: "Mapa de Xperiencers", texto: "capas" }, { ahora: 2000 });
  const id = r.item.id; assert.equal(r.item.estado, "borrador");
  assert.equal(aplicar(r.estado, { op: "borrar-carpeta", id: "planeta-2027" }).ok, false, "no se borra con ideas dentro");
  r = aplicar(r.estado, { op: "editar", id, texto: "capas y relieve", carpeta: CARPETA_RAIZ });
  assert.equal(r.item.carpeta, CARPETA_RAIZ); assert.equal(r.item.texto, "capas y relieve");
  r = aplicar(r.estado, { op: "borrar-carpeta", id: "planeta-2027" }); assert.equal(r.ok, true);
  r = aplicar(r.estado, { op: "borrar", id }); assert.equal(r.estado.ideas.length, 0);
  assert.equal(aplicar(r.estado, { op: "borrar-carpeta", id: CARPETA_RAIZ }).ok, false, "General no se borra");
});

test("el historial marca Con el Consejo y Misión enviada", () => {
  let r = aplicar(null, { op: "idea", titulo: "Idea A" });
  const id = r.item.id;
  r = aplicar(r.estado, { op: "evento", id, tipo: "consejero", a: "Steve Jobs" });
  assert.equal(r.item.estado, "consejo");
  r = aplicar(r.estado, { op: "evento", id, tipo: "mision", a: "Neo · MacStudio", encargo: 8100 });
  assert.equal(r.item.estado, "mision"); assert.equal(r.item.historial.at(-1).encargo, 8100);
  assert.equal(aplicar(r.estado, { op: "evento", id, tipo: "otro" }).ok, false);
});

test("sin secretos: se rechazan tokens, IPs y contraseñas", () => {
  assert.equal(contieneSecretoIdea("ghp_abcdef123"), true);
  assert.equal(contieneSecretoIdea("entra en 192.168.1.5"), true);
  assert.equal(contieneSecretoIdea("password: hola"), true);
  assert.equal(contieneSecretoIdea("idea normal para el Consejo"), false);
  assert.equal(aplicar(null, { op: "idea", titulo: "x clave", texto: "Bearer abcdefghijkl" }).ok, false);
});

test("normalizar tolera basura y textos para enviar respetan los topes", () => {
  assert.deepEqual(normalizarEstado("{no json").ideas, []);
  assert.equal(normalizarEstado({ ideas: [{ id: "idea-1", carpeta: "nada", titulo: "T" }] }).ideas[0].carpeta, CARPETA_RAIZ);
  assert.equal(slug("Ñandú Árbol!"), "nandu-arbol");
  const idea = { titulo: "T", texto: "x".repeat(5000) };
  assert.ok(textoParaEnviar(idea).length <= MAX_ENVIO_CONSEJERO);
  assert.ok(textoParaEnviar(idea, { para: "mision" }).length <= 1500);
  assert.match(textoParaEnviar({ titulo: "Snap", texto: "" }, { para: "mision", carpeta: "UX" }), /Misión desde Nuevas Ideas: Snap \(carpeta «UX»\)/);
});

test("endpoint: sin sesión 401; con sesión guarda en KV; agente de solo lectura no escribe", async () => {
  const kv = kvMem();
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: kv };
  assert.equal((await onRequestGet({ request: req("GET"), env })).status, 401);
  assert.equal((await onRequestPost({ request: req("POST", null, { op: "carpeta", nombre: "UX" }), env })).status, 401);
  const c = await cookie();
  const r = await onRequestPost({ request: req("POST", c, { op: "carpeta", nombre: "UX" }), env });
  assert.equal(r.status, 200);
  assert.ok(kv.m.get(KV_KEY).includes('"ux"'));
  const g = await (await onRequestGet({ request: req("GET", c), env })).json();
  assert.equal(g.persistencia, "kv"); assert.deepEqual(g.carpetas.map((x) => x.id), ["general", "ux"]);
  const ag = await cookie("agente");
  assert.equal((await onRequestPost({ request: req("POST", ag, { op: "carpeta", nombre: "Otra" }), env })).status, 403);
  const bad = await onRequestPost({ request: req("POST", c, { op: "idea", titulo: "ssh", texto: "ssh-ed25519 AAAA" }), env });
  assert.equal(bad.status, 400);
});

test("index.html: Nuevas Ideas cuelga de Conversaciones (antes Sin publicar) y abre su ventana", () => {
  // t158u: la carpeta se llama Conversaciones; Sin publicar es su primera subcarpeta y luego Nuevas Ideas.
  // t1584u (12-dic-2026): «Ideas del Consejo» (planes de los contenidos del Stock con #idea) va detrás y es la última.
  assert.match(html, /<div class="mfsubs" id="mfUnpubSubs" data-parent="unpub"><div class="mf mf-child" id="mfUnpubVer"[^]*?<div class="mf mf-child" id="mfIdeas"[^]*?<div class="mf mf-child mf-last" id="mfIdeasTag"/);
  assert.match(html, /import \* as Win95IdeasUI from '\/win95-ideas-ui\.mjs/);
  assert.match(html, /function abrirNuevasIdeas\(\)/);
  assert.match(html, /qs\('#mfIdeas'\)/);
});

test("trabajo y entrega se conservan ante eventos tardíos y al normalizar KV", () => {
  let r = aplicar(null, { op: "idea", titulo: "Piloto" });
  const id = r.item.id;
  const evento = (tipo) => { r = aplicar(r.estado, { op: "evento", id, tipo, encargo: 123 }); return r; };
  assert.equal(aplicar(r.estado, { op: "evento", id, tipo: "entrega" }).ok, false);
  evento("consejero"); evento("mision"); evento("trabajo");
  assert.equal(r.item.estado, "trabajando");
  evento("mision"); evento("consejero");
  assert.equal(r.item.estado, "trabajando");
  evento("entrega"); evento("mision"); evento("consejero");
  assert.equal(r.item.estado, "entregado");
  const st = normalizarEstado(JSON.stringify(r.estado));
  assert.equal(st.ideas[0].estado, "entregado");
  assert.ok(st.ideas[0].historial.some((e) => e.tipo === "trabajo"));
  assert.ok(st.ideas[0].historial.some((e) => e.tipo === "entrega"));
  assert.equal(aplicar(st, { op: "evento", id, tipo: "trabajo" }).ok, false);
});
