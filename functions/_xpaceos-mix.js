/** Lectura de los players de Mix. Los alias del Fold 8 son un solo teléfono. */
import { emisionPlayer } from "../win95-xpaceos-emision-lib.mjs";
const STORE = "https://api.admira.store/";

async function traer(f, url, ms = 5000) {
  try {
    const r = await f(url, { headers: { accept: "application/json" }, credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(ms) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
function tiempo(v) {
  const n = typeof v === "number" ? v : typeof v === "string" && v ? (/^[0-9]+([.][0-9]+)?$/.test(v) ? Number(v) : Date.parse(v)) : 0;
  return Number.isFinite(n) && n > 0 ? (n < 1e11 ? n * 1000 : n) : 0;
}
export async function leerMix(f, d, ahora, censo = null) {
  const lista = [d.canal, ...(d.alias || [])];
  const raws = await Promise.all(lista.map((c) => traer(f, STORE + "signage/now?screen=" + c)));
  const filas = lista.map((c, i) => {
    const raw = raws[i];
    const cen = censo && Array.isArray(censo.screens) ? censo.screens.find((x) => x.screen === c) : null;
    const visto = Math.max(tiempo(raw && raw.lastSeen), cen && cen.online !== false ? tiempo(cen.last_seen) : 0);
    return { c, raw, visto, em: emisionPlayer(raw, visto, ahora) };
  });
  // El canal principal tiene prioridad si emite; si no, se usa el alias activo.
  let mejor = filas.find((x) => x.em.vivo) || filas[0];
  if (!mejor.em.vivo) {
    const alt = await traer(f, "https://mcp-tv.admira.store/now?screens=" + lista.join(","), 4500);
    const senales = alt && alt.ok && Array.isArray(alt.screens) ? alt.screens : [];
    const x = lista.map((c) => senales.find((y) => y && y.screen === c))
      .find((y) => y && y.online === true && Number.isFinite(y.age_s) && y.age_s >= 0 && y.age_s <= 170);
    if (x) {
      const base = filas.find((y) => y.c === x.screen);
      const visto = ahora - x.age_s * 1000;
      const pl = x.playing;
      const coincide = pl && base.raw && base.raw.item && (!pl.id || base.raw.item.id === pl.id);
      const raw = x.standby ? base.raw : coincide ? { ...base.raw, lastSeen: visto } :
        pl ? { lastSeen: visto, item: { id: pl.id, title: pl.title, type: pl.kind || pl.type } } : null;
      mejor = { c: x.screen, raw, visto, em: raw ? emisionPlayer(raw, visto, ahora) : { vivo: false }, conectado: true };
    }
  }
  return { ...mejor, leido: raws.some(Boolean) };
}
