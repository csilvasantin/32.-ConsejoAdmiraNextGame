/** Xpacio Mix (Carlos, 2-ene-2027): el MBP14 y los Samsung Fold.
 * Es una agrupación adicional: cada dispositivo sigue en los Xpace donde ya estaba.
 * Los alias del Fold 8 son un solo teléfono. Las medidas del dibujo son solo del plano, no resoluciones.
 */
export const MIX_ID = "mix";
export const MIX_DISPOSITIVOS = Object.freeze([
  { id: "mix-mbp14", nombre: "MBP14", tipo: "pantalla", gemelo: null, canal: "macbookpronegro14",
    resolucion: null, dibujo: [1800, 0, 3200, 2000] },
  { id: "mix-fold5", nombre: "Samsung Galaxy Z Fold5", tipo: "movil", gemelo: "galaxy-z-fold5", canal: "galaxy-z-fold5",
    resolucion: { ancho: 1812, alto: 2176 }, dibujo: [0, 100, 1500, 1800] },
  { id: "mix-fold8", nombre: "Samsung Galaxy Z Fold8 Ultra", tipo: "movil", gemelo: "samsung-fold", canal: "samsung-galaxy-fold-8-mupi",
    alias: ["fold-carlos-pruebas", "samsung-fold"],
    resolucion: { ancho: 2256, alto: 2504 }, dibujo: [5300, 100, 1600, 1780] },
]);
export const CANALES_MIX = Object.freeze(Object.fromEntries(MIX_DISPOSITIVOS.map((d) => [d.id, d.canal])));
export const dispositivoMix = (x) => MIX_DISPOSITIVOS.find((d) =>
  typeof x === "string" ? d.id === x : !!x && d.id === x.id) || null;
export const esIdEmision = (id) => id === "planeta" || id === MIX_ID;

export function xpacioMix() {
  return { id: MIX_ID, nombre: "Mix", origen: "flota", elementos: MIX_DISPOSITIVOS.map((d) => ({
    id: d.id, tipo: d.tipo, nombre: d.nombre, gemelo: d.gemelo,
    resolucion: d.resolucion ? { ...d.resolucion } : null,
    orientacion: d.resolucion && d.resolucion.alto > d.resolucion.ancho ? "vertical" : "horizontal",
  })) };
}
function elemento(d, i) {
  const [x, y, ancho, alto] = d.dibujo;
  return { id: d.id, tipo: d.tipo, nombre: d.nombre, gemelo: d.gemelo,
    ...(d.gemelo === "samsung-fold" ? { estadoFold: "abierto" } : {}),
    resolucion: d.resolucion ? { ...d.resolucion } : null, rot: 0, x, y, ancho, alto, principal: i === 0 };
}
export function disposicionMix() {
  return { v: 1, xpace: MIX_ID, elementos: MIX_DISPOSITIVOS.map(elemento) };
}
export function completarMix(d) {
  if (!d || d.xpace !== MIX_ID) return d;
  if (MIX_DISPOSITIVOS.every((p) => d.elementos.some((e) => e.id === p.id && e.gemelo === p.gemelo))) return d;
  const els = d.elementos.filter((e) => !dispositivoMix(e));
  MIX_DISPOSITIVOS.forEach((p, i) => {
    const actual = d.elementos.find((e) => e.id === p.id && e.gemelo === p.gemelo);
    els.splice(Math.min(i, els.length), 0, actual || elemento(p, i));
  });
  if (!els.some((e) => e.principal)) els[0] = { ...els[0], principal: true };
  return { ...d, elementos: els };
}

/** Mismos controles que Planeta; solo cambia el servicio al que se envían las órdenes. */
export const API_PLANETA = "/api/win95/xpaceos-emision";
export const API_MIX = "/api/win95/xpaceos-emision-mix";
export function fetchMix(f = fetch) {
  if (f?.esMix) return f;
  const g = (url, opciones) => {
    if (typeof url === "string" && (url === API_PLANETA || url.startsWith(API_PLANETA + "?")))
      url = API_MIX + url.slice(API_PLANETA.length);
    return f(url, opciones);
  };
  g.esMix = true;
  return g;
}
const contextos = new WeakMap();
export function contextoMix(ctx) {
  if (ctx?.activo?.id !== MIX_ID || ctx.fetch?.esMix) return ctx;
  let c = contextos.get(ctx);
  if (!c) { c = { ...ctx, fetch: fetchMix(ctx.fetch || ((u, o) => fetch(u, o))) }; contextos.set(ctx, c); }
  return c;
}
