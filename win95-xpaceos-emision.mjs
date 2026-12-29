/** Cliente de /api/win95/xpaceos-emision. Solo envía cuando el usuario pulsa un modo; nunca al abrir. */
import { resumenEmision } from "./win95-xpaceos-emision-lib.mjs?v=20261229-mando1";

const API = "/api/win95/xpaceos-emision";
export const crearEmision = () => ({ players: null, orden: null, copia: null, cargado: false, enviando: "", error: "", aviso: "", sinPermiso: false, gen: 0, timer: null, respaldo: "" });

async function pedir(f, cuerpo) {
  const r = await f(API, cuerpo
    ? { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify(cuerpo) }
    : { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
  let d = null; try { d = await r.json(); } catch {}
  return { status: r.status, ok: !!(r.ok && d && d.ok), d: d || {} };
}
function aceptar(em, d) {
  em.players = d.players || em.players;
  em.cargado = true; em.sinPermiso = false;
  if (!d.sinCambios) em.orden = d.orden || null;
  if (d.copia) em.copia = d.copia;
}
function seguir(em, f, repintar) {
  clearTimeout(em.timer);
  const r = resumenEmision(em.orden);
  if (!r || !r.pendiente || em.parado) return;
  em.timer = setTimeout(() => consultarEmision(em, f, em.repintar || repintar), Date.now() - (em.orden.enviado || 0) > 40000 ? 6000 : 2500);
  em.timer?.unref?.();
}
async function respaldo(em, f) {
  const o = em.orden;
  if (!o || o.modo !== "clonado" || em.respaldo === o.id || em.propia !== o.id) return;
  if (!Object.values(o.pantallas).some((p) => p.reintentable)) return;
  em.respaldo = o.id;
  const gen = em.gen;
  const r = await pedir(f, { accion: "respaldo", id: o.id, copia: em.copia });
  if (r.ok && gen === em.gen) aceptar(em, r.d);
}
export async function consultarEmision(em, f, repintar) {
  if (em.enviando || em.parado) return;
  const gen = em.gen;
  try {
    const r = await pedir(f, em.copia ? { accion: "estado", copia: em.copia } : null);
    if (gen !== em.gen) return;
    if (r.ok) { aceptar(em, r.d); await respaldo(em, f); }
    else if (r.status === 401 || r.status === 403) { em.sinPermiso = true; em.players = null; }
  } catch {}
  if (gen !== em.gen) return;
  seguir(em, f, repintar);
  repintar?.();
}
export async function enviarEmision(em, f, pedido, repintar) {
  if (em.enviando) return false;
  const gen = ++em.gen;
  clearTimeout(em.timer);
  em.enviando = pedido.modo; em.error = ""; em.aviso = ""; em.fallido = pedido.modo;
  repintar?.();
  try {
    const r = await pedir(f, { ...pedido, copia: em.copia });
    if (gen !== em.gen) return false;
    if (r.ok) {
      aceptar(em, r.d);
      em.propia = r.d.orden?.id || "";
      if (r.d.sinCambios) { em.orden = null; em.aviso = "Normal: no había ningún reparto enviado a los players; cada uno sigue con su contenido."; }
    } else em.error = r.d.motivo || (r.status === 401 || r.status === 403 ? "Necesitas una sesión con permiso para mandar a los players." : "No se pudo enviar la orden a los players (" + r.status + ").");
  } catch { em.error = "Sin conexión con el servidor; no consta que la orden se haya enviado."; }
  em.enviando = "";
  seguir(em, f, repintar);
  repintar?.();
  return !em.error;
}
export async function pedirMando(em, f, cuerpo) {
  try {
    const r = await pedir(f, { ...cuerpo, copia: em.copia });
    if (r.ok && r.d.orden) { em.gen++; em.error = ""; aceptar(em, r.d); em.propia = r.d.orden.id; seguir(em, f, em.repintar); }
    else if (r.ok && r.d.players) em.players = r.d.players;
    return r;
  } catch { return { ok: false, status: 0, d: { motivo: "Sin conexión con el servidor." } }; }
}
export const leerMando = (f, id) => leer(f, "?mando=" + encodeURIComponent(id));
export const leerHashtags = (f) => leer(f, "?hashtags=1");
async function leer(f, q) {
  try {
    const r = await f(API + q, { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
    const d = await r.json().catch(() => ({}));
    return { ok: !!(r.ok && d.ok), status: r.status, d };
  } catch { return { ok: false, status: 0, d: { motivo: "Sin conexión con el servidor." } }; }
}
export function pararEmision(em) { if (em) { em.parado = true; clearTimeout(em.timer); } }
