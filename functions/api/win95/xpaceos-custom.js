/** Editor Custom de XpaceOS: inventario registrado y Xpacios guardados por usuario. */
import { sesion, kv } from "../../_lanzadera.js";
import { verificar, leerCookie, sha256hex } from "../../_puerta.js";
import { buildSnapshot, safeText } from "../../_teamadmirer.mjs";
import { pantalla, externo, fijo } from "../../../win95-xpaceos-canales.mjs";
import { mandar } from "../../_xpaceos-custom-mando.js";
import { VERTICALES, estadoVertical } from "../../_verticales-philips.js";
import { estadoCustomFoldPhones } from "./foldphones.js";

const H = { "Cache-Control": "private, no-store", Vary: "Cookie", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" };
const json = (d, s = 200) => Response.json(d, { status: s, headers: H });
const ID = /^[a-z]+:[a-z0-9][a-z0-9._-]{0,99}$/i;
const UUID = /^[a-f0-9-]{36}$/i;
const caches = new WeakMap();
let cola = Promise.resolve();
function exclusivo(fn) { const p = cola.then(fn, fn); cola = p.catch(() => {}); return p; }

async function usuario(request, env, f, escritura = false) {
  const u = await sesion(request, env, f, { escritura });
  if (!u.ok) return { error: u.status || 401 };
  if (!["persona", "google"].includes(u.tipo)) return { error: 403 };
  let s = u.email || "";
  if (u.tipo === "persona") s = (await verificar(env.PUERTA_FIRMA, leerCookie(request)))?.s || "";
  if (!s) return { error: 401 };
  return { clave: "xpaceos-custom-privado/v1/" + await sha256hex(String(s).trim().toLowerCase()) };
}
function almacen(env) {
  if (env?.OJOS_R2) return {
    async get(k) { const o = await env.OJOS_R2.get(k); return o ? JSON.parse(await o.text()) : null; },
    async put(k, v) { await env.OJOS_R2.put(k, JSON.stringify(v)); },
  };
  const k = kv(env);
  if (k) return {
    async get(key) { const v = await k.get(key); return v ? JSON.parse(v) : null; },
    async put(key, v) { await k.put(key, JSON.stringify(v)); },
  };
  return null;
}
function tipo(d) {
  const id = d.id.split(":")[1] || "";
  if (d.category === "fleet") return /^(macstudio|macmini|mbp14|mbp16)$/.test(id) ? "pilar" : "ordenador";
  if (d.category === "signage") return "player";
  if (/^(iphone-|samsung-fold|galaxy-z-fold)/.test(id)) return "movil";
  if (id === "taza") return "taza";
  if (id === "eink-sy11-ab") return "pantalla";
  if (d.category === "sensor") return "sensor";
  if (/-fan-/.test(id)) return "ventilador";
  return d.category === "monitor" ? "pantalla" : "iot";
}
export function proyectar(d) {
  if (!d || !ID.test(String(d.id || "")) || !safeText(d.id, 110)) return null;
  const [pref, id] = [d.id.slice(0, d.id.indexOf(":")), d.id.slice(d.id.indexOf(":") + 1)];
  const estado = ["playing", "paused", "stalled", "standby", "online"].includes(d.state) ? "online" : d.state === "offline" ? "offline" : "desconocido";
  let control = null, canal = null;
  if (pref === "iot" && ["iphone-duo-fisico", "samsung-fold"].includes(id)) { control = "foldphones"; canal = id; }
  else if (pref === "iot" && pantalla(id) && !externo(id)) { control = "iot"; canal = id; }
  else if (pref === "signage" && !externo(id)) { control = "player"; canal = id; }
  else if (pref === "fleet" && /^admiranext0[1-5]$/.test(id)) { control = "energia"; }
  const capacidades = control === "foldphones" ? ["foldphones"] :
    control === "iot" ? (fijo(id) ? (id === "eink-sy11-ab" ? ["elegir", "seguir"] : ["elegir"]) : ["next", "prev", "mute", "unmute", "elegir"]) :
    control === "player" ? ["next", "prev", "mute", "unmute"] : control === "energia" ? ["energia"] : [];
  return { id: d.id, nombre: safeText(d.name) || id, tipo: tipo(d), estado,
    ultimaSenal: Number.isFinite(d.lastSeen) ? d.lastSeen : null,
    ubicacion: safeText(d.location?.name) || safeText(d.location?.city) || "",
    contenido: safeText(d.content) || "", control, canal, capacidades };
}
async function inventario(ctx, forzar = false) {
  const { env, fetchImpl: f = fetch, snapshot } = ctx;
  const owner = env && typeof env === "object" ? env : null;
  const c = owner && caches.get(owner);
  if (!forzar && c && Date.now() - c.at < 10000) return c.p;
  const p = (async () => {
    const [snap, phones, monitores] = await Promise.all([
      snapshot ? snapshot() : buildSnapshot({ env, fetchImpl: f, now: Date.now() }),
      snapshot ? null : estadoCustomFoldPhones(env, f).catch(() => null),
      Promise.all(Object.entries(VERTICALES).map(async ([v, pc]) => {
        const e = snapshot ? null : await estadoVertical(env, pc, Date.now()).catch(() => null);
        const a = e?.agente;
        return { id: "monitor:philips-" + v.toLowerCase(), name: "Philips vertical " + v + " · AdmiraNeXT" + pc, category: "monitor",
          state: a ? (a.activo ? (a.presente ? "online" : "offline") : "offline") : "unknown", lastSeen: Number.isFinite(a?.t) ? a.t : null };
      })),
    ]);
    const raw = [...(snap.devices || []), ...monitores];
    const mapa = new Map();
    for (const d of raw) { const x = proyectar(d); if (x) mapa.set(x.id, x); }
    for (const eq of ["iphone-duo-fisico", "samsung-fold"]) {
      const d = mapa.get("iot:" + eq), n = phones?.[eq];
      if (!d || !n) continue;
      if (n.conectado) d.estado = "online";
      else if (d.estado !== "online" && n.estado === "desconectado") d.estado = "offline";
      if (Number.isFinite(n.ultimaSenal)) d.ultimaSenal = Math.max(d.ultimaSenal || 0, n.ultimaSenal);
    }
    const fuentes = (snap.sources || []).map(s => ({ id: safeText(String(s.id)), estado: safeText(String(s.status)) }));
    return { dispositivos: [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true })), fuentes, actualizado: Date.now() };
  })();
  if (owner) { caches.set(owner, { at: Date.now(), p }); p.catch(() => { if (caches.get(owner)?.p === p) caches.delete(owner); }); }
  return p;
}

