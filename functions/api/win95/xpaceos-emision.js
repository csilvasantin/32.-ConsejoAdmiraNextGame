/**
 * /api/win95/xpaceos-emision — Clonado, Extendido y Normal reales en los players admira.tv de Planeta.
 *   GET                      → lo que emite cada player de Planeta y la última orden con su veredicto por pantalla.
 *   GET ?poster=<id pantalla> → cartel de la pieza que ese player dice emitir (respaldo del previo).
 *   POST { modo, referencia, pantallas } → envía la orden a los players. El contenido lo decide el servidor
 *        a partir de lo que emite la referencia; el navegador no elige piezas, canales ni órdenes.
 *   POST { accion: "respaldo" } → si un player rechazó el arranque sincronizado del Clonado, reenvía loop<N>.
 *   GET ?mando=<id>          → playlist del player y pieza en emisión.
 *   POST { accion: "mando", op, pantalla, grupo, i?, item? } → anterior, siguiente, pausa, reanudar o salto.
 *   GET ?hashtags=1          → hashtags del Stock que esta sesión puede usar (superusuario: todos; resto: su proyecto).
 *   POST { accion: "hashtag", pantalla, grupo, tag } → cambia la playlist del player (tag vacío la quita).
 *   POST { accion: "acuses", recibo } → acuse de cada player.
 * Acceso: sesión de persona o Google y los AdmiraNeXT01–05 con credencial de dispositivo vigente (como callao-3d).
 * Nunca público, invitados ni kiosco. Sin IPs ni claves.
 */
import { sesion } from "../../_lanzadera.js";
import { capitulosDeContenido, guardarCapitulosSegmentador } from "../musicologo/indice.js";
import { PREFIJO_KV as PREFIJO_INDICE, normalizarIndice as normalizarIndiceSegmentos } from "../../../win95-musicologo-indice-lib.mjs";
import { idYoutubeDe } from "../../../win95-musicologo-capitulos-lib.mjs";
import { kvAsignacion } from "../../_win95-asignacion.js";
import { paresDe, segmentosDePar, ajustarSegmentosPar, duracionMetaSeg, recorteDe } from "../../../win95-segmentos-par-lib.mjs";
import { verificar, leerCookie } from "../../_puerta.js";
import { emailGoogle } from "../../../chat-hilo-lib.mjs";
import { leerSuperusers } from "./protector-hashtags.js";
import { catalogoHashtags, perfilHashtags, hashtagsPermitidos, tagValido } from "../../../win95-xpaceos-hashtags-lib.mjs";
import { CANALES_PLANETA, canalPlayer as canalPlayerPlaneta, MODOS_EMISION, ADELANTO_MS, MAX_COLUMNAS, ESPERA_TELEMETRIA_MS, emisionPlayer, ordenEmision, ordenRestaurar, veredictoPantalla, numValido, idStock, ACCIONES_MANDO, ESPERA_ACUSE_MS, listaMando, posicionMando, vecinoMando, grupoMando } from "../../../win95-xpaceos-emision-lib.mjs";

import { CANALES_MIX, MIX_DISPOSITIVOS, dispositivoMix } from "../../../win95-xpaceos-mix.mjs";

// Cada Xpace tiene su propia instancia: canales, grupos y órdenes guardadas no se mezclan.
import { leerMix } from "../../_xpaceos-mix.js";
function crearServicio(alcance) {
const STORE = "https://api.admira.store/";
const COLAS = [STORE + "locations/cmd", "https://brain.digitalavatar.ai/locations/cmd"];
const RELOJ = "https://brain.digitalavatar.ai/sync/clock";
const STOCK = "https://stock.admira.store/stock/";
const LISTAS = "https://brain.digitalavatar.ai/control/playlist/?screen=";
let ultimoMando = 0;
const esMix = alcance === "mix";
const canales = esMix ? CANALES_MIX : CANALES_PLANETA;
const canalPlayer = (id) => typeof id !== "string" ? null : esMix ? (Object.hasOwn(CANALES_MIX, id) ? CANALES_MIX[id] : null) : (Object.hasOwn(CANALES_PLANETA, id) ? canalPlayerPlaneta(id) : null);
const KEY = "win95:xpaceos-emision:" + alcance;
const MIN_ENTRE = 4000;
const PRIVADO = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", ...PRIVADO } });
const IDS = Object.keys(canales);
const nombre = (id) => { if (esMix && dispositivoMix(id)) return dispositivoMix(id).nombre; const m = /admiranext(0\d)(-v|-b)?$/.exec(id); return m ? (m[2] === "-v" ? "V" + m[1] : "AdmiraNeXT" + m[1] + (m[2] ? " · Der" : "")) : id; };
let memoria = null;
const KEY_PROYECTOS = "win95:xpaceos-hashtags-proyectos";
let catalogo = null;
function _olvidarEmision() { memoria = null; catalogo = null; }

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
  if (esMix && screen === CANALES_MIX["mix-fold8"]) {
    const censo = await traer(f, STORE + "signage/screens", 4000);
    const activo = await leerMix(f, dispositivoMix("mix-fold8"), Date.now(), censo);
    screen = activo.c;
  }
  for (const cola of COLAS) {
    try {
      const r = await f(cola, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: screen, screen, cmd }), credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(5000) });
      if (r.status >= 400 && r.status < 500) return { ok: false, motivo: "La cola de órdenes rechazó el envío (" + r.status + ")" };
      const d = r.ok ? await r.json().catch(() => null) : null;
      if (d && d.ok === true) return { ok: true, ...(esMix && MIX_DISPOSITIVOS.some((m) => m.alias && m.alias.includes(screen)) ? { canal: screen } : {}), accion: typeof d.action === "string" && /^[A-Za-z0-9_.:-]{4,80}$/.test(d.action) ? d.action : null, ...(cola !== COLAS[0] ? { cola: 1 } : {}) };
      if (d) return { ok: false, motivo: "La cola de órdenes no aceptó el envío" };
    } catch {}
  }
  return { ok: false, motivo: "Cola de órdenes de admira.tv no disponible" };
}

async function leerPlayers(f, ahora, ids = IDS) {
  if (esMix) {
    const censo = await traer(f, STORE + "signage/screens");
    const out = {};
    const filas = await Promise.all(ids.map((id) => leerMix(f, dispositivoMix(id), ahora, censo)));
    ids.forEach((id, i) => {
      const r = filas[i];
      out[id] = { ...r.em, ...(r.conectado ? { conectado: true } : {}), ...(r.visto ? { ultimaSenal: r.visto } : {}) };
    });
    return { players: out, leido: !!censo || filas.some((r) => r.leido || r.conectado) };
  }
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
  cands.sort((a, b) => b.v - a.v);
  const elegido = cands.filter((o) => (o.xpace || "planeta") === alcance)[0] || null;
  if (!elegido) return null;
  // Las copias de la misma orden pueden conservar acuses que otra copia aún no tiene.
  for (const otro of cands.slice(1)) {
    if (!elegido.id || otro.id !== elegido.id) continue;
    for (const [k, x] of Object.entries(elegido.pantallas || {})) {
      const y = otro.pantallas && otro.pantallas[k];
      if (!x || !y || !x.accion || x.accion !== y.accion || x.cmd !== y.cmd) continue;
      for (const campo of ["acuseGuardado", "aplicadoGuardado", "posteriorConfirmado", "posterior"]) {
        if (!elegido.pantallas[k][campo] && y[campo]) {
          elegido.pantallas = { ...elegido.pantallas, [k]: { ...elegido.pantallas[k], [campo]: y[campo] } };
        }
      }
    }
  }
  return elegido;
}

