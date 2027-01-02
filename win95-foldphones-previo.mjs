/**
 * Previo de XpaceOS · FoldPhones (Carlos, 2-ene-2027 13:12).
 * Al pulsar Previo, cada móvil plegable muestra lo que tiene asignado o lo último que enseñó,
 * solo leyendo: nunca abre un player que se anuncie como el móvil real.
 *  1. Si LIVE ya pinta dentro del monitor la pieza que emite el móvil, se deja esa imagen.
 *  2. Si no, el último fotograma real del player (captura de solo lectura, detrás de la sesión).
 *  3. Si no hay fotograma, la lista asignada al móvil, reproducida aquí en silencio.
 *  4. Si nada de eso existe, «Sin previo en vivo», abajo, sin pisar el nombre del móvil.
 */
import { FP_ID, FP_DISPOSITIVOS, fpDispositivo } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";

export const esFoldPhones = (ctx) => ctx?.activo?.id === FP_ID;
export const REFRESCO_FOTO_MS = 6000;
const API = "/api/win95/foldphones";

/** Captura de solo lectura del player del móvil. player=1 evita la foto antigua del navegador. */
export function urlCapturaFoldPhones(p) {
  return p ? API + "?captura=" + encodeURIComponent(p.gemelo) + "&player=1" : "";
}
export function urlListaFoldPhones(p) {
  return p ? API + "?contenido=" + encodeURIComponent(p.gemelo) : "";
}

/** Identificador de Stock limpio; cualquier otra cosa se descarta. */
export function idStock(id) {
  const m = /^(?:stock-|default:)?(\d{12,14}-[a-z0-9_-]{2,64}|auto-[a-f0-9]{20})$/i.exec(String(id || "").trim());
  return m ? m[1] : "";
}

/** Fuentes de solo lectura de una pieza de Stock, en orden de intento. */
export function fuentesPieza(item) {
  const id = idStock(item?.id);
  if (!id) return [];
  const dir = "https://stock.admira.store/stock/" + id + "/";
  const tipo = String(item?.tipo || "").toLowerCase();
  if (tipo === "image" || tipo === "imagen") return [["img", "https://api.admira.store/stock/asset/" + id], ["img", dir + "poster.jpg"]];
  return [["video", dir + "asset-h264.mp4"], ["video", dir + "asset.mp4"], ["img", dir + "poster.jpg"], ["img", dir + "thumbnail.jpg"]];
}

const estado = new WeakMap();
function estadoDe(cuerpo) {
  let s = estado.get(cuerpo);
  if (!s) { s = { activo: false, fotos: new Map(), listas: new Map(), timer: null, ciclo: 0 }; estado.set(cuerpo, s); }
  return s;
}

function medioVivo(caja) {
  const vivo = caja.querySelector(":scope > .xo-retransmision");
  if (!vivo) return false;
  return [...vivo.querySelectorAll("img,video,canvas")].some((m) => !m.hidden &&
    (m.tagName === "VIDEO" ? m.readyState >= 2 : m.tagName === "IMG" ? m.complete && m.naturalWidth > 0 : true));
}

function capaDe(caja) {
  let capa = caja.querySelector(":scope > .xo-previo");
  if (!capa) {
    capa = caja.ownerDocument.createElement("span");
    capa.className = "xo-previo xo-fp-previo";
    capa.setAttribute("aria-hidden", "true");
    caja.append(capa);
  }
  return capa;
}

function limpiar(caja) {
  caja.querySelector(":scope > .xo-previo.xo-fp-previo")?.remove();
  caja.classList.remove("xo-con-previo", "xo-fp-con-previo");
  delete caja.dataset.fpPrevio;
}

function ponerSin(capa, texto) {
  if (capa.dataset.fuente === "sin" && capa.dataset.texto === texto) return;
  capa.dataset.fuente = "sin";
  capa.dataset.texto = texto;
  capa.innerHTML = "";
  const i = capa.ownerDocument.createElement("i");
  i.className = "xo-previo-txt";
  i.textContent = texto;
  capa.append(i);
}

function ponerFoto(capa, url) {
  if (capa.dataset.fuente === "foto" && capa.querySelector("img")?.getAttribute("src") === url) return;
  capa.dataset.fuente = "foto";
  capa.innerHTML = "";
  const img = capa.ownerDocument.createElement("img");
  img.alt = "";
  img.draggable = false;
  img.src = url;
  capa.append(img);
}

