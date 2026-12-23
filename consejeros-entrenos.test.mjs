import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  resolverIdentidadConsejero,
  normalizarEntreno,
  agregarEntreno,
  fusionarEntrenos,
  formatearFechaMadrid,
  resumenDeLista,
  etiquetaAccion,
  guardarEnCacheLocal,
  entrenosLocalesDe,
} from "./consejeros-entrenos-lib.mjs";
import { onRequestGet, onRequestPost } from "./functions/api/consejeros/entrenos.js";

const ROOT = path.resolve(".");

function crearKvMemoria() {
  const store = new Map();
  return {
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, String(v)); },
    _store: store,
  };
}

test("resuelve leyendas, coetáneos y consejeros invitados (Carlo Bonomi #cbonomi)", () => {
  assert.deepEqual(resolverIdentidadConsejero("John Lasseter"), { slug: "john-lasseter", persona: "John Lasseter", hashtag: "jlasseter" });
  assert.deepEqual(resolverIdentidadConsejero("#jlasseter"), { slug: "john-lasseter", persona: "John Lasseter", hashtag: "jlasseter" });
  assert.deepEqual(resolverIdentidadConsejero("walt-disney"), { slug: "walt-disney", persona: "Walt Disney", hashtag: "wdisney" });
  assert.deepEqual(resolverIdentidadConsejero("Carlo Bonomi"), { slug: "carlo-bonomi", persona: "Carlo Bonomi", hashtag: "cbonomi" });
  assert.deepEqual(resolverIdentidadConsejero("#cbonomi"), { slug: "carlo-bonomi", persona: "Carlo Bonomi", hashtag: "cbonomi" });
  assert.deepEqual(resolverIdentidadConsejero("carlo-bonomi"), { slug: "carlo-bonomi", persona: "Carlo Bonomi", hashtag: "cbonomi" });
  assert.equal(resolverIdentidadConsejero("Desconocido"), null);
});

test("normaliza entrenos, sanea URLs y construye resumen legible", () => {
  const item = normalizarEntreno({
    persona: "John Lasseter",
    accion: "activar_ventiladores",
    modo: "videos",
    expertise: "animación 3D",
    tema: "Pixar storytelling",
    maquina: "AdmiraNeXT05",
    ventilador: 1,
    piezas: [
      { id: "stk-1", titulo: "Pixar Behind the Scenes", url: "https://stock.admira.store/v1.mp4", tipo: "video" },
      { id: "stk-2", titulo: "Bad JS link", url: "javascript:alert(1)", tipo: "video" },
    ],
  }, 1798021800000);

  assert.equal(item.slug, "john-lasseter");
  assert.equal(item.hashtag, "jlasseter");
  assert.equal(item.maquinaClave, "05");
  assert.equal(item.ventilador, 1);
  assert.equal(item.piezas.length, 2);
  assert.equal(item.piezas[0].url, "https://stock.admira.store/v1.mp4");
  assert.equal(item.piezas[1].url, undefined, "URL javascript: no debe guardarse");
  assert.match(item.resumen, /AdmiraNeXT05/);
  assert.match(item.resumen, /ventilador 1/);
  assert.match(item.resumen, /Pixar storytelling/);
  assert.equal(etiquetaAccion("importar_shorts", "shorts"), "Importación de Shorts al Stock");
  assert.match(formatearFechaMadrid(item.at), /2026/);
});

test("deduplica envíos accidentales cercanos y conserva entrenos repetidos reales", () => {
  const t0 = 1798021800000;
  const e1 = normalizarEntreno({ persona: "Carlo Bonomi", accion: "activar_ventiladores", modo: "videos", maquina: "AdmiraNeXT05", ventilador: 1, expertise: "economía" }, t0);
  const eDup = normalizarEntreno({ persona: "Carlo Bonomi", accion: "activar_ventiladores", modo: "videos", maquina: "AdmiraNeXT05", ventilador: 1, expertise: "economía" }, t0 + 3000);
  const eReal = normalizarEntreno({ persona: "Carlo Bonomi", accion: "activar_ventiladores", modo: "videos", maquina: "AdmiraNeXT05", ventilador: 1, expertise: "economía" }, t0 + 60000);

  let r = agregarEntreno([], e1);
  assert.equal(r.duplicado, false);
  assert.equal(r.lista.length, 1);

  r = agregarEntreno(r.lista, eDup);
  assert.equal(r.duplicado, true);
  assert.equal(r.lista.length, 1);

  r = agregarEntreno(r.lista, eReal);
  assert.equal(r.duplicado, false);
  assert.equal(r.lista.length, 2);
  assert.equal(r.lista[0].ts, eReal.ts, "más reciente primero");
});