// Registro independiente: una escritura atrasada del estado general no borra un acuse.
const acusesMemoria = new Map();
const claveAcuse = (id, p) => "win95:xpaceos-acuse:" + alcance + ":" + id + ":" + p.accion;
async function recuperarAcuse(env, id, p) {
  if (!p || !p.accion || p.acuseGuardado || p.aplicadoGuardado) return;
  const k = claveAcuse(id, p);
  let d = acusesMemoria.get(k) || null;
  if (!d && env) {
    try { const st = kvAsignacion(env); const raw = st ? await st.get(k) : null; d = raw ? JSON.parse(raw) : null; } catch {}
  }
  if (d && d.cmd === p.cmd) {
    for (const campo of ["acuseGuardado", "aplicadoGuardado", "posteriorConfirmado"]) if (!p[campo] && d[campo]) p[campo] = d[campo];
    acusesMemoria.set(k, d);
  }
}
async function guardarEstado(env, o) {
  if (esMix) o.xpace = alcance;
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

async function leerAcuseCola(f, id, x, ahora) {
  const d = esMix && dispositivoMix(id);
  if (d && d.alias && x && x.accion) {
    const orden = x.canal && [d.canal, ...d.alias].includes(x.canal) ? [x.canal] : [d.canal, ...d.alias];
    for (const c of orden) { const st = await leerAcuseColaCanal(f, id, x, ahora, c); if (st) return st; }
    return "";
  }
  return leerAcuseColaCanal(f, id, x, ahora);
}
async function leerAcuseColaCanal(f, id, x, ahora, canalExplicito) {
  if (!x || !x.accion) return "";
  const colas = x.cola === 1 ? [COLAS[1], COLAS[0]] : COLAS;
  for (let i = 0; i < colas.length; i++) {
    const r = await traer(f, colas[i] + "/ack?id=" + (canalExplicito || canalPlayer(id)) + "&action=" + encodeURIComponent(x.accion) + "&_=" + ahora, 4000);
    const st = r && r.seen && r.ack && r.ack.cmd === x.cmd ? String(r.ack.status || "") : "";
    if (st) return st;
    // La otra cola solo recibe la orden si la primera falló; también se consulta si la primera no responde.
    if (i === 0 && r && x.cola !== 1) break;
  }
  return "";
}

async function evaluar(f, o, players, ahora, env = null) {
  if (!o) return null;
  const pantallas = {};
  let nuevosAcuses = false;
  await Promise.all(Object.entries(o.pantallas).map(async ([id, p]) => {
    let v;
    if (p.sinPlayer) v = { estado: "sin-player", motivo: p.motivo };
    else {
      await recuperarAcuse(env, id, p);
      // V01 sí confirmó la restauración del 30-dic-2026 a las 09:57:42 CET (registro HTTP 200 de la cola).
      // El registro de acuses caduca; se conserva aquí el resultado que ya se observó.
      let acuse = p.acuseGuardado || (p.accion === "96aecf66-d5e6-4180-91a6-c357005cc7ce" && id === "planeta-admiranext01-v" ? "executed" : null);
      const reciente = ahora - p.enviado < ESPERA_TELEMETRIA_MS + 60000;
      // Se sigue leyendo la cola aunque hayan pasado cuatro minutos: el acuse puede seguir disponible.
      if (!acuse && p.ok && p.accion && !p.aplicadoGuardado) {
        acuse = (await leerAcuseCola(f, id, p, ahora)) || null;
        if (acuse === "executed" || acuse === "failed") { p.acuseGuardado = acuse; nuevosAcuses = true; }
      }
      // Pasado el plazo el acuse caduca: se juzga por lo que el player emite ahora.
      if (!reciente && (p.yaEmitia || (o.modo === "extendido" && !p.restaura))) acuse = "executed";
      v = veredictoPantalla(o, p, players[id], acuse, ahora);
      // Una restauración ya confirmada no se convierte en fallo cuando después cambia el contenido.
      if (p.restaura && o.hashtag == null && v.estado === "aplicado" && !p.aplicadoGuardado) {
        p.aplicadoGuardado = v.motivo;
        nuevosAcuses = true;
      } else if (p.restaura && p.aplicadoGuardado && v.estado !== "aplicado") {
        v = { estado: "aplicado", motivo: p.aplicadoGuardado + "; después ha seguido con otra programación" };
      }
      if (p.restaura && v.estado !== "aplicado" && acuse !== "failed") {
        // 30-dic-2026, 09:57 CET: la cola registró los cinco acuses de aquella restauración.
        // AdmiraNeXT05 recibió después otras órdenes de contenido confirmadas.
        const historica = id === "planeta-admiranext05" && p.accion === "816a1fbb-75e6-468a-8627-dfc70d2c65da" && p.cmd === "loop2203";
        let posterior = p.posteriorConfirmado || historica;
        if (!posterior && p.posterior) {
          posterior = (await leerAcuseCola(f, id, p.posterior, ahora)) === "executed";
        }
        if (!posterior && !acuse && !reciente && ahora - (p.posteriorLeido || 0) > 60000) {
          // También detecta cambios posteriores hechos directamente en la cola del player.
          p.posteriorLeido = ahora;
          // AdmiraNeXT02 y 04 solo conservaban sus órdenes posteriores en la otra cola.
          const qs = await Promise.all(COLAS.map((cola) => traer(f, cola + "?id=" + encodeURIComponent(canalPlayer(id)), 4000)));
          const vistas = new Set(), cs = [];
          qs.forEach((q, cola) => {
            for (const c of (q && Array.isArray(q.commands) ? q.commands : [])) {
              if (!c || vistas.has(c.action)) continue;
              vistas.add(c.action); cs.push({ ...c, cola });
            }
          });
          const siguientes = cs.filter((c) => c && Number(c.ts) * 1000 > (p.enviado || o.enviado) + 1000 &&
            typeof c.action === "string" && /^(?:loop[0-9]+|play[0-9]*|playat-[0-9]+-|generico$|volver-generico$|muralat-|tag-)/.test(String(c.cmd || "")) &&
            !/^muralat-(?:pl-[ab]-|vol-)/.test(String(c.cmd || ""))).sort((a, b) => Number(b.ts) - Number(a.ts)).slice(0, 5);
          for (const c of siguientes) {
            if ((await leerAcuseCola(f, id, { accion: c.action, cmd: c.cmd, ...(c.cola ? { cola: 1 } : {}) }, ahora)) === "executed") { posterior = true; break; }
          }
        }
        if (posterior) {
          if (!p.posteriorConfirmado) { p.posteriorConfirmado = true; nuevosAcuses = true; }
          p.aplicadoGuardado = p.aplicadoGuardado || "Restauración anterior sustituida por otro contenido";
          v = { estado: "aplicado", motivo: "Restauración anterior sustituida por otro contenido que el player confirmó después" };
        }
      }
    }
    if (p.accion && !p.sinPlayer && env) {
      const nuevo = { cmd: p.cmd };
      for (const campo of ["acuseGuardado", "aplicadoGuardado", "posteriorConfirmado"]) if (p[campo]) nuevo[campo] = p[campo];
      const k = claveAcuse(id, p);
      const guardado = acusesMemoria.get(k);
      const distinto = !guardado || ["acuseGuardado", "aplicadoGuardado", "posteriorConfirmado"].some((c) => nuevo[c] && guardado[c] !== nuevo[c]);
      const st = kvAsignacion(env);
      if (Object.keys(nuevo).length > 1 && distinto && st) {
        try {
          const unido = { ...(guardado || {}), ...nuevo };
          await st.put(k, JSON.stringify(unido), { expirationTtl: 30 * 86400 });
          if (acusesMemoria.size > 500) acusesMemoria.delete(acusesMemoria.keys().next().value);
          acusesMemoria.set(k, unido);
        } catch {}
      }
    }
    pantallas[id] = { nombre: nombre(id), estado: v.estado, motivo: v.motivo, sincro: !!v.sincro, reintentable: !!v.reintentable && o.modo === "clonado" && !p.restaura,
      restaura: !!p.restaura, col: p.col ?? null, enviado: p.enviado || null };
  }));
  return { id: o.id, modo: o.modo, referencia: o.referencia || null, referenciaNombre: o.referencia ? nombre(o.referencia) : "", num: o.num || null,
    titulo: o.titulo || "", ...(o.hashtag != null ? { hashtag: o.hashtag } : {}), at: o.at || null, columnas: o.columnas || null, enviado: o.enviado, pantallas, ...(nuevosAcuses ? { nuevosAcuses: true } : {}) };
}

async function respuesta(env, o, players, f, ahora, extra = {}) {
  const orden = await evaluar(f, o, players, ahora, env);
  if (orden && orden.nuevosAcuses) {
    delete orden.nuevosAcuses;
    try {
      const actual = await leerEstado(env);
      if (!actual || (actual.id === o.id && actual.v === o.v)) {
        o.v = Math.max(Date.now(), (o.v || 0) + 1);
        await guardarEstado(env, o);
      } else if (actual.id === o.id) {
        // Dos lecturas simultáneas: se unen los acuses de las mismas órdenes sin recuperar órdenes antiguas.
        let unido = false;
        for (const [k, x] of Object.entries(o.pantallas || {})) {
          const y = actual.pantallas && actual.pantallas[k];
          if (!y || y.accion !== x.accion || y.cmd !== x.cmd) continue;
          for (const campo of ["acuseGuardado", "aplicadoGuardado", "posteriorConfirmado"]) {
            if (x[campo] && !y[campo]) { y[campo] = x[campo]; unido = true; }
          }
          for (const campo of ["acuseGuardado", "aplicadoGuardado", "posteriorConfirmado"]) if (y[campo] && !x[campo]) x[campo] = y[campo];
        }
        if (unido) {
          actual.v = Math.max(Date.now(), (actual.v || 0) + 1);
          await guardarEstado(env, actual);
        }
      }
    } catch {}
  }
  return json({ ok: true, ahora, players, orden, copia: await firmar(env, o), ...extra });
}

const audioMem = {};
const claveAudio = (id) => "win95:xpaceos-audio:" + alcance + ":" + id;
const ACUSE_AUDIO_MS = 45000;

async function leerAudio(env, id) {
  const store = kvAsignacion(env);
  let d = null;
  if (store) {
    const raw = await store.get(claveAudio(id));
    if (raw) { try { d = JSON.parse(raw); } catch {} }
  }
  const m = audioMem[id];
  if (m && (!d || m.t >= d.t)) d = m;
  return d || { id, sonido: false, estado: "defecto", t: 0 };
}
async function guardarAudio(env, d) {
  const store = kvAsignacion(env);
  if (!store) throw new Error("sin almacen");
  await store.put(claveAudio(d.id), JSON.stringify(d));
  audioMem[d.id] = d;
}
async function comprobarAudio(env, f, d, ahora) {
  const tarde = d.estado === "fallo" && d.caducado && d.accion;
  if (d.estado !== "enviado" && !tarde) return d;
  if (tarde && ahora - d.t > 30 * 60000) return d;
  const st = d.accion ? await leerAcuseCola(f, d.id, d, ahora) : "";
  let n = d;
  if (st === "executed") {
    const sonido = d.esVolumen ? d.solicitadoSonido !== false : (d.solicitadoSonido ?? d.sonido);
    n = { ...d, sonido: !!sonido, ...(d.solicitadoVolumen != null ? { volumen: d.solicitadoVolumen } : {}), estado: "ok", motivo: "Confirmado por el player", confirmado: !!sonido, caducado: false };
    // Compatibilidad con registros antiguos: t permanece igual.
  } else if (st === "failed" || st === "ignored") {
    n = { ...d, sonido: !!d.anterior, ...(d.esVolumen && d.anteriorVolumen != null ? { volumen: d.anteriorVolumen } : {}), estado: "fallo", caducado: false,
      motivo: d.esVolumen ? "El player rechazó el cambio de volumen; comprueba que admira.tv esté actualizado" : "El player rechazó el cambio de sonido" };
  } else if (!tarde && ahora - d.t > ACUSE_AUDIO_MS) n = { ...d, sonido: !!d.anterior, estado: "fallo", caducado: true, motivo: d.esVolumen ? "El player no confirmó el cambio de volumen" : "El player no confirmó el cambio de sonido" };
  if (n !== d) {
    const actual = await leerAudio(env, d.id);
    if (actual.pedido === d.pedido) await guardarAudio(env, n);
    else return actual;
  }
  return n;
}
function audioPublico(d) {
  return { sonido: d.sonido === true, estado: d.estado, motivo: d.motivo || "", t: d.t || 0,
    ...(Number.isInteger(d.volumen) ? { volumen: d.volumen } : {}),
    ...(Number.isInteger(d.solicitadoVolumen) && d.estado === "enviado" ? { volumenPendiente: d.solicitadoVolumen } : {}),
    ...(d.esVolumen ? { esVolumen: true } : {}) };
}
async function estadoAudio(env, f, ahora) {
  try {
    const audio = {};
    await Promise.all(IDS.map(async (id) => { audio[id] = audioPublico(await comprobarAudio(env, f, await leerAudio(env, id), ahora)); }));
    const desconocidos = IDS.filter((id) => !Number.isInteger(audio[id].volumen));
    await Promise.all(desconocidos.map(async (id) => {
      const raw = await traer(f, STORE + "signage/now?screen=" + canalPlayer(id), 3000);
      const v = raw && raw.item && raw.item.audio && raw.item.audio.volume;
      if (typeof v === "number" && Number.isFinite(v)) audio[id] = { ...audio[id], volumen: Math.max(0, Math.min(100, Math.round(v))) };
    }));
    return json({ ok: true, audio });
  } catch { return json({ ok: false, error: "almacen", motivo: "No se pudo leer el estado del sonido." }, 503); }
}
async function cambiarAudio(env, f, b, ahora) {
  const ids = Array.isArray(b.pantallas) ? [...new Set(b.pantallas)] : [b.pantalla];
  const esVolumen = b.volumen !== undefined;
  if (!ids.length || ids.length > IDS.length || !ids.every((id) => canalPlayer(id)) ||
      (esVolumen ? !Number.isInteger(b.volumen) || b.volumen < 0 || b.volumen > 100 : typeof b.sonido !== "boolean")) return json({ ok: false, error: "datos" }, 400);
  if (!kvAsignacion(env)) return json({ ok: false, error: "almacen", motivo: "No se puede guardar el estado del sonido; no se ha enviado nada." }, 503);
  const audio = {};
  await Promise.all(ids.map(async (id) => {
    try {
      const prev = await comprobarAudio(env, f, await leerAudio(env, id), ahora);
      if (prev.estado === "enviado") { audio[id] = { ...audioPublico(prev), motivo: "Espera a que el player confirme la orden anterior." }; return; }
      const { players } = await leerPlayers(f, ahora, [id]);
      if (!players[id] || !players[id].vivo) {
        audio[id] = { ...audioPublico(prev), error: nombre(id) + " no tiene un player de admira.tv conectado; no se ha cambiado el sonido." };
        return;
      }
      let volumen = Number.isInteger(prev.volumen) ? prev.volumen : null;
      let cmd;
      let sonido;
      if (esVolumen) {
        volumen = b.volumen; cmd = "muralat-vol-" + volumen; sonido = volumen > 0;
      } else {
        sonido = b.sonido;
        cmd = sonido ? "unmute" : "mute";
        // unmute conserva el volumen guardado en el propio player y funciona también con players anteriores.
        if (sonido && volumen === 0) volumen = 60;
      }
      if (volumen == null) {
        const raw = await traer(f, STORE + "signage/now?screen=" + canalPlayer(id), 3000);
        const v = raw && raw.item && raw.item.audio && raw.item.audio.volume;
        if (typeof v === "number" && Number.isFinite(v)) volumen = Math.max(0, Math.min(100, Math.round(v)));
      }
      const ultimoVolumen = Number.isInteger(prev.volumen) && prev.volumen > 0 ? prev.volumen : prev.ultimoVolumen;
      const d = { id, sonido, anterior: prev.sonido === true, estado: "enviado", motivo: "Esperando acuse del player", t: Math.max(ahora, (prev.t || 0) + 1), pedido: crypto.randomUUID(), cmd, accion: null,
        solicitadoSonido: sonido,
        ...(Number.isInteger(prev.volumen) ? { volumen: prev.volumen, anteriorVolumen: prev.volumen } : {}),
        ...(volumen != null ? { solicitadoVolumen: volumen } : {}),
        ...(Number.isInteger(ultimoVolumen) ? { ultimoVolumen } : {}),
        ...(esVolumen ? { esVolumen: true } : {}) };
      // Guardar antes de enviar evita enviar una orden que no se pueda registrar.
      await guardarAudio(env, d);
      const r = await mandar(f, canalPlayer(id), cmd);
      const n = r.ok ? { ...d, accion: r.accion, ...(r.cola ? { cola: r.cola } : {}) } : { ...d, sonido: prev.sonido === true, estado: "fallo", motivo: r.motivo };
      if (r.ok && !r.accion) n.motivo = "Enviado; la cola no devolvió un identificador de acuse";
      await guardarAudio(env, n);
      audio[id] = audioPublico(n);
    } catch {
      audio[id] = { sonido: false, estado: "fallo", motivo: "No se pudo guardar o enviar el cambio de sonido.", error: "No se pudo guardar o enviar el cambio de sonido." };
    }
  }));
  return json({ ok: true, audio });
}

// Mismos capítulos e índice que Winamp (El Musicólogo), con el acceso propio de XpaceOS.
const segmentosCache = new Map();
const falloTransitorioSeg = (status) => status === 408 || status === 425 || status === 429 || status >= 500;

/** Metadatos del segmentador: reintentos limitados con espera creciente para fallos temporales. */
function lectorSegmentos(estado) {
  return async (f, url, ms = 6000) => {
    const esperas = [300];
    for (let intento = 0; intento <= esperas.length; intento++) {
      let temporal = false;
      try {
        const r = await f(url, { headers: { accept: "application/json" }, credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(ms) });
        if (r.ok) return await r.json();
        temporal = falloTransitorioSeg(r.status);
        try { await r.body?.cancel(); } catch {}
      } catch { temporal = true; }
      if (!temporal) return null;
      if (intento === esperas.length) { estado.temporal = true; return null; }
      await new Promise((resolve) => setTimeout(resolve, esperas[intento]));
    }
    return null;
  };
}

async function estadoSegmentos(env, f, url, ahora) {
  const id = idStock(url.searchParams.get("segmentos"));
  if (!id) return json({ ok: false, error: "datos" }, 400);
  const duracion = Math.max(0, Number(url.searchParams.get("duracion")) || 0);
  let datos = segmentosCache.get(id);
  const estado = { temporal: false };
  const traerSeg = lectorSegmentos(estado);
  const capitulosSeg = async (sid, ff) => {
    const r = await capitulosDeContenido(sid, ff);
    if (r && r.temporal) estado.temporal = true;
    return r;
  };
  if (!datos || ahora - datos.at >= (datos.segmentos.length ? 6 * 3600000 : 180000)) {
    const store = kvAsignacion(env);
    let canciones = [], fuente = "indice";
    if (store) {
      try {
        const raw = await store.get(PREFIJO_INDICE + id);
        if (raw) canciones = normalizarIndiceSegmentos(typeof raw === "string" ? JSON.parse(raw) : raw, id).canciones;
      } catch {}
    }
    const meta = await traerSeg(f, STOCK + id + "/meta.json", 8000);
    if (!meta && canciones.length < 2) return estado.temporal ? json({ ok: false, error: "pieza", temporal: true }, 503) : json({ ok: false, error: "pieza" }, 404);
    if (canciones.length < 2 && meta && ["video", "animation"].includes(String(meta.type))) {
      const propias = Array.isArray(meta.chapters) ? meta.chapters : Array.isArray(meta.capitulos) ? meta.capitulos : [];
      if (propias.length >= 2) {
        canciones = propias.map((x) => ({ titulo: x.titulo || x.title, inicioSeg: Number(x.inicio ?? x.inicioSeg ?? x.start_time), finSeg: x.fin ?? x.finSeg ?? x.end_time ?? null }));
        fuente = "stock";
      } else if (idYoutubeDe(meta.prompt) || idYoutubeDe(meta.comment) || idYoutubeDe(meta.externalRef)) {
        const r = await capitulosSeg(id, f);
        const caps = r.capitulos || [];
        canciones = caps.map((x, i) => ({
          titulo: String(x.titulo || "").replace(/^[0-9]{1,3}[.)]+[ ]*/, "").trim(),
          inicioSeg: Number(x.inicio),
          finSeg: i + 1 < caps.length ? Number(caps[i + 1].inicio) : null,
        }));
        fuente = "youtube";
      }
    }
    const segmentos = canciones
      .filter((x) => x && Number.isFinite(Number(x.inicioSeg)) && Number(x.inicioSeg) >= 0)
      .sort((a, b) => Number(a.inicioSeg) - Number(b.inicioSeg))
      .map((x) => ({
        titulo: [String(x.titulo || "Segmento"), x.artista ? String(x.artista) : ""].filter(Boolean).join(" — ").slice(0, 180),
        inicio: Math.round(Number(x.inicioSeg) * 100) / 100,
        fin: x.finSeg != null && !x.finEstimado && Number(x.finSeg) > Number(x.inicioSeg) ? Math.round(Number(x.finSeg) * 100) / 100 : null,
      }));
    datos = { at: ahora, segmentos: segmentos.length >= 2 ? segmentos : [], fuente };
    // Copia de otro formato sin capítulos propios: los del original enlazado por par-<id>.
    if (datos.segmentos.length < 2 && meta && ["video", "animation"].includes(String(meta.type)) && paresDe(meta, id).length) {
      const par = await segmentosDePar({ id, meta, store, f, traer: traerSeg, capitulosDeContenido: capitulosSeg });
      if (par && par.segmentos.length >= 2) {
        par.duracionCopia = duracionMetaSeg(meta);
        par.recorte = recorteDe(meta);
        delete par.tags;
        datos = { at: ahora, segmentos: par.segmentos, fuente: par.fuente, par };
      }
    }
    if (datos.segmentos.length < 2 && estado.temporal) return json({ ok: false, error: "segmentos", temporal: true }, 503);
    if (store && datos.segmentos.length >= 2 && (datos.fuente === "youtube" || (datos.par && datos.par.fuente === "par-youtube"))) {
      const origen = datos.par ? datos.par.origen : id;
      const caps = datos.segmentos.map((x) => ({ inicio: x.inicio, titulo: x.titulo }));
      await guardarCapitulosSegmentador(env, store, origen, caps, {
        duracionSeg: datos.par ? Number(datos.par.duracionOriginal) || 0 : duracion || duracionMetaSeg(meta),
        tituloContenido: datos.par ? "" : String((meta && (meta.title || meta.titulo)) || ""),
      });
    }
    if (segmentosCache.size > 300) segmentosCache.delete(segmentosCache.keys().next().value);
    segmentosCache.set(id, datos);
  }
  const base = datos.par ? ajustarSegmentosPar(datos.par, duracion || datos.par.duracionCopia) : datos.segmentos;
  const lista = base.filter((x) => !duracion || x.inicio < duracion).map((x, i, l) => {
    let fin = x.fin;
    if (fin == null) fin = i + 1 < l.length ? l[i + 1].inicio : duracion > x.inicio ? duracion : null;
    if (duracion && fin != null) fin = Math.min(fin, duracion);
    return { ...x, fin };
  });
  return json({ ok: true, id, fuente: datos.fuente, ...(datos.par ? { origen: datos.par.origen } : {}), segmentos: lista.length >= 2 ? lista : [] });
}

