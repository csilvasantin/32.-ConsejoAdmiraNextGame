import { leerInbox } from "./api/consejo/comunicaciones.js";

/** Lee un JSON estático publicado (releases.json, calendario-cambios.json…) desde el propio sitio. Null si no se puede. */
export async function estatico(context, ruta) {
  try {
    const url = new URL(ruta, context.request.url);
    let r = null;
    if (context.env && context.env.ASSETS && typeof context.env.ASSETS.fetch === "function") r = await context.env.ASSETS.fetch(new Request(url));
    if (!r || !r.ok) r = await (context.fetchImpl || fetch)(url, { headers: { accept: "application/json" } });
    if (!r || !r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

// La bandeja pública de encargos se lee una vez por minuto por isla del Worker, no una vez por petición.
let memoInbox = { t: 0, datos: null };
/** { items, error } de la bandeja pública de encargos; con memoria de 60 s y un tope de espera. */
export async function encargosMemo(fetchImpl, ahora, { probar = false, esperaMs = 6000 } = {}) {
  if (!probar && memoInbox.datos && ahora - memoInbox.t < 60000 && ahora >= memoInbox.t) return memoInbox.datos;
  let id = null;
  const tope = new Promise((res) => { id = setTimeout(() => res({ items: [], error: "inbox" }), esperaMs); });
  const d = await Promise.race([leerInbox(fetchImpl).catch(() => ({ items: [], error: "inbox" })), tope]);
  clearTimeout(id);
  if (!probar && d.error !== "inbox") memoInbox = { t: ahora, datos: d };
  return d;
}