function cargarPieza(capa, piezas, indice, intento = 0) {
  const pieza = piezas[indice];
  if (!pieza) { ponerSin(capa, "Sin previo en vivo"); capa.dataset.cargando = ""; return; }
  const fuentes = fuentesPieza(pieza);
  const fuente = fuentes[intento];
  if (!fuente) {
    const fallos = Number(capa.dataset.fallos || 0) + 1;
    capa.dataset.fallos = String(fallos);
    if (fallos >= piezas.length) { capa.dataset.fallos = "0"; ponerSin(capa, "Sin previo en vivo"); return; }
    cargarPieza(capa, piezas, (indice + 1) % piezas.length, 0);
    return;
  }
  if (intento === 0) capa.dataset.fallos = "0";
  const [tipo, url] = fuente;
  capa.dataset.fuente = "lista";
  capa.dataset.cargando = "1";
  capa.innerHTML = "";
  const m = capa.ownerDocument.createElement(tipo);
  m.setAttribute("aria-hidden", "true");
  if (tipo === "video") {
    m.muted = m.defaultMuted = true;
    m.playsInline = true;
    m.preload = "auto";
    m.setAttribute("muted", "");
    m.onended = () => { if (m.parentNode === capa) cargarPieza(capa, piezas, (indice + 1) % piezas.length, 0); };
    m.onplaying = () => { capa.dataset.cargando = ""; };
  } else {
    m.alt = "";
    m.onload = () => {
      capa.dataset.cargando = "";
      setTimeout(() => { if (m.parentNode === capa && piezas.length > 1) cargarPieza(capa, piezas, (indice + 1) % piezas.length, 0); }, Math.max(3, Number(pieza.segundos) || 8) * 1000);
    };
  }
  m.onerror = () => { if (m.parentNode === capa) cargarPieza(capa, piezas, indice, intento + 1); };
  m.draggable = false;
  capa.append(m);
  m.src = url;
  if (tipo === "video") { try { m.play()?.catch?.(() => {}); } catch {} }
  capa.dataset.titulo = pieza.titulo || "";
}

async function pedirLista(s, p, f) {
  const previo = s.listas.get(p.gemelo);
  if (previo && (previo.cargando || Date.now() - previo.at < 60000)) return previo;
  const dato = { cargando: true, at: Date.now(), items: previo?.items || [] };
  s.listas.set(p.gemelo, dato);
  try {
    const r = await f(urlListaFoldPhones(p), { credentials: "same-origin", cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    dato.items = Array.isArray(j?.items) ? j.items.filter((x) => idStock(x?.id)) : [];
  } catch { dato.items = previo?.items || []; }
  dato.cargando = false;
  dato.at = Date.now();
  return dato;
}

function probarFoto(s, p, f) {
  const foto = s.fotos.get(p.gemelo) || { ok: null, url: "", at: 0, probando: false };
  s.fotos.set(p.gemelo, foto);
  if (foto.probando || Date.now() - foto.at < REFRESCO_FOTO_MS) return foto;
  foto.probando = true;
  const url = urlCapturaFoldPhones(p) + "&t=" + Date.now();
  f(url, { credentials: "same-origin", cache: "no-store" }).then(async (r) => {
    const tipo = r.headers?.get?.("content-type") || "";
    if (r.ok && /^image\//.test(tipo)) {
      const blob = await r.blob();
      if (foto.blob) URL.revokeObjectURL(foto.blob);
      foto.blob = URL.createObjectURL(blob);
      foto.url = foto.blob;
      foto.ok = true;
    } else foto.ok = false;
  }).catch(() => { foto.ok = false; }).finally(() => { foto.probando = false; foto.at = Date.now(); s.ciclo++; s.repintar?.(); });
  return foto;
}

function pintarCaja(cuerpo, caja, e, s, f) {
  const p = fpDispositivo(e);
  if (!p) { limpiar(caja); return; }
  caja.classList.add("xo-fp-con-previo");
  if (medioVivo(caja)) {
    caja.querySelector(":scope > .xo-previo.xo-fp-previo")?.remove();
    caja.classList.add("xo-con-previo");
    caja.dataset.fpPrevio = "live";
    return;
  }
  const capa = capaDe(caja);
  caja.classList.add("xo-con-previo");
  const foto = probarFoto(s, p, f);
  if (foto.ok === true && foto.url) { ponerFoto(capa, foto.url); caja.dataset.fpPrevio = "foto"; return; }
  if (foto.ok === null) { if (!capa.dataset.fuente) ponerSin(capa, "Cargando previo…"); caja.dataset.fpPrevio = "cargando"; return; }
  const lista = s.listas.get(p.gemelo);
  if (capa.dataset.fuente === "lista" && capa.querySelector("video,img")) { caja.dataset.fpPrevio = "lista"; return; }
  if (lista && !lista.cargando && lista.items.length) {
    const piezas = lista.items;
    cargarPieza(capa, piezas, 0, 0);
    caja.dataset.fpPrevio = "lista";
    return;
  }
  if (!lista || lista.cargando) {
    pedirLista(s, p, f).then(() => s.repintar?.());
    if (!capa.dataset.fuente) ponerSin(capa, "Cargando previo…");
    caja.dataset.fpPrevio = "cargando";
    return;
  }
  ponerSin(capa, "Sin previo en vivo");
  caja.dataset.fpPrevio = "sin";
}

export function pintarPrevioFoldPhones(cuerpo, d, activo, fetcher) {
  const s = estadoDe(cuerpo);
  const f = fetcher || globalThis.fetch?.bind(globalThis);
  s.repintar = () => { if (s.activo && cuerpo.isConnected) pintarPrevioFoldPhones(cuerpo, d, true, fetcher); };
  s.activo = !!activo;
  clearTimeout(s.timer);
  for (const caja of cuerpo.querySelectorAll(".xo-area .xo-el")) {
    const e = d.elementos.find((x) => x.id === caja.dataset.el);
    if (!activo || !fpDispositivo(e)) { limpiar(caja); continue; }
    pintarCaja(cuerpo, caja, e, s, f);
  }
  if (activo) { s.timer = setTimeout(() => { if (s.activo && cuerpo.isConnected) pintarPrevioFoldPhones(cuerpo, d, true, fetcher); }, REFRESCO_FOTO_MS); s.timer?.unref?.(); }
}

export function dispositivosFoldPhones() { return FP_DISPOSITIVOS; }
