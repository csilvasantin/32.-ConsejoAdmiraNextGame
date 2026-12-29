/**
 * /api/win95/xpaceos-emision — Clonado, Extendido y Normal reales en los players admira.tv de Planeta.
 *   GET                      → lo que emite cada player de Planeta y la última orden con su veredicto por pantalla.
 *   GET ?poster=<id pantalla> → cartel de la pieza que ese player dice emitir (respaldo del previo).
 *   POST { modo, referencia, pantallas } → envía la orden a los players. El contenido lo decide el servidor
 *        a partir de lo que emite la referencia; el navegador no elige piezas, canales ni órdenes.
 *   POST { accion: "respaldo" } → si un player rechazó el arranque sincronizado del Clonado, reenvía loop<N>.
 * Acceso: sesión de persona o Google y los AdmiraNeXT01–05 con credencial de dispositivo vigente (como callao-3d).
 * Nunca público, invitados ni kiosco. Sin IPs ni claves.
 */
import { sesion } from "../../_lanzadera.js";
import { kvAsignacion } from "../../_win95-asignacion.js";
import { CANALES_PLANETA, canalPlayer, MODOS_EMISION, ADELANTO_MS, MAX_COLUMNAS, ESPERA_TELEMETRIA_MS, emisionPlayer, ordenEmision, ordenRestaurar, veredictoPantalla, numValido, idStock } from "../../../win95-xpaceos-emision-lib.mjs";

const STORE = "https://api.admira.store/";
const COLAS = [STORE + "locations/cmd", "https://brain.digitalavatar.ai/locations/cmd"];
const RELOJ = "https://brain.digitalavatar.ai/sync/clock";
const STOCK = "https://stock.admira.store/stock/";
const KEY = "win95:xpaceos-emision:planeta";
const MIN_ENTRE = 4000;
const PRIVADO = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", ...PRIVADO } });
const IDS = Object.keys(CANALES_PLANETA);
const nombre = (id) => { const m = /admiranext(0\d)(-v|-b)?$/.exec(id); return m ? (m[2] === "-v" ? "V" + m[1] : "AdmiraNeXT" + m[1] + (m[2] ? " · Der" : "")) : id; };
let memoria = null;
export function _olvidarEmision() { memoria = null; }

async function acceso(request, env, f) {
  const s = await sesion(request, env, f, { dispositivo: true });
  if (!s.ok) return s;
  if (s.tipo === "persona" || s.tipo === "google" || (s.tipo === "dispositivo" && /^0[1-5]$/.test(s.pc))) return s;
  return { ok: false, status: 403 };
}

async function traer(f, url, ms = 6000) {
  try { const r = await f(url, { headers: { accept: "application/json" }, credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(ms) }); return r.ok ? await r.json() : null; } catch { return null; }
}
async function mandar(f, screen, cmd) {
  for (const cola of COLAS) {
    try {
      const r = await f(cola, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: screen, screen, cmd }), credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(5000) });
      if (r.status >= 400 && r.status < 500) return { ok: false, motivo: "La cola de órdenes rechazó el envío (" + r.status + ")" };
      const d = r.ok ? await r.json().catch(() => null) : null;
      if (d && d.ok === true) return { ok: true, accion: typeof d.action === "string" && /^[A-Za-z0-9_.:-]{4,80}$/.test(d.action) ? d.action : null };
      if (d) return { ok: false, motivo: "La cola de órdenes no aceptó el envío" };
    } catch {}
  }
  return { ok: false, motivo: "Cola de órdenes de admira.tv no disponible" };
}

async function leerPlayers(f, ahora, ids = IDS) {
  const [censo, ...raws] = await Promise.all([traer(f, STORE + "signage/screens"), ...ids.map((id) => traer(f, STORE + "signage/now?screen=" + canalPlayer(id)))]);
  const vistos = {};
  for (const s of (censo && Array.isArray(censo.screens) ? censo.screens : [])) vistos[s.screen] = Number(s.last_seen) || 0;
  const out = {};
  ids.forEach((id, i) => { out[id] = emisionPlayer(raws[i], vistos[canalPlayer(id)], ahora); });
  return { players: out, leido: !!censo || raws.some(Boolean) };
}

