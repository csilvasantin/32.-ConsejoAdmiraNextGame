/** Despertar Mix. Cloudflare orquesta los mecanismos existentes; solo la telemetría confirma la emisión. */
import { sesion, kv } from "../../_lanzadera.js";
import { encolar } from "./proyeccion-iot.js";
import { MIX_DISPOSITIVOS } from "../../../win95-xpaceos-mix.mjs";
import { fpUrl } from "../../../win95-foldphones-lib.mjs";
import { ESPERA_DESPERTAR, ESPERA_NUBE, planDespertar, lecturaMix, elegirLectura, limpiarId, textoSeguro, tiempoMix } from "../../../win95-xpaceos-despertar-lib.mjs";

import { canalFold, esFold } from "../../_fold-nube.js";

const STORE = "https://api.admira.store/";
const PREF = "xpaceos:despertar-mix:v1:";
const J = (d, status = 200) => new Response(JSON.stringify(d), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store",
    "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" }
});
const dispositivo = id => MIX_DISPOSITIVOS.find(d => d.id === id) || null;

function almacen(env) {
  if (env?.OJOS_R2) return {
    async get(k) { const o = await env.OJOS_R2.get(PREF + k); return o ? JSON.parse(await o.text()) : null; },
    async put(k, v) { await env.OJOS_R2.put(PREF + k, JSON.stringify(v)); }
  };
  const s = kv(env);
  if (!s) return null;
  return {
    async get(k) { const v = await s.get(PREF + k); return v ? JSON.parse(v) : null; },
    async put(k, v) { await s.put(PREF + k, JSON.stringify(v), { expirationTtl: 86400 }); }
  };
}
async function leer(f, url, ms = 5000) {
  try {
    const r = await f(url, { headers: { accept: "application/json" }, credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(ms) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
async function enviar(f, p) {
  const action = crypto.randomUUID();
  try {
    const r = await f(STORE + "locations/cmd", {
      method: "POST", credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(6000),
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: p.screen, screen: p.screen, cmd: p.cmd, action })
    });
    if (!r.ok) return { via: p.via, ok: false };
    const d = await r.json().catch(() => null);
    return { via: p.via, ok: d?.ok === true, ...(d?.ok === true ? { screen: p.screen,
      action: typeof d.action === "string" ? d.action : action } : {}) };
  } catch { return { via: p.via, ok: false }; }
}
async function telemetria(f, d, ahora, censo) {
  const canales = [d.canal, ...(d.alias || [])];
  const raws = await Promise.all(canales.map(c => leer(f, STORE + "signage/now?screen=" + c)));
  const lecturas = canales.map((c, i) => lecturaMix(c, raws[i], censo, ahora));
  if (!lecturas.some(x => x.fresco && x.estado === "listo")) {
    const alt = await leer(f, "https://mcp-tv.admira.store/now?screens=" + canales.join(","), 4500);
    for (const x of Array.isArray(alt?.screens) ? alt.screens : []) {
      const i = canales.indexOf(x?.screen);
      if (i < 0 || x.online !== true || !Number.isFinite(x.age_s) || x.age_s < 0 || x.age_s > 120) continue;
      const p = x.playing;
      if (!p) continue;
      const visto = ahora - x.age_s * 1000;
      const base = raws[i] || {};
      const mismo = base.item && limpiarId(base.item.id) === limpiarId(p.id);
      const raw = {
        ...base, lastSeen: visto, standby: !!x.standby,
        health: mismo ? base.health : null,
        item: { ...(mismo ? base.item : {}), id: p.id, title: p.title, type: p.kind || p.type,
          visible: p.visible, ...(p.paused === true ? { playback: { state: "paused" } } : {}) }
      };
      if (visto >= lecturas[i].visto) lecturas[i] = lecturaMix(x.screen, raw, censo, ahora);
    }
  }
  return lecturas;
}

function publico(d, o, extra = {}) {
  if (!o) return { id: d.id, estado: "pendiente" };
  return { id: d.id, orden: o.id, inicio: o.inicio, estado: o.fase || "iniciando",
    vias: (o.envios || []).filter(x => x.ok).map(x => x.via), ...extra };
}

const respaldos = new Map();
async function enviarRespaldo(f, env, s, d, original) {
  const clave = d.id + ":" + original.id;
  if (respaldos.has(clave)) return respaldos.get(clave);
  const tarea = (async () => {
    const actual = await s.get("orden:" + d.id);
    if (!actual || actual.id !== original.id || actual.respaldo) return actual || original;
    actual.respaldo = true;
    actual.navegador = !actual.yaEmitia;
    await s.put("orden:" + d.id, actual);
    const envios = await Promise.all(planDespertar(d).filter(x => x.respaldo && x.via !== "navegador").map(async x => {
      if (x.via === "usb") {
        let ok = false;
        try { ok = await encolar(env, x.equipo); } catch {}
        return { via: "usb", ok };
      }
      return enviar(f, x);
    }));
    actual.envios = [...(actual.envios || []), ...envios];
    const ultima = await s.get("orden:" + d.id);
    if (ultima?.id === actual.id) await s.put("orden:" + d.id, actual);
    return actual;
  })();
  respaldos.set(clave, tarea);
  try { return await tarea; } finally { respaldos.delete(clave); }
}

export async function consultar(f, s, d, ahora, censo, env = null) {
  let o = await s.get("orden:" + d.id);
  if (!o || ahora - o.inicio > 86400000) return publico(d, null);
  if (o.nube && env?.FOLD_NUBE) {
    const n = await canalFold(env, d.id, "estado", { orden: o.id }, true);
    const a = n.status === 200 ? n.d.acuse : null;
    const extra = n.status === 200 ? { nube: { vinculado: !!n.d.vinculado, notificaciones: !!n.d.notificaciones, android: !!n.d.android } } : {};
    if (a?.fresco && a.estado === "reproduciendo")
      return { ...publico(d, o, extra), estado: "listo", titulo: a.titulo, visto: a.ts, confirmacion: "reproduciendo" };
    if (!o.respaldo) {
      const espera = extra.nube && !extra.nube.vinculado ? 10000 : ESPERA_NUBE;
      if (ahora - o.inicio < espera)
        return { ...publico(d, o, extra), estado: a?.fresco && a.estado === "descargando" ? "descargando" : "iniciando" };
      if (ahora - o.inicio <= ESPERA_DESPERTAR) o = await enviarRespaldo(f, env, s, d, o);
    }
  }
  const [lecturas, nav] = await Promise.all([telemetria(f, d, ahora, censo), s.get("acuse:" + d.id)]);
  let l = elegirLectura(lecturas, o.inicio, !!o.yaEmitia);
  if (nav?.orden === o.id && ahora - nav.ts <= 30000) {
    if (nav.estado === "listo") l = { visto: nav.ts, titulo: nav.titulo, estado: "listo", canal: d.canal };
    else if (!l || l.estado !== "listo") l = { visto: nav.ts, titulo: "", estado: nav.estado, canal: d.canal };
  }
  let out = publico(d, o);
  if (l?.estado === "listo") return { ...out, estado: "listo", titulo: l.titulo, visto: l.visto };

  let motivo = "";
  const mac = (o.envios || []).find(x => x.via === "mac" && x.ok);
  let flota = o.necesitaFlota === true;
  if (mac) {
    const a = await leer(f, STORE + "locations/cmd/ack?id=" + encodeURIComponent(mac.screen) +
      "&action=" + encodeURIComponent(mac.action) + "&_=" + ahora, 3500);
    if (a?.seen && a.ack?.status === "failed" && a.ack.action === mac.action) { motivo = "rechazo"; flota = true; }
  }
  if (nav?.orden === o.id && nav.estado === "fallo" && !l) motivo = "sincontenido";
  if (nav?.orden === o.id && nav.estado === "cerrado") motivo = "cerrado";
  const enviado = (o.envios || []).some(x => x.ok);
  if (!enviado && d.id !== "mix-mbp14") motivo = "envio";
  if (!enviado && d.id === "mix-mbp14" && ahora - o.inicio > 15000) motivo = "envio";

  if (ahora - o.inicio >= ESPERA_DESPERTAR) motivo ||= "espera";
  if (motivo) return { ...out, estado: "fallo", motivo, flota: false };
  return { ...out, estado: l?.estado && ["descargando", "protector", "pausa", "oculto", "sincontenido"].includes(l.estado) ? l.estado : (nav?.orden === o.id && nav.estado === "descargando" ? "descargando" : "iniciando"), flota };
}

export async function lista(f, d) {
  const resultado = [];
  const vistos = new Set();
  const anadir = (x, origen) => {
    if (!x) return;
    const raw = x.asset || x.url || "";
    const url = fpUrl(raw);
    if (!url || vistos.has(limpiarId(x.stockId || x.id) + "|" + url)) return;
    const tipo = String(x.assetType || x.type || x.tipo || "").toLowerCase();
    const image = tipo === "image" || /\.(png|jpe?g|gif|webp|avif)(?:[?#]|$)/i.test(url);
    const video = tipo === "video" || /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(url);
    if (!image && !video) return;
    vistos.add(limpiarId(x.stockId || x.id) + "|" + url);
    resultado.push({ id: textoSeguro(limpiarId(x.stockId || x.id), 120), titulo: textoSeguro(x.title || x.titulo || ""),
      tipo: image ? "image" : "video", url, segundos: Math.min(600, Math.max(3, Number(x.seconds) || 12)),
      descarga: "pendiente", origen });
  };
  for (const c of [d.canal, ...(d.alias || [])]) {
    const [p, e] = await Promise.all([
      leer(f, "https://admira.tv/api/playlist?screen=" + c + "&player=1&lang=es"),
      leer(f, "https://brain.digitalavatar.ai/control/playlist/?screen=" + c)
    ]);
    for (const x of [...(Array.isArray(e?.items) ? e.items : []), ...(Array.isArray(p?.auto) ? p.auto : []),
      ...(Array.isArray(p?.draft?.items) ? p.draft.items : [])].slice(0, 30)) {
      if (x?.asset || x?.url) anadir(x, c);
      else if (x) {
        const id = limpiarId(x.stockId || x.id);
        if (/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(id)) {
          const meta = await leer(f, "https://stock.admira.store/stock/" + id + "/meta.json", 3000);
          if (meta) anadir({ ...meta, id }, c);
        }
      }
    }
    if (resultado.length) return resultado;
  }
  // Canal sin lista propia: usar contenido actual de otro player de Mix o una pieza anterior del mismo móvil.
  if (d.id === "mix-fold5") {
    const anterior = await leer(f, STORE + "signage/now?screen=" + d.canal);
    const id = limpiarId(anterior?.item?.id);
    if (/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(id)) {
      const meta = await leer(f, "https://stock.admira.store/stock/" + id + "/meta.json", 3000);
      if (meta) anadir({ ...meta, id }, d.canal);
    }
  }
  if (!resultado.length) {
    const otro = d.id === "mix-fold8" ? MIX_DISPOSITIVOS[0] : MIX_DISPOSITIVOS[2];
    for (const c of [otro.canal, ...(otro.alias || [])]) {
      const p = await leer(f, "https://admira.tv/api/playlist?screen=" + c + "&player=1&lang=es");
      for (const x of [...(Array.isArray(p?.auto) ? p.auto : []), ...(Array.isArray(p?.draft?.items) ? p.draft.items : [])].slice(0, 30)) anadir(x, c);
      if (resultado.length) break;
    }
  }
  return resultado;
}

const persona = u => u.ok && (u.tipo === "persona" || u.tipo === "google");
function origen(request) {
  return request.headers.get("Origin") === new URL(request.url).origin &&
    request.headers.get("Content-Type")?.split(";")[0].trim() === "application/json";
}

export async function onRequestGet({ request, env, fetchImpl: f = fetch, ahora = Date.now() }) {
  const u = await sesion(request, env, f);
  if (!u.ok) return J({ ok: false }, u.status);
  if (!persona(u)) return J({ ok: false }, 403);
  const s = almacen(env);
  if (!s) return J({ ok: false }, 503);
  try {
    const q = new URL(request.url).searchParams;
    if (q.has("receptor")) {
      const d = dispositivo(q.get("receptor"));
      if (!d) return J({ ok: false }, 400);
      await presencia(s, d.id, ahora);
      const o = await s.get("orden:" + d.id);
      if (!o || !o.navegador || ahora - o.inicio > 90000 || ahora < o.inicio - 3000)
        return J({ ok: true, orden: null });
      return J({ ok: true, orden: { id: o.id, inicio: o.inicio } });
    }
    if (q.has("lista")) {
      const d = dispositivo(q.get("lista"));
      if (!d) return J({ ok: false }, 400);
      const o = await s.get("orden:" + d.id);
      if (!o || o.id !== q.get("orden") || ahora - o.inicio > 86400000) return J({ ok: false }, 409);
      const items = await lista(f, d);
      const version = await huella(JSON.stringify(items.map(x => [x.id, x.url, x.tipo, x.segundos, x.titulo])));
      const etag = '"' + version + '"';
      if (q.get("version") === version) return J({ ok: true, sinCambios: true, version });
      return new Response(JSON.stringify({ ok: true, version, items }), { status: 200,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", etag } });
    }
    const guardadas = await Promise.all(MIX_DISPOSITIVOS.map(d => s.get("orden:" + d.id)));
    if (!guardadas.some(Boolean)) return J({ ok: true, ahora, dispositivos: Object.fromEntries(MIX_DISPOSITIVOS.map(d => [d.id, publico(d, null)])) });
    const censo = await leer(f, STORE + "signage/screens");
    const filas = await Promise.all(MIX_DISPOSITIVOS.map(d => consultar(f, s, d, ahora, censo, env)));
    return J({ ok: true, ahora, dispositivos: Object.fromEntries(filas.map(x => [x.id, x])) });
  } catch { return J({ ok: false }, 503); }
}

async function huella(t) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function presencia(s, id, ahora) {
  const p = await s.get("presencia:" + id);
  if (!p || ahora - tiempoMix(p.ts) >= 60000) await s.put("presencia:" + id, { ts: ahora });
}

const enCurso = new Map();
export async function onRequestPost({ request, env, fetchImpl: f = fetch, ahora = Date.now() }) {
  if (!origen(request)) return J({ ok: false }, 403);
  const u = await sesion(request, env, f, { escritura: true });
  if (!u.ok) return J({ ok: false }, u.status);
  if (!persona(u)) return J({ ok: false }, 403);
  let b;
  try {
    const t = await request.text();
    if (t.length > 4000) return J({ ok: false }, 413);
    b = JSON.parse(t);
  } catch { return J({ ok: false }, 400); }
  if (!b || typeof b !== "object" || Array.isArray(b)) return J({ ok: false }, 400);
  const s = almacen(env);
  if (!s && b.simular !== true) return J({ ok: false }, 503);
  try {
    if (b.receptor != null) {
      const d = dispositivo(b.receptor);
      if (!d || !["descargando", "listo", "fallo", "cerrado"].includes(b.estado)) return J({ ok: false }, 400);
      const o = await s.get("orden:" + d.id);
      if (!o || b.orden !== o.id || (!o.navegador && !o.local)) return J({ ok: false }, 409);
      if (ahora - o.inicio > 86400000) return J({ ok: false }, 410);
      if (b.estado === "listo" && (!limpiarId(b.id) || b.local !== true || b.fullscreen !== true)) return J({ ok: false }, 400);
      await s.put("acuse:" + d.id, { orden: o.id, estado: b.estado, id: textoSeguro(limpiarId(b.id), 120),
        titulo: textoSeguro(b.titulo || ""), ts: ahora });
      return J({ ok: true });
    }
    if (Object.keys(b).some(k => !["dispositivos", "simular"].includes(k))) return J({ ok: false }, 400);
    const ids = b.dispositivos === undefined ? MIX_DISPOSITIVOS.map(d => d.id) : b.dispositivos;
    if (!Array.isArray(ids) || !ids.length || ids.length > 3 || new Set(ids).size !== ids.length || ids.some(id => !dispositivo(id)))
      return J({ ok: false }, 400);
    if (b.simular !== undefined && typeof b.simular !== "boolean") return J({ ok: false }, 400);
    const elegidos = ids.map(dispositivo);
    if (b.simular === true) return J({ ok: true, simulado: true, plan: elegidos.map(d => ({ id: d.id, ordenes: planDespertar(d) })) });

    const clave = env?.OJOS_R2 || env?.RECORTE_KV || env;
    if (enCurso.has(clave)) return J({ ok: false, error: "ocupado" }, 409);
    enCurso.set(clave, true);
    try {
      const nubeInicial = new Map();
      // La primera acción para cada Fold es guardar su orden en Cloudflare.
      await Promise.all(elegidos.filter(d => esFold(d.id)).map(async d => {
        const anterior = await s.get("orden:" + d.id);
        if (anterior && ahora - anterior.inicio >= 0 && ahora - anterior.inicio < 5000) return;
        const id = crypto.randomUUID();
        const r = env?.FOLD_NUBE ? await canalFold(env, d.id, "enviar", { accion: "wake", id }, true) : { status: 503, d: {} };
        nubeInicial.set(d.id, { id, ok: r.status === 200 && r.d.ok === true });
      }));
      const censo = await leer(f, STORE + "signage/screens");
      const filas = await Promise.all(elegidos.map(async d => {
        const anterior = await s.get("orden:" + d.id);
        if (anterior && ahora - anterior.inicio >= 0 && ahora - anterior.inicio < 5000) return publico(d, anterior);
        const nube = nubeInicial.get(d.id);
        const plan = planDespertar(d);
        if (nube?.ok) {
          const o = { id: nube.id, inicio: ahora, yaEmitia: false, envios: [{ via: "nube", ok: true }],
            nube: true, respaldo: false, navegador: false, local: false };
          await s.put("orden:" + d.id, o);
          return publico(d, o);
        }
        const lecturas = await telemetria(f, d, ahora, censo);
        const actual = elegirLectura(lecturas);
        const nativo = actual?.estado === "listo";
        const o = { id: crypto.randomUUID(), inicio: ahora, yaEmitia: nativo, envios: [], navegador: false, local: d.id === "mix-mbp14" };
        if (esFold(d.id)) {
          await s.put("orden:" + d.id, o);
          const final = await enviarRespaldo(f, env, s, d, o);
          return publico(d, final);
        }
        const envios = await Promise.all(plan.filter(x => x.via === "mac").map(x => enviar(f, x)));
        o.envios = envios;
        // Sin navegador registrado, dejar una orden breve solo si no hay otra vía.
        if (d.id === "mix-mbp14") o.necesitaFlota = !envios.some(x => x.ok);
        await s.put("orden:" + d.id, o);
        return publico(d, o, { flota: !!o.necesitaFlota });
      }));
      const censo2 = censo;
      const todos = await Promise.all(MIX_DISPOSITIVOS.map(async d => {
        const x = filas.find(y => y.id === d.id);
        return x || consultar(f, s, d, ahora, censo2, env);
      }));
      return J({ ok: true, ahora, dispositivos: Object.fromEntries(todos.map(x => [x.id, x])) }, 202);
    } finally { enCurso.delete(clave); }
  } catch { return J({ ok: false }, 503); }
}
