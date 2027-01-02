/**
 * GET /api/win95/monitores — señales de solo lectura de los players del Mac Studio.
 * El Duo publica en twin-sync incluso cuando /now no lo ve. El Fold usa el canal
 * Android o, si se abre la web app, el de samsung-fold. No reenviar cookies ni URLs de medios.
 */
import { canalProtector } from "../../../win95-pantalla-lib.mjs";
import { pantalla } from "../../../win95-xpaceos-canales.mjs";
import { inventario } from "./iot.js";
import { sesionConsejero } from "./ojos-remotos.js";

const DUO = "https://admira.tv/api/twin-sync?screen=iphone-duo";
const F8 = pantalla("samsung-fold"), F8_PRUEBAS = pantalla("samsung-fold-pruebas"), F5 = pantalla("galaxy-z-fold5");
const FOLD = `https://mcp-tv.admira.store/now?screens=${F8},samsung-fold,${F8_PRUEBAS},${F5}`;
// /now deduplica 240 s la misma pieza. Cubrir otro latido Android y el sondeo.
const MAX_EDAD_BUCLE_F8 = 240 + 60 + 15;
const CENSO = "https://api.admira.store/signage/screens";
const respuesta = (data, status = 200) => Response.json(data, { status, headers: {
  "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
} });
const titulo = (v) => typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 120) : "";
const pendiente = (datos) => ({ estado: datos ? "desconectado" : "desconocido" });

// Enviar solo identificadores de Stock y segundos, nunca URLs aportadas por un dispositivo.
function previo(id, tipo, segundos) {
  const clave = typeof id === "string" && /^(?:[a-z0-9._-]+:)?(\d{12,14}-[a-z0-9_-]{2,64}|auto-[a-f0-9]{20})$/i.exec(id);
  if (!clave || !["video", "image", "auto","audio"].includes(tipo)) return {};
  return { pieza: { id: clave[1], ...(tipo==="audio"?{tipo:"poster",audio:true}:{tipo}), segundos: Number.isFinite(segundos) && segundos >= 0 ? segundos : null } };
}

export function estadoDuo(datos, protector) {
  const evento = datos?.state;
  const s = evento?.state;
  if (!s || evento.from !== "duo" || evento.kind !== "state" ||
      !Number.isFinite(datos.now) || !Number.isFinite(evento.at)) return pendiente(datos);
  // El teléfono informa cada 10 s incluso si no cambia de pieza. Usar el reloj de Admira TV.
  const edad = datos.now - evento.at;
  if (edad < -2000 || edad > 45000 || !s.on || s.stopped) return pendiente(datos);
  if (s.source === "win95") {
    const i = protector?.item, ms = datos.now - protector?.lastSeen;
    if (protector?.screen !== "virtual-win95-iphone-duo" || !protector.ok || protector.standby ||
        !i || i.visible === false || !Number.isFinite(ms) || ms < -2000 || ms > 78000) return pendiente(datos);
    const segundos = i.ts >= i.startedAt && i.startedAt > 0 ? (i.ts - i.startedAt + Math.max(0,ms))/1000 : null;
    return { estado:"emitiendo", pantalla:"virtual-win95-iphone-duo", titulo:titulo(i.title),
      visto:protector.lastSeen, ...inventario(i.playlist), ...previo(String(i.id || "").replace(/^stock-/,""), i.type, segundos) };
  }
  if (s.source !== "tv") return pendiente(datos);
  return { estado: s.paused ? "pausa" : s.title || s.id ? "emitiendo" : "conectado",
    pantalla: "iphone-duo", titulo: titulo(s.title), visto:evento.at, ...inventario(s.playlist,s.total),
    ...previo(s.id, Number.isFinite(s.time) ? "video" : "auto",
      Number.isFinite(s.time) ? s.time + (s.paused ? 0 : Math.max(0, edad) / 1000) : null) };
}