// KV puede tardar hasta 60 s en propagarse: el navegador devuelve una copia FIRMADA de la última orden.
const enc = new TextEncoder();
async function hmac(env, cuerpo) {
  const k = await crypto.subtle.importKey("raw", enc.encode("xpaceos-emision\0" + String(env.PUERTA_FIRMA || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(cuerpo)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function firmar(env, o) {
  if (!o || String(env.PUERTA_FIRMA || "").length < 32) return null;
  const cuerpo = JSON.stringify(o);
  return { cuerpo, firma: await hmac(env, cuerpo) };
}
async function abrir(env, c) {
  if (!c || typeof c.cuerpo !== "string" || typeof c.firma !== "string" || String(env.PUERTA_FIRMA || "").length < 32) return null;
  const esperada = await hmac(env, c.cuerpo);
  let dif = esperada.length ^ c.firma.length;
  for (let i = 0; i < esperada.length; i++) dif |= esperada.charCodeAt(i) ^ (c.firma.charCodeAt(i) || 0);
  if (dif) return null;
  try { return JSON.parse(c.cuerpo); } catch { return null; }
}
async function leerEstado(env, copia) {
  const store = kvAsignacion(env);
  let kv = null;
  try { const raw = store ? await store.get(KEY) : null; kv = raw ? JSON.parse(raw) : null; } catch {}
  const cands = [kv, memoria, await abrir(env, copia)].filter((o) => o && o.v);
  return cands.sort((a, b) => b.v - a.v)[0] || null;
}
async function guardarEstado(env, o) {
  memoria = o;
  const store = kvAsignacion(env);
  if (store) await store.put(KEY, JSON.stringify(o), { expirationTtl: 30 * 86400 });
}

async function pieza(f, e) {
  const meta = e.id ? await traer(f, STOCK + e.id + "/meta.json") : null;
  const tags = meta && Array.isArray(meta.tags) ? meta.tags.map(String) : [];
  const par = tags.find((t) => /^par-/.test(t));
  const ids = [e.id, par ? idStock(par.slice(4)) : "", meta ? idStock(meta.externalRef) : ""].filter(Boolean);
  let num = e.bucle || (meta && meta.id === e.id && !meta.oculto ? Number(meta.num) : null);
  if (!numValido(num)) num = null;
  if (num && !e.bucle && !["video", "animation", "image"].includes(String(meta.type))) num = null;
  return { num, ids: [...new Set(ids)], titulo: e.titulo || (meta && String(meta.title || "").slice(0, 120)) || "" };
}

async function evaluar(f, o, players, ahora) {
  if (!o) return null;
  const pantallas = {};
  await Promise.all(Object.entries(o.pantallas).map(async ([id, p]) => {
    let v;
    if (p.sinPlayer) v = { estado: "sin-player", motivo: p.motivo };
    else {
      let acuse = null;
      const reciente = ahora - p.enviado < ESPERA_TELEMETRIA_MS + 60000;
      if (p.ok && p.accion && reciente) {
        const r = await traer(f, COLAS[0] + "/ack?id=" + canalPlayer(id) + "&action=" + encodeURIComponent(p.accion) + "&_=" + ahora, 4000);
        acuse = r && r.seen && r.ack && r.ack.cmd === p.cmd ? String(r.ack.status || "") : null;
      }
      // Pasado el plazo el acuse caduca: se juzga por lo que el player emite ahora.
      if (!reciente && (p.yaEmitia || (o.modo === "extendido" && !p.restaura))) acuse = "executed";
      v = veredictoPantalla(o, p, players[id], acuse, ahora);
    }
    pantallas[id] = { nombre: nombre(id), estado: v.estado, motivo: v.motivo, sincro: !!v.sincro, reintentable: !!v.reintentable && o.modo === "clonado" && !p.restaura,
      restaura: !!p.restaura, col: p.col ?? null, enviado: p.enviado || null };
  }));
  return { id: o.id, modo: o.modo, referencia: o.referencia || null, referenciaNombre: o.referencia ? nombre(o.referencia) : "", num: o.num || null,
    titulo: o.titulo || "", at: o.at || null, columnas: o.columnas || null, enviado: o.enviado, pantallas };
}

async function respuesta(env, o, players, f, ahora, extra = {}) {
  return json({ ok: true, ahora, players, orden: await evaluar(f, o, players, ahora), copia: await firmar(env, o), ...extra });
}

export async function onRequestGet({ request, env, fetchImpl = fetch, ahora = Date.now() }) {
  const s = await acceso(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: "sesion" }, s.status);
  const poster = new URL(request.url).searchParams.get("poster");
  if (poster !== null) {
    if (!canalPlayer(poster)) return json({ ok: false, error: "pantalla" }, 400);
    const raw = await traer(fetchImpl, STORE + "signage/now?screen=" + canalPlayer(poster));
    const id = idStock(raw && raw.item && raw.item.id);
    if (!id) return json({ ok: false, error: "sin_imagen" }, 404);
    for (const u of [STOCK + id + "/poster.jpg", STORE + "stock/poster/" + id]) {
      try {
        const r = await fetchImpl(u, { credentials: "omit", redirect: "follow", signal: AbortSignal.timeout(6000) });
        const tipo = String(r.headers.get("content-type") || "").split(";")[0];
        if (r.ok && /^image\/(jpeg|png|webp)$/.test(tipo)) return new Response(r.body, { headers: { ...PRIVADO, "content-type": tipo } });
      } catch {}
    }
    return json({ ok: false, error: "sin_imagen" }, 404);
  }
  const [{ players, leido }, o] = await Promise.all([leerPlayers(fetchImpl, ahora), leerEstado(env)]);
  if (!leido) return json({ ok: false, error: "admira_tv", motivo: "admira.tv no responde" }, 502);
  return respuesta(env, o, players, fetchImpl, ahora);
}

// Orden anterior a esta pantalla que la telemetría todavía puede no reflejar.
function enVuelo(prev, id, e, ahora) {
  const q = prev && prev.pantallas && prev.pantallas[id];
  if (!q || !q.ok || !e || ahora - q.enviado > ESPERA_TELEMETRIA_MS) return null;
  return (e.bucle || null) !== (q.num || null) ? q : null;
}

async function restaurar(f, id, antes, e, ahora, prev) {
  const cmd = ordenRestaurar(antes), num = antes && numValido(antes.bucle) ? antes.bucle : null;
  const r = await mandar(f, canalPlayer(id), cmd);
  return { ...r, cmd, num, at: null, restaura: true, yaEmitia: !!(num && e && e.bucle === num), dudosa: !!enVuelo(prev, id, e, ahora), enviado: ahora };
}

export async function onRequestPost({ request, env, fetchImpl = fetch, ahora = Date.now() }) {
  if (request.headers.get("Origin") !== new URL(request.url).origin || !/^application\/json/.test(request.headers.get("Content-Type") || "")) return json({ ok: false, error: "origen" }, 403);
  const s = await acceso(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: "sesion", motivo: "Necesitas una sesión con permiso para mandar a los players" }, s.status);
  const crudo = await request.text();
  if (crudo.length > 16000) return json({ ok: false, error: "datos" }, 413);
  let b; try { b = JSON.parse(crudo); } catch { b = null; }
  if (!b || typeof b !== "object") return json({ ok: false, error: "datos" }, 400);
  const f = fetchImpl;
  const [prev, { players, leido }] = await Promise.all([leerEstado(env, b.copia), leerPlayers(f, ahora)]);
  if (!leido) return json({ ok: false, error: "admira_tv", motivo: "admira.tv no responde; no se ha enviado nada" }, 502);
  const v = Math.max(ahora, ((prev && prev.v) || 0) + 1);

  if (b.accion === "estado") return respuesta(env, prev, players, f, ahora);

  if (b.accion === "respaldo") {
    if (!prev || prev.modo !== "clonado" || prev.id !== b.id) return json({ ok: false, error: "orden" }, 409);
    const ev = await evaluar(f, prev, players, ahora);
    const o = { ...prev, v, pantallas: { ...prev.pantallas } };
    await Promise.all(Object.keys(o.pantallas).filter((id) => ev.pantallas[id].reintentable).map(async (id) => {
      const cmd = ordenEmision("clonado", o.num, null);
      o.pantallas[id] = { ...(await mandar(f, canalPlayer(id), cmd)), cmd, num: o.num, at: null, yaEmitia: !!o.pantallas[id].yaEmitia, enviado: ahora };
    }));
    await guardarEstado(env, o);
    return respuesta(env, o, players, f, ahora);
  }

  if (!MODOS_EMISION.includes(b.modo)) return json({ ok: false, error: "modo" }, 400);
  const previos = (prev && prev.previos) || {};
  const id = crypto.randomUUID();

  if (b.modo === "normal") {
    const tocadas = Object.keys(previos).filter(canalPlayer);
    if (!tocadas.length) return json({ ok: true, ahora, players, orden: null, copia: await firmar(env, prev), sinCambios: true });
    const o = { id, v, modo: "normal", enviado: ahora, pantallas: {}, previos: {} };
    await Promise.all(tocadas.map(async (k) => {
      o.pantallas[k] = await restaurar(f, k, previos[k], players[k], ahora, prev);
      if (!o.pantallas[k].ok) o.previos[k] = previos[k];   // se podrá reintentar
    }));
    await guardarEstado(env, o);
    return respuesta(env, o, players, f, ahora);
  }

  if (prev && prev.modo !== "normal" && ahora - prev.enviado < MIN_ENTRE) return json({ ok: false, error: "pronto", motivo: "Espera unos segundos antes de enviar otra orden" }, 429);
  const ref = b.referencia;
  if (!canalPlayer(ref)) return json({ ok: false, error: "referencia", motivo: "La pantalla de referencia no tiene player propio de admira.tv. Selecciona otra." }, 409);
  const er = players[ref];
  if (!er.vivo) return json({ ok: false, error: "referencia", motivo: nombre(ref) + " no tiene un player de admira.tv emitiendo. Selecciona otra pantalla de referencia." }, 409);
  const pedidas = [...new Set(Array.isArray(b.pantallas) ? b.pantallas : [])].filter(canalPlayer);
  if (!pedidas.includes(ref)) return json({ ok: false, error: "referencia", motivo: nombre(ref) + " está excluida del reparto. Selecciona otra pantalla de referencia." }, 409);
  const vivas = pedidas.filter((k) => players[k].vivo && !players[k].pausa);
  if (!vivas.includes(ref)) return json({ ok: false, error: "referencia", motivo: "El player de " + nombre(ref) + " está en pausa." }, 409);
  if (vivas.length < 2) return json({ ok: false, error: "pocas", motivo: "Hacen falta al menos dos players de admira.tv emitiendo en el grupo." }, 409);
  if (b.modo === "extendido" && vivas.length > MAX_COLUMNAS) return json({ ok: false, error: "muchas", motivo: "El player admite como mucho 8 columnas en Extendido." }, 409);
  const vueloRef = enVuelo(prev, ref, er, ahora);
  if (vueloRef && !vueloRef.num) return json({ ok: false, error: "referencia", motivo: nombre(ref) + " está volviendo a su programación. Espera un minuto y vuelve a intentarlo." }, 409);
  const [pz, reloj] = await Promise.all([vueloRef ? { num: vueloRef.num, ids: vueloRef.restaura ? [] : prev.ids || [], titulo: vueloRef.restaura ? "" : prev.titulo || "" } : pieza(f, er), traer(f, RELOJ, 5000)]);
  if (!pz.num) return json({ ok: false, error: "pieza", motivo: "Lo que emite " + nombre(ref) + " no es una pieza de Stock que se pueda enviar a otros players." }, 409);
  const base = reloj && reloj.ok && reloj.protocol === "admira-clock-v1" && Number.isInteger(reloj.serverSentAt) ? reloj.serverSentAt : null;
  if (!base && b.modo === "extendido") return json({ ok: false, error: "reloj", motivo: "El reloj común de admira.tv no responde; Extendido no se ha enviado." }, 502);
  const at = base ? base + ADELANTO_MS : null;
  const o = { id, v, modo: b.modo, referencia: ref, num: pz.num, ids: pz.ids, titulo: pz.titulo, at, columnas: b.modo === "extendido" ? vivas.length : null, enviado: ahora, pantallas: {}, previos: {} };
  for (const k of pedidas) if (!vivas.includes(k)) o.pantallas[k] = { sinPlayer: true, motivo: players[k].vivo ? "Player en pausa" : "No hay un player de admira.tv emitiendo en esta pantalla" };
  await Promise.all([
    ...vivas.map(async (k, col) => {
      const e = players[k];
      const q = enVuelo(prev, k, e, ahora);
      const antes = previos[k] || { bucle: q && q.restaura ? q.num || null : e.bucle || null };
      const cmd = ordenEmision(b.modo, pz.num, at, col, vivas.length);
      const r = await mandar(f, canalPlayer(k), cmd);
      o.pantallas[k] = { ...r, cmd, num: pz.num, at, col: b.modo === "extendido" ? col : null, yaEmitia: e.bucle === pz.num || (e.bucle != null && pz.ids.includes(e.id)), dudosa: !!q, enviado: ahora };
      if (r.ok || previos[k]) o.previos[k] = antes;
    }),
    // Las que salen del grupo recuperan su contenido.
    ...Object.keys(previos).filter((k) => canalPlayer(k) && !vivas.includes(k)).map(async (k) => {
      if (!players[k].vivo) { o.previos[k] = previos[k]; return; }
      o.pantallas[k] = await restaurar(f, k, previos[k], players[k], ahora, prev);
      if (!o.pantallas[k].ok) o.previos[k] = previos[k];
    }),
  ]);
  await guardarEstado(env, o);
  return respuesta(env, o, players, f, ahora);
}
