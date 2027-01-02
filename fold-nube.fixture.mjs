/** Entorno aislado para probar el canal Fold sin teléfonos ni orden real a equipos. */
import worker, { FoldCanal } from "./workers/admira-fold-nube/worker.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { onRequest as middleware } from "./functions/_middleware.js";
import { onRequest as fold } from "./functions/fold-mix/[[path]].js";
import { onRequestPost as canje } from "./functions/api/fold-nube-canje.js";
import * as despertar from "./functions/api/win95/xpaceos-despertar-mix.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const BASE = "https://www.admira.live";
export const PNG = fs.readFileSync(path.join(ROOT, "windows95/icons/win95-192.png"));

export async function entorno({ socket = null } = {}) {
  const firma = "firma-de-prueba-fold-nube-0123456789abcdef";
  const objetos = new Map(), mem = new Map(), enviadas = [], usb = [], pushes = [];
  const envWorker = {};
  envWorker.fetchImpl = async (url, init) => {
    pushes.push({ url: String(url), init });
    return new Response(null, { status: 201 });
  };
  envWorker.FOLD_CANAL = {
    idFromName: n => n,
    get(n) {
      if (!objetos.has(n)) {
        const data = new Map();
        const ctx = { storage: {
          async get(k) { return structuredClone(data.get(k)); },
          async put(k, v) { data.set(k, structuredClone(v)); }
        }, getWebSockets: () => [] };
        if (socket) ctx.getWebSockets = () => socket(n);
        objetos.set(n, { data, obj: new FoldCanal(ctx, envWorker) });
      }
      const o = objetos.get(n).obj;
      return { fetch: r => o.fetch(r) };
    }
  };
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url));
    if (u.pathname === "/locations/cmd" && init.method === "POST") {
      enviadas.push(JSON.parse(init.body)); return Response.json({ ok: true });
    }
    if (u.pathname === "/locations/cmd/ack") return Response.json({ ok: true, seen: false });
    if (u.pathname === "/signage/screens") return Response.json({ screens: [] });
    if (u.pathname === "/signage/now") return Response.json({ ok: true, lastSeen: null, item: null });
    if (u.pathname === "/now") return Response.json({ ok: true, screens: [] });
    if (u.pathname === "/api/playlist") return Response.json({ ok: true, auto: [], draft: { items: [
      { id: "pieza-1", title: "Contenido #Admira 1", asset: "https://stock.admira.store/stock/pieza-1/asset.png", assetType: "image", seconds: 60 },
      { id: "pieza-2", title: "Contenido #Admira 2", asset: "https://stock.admira.store/stock/pieza-2/asset.png", assetType: "image", seconds: 60 }
    ] } });
    if (u.hostname === "stock.admira.store" && u.pathname.endsWith("asset.png")) {
      if (globalThis.__foldDemora) await new Promise(r => setTimeout(r, globalThis.__foldDemora));
      return new Response(PNG, { headers: { "content-type": "image/png" } });
    }
    return Response.json({ ok: false }, { status: 404 });
  };
  const env = {
    PUERTA_FIRMA: firma,
    FOLD_NUBE: { fetch: r => worker.fetch(r, envWorker) },
    RECORTE_KV: {
      async get(k) { return mem.get(k) ?? null; },
      async put(k, v, o) { mem.set(k, v); if (o?.metadata) usb.push(o.metadata); }
    },
    ASSETS: { async fetch(r) {
      const u = new URL(r.url);
      const f = path.join(ROOT, decodeURIComponent(u.pathname));
      if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return new Response("No", { status: 404 });
      return new Response(fs.readFileSync(f), { headers: { "content-type": f.endsWith(".png") ? "image/png" : "application/octet-stream" } });
    } }
  };
  const admin = COOKIE + "=" + (await emitir(firma, "persona", "arquitecto")).valor;
  const reloj = { delta: 0 };
  async function handle(request) {
    const u = new URL(request.url);
    return middleware({ request, env, next: async () => {
      const ctx = { request, env, fetchImpl, ahora: Date.now() + reloj.delta };
      if (u.pathname === "/fold-mix" || u.pathname.startsWith("/fold-mix/")) return fold(ctx);
      if (u.pathname === "/api/fold-nube-canje") return canje(ctx);
      if (u.pathname === "/api/win95/xpaceos-despertar-mix")
        return request.method === "POST" ? despertar.onRequestPost(ctx) : despertar.onRequestGet(ctx);
      return env.ASSETS.fetch(request);
    } });
  }
  async function call(ruta, { body, cookie = admin, token = "", origin = BASE } = {}) {
    const headers = { Accept: "text/html,application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    else if (cookie) headers.Cookie = cookie;
    if (body !== undefined) { headers["Content-Type"] = "application/json"; if (origin) headers.Origin = origin; }
    return handle(new Request(BASE + ruta, { method: body === undefined ? "GET" : "POST", headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) }));
  }
  return { env, envWorker, objetos, mem, enviadas, usb, pushes, admin, reloj, handle, call };
}