test("caché local y fusión optimista funcionan sin duplicar", () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const e = normalizarEntreno({ slug: "walt-disney", accion: "importar_shorts", modo: "shorts", tema: "Imagineering", piezas: [{ id: "abc123", titulo: "Disney Short", url: "https://www.youtube.com/shorts/abc123", tipo: "short" }] }, 1798022000000);
  guardarEnCacheLocal(storage, e);
  const loc = entrenosLocalesDe(storage, "walt-disney");
  assert.equal(loc.length, 1);
  const merged = fusionarEntrenos([e], loc);
  assert.equal(merged.length, 1);
  assert.equal(resumenDeLista(merged).total, 1);
});

test("API /api/consejeros/entrenos: auth, POST, dedup, GET por slug/tag y resumen", async () => {
  const kv = crearKvMemoria();
  const env = { CHAT_KV: kv, FLEET_TOKEN: "test-token-123" };
  const headersAuth = { Authorization: "Bearer test-token-123", "content-type": "application/json" };

  // 401 sin credenciales
  const r401 = await onRequestGet({ request: new Request("https://www.admira.live/api/consejeros/entrenos?slug=john-lasseter"), env });
  assert.equal(r401.status, 401);

  // 403 origen cruzado
  const r403 = await onRequestPost({
    request: new Request("https://www.admira.live/api/consejeros/entrenos", {
      method: "POST",
      headers: { ...headersAuth, Origin: "https://evil.example" },
      body: JSON.stringify({ persona: "John Lasseter" }),
    }),
    env,
  });
  assert.equal(r403.status, 403);

  // POST entreno de invitado Carlo Bonomi
  const payload = {
    persona: "Carlo Bonomi",
    hashtag: "cbonomi",
    accion: "activar_ventiladores",
    modo: "videos",
    expertise: "economía global",
    tema: "The Economist",
    maquina: "AdmiraNeXT05",
    ventilador: 1,
    piezas: [{ id: "yt-1", titulo: "The Economist Short", url: "https://www.youtube.com/shorts/yt-1", tipo: "short" }],
    ts: 1798021800000,
  };
  const rPost = await onRequestPost({
    request: new Request("https://www.admira.live/api/consejeros/entrenos", {
      method: "POST",
      headers: { ...headersAuth, Origin: "https://www.admira.live" },
      body: JSON.stringify(payload),
    }),
    env,
  });
  assert.equal(rPost.status, 201);
  const dPost = await rPost.json();
  assert.equal(dPost.ok, true);
  assert.equal(dPost.duplicado, false);
  assert.equal(dPost.entreno.slug, "carlo-bonomi");

  // POST duplicado en ventana corta
  const rDup = await onRequestPost({
    request: new Request("https://www.admira.live/api/consejeros/entrenos", {
      method: "POST",
      headers: headersAuth,
      body: JSON.stringify({ ...payload, ts: 1798021802000 }),
    }),
    env,
  });
  assert.equal(rDup.status, 200);
  const dDup = await rDup.json();
  assert.equal(dDup.duplicado, true);

  // GET por tag #cbonomi
  const rGet = await onRequestGet({
    request: new Request("https://www.admira.live/api/consejeros/entrenos?tag=cbonomi", { headers: { Authorization: "Bearer test-token-123" } }),
    env,
  });
  assert.equal(rGet.status, 200);
  const dGet = await rGet.json();
  assert.equal(dGet.total, 1);
  assert.equal(dGet.entrenos[0].tema, "The Economist");

  // GET resumen
  const rRes = await onRequestGet({
    request: new Request("https://www.admira.live/api/consejeros/entrenos?resumen=1", { headers: { Authorization: "Bearer test-token-123" } }),
    env,
  });
  const dRes = await rRes.json();
  assert.equal(dRes.ok, true);
  assert.equal(dRes.resumen["carlo-bonomi"].total, 1);
});

test("consejero.html y windows95/index.html contienen la integración completa", () => {
  const fichaHtml = fs.readFileSync(path.join(ROOT, "consejero.html"), "utf8");
  const win95Html = fs.readFileSync(path.join(ROOT, "windows95/index.html"), "utf8");
  assert.ok(fichaHtml.includes('persona:"Carlo Bonomi"'), "consejero.html debe incluir al invitado Carlo Bonomi");
  assert.ok(fichaHtml.includes('id="entrenos"'), "consejero.html debe incluir la sección #entrenos");
  assert.ok(win95Html.includes("ueRegistrarEntreno"), "Win95 debe registrar entrenos al lanzarlos");
  assert.ok(win95Html.includes('id="ueVerFicha"'), "Win95 Entreno debe incluir botón Ver ficha");
});
