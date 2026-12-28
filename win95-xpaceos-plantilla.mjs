/**
 * win95-xpaceos-plantilla.mjs — «Plantilla» de XpaceOS (Carlos, 28-12-2026 11:45):
 * se pasa una foto de la disposición física y las pantallas se colocan encima para calcarla.
 *
 * Por Xpacio se guarda en localStorage (clave PLANTILLA_LS_PREFIJO + id del Xpacio):
 *   { foto?: dataURL (foto propia, comprimida), sinFoto?: true (foto quitada), visible: bool, opacidad: 0..1 }
 * Planeta trae de serie la foto de Planeta Terminator (/windows95/assets/xpaceos-plantilla-planeta.webp).
 * Las posiciones y tamaños de las pantallas se guardan en la disposición del Xpacio (x, y, ancho, alto).
 */
import { PLANTILLA_PLANETA_FOTO, PANTALLAS_PLANETA, XPACE_PLANETA, disposicionPlaneta, huella, cajaTotal } from "./win95-xpaceos-lib.mjs?v=20261228-renombrar1";

export const PLANTILLA_LS_PREFIJO = "admira-win95-xpaceos-plantilla:";
export const FOTO_MAX_LADO = 1280;
export const FOTO_TIPOS = /^image\/(png|jpeg|webp)$/i;
const OPACIDAD_DEFECTO = 0.7;

export function leerPlantilla(storage, xpaceId) {
  let j = null;
  try { j = JSON.parse((storage && storage.getItem(PLANTILLA_LS_PREFIJO + xpaceId)) || "null"); } catch { j = null; }
  const propia = typeof j?.foto === "string" && /^data:image\/(png|jpeg|webp);base64,/i.test(j.foto) ? j.foto : null;
  const integrada = xpaceId === XPACE_PLANETA && !j?.sinFoto;
  const url = propia || (integrada ? PLANTILLA_PLANETA_FOTO.url : "");
  const opacidad = Number.isFinite(+j?.opacidad) ? Math.min(1, Math.max(0, +j.opacidad)) : OPACIDAD_DEFECTO;
  const visible = j?.visible === undefined ? true : !!j.visible;
  return { url, propia: !!propia, integrada: !propia && integrada, visible: !!url && visible, opacidad,
    ancho: propia ? (+j.ancho || 0) : integrada ? PLANTILLA_PLANETA_FOTO.ancho : 0,
    recorte: !propia && integrada ? PLANTILLA_PLANETA_FOTO.recorte : null,
    alto: propia ? (+j.alto || 0) : integrada ? PLANTILLA_PLANETA_FOTO.alto : 0 };
}

function escribir(storage, xpaceId, cambio) {
  try {
    let j = {};
    try { j = JSON.parse(storage.getItem(PLANTILLA_LS_PREFIJO + xpaceId) || "{}") || {}; } catch { j = {}; }
    const n = cambio(j) || j;
    storage.setItem(PLANTILLA_LS_PREFIJO + xpaceId, JSON.stringify(n));
    return true;
  } catch { return false; }
}
export const guardarFotoPlantilla = (storage, xpaceId, foto, ancho, alto) => escribir(storage, xpaceId, (j) => ({ ...j, foto, ancho, alto, sinFoto: false, visible: true }));
export const quitarFotoPlantilla = (storage, xpaceId) => escribir(storage, xpaceId, (j) => { const n = { ...j, sinFoto: true }; delete n.foto; return n; });
export const fijarVisiblePlantilla = (storage, xpaceId, visible) => escribir(storage, xpaceId, (j) => ({ ...j, visible: !!visible }));
export const fijarOpacidadPlantilla = (storage, xpaceId, opacidad) => escribir(storage, xpaceId, (j) => ({ ...j, opacidad: Math.min(1, Math.max(0, +opacidad || 0)) }));