export function estadoFold(datos, equipo = "samsung-fold", censo = null) {
  const fuentes = equipo === "samsung-fold" ? [F8, "samsung-fold", F8_PRUEBAS] : equipo === "galaxy-z-fold5" ? [F5] : [];
  const senales = datos?.ok && Array.isArray(datos.screens) ? datos.screens : null;
  const flota = Array.isArray(censo?.screens) ? censo.screens : null;
  for (const id of fuentes) {
    const s = senales?.find(x => x?.screen === id);
    // Android puede repetir la misma pieza sin renovar /now. El censo registra cada latido.
    const f = flota?.find(x => x?.screen === id);
    const androidF8 = id === F8 || id === F8_PRUEBAS;
    const oculto = androidF8 && (s?.standby || s?.playing?.visible === false);
    if (f?.online === true && Number.isFinite(f.age_seconds) && f.age_seconds >= 0 &&
        f.age_seconds <= 120 && (!s?.online || !Number.isFinite(s.age_s) || f.age_seconds < s.age_s)) {
      const p = s?.playing;
      const coincide = !!f.showing_id && f.showing_id === p?.id;
      // Un latido de arranque del Fold8 puede omitir la pieza aunque siga en bucle.
      // Si indica otra, nunca reutilizar el previo anterior.
      const sinId = androidF8 && (f.showing_id == null || f.showing_id === "") &&
        Number.isFinite(s?.age_s) && s.age_s >= 0 && s.age_s <= MAX_EDAD_BUCLE_F8;
      const segundos = androidF8 && Number.isFinite(p?.elapsed_s) && p.elapsed_s >= 0 ? p.elapsed_s : f.age_seconds;
      const media = previo(p?.id, p?.kind, segundos);
      if (oculto || (!coincide && !(sinId && media.pieza)))
        return {estado:"conectado", pantalla:id, edad:f.age_seconds};
      return {estado:"emitiendo", pantalla:id, edad:f.age_seconds, titulo:titulo(p.title),
        ...inventario(p.playlist ?? s.playlist), ...media};
    }
    if (s?.online !== true || !Number.isFinite(s.age_s) || s.age_s < 0 || s.age_s > 170) continue;
    if (oculto) return {estado:"conectado", pantalla:id, edad:s.age_s};
    return { estado: s.playing ? "emitiendo" : "conectado", pantalla: id, titulo: titulo(s.playing?.title), edad:s.age_s, ...inventario(s.playing?.playlist??s.playlist),
      ...previo(s.playing?.id, s.playing?.kind, s.playing?.elapsed_s) };
  }
  return pendiente(senales || flota);
}

// Señal del protector de este ordenador. /now renueva ts sin cambiar startedAt.
// No reenviar la ficha del equipo, sus URLs ni los datos del resto de la flota.
export function estadoProtector(d, canal, ahora=Date.now()) {
  if (!canalProtector(canal) || !d?.ok || d.screen !== canal || d.standby ||
      !Number.isFinite(d.lastSeen) || d.lastSeen > ahora+3000 || ahora-d.lastSeen > 315000)
    return pendiente(d);
  const i=d.item;
  if (!i || i.visible === false) return pendiente(d);
  const pausa=i.playback?.paused === true || d.health?.paused === true;
  const desdeInicio = Number.isFinite(i.ts) && i.startedAt>0 && i.ts>=i.startedAt ? (i.ts-i.startedAt)/1000 : null;
  const base=i.playback?.seconds ?? i.position ?? desdeInicio;
  const segundos=Number.isFinite(base) && base>=0 ? base + (pausa ? 0 : Math.max(0,ahora-d.lastSeen)/1000) : null;
  const tipo=i.type==="animation" ? "video" : i.type==="digital-twin" ? "image" : i.type;
  // Una Xperiencia de Stock es HTML. Solo se transporta su identificador canónico.
  const pagina=["interactive","xperiencia"].includes(tipo) && typeof i.id==="string" && /^xp-[a-f0-9]{16}$/.test(i.id) &&
    i.url==="https://api.admira.store/stock/asset/"+i.id;
  const media=pagina ? {pieza:{id:i.id,tipo:"interactivo",segundos:null}} :
    previo(String(i.id || "").replace(/^stock-/,""),tipo,segundos);
  return {estado:!media.pieza?"conectado":pausa?"pausa":"emitiendo",pantalla:canal,
    titulo:titulo(i.title),visto:d.lastSeen,...inventario(i.playlist),...media};
}

async function leer(f, url) {
  try {
    // Pages admite manual sin flags adicionales. Un 3xx se descarta sin seguir el destino.
    const r = await f(url, { signal: AbortSignal.timeout(4500), redirect: "manual", credentials: "omit",
      headers: { accept: "application/json" } });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export async function onRequestGet({ request, env, fetchImpl = fetch }) {
  if (!await sesionConsejero(request, env, fetchImpl)) return respuesta({ ok: false }, 401);
  const protectorId = new URL(request.url).searchParams.get("protector");
  if (protectorId !== null) {
    if (!canalProtector(protectorId)) return respuesta({ok:false},400);
    const d = await leer(fetchImpl, "https://api.admira.store/signage/now?screen=" + protectorId);
    const ahora = Date.now();
    return respuesta({ok:true, ahora, monitores:{win95:estadoProtector(d,protectorId,ahora)}});
  }
  const [duo, fold, censo] = await Promise.all([leer(fetchImpl, DUO), leer(fetchImpl, FOLD), leer(fetchImpl, CENSO)]);
  const protector = duo?.state?.state?.source === "win95" ?
    await leer(fetchImpl, "https://api.admira.store/signage/now?screen=virtual-win95-iphone-duo") : null;
  return respuesta({ ok: true, ahora: Date.now(), monitores: {
    "iphone-duo-fisico": estadoDuo(duo, protector), "samsung-fold": estadoFold(fold, "samsung-fold", censo),
    "galaxy-z-fold5": estadoFold(fold, "galaxy-z-fold5", censo),
  } });
}