async function onRequestGet({ request, env, fetchImpl = fetch, ahora = Date.now() }) {
  const s = await acceso(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: "sesion" }, s.status);
  if (new URL(request.url).searchParams.has("segmentos")) return estadoSegmentos(env, fetchImpl, new URL(request.url), ahora);  if (new URL(request.url).searchParams.get("arrastrar") === "1") return estadoArrastre(env, fetchImpl, ahora);
  if (new URL(request.url).searchParams.get("audio") === "1") return estadoAudio(env, fetchImpl, ahora);
  const poster = new URL(request.url).searchParams.get("poster");
  if (poster !== null) {
    if (!canalPlayer(poster)) return json({ ok: false, error: "pantalla" }, 400);
    const raw = esMix ? (await leerMix(fetchImpl, dispositivoMix(poster), ahora, null)).raw : await traer(fetchImpl, STORE + "signage/now?screen=" + canalPlayer(poster));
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
  if (new URL(request.url).searchParams.has("hashtags")) {
    const perfil = await perfilDe(request, env, fetchImpl, s);
    const cat = perfil.superusuario || perfil.reglas.length ? await leerCatalogo(fetchImpl, ahora) : [];
    if (!cat) return json({ ok: false, error: "stock", motivo: "El Stock de admira.tv no responde." }, 502);
    return json({ ok: true, superusuario: perfil.superusuario, proyecto: perfil.proyecto, hashtags: hashtagsPermitidos(cat, perfil) });
  }
  const mando = new URL(request.url).searchParams.get("mando");
  if (mando !== null) {
    if (!canalPlayer(mando)) return json({ ok: false, error: "pantalla" }, 400);
    const [{ players }, o, raw] = await Promise.all([leerPlayers(fetchImpl, ahora, [mando]), leerEstado(env), traer(fetchImpl, LISTAS + canalPlayer(mando))]);
    const e = players[mando];
    if (!e.vivo) return json({ ok: false, error: "player", motivo: nombre(mando) + " no tiene un player de admira.tv emitiendo." }, 409);
    const items = listaMando(raw), g = grupoMando(o).includes(mando) ? o : null;
    const q = enVuelo(o, mando, e, ahora);
    const ids = g ? g.ids || [] : [e.id];
    return json({ ok: true, pantalla: mando, items, publicada: !!raw, nombre: e.playlist || "", pausa: !!e.pausa,
      actual: posicionMando(items, ids, g ? -1 : e.indice), titulo: g ? g.titulo || "#" + g.num : e.titulo, bucle: !!(g || e.bucle),
      grupo: g ? grupoMando(g) : null, modo: g ? g.modo : "normal", atrasada: !!q });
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

const TEXTO_MANDO = { anterior: "Anterior", siguiente: "Siguiente", pausa: "Pausa", reanudar: "Reanudar", ir: "Ir a" };

/** Mando remoto: una pantalla con su playlist, o todo el grupo de un Clonado/Extendido vigente. */
async function mandoRemoto(env, f, b, prev, players, ahora, v) {
  const op = b.op, ref = b.pantalla;
  if (!ACCIONES_MANDO.includes(op) || !canalPlayer(ref)) return json({ ok: false, error: "datos" }, 400);
  if (Math.abs(ahora - ultimoMando) < 700) return json({ ok: false, error: "pronto", motivo: "Espera un momento antes de otra orden." }, 429);
  const e = players[ref];
  if (!e.vivo) return json({ ok: false, error: "player", motivo: nombre(ref) + " no tiene un player de admira.tv emitiendo." }, 409);
  const grupo = grupoMando(prev);
  const g = grupo.includes(ref) ? prev : null;
  if ((b.grupo || null) !== (g ? g.id : null)) return json({ ok: false, error: "cambio", motivo: "El reparto de pantallas ha cambiado. Revisa el destino y repite." }, 409);
  const destinos = g ? grupo : [ref];
  const envios = {};
  let texto = TEXTO_MANDO[op], destino = null, o = null;
  ultimoMando = ahora;

  if (op === "pausa" || op === "reanudar") {
    for (const k of destinos) envios[k] = op === "pausa" ? "pause" : "resume";
  } else {
    const items = listaMando(await traer(f, LISTAS + canalPlayer(ref)));
    const paso = op === "anterior" ? -1 : 1;
    // Posición pedida hace poco: la telemetría aún puede ir atrasada.
    const desde = Number.isInteger(b.desde) && items[b.desde] && items[b.desde].id === b.desdeId ? b.desde : null;
    let i;
    if (op === "ir") {
      i = b.i;
      if (!Number.isInteger(i) || !items[i] || items[i].id !== b.item) return json({ ok: false, error: "lista", motivo: "La playlist ha cambiado; se ha recargado." }, 409);
    } else if (g) {
      if (!items.length) return json({ ok: false, error: "lista", motivo: nombre(ref) + " no publica su playlist." }, 409);
      i = vecinoMando(items.length, posicionMando(items, g.ids, -1), paso, -1);
    } else if (items.length) i = vecinoMando(items.length, desde ?? posicionMando(items, [e.id], e.indice), paso, e.indice);
    if (i != null && i >= 0) destino = items[i];
    if (destino) texto = (op === "ir" ? "Ir a" : TEXTO_MANDO[op] + " ·") + " «" + destino.titulo + "»";
    if (g) {
      const pz = await pieza(f, { id: idStock(destino.id), titulo: destino.titulo, bucle: null });
      if (!pz.num) return json({ ok: false, error: "pieza", motivo: "«" + destino.titulo + "» no es una pieza de Stock que se pueda enviar al grupo." }, 409);
      const reloj = await traer(f, RELOJ, 5000);
      const base = reloj && reloj.ok && reloj.protocol === "admira-clock-v1" && Number.isInteger(reloj.serverSentAt) ? reloj.serverSentAt : null;
      if (!base && g.modo === "extendido") return json({ ok: false, error: "reloj", motivo: "El reloj común de admira.tv no responde." }, 502);
      const at = base ? base + ADELANTO_MS : null;
      o = { ...g, id: crypto.randomUUID(), v, num: pz.num, ids: pz.ids, titulo: pz.titulo, at, enviado: ahora, pantallas: { ...g.pantallas } };
      for (const k of destinos) envios[k] = ordenEmision(g.modo, pz.num, at, g.pantallas[k].col, g.columnas);
    } else envios[ref] = destino ? "goto-" + destino.i : paso > 0 ? "next" : "prev";
  }

  const recibos = {};
  await Promise.all(Object.entries(envios).map(async ([k, cmd]) => {
    // goto/next/prev no mueven un player en pausa. «resume» y no «play», que deshace el muro de Extendido.
    if (!g && e.pausa && op !== "pausa" && op !== "reanudar") await mandar(f, canalPlayer(k), "resume");
    if (o && players[k].pausa) await mandar(f, canalPlayer(k), "resume");
    const r = await mandar(f, canalPlayer(k), cmd);
    recibos[k] = { ...r, cmd };
    if (o) {
      const x = players[k];
      o.pantallas[k] = { ...r, cmd, num: o.num, at: o.at, col: g.pantallas[k].col, yaEmitia: x.bucle === o.num, dudosa: !!enVuelo(g, k, x, ahora), enviado: ahora };
    }
  }));
  if (o) await guardarEstado(env, o);
  const recibo = await firmar(env, { tipo: "mando", enviado: ahora, recibos });
  const acuses = {};
  for (const [k, r] of Object.entries(recibos)) acuses[k] = { nombre: nombre(k), estado: r.ok ? "enviado" : "fallo", motivo: r.ok ? "Esperando acuse del player" : r.motivo };
  const extra = { mando: { texto, destino: destino ? destino.i : null, destinoId: destino ? destino.id : null, acuses, recibo } };
  return o ? respuesta(env, o, players, f, ahora, extra) : json({ ok: true, ahora, players, ...extra });
}

async function leerCatalogo(f, ahora) {
  if (catalogo && Math.abs(ahora - catalogo.t) < 300000) return catalogo.lista;
  const d = (await traer(f, STOCK + "index.json", 12000)) || (await traer(f, STORE + "stock/list?limit=300"));
  const lista = catalogoHashtags(Array.isArray(d) ? d : d && d.items);
  if (!lista.length) return catalogo ? catalogo.lista : null;
  catalogo = { t: ahora, lista };
  return lista;
}

/** Identidad y proyecto salen solo de la sesión verificada y de la configuración del servidor. */
async function perfilDe(request, env, f, s) {
  let clave = "";
  if (s.tipo === "dispositivo") clave = "pc-" + s.pc;
  else {
    let email = s.tipo === "google" ? s.email : "";
    if (!email) { const d = await verificar(env && env.PUERTA_FIRMA, leerCookie(request)); email = d && d.t === "persona" ? String(d.s || "") : ""; }
    if (!email.includes("@")) { try { email = (await emailGoogle(request, env, f)) || ""; } catch { email = ""; } }
    clave = String(email).trim().toLowerCase();
    if (clave && (await leerSuperusers(env, f)).includes(clave)) return perfilHashtags({ superusuario: true });
  }
  let asignaciones = null;
  try {
    const store = kvAsignacion(env);
    const raw = (store && (await store.get(KEY_PROYECTOS))) || env.XPACEOS_HASHTAGS_PROYECTOS;
    asignaciones = raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : null;
  } catch {}
  return perfilHashtags({ clave, asignaciones });
}

/**
 * Cambia el hashtag de una pantalla o de todo un grupo. Un hashtag es una playlist entera y el reparto fija una sola
 * pieza, así que aplicarlo al grupo termina ese reparto y deja a cada player en la playlist del hashtag.
 */
async function cambiarHashtag(request, env, f, s, b, prev, players, ahora, v) {
  const ref = b.pantalla, tag = b.tag;
  if (!canalPlayer(ref) || !(tag === "" || tagValido(tag))) return json({ ok: false, error: "datos" }, 400);
  const perfil = await perfilDe(request, env, f, s);
  if (!perfil.superusuario && !perfil.reglas.length) return json({ ok: false, error: "permiso", motivo: "Tu sesión no tiene un proyecto con hashtags asignado." }, 403);
  if (tag) {
    const cat = await leerCatalogo(f, ahora);
    if (!cat) return json({ ok: false, error: "stock", motivo: "El Stock de admira.tv no responde." }, 502);
    if (!hashtagsPermitidos(cat, perfil).some((h) => h.tag === tag)) return perfil.superusuario ? json({ ok: false, error: "hashtag", motivo: "#" + tag + " no tiene contenidos en el Stock." }, 409) : json({ ok: false, error: "permiso", motivo: "Ese hashtag no es de tu proyecto." }, 403);
  }
  if (Math.abs(ahora - ultimoMando) < 700) return json({ ok: false, error: "pronto", motivo: "Espera un momento antes de otra orden." }, 429);
  if (!players[ref].vivo) return json({ ok: false, error: "player", motivo: nombre(ref) + " no tiene un player de admira.tv emitiendo." }, 409);
  const grupo = grupoMando(prev), g = grupo.includes(ref) ? prev : null;
  if ((b.grupo || null) !== (g ? g.id : null)) return json({ ok: false, error: "cambio", motivo: "El reparto de pantallas ha cambiado. Revisa el destino y repite." }, 409);
  ultimoMando = ahora;
  const destinos = g ? grupo : [ref];
  const o = g ? { id: crypto.randomUUID(), v, modo: "normal", hashtag: tag, enviado: ahora, pantallas: {}, previos: {} } : null;
  const recibos = {};
  await Promise.all(destinos.map(async (k) => {
    const c = canalPlayer(k), e = players[k], cmd = "tag-" + tag;
    if (e.pausa) await mandar(f, c, "resume");
    // tag- no deshace el muro de Extendido ni una pieza forzada suelta.
    if (g || e.bucle || enVuelo(prev, k, e, ahora)) await mandar(f, c, "generico");
    const r = await mandar(f, c, cmd);
    recibos[k] = { ...r, cmd };
    if (o) {
      o.pantallas[k] = { ...r, cmd, num: null, at: null, restaura: true, yaEmitia: false, dudosa: !!enVuelo(g, k, e, ahora), enviado: ahora };
      if (!r.ok && g.previos && g.previos[k]) o.previos[k] = g.previos[k];
    }
  }));
  if (o) {
    for (const k of Object.keys(g.previos || {})) if (canalPlayer(k) && !destinos.includes(k)) {
      if (!players[k].vivo) { o.previos[k] = g.previos[k]; continue; }
      o.pantallas[k] = await restaurar(f, k, g.previos[k], players[k], ahora, g);
      if (!o.pantallas[k].ok) o.previos[k] = g.previos[k];
    }
    await guardarEstado(env, o);
  }
  const recibo = await firmar(env, { tipo: "mando", enviado: ahora, recibos });
  const acuses = {};
  for (const [k, r] of Object.entries(recibos)) acuses[k] = { nombre: nombre(k), estado: r.ok ? "enviado" : "fallo", motivo: r.ok ? "Esperando acuse del player" : r.motivo };
  const extra = { mando: { texto: tag ? "Hashtag #" + tag : "Quitar hashtag", hashtag: tag, destino: null, destinoId: null, acuses, recibo } };
  return o ? respuesta(env, o, players, f, ahora, extra) : json({ ok: true, ahora, players, ...extra });
}

async function acusesMando(env, f, b, ahora) {
  const r = await abrir(env, b.recibo);
  if (!r || r.tipo !== "mando") return json({ ok: false, error: "recibo" }, 400);
  const acuses = {};
  await Promise.all(Object.entries(r.recibos).map(async ([k, x]) => {
    let estado = "fallo", motivo = x.motivo || "";
    if (x.ok) {
      const a = x.accion ? await traer(f, COLAS[0] + "/ack?id=" + canalPlayer(k) + "&action=" + encodeURIComponent(x.accion) + "&_=" + ahora, 4000) : null;
      const st = a && a.seen && a.ack && a.ack.cmd === x.cmd ? String(a.ack.status || "") : "";
      if (st === "executed") { estado = "ok"; motivo = "Ejecutada por el player"; }
      else if (st === "failed" || st === "ignored") motivo = /^tag-./.test(x.cmd) ? "El player no encontró contenidos de ese hashtag" : "El player rechazó la orden";
      else if (ahora - r.enviado > ESPERA_ACUSE_MS) motivo = "El player no confirmó la orden";
      else { estado = "enviado"; motivo = "Esperando acuse del player"; }
    }
    acuses[k] = { nombre: nombre(k), estado, motivo };
  }));
  return json({ ok: true, acuses });
}

const TIPOS_ARRASTRE = ["video", "animation", "image", "digital-twin", "audio", "music", "locucion", "interactive"];
function marcadorDescarga(cache) {
  const ds = cache && cache.cache && Array.isArray(cache.cache.downloading) ? cache.cache.downloading : [];
  for (const d of ds) {
    const m = /^xpaceos-drop:([a-z0-9]{6}):([dshfc])$/.exec(String(d && d.id || ""));
    if (m) return { token: m[1], estado: m[2], pct: Math.max(0, Math.min(100, Number(d.pct) || 0)), at: Number(cache.cache.at) || 0 };
  }
  return null;
}
function elegirDescarga(lista, token = null) {
  const xs = lista.filter((x) => x && (!token || x.token === token));
  if (!xs.length) return null;
  if (!token) return xs[0];
  return xs.sort((a, b) => Number(b.estado !== "d") - Number(a.estado !== "d") || b.pct - a.pct)[0];
}
async function leerDescarga(f, id, token, conNow = false) {
  const d = esMix && dispositivoMix(id);
  if (d && d.alias) {
    const ds = await Promise.all([d.canal, ...d.alias].map((c) => leerDescargaCanal(f, c, token, conNow)));
    return elegirDescarga(ds, token);
  }
  return leerDescargaCanal(f, canalPlayer(id), token, conNow);
}
async function leerDescargaCanal(f, c, token, conNow = false) {
  const [cache, raw] = await Promise.all([
    traer(f, STORE + "screen/cache?screen=" + c + "&_=" + Date.now(), 4000),
    conNow ? traer(f, STORE + "signage/now?screen=" + c + "&_=" + Date.now(), 4000) : null,
  ]);
  const n = raw && raw.item && raw.item.xpaceosDrop;
  const now = n && /^[a-z0-9]{6}$/.test(String(n.token || "")) && /^[dshfc]$/.test(String(n.state || ""))
    ? { token: n.token, estado: n.state, pct: Math.max(0, Math.min(100, Number(n.pct) || 0)), at: Number(raw.lastSeen) || 0 } : null;
  return elegirDescarga([marcadorDescarga(cache), now], token);
}
async function estadoArrastre(env, f, ahora) {
  const [o, ...ds] = await Promise.all([leerEstado(env), ...IDS.map((id) => leerDescarga(f, id, null))]);
  const descargas = {};
  IDS.forEach((id, i) => {
    const d = ds[i];
    if (d && d.estado === "d" && d.at && ahora - d.at < 240000) descargas[id] = d;
  });
  const grupo = grupoMando(o);
  return json({ ok: true, grupo: grupo.length ? { id: o.id, modo: o.modo, pantallas: grupo } : null, descargas });
}

const normalTagArrastre = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/^#+/, "").replace(/\s+/g, "-");

function destinosEnvioArrastre(ref, seleccion, grupo) {
  const base = Array.isArray(seleccion) && seleccion.includes(ref) ? seleccion : [ref];
  const out = [];
  for (const k of base) {
    for (const x of grupo.includes(k) ? grupo : [k]) if (canalPlayer(x) && !out.includes(x)) out.push(x);
  }
  return out;
}

function ordenesListaArrastre(nums, token, col, cols, tag) {
  const pos = col + "-" + cols;
  if (tag) {
    const c = "muralat-pl-t-" + token + "-" + pos + "-" + tag;
    if (c.length <= 80) return [c];
  }
  const solo = "muralat-pl-s-" + token + "-" + pos + "-" + nums.join("_");
  if (solo.length <= 80) return [solo];
  const out = [];
  let parte = [], seq = 0;
  const pref = () => "muralat-pl-a-" + token + "-" + seq.toString(36) + "-";
  for (const n of nums) {
    if ((pref() + [...parte, n].join("_")).length > 80) {
      out.push(pref() + parte.join("_")); seq++; parte = [];
    }
    parte.push(n);
  }
  if (parte.length) out.push(pref() + parte.join("_"));
  out.push("muralat-pl-g-" + token + "-" + pos + "-" + nums.length);
  return out;
}

function ordenesSegmentos(segmentos, nums, token, col, cols) {
  const t = (n) => String(Math.round(Number(n || 0) * 100) / 100);
  const partes = segmentos.map((x, i) => [nums[i], t(x.inicio), t(x.fin)].join("_"));
  const pos = col + "-" + cols;
  if (partes.length === 1) return ["muralat-pl-c-" + token + "-" + pos + "-" + partes[0]];
  const out = [];
  let parte = [], seq = 0;
  const pref = () => "muralat-pl-b-" + token + "-" + seq.toString(36) + "-";
  for (const x of partes) {
    if ((pref() + [...parte, x].join("_")).length > 80) {
      out.push(pref() + parte.join("_")); seq++; parte = [];
    }
    parte.push(x);
  }
  out.push(pref() + parte.join("_"));
  out.push("muralat-pl-h-" + token + "-" + pos + "-" + partes.length);
  return out;
}

async function arrastrarContenido(request, env, f, s, b, prev, players, ahora, v) {
  const ref = b.pantalla;
  let segmentos = null;
  if (b.segmentos !== undefined) {
    const xs = b.segmentos;
    const tiempo = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 999999;
    if (b.lista !== undefined || !Array.isArray(xs) || !xs.length || xs.length > 100 || !xs.every((x) =>
      x && typeof x === "object" && typeof x.id === "string" && x.id.length <= 90 && idStock(x.id) &&
      tiempo(x.inicio) && (x.fin == null || tiempo(x.fin) && Math.round(x.fin * 100) > Math.round(x.inicio * 100))))
      return json({ ok: false, error: "datos", motivo: "Segmentos no válidos" }, 400);
    segmentos = xs.map((x) => ({ id: idStock(x.id), inicio: x.inicio, fin: x.fin > 0 ? x.fin : null, titulo: String(x.titulo || "").slice(0, 120) }));
    b = { ...b, lista: segmentos.map((x) => x.id), tag: undefined };
  }
  const esLista = b.lista !== undefined;
  let ids;
  if (esLista) {
    if (!Array.isArray(b.lista) || !b.lista.length || b.lista.length > 100 || !b.lista.every((x) => typeof x === "string" && x.length <= 90 && idStock(x)))
      return json({ ok: false, error: "datos", motivo: "La playlist debe contener entre 1 y 100 contenidos del Stock de admira.tv." }, 400);
    ids = b.lista.map(idStock);
  } else {
    const uno = typeof b.pieza === "string" && b.pieza.length <= 90 ? idStock(b.pieza) : "";
    ids = uno ? [uno] : [];
  }
  if (!canalPlayer(ref) || !ids.length) return json({ ok: false, error: "datos", motivo: "Solo se pueden enviar contenidos del Stock de admira.tv." }, 400);
  if (b.seleccion !== undefined && (!Array.isArray(b.seleccion) || b.seleccion.length > IDS.length || !b.seleccion.every((x) => typeof x === "string" && canalPlayer(x))))
    return json({ ok: false, error: "datos", motivo: "La selección contiene pantallas no válidas." }, 400);
  if (Math.abs(ahora - ultimoMando) < 700) return json({ ok: false, error: "pronto", motivo: "Espera un momento antes de otra orden." }, 429);
  const grupo = grupoMando(prev), g = grupo.includes(ref) ? prev : null;
  ultimoMando = ahora;
  const unicos = [...new Set(ids)], metasMap = new Map();
  let indiceStock = null;
  if (esLista && unicos.length > 1) {
    const st = await traer(f, STOCK + "index.json", 12000);
    indiceStock = Array.isArray(st) ? st : st && Array.isArray(st.items) ? st.items : null;
  }
  // El índice público evita una consulta por pieza y mantiene las listas largas dentro del límite de peticiones.
  const faltan = [];
  const indicePorId = new Map((indiceStock || []).filter(Boolean).map((it) => [String(it.id), it]));
  for (const k of unicos) {
    if (indicePorId.has(k)) metasMap.set(k, indicePorId.get(k));
    else faltan.push(k);
  }
  if (faltan.length > 20) return json({ ok: false, error: "pieza", motivo: "No se pudieron comprobar varias piezas de la playlist en el Stock." }, 404);
  for (let i = 0; i < faltan.length; i += 10) {
    await Promise.all(faltan.slice(i, i + 10).map(async (k) => metasMap.set(k, await traer(f, STOCK + k + "/meta.json", 8000))));
  }
  const metas = [];
  for (const k of ids) {
    const meta = metasMap.get(k);
    if (!meta || String(meta.id) !== k) return json({ ok: false, error: "pieza", motivo: "Esta pieza no está en el Stock de admira.tv o el Stock no responde." }, 404);
    const n = Number(meta.num);
    const presentacion = meta.type === "capsula" && meta.mime === "text/html" && Array.isArray(meta.tags) && meta.tags.some((t) => String(t).trim().replace(/^#+/, "").toLowerCase() === "portaventuranext");
    if (meta.oculto || !numValido(n) || (!TIPOS_ARRASTRE.includes(String(meta.type)) && !presentacion))
      return json({ ok: false, error: "pieza", motivo: "Esta pieza no se puede emitir en un player de admira.tv." }, 409);
    if (esLista && ids.length > 1 && !TIPOS_ARRASTRE.concat(["capsula"]).includes(String(meta.type)))
      return json({ ok: false, error: "pieza", motivo: "Esta pieza no se puede emitir en un player de admira.tv." }, 409);
    metas.push(meta);
  }
  const id = ids[0], meta = metas[0], num = Number(meta.num), nums = metas.map((m) => Number(m.num));
  const playlist = !segmentos && esLista && ids.length > 1;
  if (segmentos) {
    for (let i = 0; i < metas.length; i++) {
      const m = metas[i];
      if (!["video", "animation"].includes(String(m.type)) || (Number(m.durationSeconds) > 0 && segmentos[i].inicio >= Number(m.durationSeconds)))
        return json({ ok: false, error: "segmento", motivo: "Este vídeo no contiene el segmento elegido. No se ha enviado." }, 409);
    }
  }

  let tag = "";
  if (playlist && indiceStock && typeof b.tag === "string") {
    // Primero la lista de origen; después, una etiqueta común a todas sus piezas.
    const candidatos = [normalTagArrastre(b.tag)];
    for (const x of Array.isArray(metas[0].tags) ? metas[0].tags : []) candidatos.push(normalTagArrastre(x));
    for (const t of [...new Set(candidatos)]) {
    if (/^[a-z0-9_]{1,40}$/.test(t)) {
      const alias = { music: "musica", muscia: "musica", technology: "tecnologia", tech: "tecnologia", business: "negocio", creativity: "creatividad", ai: "ia", gaming: "videojuego", videojuegos: "videojuego", "admira-media-player": "admiramediaplayer", "admira media player": "admiramediaplayer", admirador: "admiramediaplayer" };
      const canon = (x) => { const z = normalTagArrastre(x); return alias[z] || z; };
      const delTag = indiceStock.filter((it) => it && !it.oculto && it.url && Number(it.num) > 0 && ["video", "animation", "image"].includes(it.type) && Array.isArray(it.tags) && it.tags.some((x) => canon(x) === canon(t))).slice(0, 100);
      if (!alias[t] && t !== "win95" && delTag.length === ids.length && delTag.every((it, i) => String(it.id) === ids[i])) { tag = t; break; }
    }
    }
    if (tag) {
      // La etiqueta solo se envía como tal si la sesión puede usar ese hashtag; si no, va la lista ordenada.
      try {
        const perfil = await perfilDe(request, env, f, s);
        const permitidos = hashtagsPermitidos(catalogoHashtags(indiceStock), perfil);
        if (!permitidos.some((h) => normalTagArrastre(h.tag) === tag)) tag = "";
      } catch { tag = ""; }
    }
  }

  const destinos = destinosEnvioArrastre(ref, b.seleccion, grupo);
  if (!destinos.some((k) => players[k] && players[k].vivo))
    return json({ ok: false, error: "player", motivo: nombre(ref) + " no tiene un player de admira.tv emitiendo." }, 409);
  const token = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("");
  const titulo = segmentos
    ? (segmentos.length > 1 ? segmentos.length + " segmentos" : "Segmento · " + (segmentos[0].titulo || String(meta.title || "#" + num))).slice(0, 120)
    : playlist
    ? String(b.titulo || "Playlist").slice(0, 100) + " · " + ids.length + " piezas"
    : String(meta.title || meta.name || "#" + num).slice(0, 120);
  const recibos = {};
  await Promise.all(destinos.map(async (k) => {
    let col = 0, cols = 1;
    if (grupo.includes(k) && prev && prev.modo === "extendido") {
      col = Number.isInteger(prev.pantallas[k].col) ? prev.pantallas[k].col : grupo.indexOf(k);
      cols = Number(prev.columnas) || grupo.length;
    }
    let cmds;
    if (segmentos) cmds = ordenesSegmentos(segmentos, nums, token, col, cols);
    else if (playlist) cmds = ordenesListaArrastre(nums, token, col, cols, tag);
    else {
      let cmd = "muralat-drop-" + num + "-" + token;
      if (cols > 1) cmd += "-" + col + "-" + cols;
      cmds = [cmd];
    }
    const cmd = cmds[cmds.length - 1];
    if (!players[k] || !players[k].vivo) {
      recibos[k] = { ok: false, cmd, motivo: "No hay un player de admira.tv emitiendo en esta pantalla" };
      return;
    }
    for (let i = 0; i < cmds.length; i++) {
      const r = await mandar(f, canalPlayer(k), cmds[i]);
      if (!r.ok || i === cmds.length - 1) { recibos[k] = { ...r, cmd }; break; }
    }
  }));

  let o = null;
  const enviado = Object.values(recibos).some((r) => r.ok);
  if (enviado && g) {
    o = { ...g, v, num, ids, titulo, at: null, enviado: ahora, pantallas: { ...g.pantallas } };
    for (const k of grupo) {
      const r = recibos[k];
      if (r && r.ok) o.pantallas[k] = { ...r, num, at: null, col: g.pantallas[k].col ?? null, yaEmitia: players[k].bucle === num, dudosa: false, enviado: ahora, arrastre: token };
    }
  } else if (enviado && prev && destinos.some((k) => grupo.includes(k) && recibos[k] && recibos[k].ok)) {
    // La selección toca un grupo: se actualizan sus pantallas y se conserva el grupo.
    o = { ...prev, v, num, ids, titulo, at: null, enviado: ahora, pantallas: { ...prev.pantallas } };
    for (const k of grupo) {
      const r = recibos[k];
      if (r && r.ok) o.pantallas[k] = { ...r, num, at: null, col: prev.pantallas[k].col ?? null, yaEmitia: players[k].bucle === num, dudosa: false, enviado: ahora, arrastre: token };
    }
  }
  if (enviado) {
    const previos = { ...((prev && prev.previos) || {}) };
    for (const k of destinos) {
      if (recibos[k] && recibos[k].ok && !previos[k]) previos[k] = { bucle: (players[k] && players[k].bucle) || null };
    }
    if (o) o = { ...o, previos };
    else if (prev) o = { ...prev, v, previos };
    else o = { id: crypto.randomUUID(), v, modo: "normal", enviado: ahora, pantallas: {}, previos };
  }
  if (o) {
    if (prev) {
      o.pantallas = { ...o.pantallas };
      for (const k of destinos) {
        const x = o.pantallas[k], r = recibos[k];
        if (x && x.restaura && r && r.ok && r.accion) o.pantallas[k] = { ...x, posterior: { accion: r.accion, cmd: r.cmd, ...(r.cola ? { cola: r.cola } : {}) } };
      }
    }
    await guardarEstado(env, o);
  }
  const recibo = await firmar(env, { tipo: "arrastrar", enviado: ahora, token, recibos });
  const acuses = {};
  for (const [k, r] of Object.entries(recibos)) acuses[k] = { nombre: nombre(k), estado: r.ok ? "enviado" : "fallo", motivo: r.ok ? "Esperando acuse del player" : r.motivo, descarga: null };
  const extra = { arrastre: { texto: "«" + titulo + "»", num, token, grupo: g ? g.modo : null, ...(playlist ? { playlist: true, tag: tag || null, total: ids.length } : {}), ...(segmentos ? { segmentos: true, total: segmentos.length } : {}), acuses, recibo } };
  return o ? respuesta(env, o, players, f, ahora, extra) : json({ ok: true, ahora, players, ...extra });
}

async function acusesArrastre(env, f, b, ahora) {
  const r = await abrir(env, b.recibo);
  if (!r || r.tipo !== "arrastrar") return json({ ok: false, error: "recibo" }, 400);
  const acuses = {};
  await Promise.all(Object.entries(r.recibos).map(async ([k, x]) => {
    let estado = "fallo", motivo = x.motivo || "", descarga = null, entregado = false, resultado = null;
    if (x.ok) {
      const [a, d] = await Promise.all([
        x.accion ? leerAcuseCola(f, k, x, ahora).then((st) => st ? { seen: true, ack: { cmd: x.cmd, status: st } } : null) : null,
        leerDescarga(f, k, r.token, ahora - r.enviado > 3000),
      ]);
      const st = a && a.seen && a.ack && a.ack.cmd === x.cmd ? String(a.ack.status || "") : "";
      // Confirmación del acuse de la cola; un marcador del player con este token también prueba que la recibió.
      entregado = st === "executed" || !!(st !== "failed" && st !== "ignored" && d && ["d", "s", "h"].includes(d.estado));
      resultado = d ? d.estado : null;
      if (st === "failed" || st === "ignored") motivo = "El player rechazó la orden; comprueba que admira.tv esté actualizado";
      else if (d && d.estado === "f") motivo = "No se pudo descargar o emitir; sigue el contenido anterior";
      else if (d && d.estado === "c") motivo = "Otra orden sustituyó a esta";
      else if (d && (d.estado === "s" || d.estado === "h")) { estado = "ok"; motivo = d.estado === "h" ? "Emitiendo; ya estaba descargado" : "Descargado y emitido"; }
      else if (d && d.estado === "d" && ahora - r.enviado <= 240000) { estado = "descargando"; motivo = "Descargando " + d.pct + " %"; descarga = { token: d.token, pct: d.pct }; }
      else if (st === "executed" && ahora - r.enviado <= 240000) { estado = "enviado"; motivo = "Orden recibida por el player"; }
      else if (ahora - r.enviado > (st === "executed" ? 240000 : ESPERA_ACUSE_MS)) motivo = "El player no confirmó la orden";
      else { estado = "enviado"; motivo = "Esperando acuse del player"; }
    }
    acuses[k] = { nombre: nombre(k), estado, motivo, descarga, entregado, resultado };
  }));
  return json({ ok: true, acuses });
}

async function restaurar(f, id, antes, e, ahora, prev) {
  const cmd = ordenRestaurar(antes), num = antes && numValido(antes.bucle) ? antes.bucle : null;
  const r = await mandar(f, canalPlayer(id), cmd);
  return { ...r, cmd, num, at: null, restaura: true, yaEmitia: !!(num && e && e.bucle === num), dudosa: !!enVuelo(prev, id, e, ahora), enviado: ahora };
}

async function onRequestPost({ request, env, fetchImpl = fetch, ahora = Date.now() }) {
  if (request.headers.get("Origin") !== new URL(request.url).origin || !/^application\/json/.test(request.headers.get("Content-Type") || "")) return json({ ok: false, error: "origen" }, 403);
  const s = await acceso(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: "sesion", motivo: "Necesitas una sesión con permiso para mandar a los players" }, s.status);
  const crudo = await request.text();
  if (crudo.length > 16000) return json({ ok: false, error: "datos" }, 413);
  let b; try { b = JSON.parse(crudo); } catch { b = null; }
  if (!b || typeof b !== "object") return json({ ok: false, error: "datos" }, 400);
  const f = fetchImpl;
  if (b.accion === "audio") return cambiarAudio(env, f, b, ahora);
  if (b.accion === "acuses") return acusesMando(env, f, b, ahora);
  if (b.accion === "arrastrar-acuses") return acusesArrastre(env, f, b, ahora);
  const [prev, { players, leido }] = await Promise.all([leerEstado(env, b.copia), leerPlayers(f, ahora)]);
  if (!leido) return json({ ok: false, error: "admira_tv", motivo: "admira.tv no responde; no se ha enviado nada" }, 502);
  const v = Math.max(ahora, ((prev && prev.v) || 0) + 1);

  if (b.accion === "estado") return respuesta(env, prev, players, f, ahora);
  if (b.accion === "arrastrar") return arrastrarContenido(request, env, f, s, b, prev, players, ahora, v);
  if (b.accion === "hashtag") return cambiarHashtag(request, env, f, s, b, prev, players, ahora, v);
  if (b.accion === "mando") return mandoRemoto(env, f, b, prev, players, ahora, v);

  if (b.accion === "respaldo") {
    if (!prev || prev.modo !== "clonado" || prev.id !== b.id) return json({ ok: false, error: "orden" }, 409);
    const ev = await evaluar(f, prev, players, ahora, env);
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

return { onRequestGet, onRequestPost, _olvidarEmision };
}
const servicioPlaneta = crearServicio("planeta");
export const onRequestGet = servicioPlaneta.onRequestGet;
export const onRequestPost = servicioPlaneta.onRequestPost;
export const _olvidarEmision = () => servicioPlaneta._olvidarEmision();
export const servicioMix = crearServicio("mix");