export async function onRequestGet(ctx) {
  const { request, env, fetchImpl: f = fetch } = ctx;
  const u = await usuario(request, env, f);
  if (u.error) return json({ ok: false }, u.error);
  const store = almacen(env);
  if (!store) return json({ ok: false, error: "No hay almacenamiento disponible." }, 503);
  try {
    const q = new URL(request.url).searchParams;
    const guardado = await store.get(u.clave) || { revision: 0, xpacios: [] };
    if (q.has("guardados")) return json({ ok: true, ...guardado });
    const inv = await inventario(ctx, q.has("actualizar"));
    return json({ ok: true, ...inv, ...guardado });
  } catch { return json({ ok: false, error: "No se pudo cargar el editor Custom." }, 503); }
}

export async function onRequestPost(ctx) {
  const { request, env, fetchImpl: f = fetch } = ctx;
  if (request.headers.get("Origin") !== new URL(request.url).origin || request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json")
    return json({ ok: false }, 403);
  const u = await usuario(request, env, f, true);
  if (u.error) return json({ ok: false }, u.error);
  const store = almacen(env);
  if (!store) return json({ ok: false, error: "No hay almacenamiento disponible." }, 503);
  let b;
  try { const raw = await request.text(); if (raw.length > 60000) return json({ ok: false }, 413); b = JSON.parse(raw); }
  catch { return json({ ok: false }, 400); }
  if (!b || typeof b !== "object" || Array.isArray(b)) return json({ ok: false }, 400);

  try {
    if (b.op === "orden") {
      const inv = await inventario(ctx);
      const d = inv.dispositivos.find(x => x.id === b.dispositivo);
      if (!d) return json({ ok: false, error: "Dispositivo desconocido." }, 404);
      if (!d.capacidades.includes(b.accion) || !["iot", "player"].includes(d.control))
        return json({ ok: false, error: "Este dispositivo no admite esa instrucción." }, 400);
      if (b.accion === "elegir" && (!Number.isInteger(b.indice) || b.indice < 0 || b.indice > 999 || typeof b.contenido !== "string"))
        return json({ ok: false }, 400);
      return await mandar({ request, env, f, d, accion: b.accion, indice: b.indice, contenido: b.contenido });
    }
    if (!["guardar", "borrar"].includes(b.op)) return json({ ok: false }, 400);
    const inv = b.op === "guardar" ? await inventario(ctx).catch(() => ({ dispositivos: [] })) : null;
    return await exclusivo(async () => {
      const actual = await store.get(u.clave) || { revision: 0, xpacios: [] };
      if (b.revision !== actual.revision) return json({ ok: false, error: "Los Xpacios han cambiado en otra ventana. Vuelve a cargarlos.", ...actual }, 409);
      let lista = [...actual.xpacios], id = b.id;
      if (b.op === "borrar") {
        if (!lista.some(x => x.id === id)) return json({ ok: false, error: "Xpacio desconocido." }, 404);
        lista = lista.filter(x => x.id !== id);
      } else {
        const x = b.xpacio;
        const nombre = typeof x?.nombre === "string" ? x.nombre.trim() : "";
        if (!nombre || nombre.length > 80 || safeText(nombre, 80) !== nombre) return json({ ok: false, error: "Escribe un nombre válido (máximo 80 caracteres) sin direcciones ni secretos." }, 400);
        if (!Array.isArray(x.elementos) || x.elementos.length > 60) return json({ ok: false, error: "Máximo 60 dispositivos por Xpacio." }, 400);
        const previo = id ? lista.find(y => y.id === id) : null;
        if (id && (!UUID.test(String(id)) || !previo)) return json({ ok: false, error: "Xpacio desconocido." }, 404);
        const conocidos = new Set(inv.dispositivos.map(d => d.id));
        for (const e of actual.xpacios.flatMap(y => y.elementos)) conocidos.add(e.dispositivo);
        const vistos = new Set(), elementos = [];
        for (const e of x.elementos) {
          if (!e || !conocidos.has(e.dispositivo)) return json({ ok: false, error: "Solo se pueden añadir dispositivos dados de alta en la plataforma." }, 400);
          if (vistos.has(e.dispositivo) || typeof e.x !== "number" || typeof e.y !== "number" || !Number.isFinite(e.x) || !Number.isFinite(e.y) || e.x < 0 || e.x > 1 || e.y < 0 || e.y > 1)
            return json({ ok: false, error: "Posición o dispositivo no válido." }, 400);
          vistos.add(e.dispositivo);
          elementos.push({ dispositivo: e.dispositivo, x: Math.round(e.x * 10000) / 10000, y: Math.round(e.y * 10000) / 10000 });
        }
        if (lista.some(y => y.id !== id && y.nombre.toLowerCase() === nombre.toLowerCase())) return json({ ok: false, error: "Ya tienes un Xpacio con ese nombre." }, 409);
        if (!previo && lista.length >= 30) return json({ ok: false, error: "Máximo 30 Xpacios guardados." }, 400);
        id ||= crypto.randomUUID();
        const nuevo = { id, nombre, elementos, actualizado: Date.now() };
        lista = previo ? lista.map(y => y.id === id ? nuevo : y) : [...lista, nuevo];
      }
      const siguiente = { revision: actual.revision + 1, xpacios: lista };
      await store.put(u.clave, siguiente);
      return json({ ok: true, ...siguiente, id: b.op === "borrar" ? null : id });
    });
  } catch { return json({ ok: false, error: "No se pudo completar la operación." }, 503); }
}