/** Comprime una imagen a WebP/JPEG (lado mayor ≤ 1280) para que quepa en localStorage. */
export async function comprimirFoto(file) {
  if (!file || !FOTO_TIPOS.test(file.type || "")) throw new Error("Elige una imagen PNG, JPG o WebP.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error("No se ha podido leer la imagen.")); i.src = url; });
    const k = Math.min(1, FOTO_MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.max(1, Math.round(img.naturalWidth * k)), alto = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas");
    c.width = ancho; c.height = alto;
    c.getContext("2d").drawImage(img, 0, 0, ancho, alto);
    let foto = c.toDataURL("image/webp", 0.72);
    if (!foto.startsWith("data:image/webp")) foto = c.toDataURL("image/jpeg", 0.75);
    if (foto.length > 900000) foto = c.toDataURL("image/jpeg", 0.55);
    return { foto, ancho, alto };
  } finally { URL.revokeObjectURL(url); }
}

/** Escala para que la foto entera quepa en el área, con margen. */
export function escalaFoto(foto, W, H, margen = 6) {
  const fw = foto.ancho || 1280, fh = foto.alto || 960;
  const k = Math.min((W - 2 * margen) / fw, (H - 2 * margen) / fh);
  return { k, ox: Math.round((W - fw * k) / 2), oy: Math.round((H - fh * k) / 2) };
}

/**
 * Autoajustar: Planeta vuelve a la plantilla calcada sobre su foto. En otro Xpacio con foto, las pantallas
 * se reparten en fila centradas sobre la foto; sin foto, centradas en fila.
 */
export function autoajustarPlantilla(d, xpaceId, foto) {
  if (xpaceId === XPACE_PLANETA) {
    const base = disposicionPlaneta();
    const principal = d.elementos.find((e) => e.principal)?.id;
    return { ...base, elementos: base.elementos.map((e) => ({ ...e, principal: principal ? e.id === principal : e.principal })) , automatico: false };
  }
  const els = d.elementos;
  if (!els.length) return d;
  const fw = foto?.ancho || 0, fh = foto?.alto || 0;
  const suma = els.reduce((n, e) => n + huella(e).w, 0);
  const altoMax = Math.max(...els.map((e) => huella(e).h));
  const hueco = Math.round(suma * 0.06) || 20;
  const total = suma + hueco * (els.length - 1);
  const escala = fw ? Math.min(1, (fw * 0.9) / total, (fh * 0.6) / altoMax) : 1;
  let x = fw ? Math.round((fw - total * escala) / 2) : 0;
  const cy = fh ? fh / 2 : altoMax / 2;
  const orden = els.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const nuevos = new Map();
  for (const e of orden) {
    const t = huella(e);
    const n = { ...e, x: Math.round(x), y: Math.round(cy - (t.h * escala) / 2) };
    if (escala < 1) { n.ancho = Math.max(8, Math.round(t.w * escala)); n.alto = Math.max(8, Math.round(t.h * escala)); }
    nuevos.set(e.id, n);
    x += (t.w + hueco) * escala;
  }
  return { ...d, automatico: false, elementos: els.map((e) => { const n = { ...(nuevos.get(e.id) || e) }; delete n.esquinas; return n; }) };
}

/** Cambia el tamaño de una pantalla conservando su proporción. */
export function redimensionar(d, id, factor) {
  return { ...d, elementos: d.elementos.map((e) => {
    if (e.id !== id) return e;
    const t = huella(e);
    const n = { ...e, ancho: Math.max(8, Math.round(t.w * factor)), alto: Math.max(8, Math.round(t.h * factor)) };
    if (!Array.isArray(e.esquinas) || (e.esquinas.length !== 4 && e.esquinas.length !== 6)) return n;
    const fx = t.w ? n.ancho / t.w : 1, fy = t.h ? n.alto / t.h : 1;
    return { ...n, esquinas: e.esquinas.map((q) => [Math.round((n.x + (q[0] - e.x) * fx) * 10) / 10, Math.round((n.y + (q[1] - e.y) * fy) * 10) / 10]) };
  }) };
}

export const barraPlantilla = (p, abierta) =>
  '<button type="button" class="btn xo-modo" data-xo="plantilla" aria-pressed="' + !!abierta + '" aria-expanded="' + !!abierta + '" title="Pasar una foto de la disposición y colocar las pantallas encima">Plantilla</button>';

export function panelPlantilla(p, aviso) {
  const pct = Math.round(p.opacidad * 100);
  return '<div class="xo-bar xo-plantilla" role="group" aria-label="Plantilla con foto">' +
    '<b>Plantilla</b>' +
    '<button type="button" class="btn" data-xo="plantilla-subir" title="Elegir una foto PNG, JPG o WebP. También puedes pegarla (Ctrl+V) o soltarla sobre el lienzo.">Subir foto…</button>' +
    '<input type="file" data-xo="plantilla-archivo" accept="image/png,image/jpeg,image/webp" hidden>' +
    '<button type="button" class="btn xo-modo" data-xo="plantilla-visible" aria-pressed="' + !!p.visible + '"' + (p.url ? "" : " disabled") + '>' + (p.visible ? "Ocultar foto" : "Mostrar foto") + '</button>' +
    '<label class="xo-plantilla-op" title="Opacidad de la foto de fondo">Opacidad <input type="range" min="0" max="100" step="5" value="' + pct + '" data-xo="plantilla-opacidad" aria-label="Opacidad de la foto"' + (p.url ? "" : " disabled") + '> <span data-xo="plantilla-pct">' + pct + ' %</span></label>' +
    '<button type="button" class="btn" data-xo="plantilla-auto" title="Recolocar las pantallas según la plantilla">Autoajustar a plantilla</button>' +
    '<button type="button" class="btn" data-xo="plantilla-restaurar" title="Devolver las pantallas a la disposición de la plantilla">Restaurar plantilla</button>' +
    '<button type="button" class="btn" data-xo="puntos-ajustar" title="Mover los 6 puntos de la pantalla seleccionada">Ajustar puntos</button>' +
    '<button type="button" class="btn" data-xo="puntos-guardar" title="Guardar los puntos y salir de la edición">Guardar puntos</button>' +
    '<button type="button" class="btn" data-xo="menos" title="Reducir la pantalla seleccionada">− Tamaño</button>' +
    '<button type="button" class="btn" data-xo="mas" title="Ampliar la pantalla seleccionada">+ Tamaño</button>' +
    '<button type="button" class="btn" data-xo="plantilla-quitar"' + (p.url ? "" : " disabled") + '>Quitar foto</button>' +
    '<span role="status" class="xo-plantilla-aviso">' + (aviso || (p.url ? (p.integrada ? "Foto de Planeta Terminator" : "Foto propia") + " · arrastra cada pantalla para ajustarla" : "Sin foto: sube, pega o suelta una foto de la disposición.")) + '</span>' +
  '</div>';
}
