/** Receptor de Despertar Mix en el Win95 de cada dispositivo. Descarga antes de reproducir. */
import { API_DESPERTAR, COLORES_DESPERTAR, detectorMix, textoMix, idiomaMix } from "./win95-xpaceos-despertar-lib.mjs";
import { fpUrl } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";

const ASOC = "admira.mix.asociacion";
let equipo = null, modelo = "", iniciado = false, lider = false, reproduccion = null, consultando = false;
let suspendido = false;
const hechas = new Set();

function get(k) { try { return localStorage.getItem(k) || ""; } catch { return ""; } }
export function asociarMix(id) {
  if (![ "", "ninguno", "mix-fold5", "mix-fold8"].includes(id)) return;
  try { if (id) localStorage.setItem(ASOC, id); else localStorage.removeItem(ASOC); } catch {}
  void identificar();
}
export const asociacionMix = () => get(ASOC);
export const equipoMixLocal = () => equipo;

export async function identificar() {
  if (typeof window === "undefined") return null;
  let plegables = "";
  if (/Android/i.test(navigator.userAgent)) {
    try {
      const m = await import("./win95-foldphones-navegador.mjs?v=20270102-lista-offline1");
      plegables = m.fpEsteNavegador() || "";
    } catch {}
  }
  let pc = "";
  try { pc = globalThis.Win95Pantalla?.pcActual?.(localStorage) || ""; } catch {}
  equipo = detectorMix({ ua: navigator.userAgent, model: modelo, asociacion: get(ASOC), plegables, pc });
  return equipo;
}
const bloqueado = () => window.__win95Salida || document.documentElement.classList.contains("gate-locked") || !!document.getElementById("admira-gate");

async function api(url, body) {
  const r = await fetch(url, body ? {
    method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000)
  } : { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!r.ok) { const e = new Error("Mix"); e.status = r.status; throw e; }
  return r.json();
}
function liberar(url) {
  if (url && url.startsWith("blob:")) try { window.Win95MediaCache?.revocarBlob(url); } catch {}
}
async function informar(r, estado) {
  if (!r || window.__win95Salida) return;
  const item = r.items[r.i];
  try {
    await api(API_DESPERTAR, { receptor: r.equipo, orden: r.orden.id, estado,
      id: item?.id || "", titulo: item?.titulo || "", local: estado === "listo", fullscreen: estado === "listo" });
  } catch {}
}

export function cerrarMixLocal(manual = true) {
  const r = reproduccion;
  if (!r) return;
  reproduccion = null;
  clearTimeout(r.timer); clearInterval(r.latido);
  r.observer?.disconnect();
  document.removeEventListener("keydown", r.escape, true);
  for (const v of r.capa.querySelectorAll("video")) { try { v.pause(); v.removeAttribute("src"); v.load(); } catch {} }
  try { if (document.fullscreenElement === r.capa) void document.exitFullscreen(); } catch {}
  r.capa.remove();
  liberar(r.blob);
  if (manual) void informar(r, "cerrado");
}

/** El protector y el player son excluyentes. Al cerrar el protector vuelve el mismo contenido. */
export function suspenderMix() {
  suspendido = true;
  const r = reproduccion;
  if (!r) return;
  r.oculto = true;
  r.visibleConfirmado = false;
  for (const v of r.capa.querySelectorAll("video")) v.pause();
  try { if (r.capa.matches?.(":popover-open")) r.capa.hidePopover(); } catch {}
  r.capa.style.display = "none";
}
export function restaurarMix() {
  suspendido = false;
  const r = reproduccion;
  if (!r) return;
  r.oculto = false;
  r.capa.style.display = "flex";
  arriba(r);
  const v = r.capa.querySelector("video");
  if (v) v.play().then(() => confirmar(r)).catch(() => pedirInteraccion(r, v));
  else if (r.capa.querySelector("img")) confirmar(r);
}
function arriba(r) {
  if (reproduccion !== r || r.oculto) return;
  const c = r.capa;
  try {
    if (c.showPopover) {
      if (!c.matches(":popover-open")) c.showPopover();
    }
  } catch {}
  c.style.setProperty("z-index", "2147483646", "important");
}
function confirmar(r) {
  if (reproduccion !== r || r.oculto || document.hidden || !r.blob) return;
  const m = r.capa.querySelector("img,video");
  if (!m) return;
  if (m.tagName === "VIDEO" && (m.paused || m.readyState < 2)) return;
  if (m.tagName === "IMG" && (!m.complete || !m.naturalWidth)) return;
  r.capa.querySelector("[data-mix-descarga]")?.setAttribute("data-estado", "listo");
  const marca = r.capa.querySelector("[data-mix-descarga]");
  if (marca) { marca.style.background = COLORES_DESPERTAR.listo; marca.title = textoMix("listo"); marca.hidden = true; }
  if (!r.visibleConfirmado) { r.visibleConfirmado = true; void informar(r, "listo"); }
}
function pedirInteraccion(r, v) {
  if (reproduccion !== r || r.oculto) return;
  let b = r.capa.querySelector("[data-mix-reproducir]");
  if (!b) {
    b = document.createElement("button");
    b.type = "button"; b.dataset.mixReproducir = "1";
    b.style.cssText = "position:absolute;padding:10px 16px;font:14px Tahoma,Arial,sans-serif";
    r.capa.append(b);
  }
  b.textContent = textoMix("reproducir");
  b.onclick = () => { b.remove(); v.play().then(() => confirmar(r)).catch(() => pedirInteraccion(r, v)); };
}

async function mostrar(r, intentos = 0) {
  if (reproduccion !== r) return;
  clearTimeout(r.timer);
  if (!r.items.length || intentos >= r.items.length) {
    void informar(r, "fallo");
    cerrarMixLocal(false);
    return;
  }
  const item = r.items[r.i];
  const marca = r.capa.querySelector("[data-mix-descarga]");
  marca.hidden = false;
  marca.dataset.estado = "descargando";
  marca.style.background = COLORES_DESPERTAR.descargando;
  marca.title = textoMix("descargando");
  marca.setAttribute("aria-label", textoMix("descargando"));
  let medio = null;
  try {
    const cache = window.Win95MediaCache;
    if (!cache || !fpUrl(item.url)) throw new Error("Sin caché");
    medio = await cache.obtenerMedia(item.url, { tipo: item.tipo });
    if (reproduccion !== r) { if (medio?.esBlob) liberar(medio.url); return; }
    if (!medio?.esBlob || !String(medio.url).startsWith("blob:")) throw new Error("Contenido no descargado");
    const m = document.createElement(item.tipo === "image" ? "img" : "video");
    m.style.cssText = "width:100%;height:100%;object-fit:contain;background:#000";
    if (item.tipo === "image") { m.alt = item.titulo || "admira.tv"; }
    else { m.muted = true; m.playsInline = true; m.autoplay = true; m.loop = r.items.length === 1; }
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Tiempo de carga")), 15000);
      const fin = ok => { clearTimeout(t); ok ? resolve() : reject(new Error("Contenido no válido")); };
      m.addEventListener(item.tipo === "image" ? "load" : "loadeddata", () => fin(true), { once: true });
      m.addEventListener("error", () => fin(false), { once: true });
      m.src = medio.url;
      if (item.tipo === "video") m.preload = "auto";
    });
    if (reproduccion !== r) { liberar(medio.url); return; }
    const viejo = r.capa.querySelector("img,video");
    if (viejo?.tagName === "VIDEO") { viejo.pause(); viejo.removeAttribute("src"); viejo.load(); }
    viejo?.remove();
    r.capa.querySelector("[data-mix-reproducir]")?.remove();
    const blobAnterior = r.blob;
    r.blob = medio.url;
    r.capa.prepend(m);
    liberar(blobAnterior);
    if (r.capa.parentElement !== document.body) document.body.append(r.capa);
    r.capa.style.display = r.oculto ? "none" : "flex";
    if (!r.oculto) {
      window.dispatchEvent(new Event("mix-player-abrir"));
      arriba(r);
      if (!document.fullscreenElement && r.capa.requestFullscreen) {
        try { await Promise.resolve(r.capa.requestFullscreen()); } catch {}
      }
    }
    r.visibleConfirmado = false;
    if (item.tipo === "video") {
      m.onended = () => siguiente(r, true);
      m.onplaying = () => confirmar(r);
      m.onerror = () => siguiente(r, true);
      if (!r.oculto) {
        try { await m.play(); } catch { pedirInteraccion(r, m); }
      }
    } else {
      r.timer = setTimeout(() => siguiente(r), item.segundos * 1000);
    }
    confirmar(r);
    void precargar(r);
  } catch {
    if (medio?.esBlob && r.blob !== medio.url) liberar(medio.url);
    if (reproduccion !== r) return;
    r.i = (r.i + 1) % r.items.length;
    await mostrar(r, intentos + 1);
  }
}
async function precargar(r) {
  if (r.precargando) return;
  r.precargando = true;
  try {
    for (let n = 1; n < Math.min(r.items.length, 4); n++) {
      if (reproduccion !== r || window.__win95Salida) break;
      const x = r.items[(r.i + n) % r.items.length];
      const c = window.Win95MediaCache;
      if (!c || !fpUrl(x.url) || await c.estaEnDisco(x.url)) continue;
      const d = await c.obtenerMedia(x.url, { tipo: x.tipo });
      if (d?.esBlob) liberar(d.url);
    }
  } catch {} finally { r.precargando = false; }
}
function siguiente(r, finVideo = false) {
  if (reproduccion !== r) return;
  if (r.oculto || document.hidden) { r.timer = setTimeout(() => siguiente(r, finVideo), 1000); return; }
  r.i = (r.i + 1) % r.items.length;
  void mostrar(r);
}
async function leerLista(r) {
  const q = new URLSearchParams({ lista: r.equipo, orden: r.orden.id });
  if (r.version) q.set("version", r.version);
  const d = await api(API_DESPERTAR + "?" + q);
  if (d.sinCambios) return;
  const items = (Array.isArray(d.items) ? d.items : []).filter(x => fpUrl(x.url) && ["image", "video"].includes(x.tipo));
  if (items.length) { r.items = items; r.version = d.version; if (r.i >= items.length) r.i = 0; }
}

export async function abrirMixLocal(id, orden) {
  if (!orden?.id || hechas.has(orden.id) || bloqueado()) return;
  try { if (sessionStorage.getItem("admira.mix.ultima") === orden.id) return; } catch {}
  try { sessionStorage.setItem("admira.mix.ultima", orden.id); } catch {}
  hechas.add(orden.id);
  if (hechas.size > 30) hechas.delete(hechas.values().next().value);
  const r = { equipo: id, orden, items: [], version: "", i: 0, blob: "", capa: document.createElement("div"),
    timer: 0, latido: 0, oculto: false, visibleConfirmado: false };
  // La descarga ocurre antes de cubrir lo que ya estaba en pantalla.
  const anterior = reproduccion;
  if (anterior) cerrarMixLocal(false);
  r.capa.id = "mix-despertar-tv";
  r.capa.setAttribute("popover", "manual");
  r.capa.setAttribute("role", "region");
  r.capa.setAttribute("aria-label", "admira.tv");
  r.capa.setAttribute("data-mix-propio", "1");
  r.capa.style.cssText = "position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;z-index:2147483646;background:#000;display:none;align-items:center;justify-content:center;overflow:hidden";
  const marca = document.createElement("span");
  marca.dataset.mixDescarga = "1";
  marca.setAttribute("role", "status");
  marca.style.cssText = "position:absolute;right:12px;top:12px;width:12px;height:12px;border:1px solid #333;background:#fff";
  const controles = document.createElement("div");
  controles.style.cssText = "position:absolute;left:12px;top:12px;display:flex;gap:6px;opacity:0;transition:opacity .15s";
  const cerrar = document.createElement("button"); cerrar.type = "button";
  const full = document.createElement("button"); full.type = "button";
  cerrar.onclick = () => cerrarMixLocal(true);
  full.onclick = () => { try { void Promise.resolve(r.capa.requestFullscreen?.()).catch(() => {}); } catch {} };
  controles.append(full, cerrar);
  r.capa.append(marca, controles);
  r.etiqueta = () => {
    cerrar.textContent = textoMix("cerrar"); full.textContent = textoMix("completa");
    cerrar.setAttribute("aria-label", textoMix("cerrar"));
  };
  r.etiqueta();
  let ocultar;
  const revelar = () => { controles.style.opacity = "1"; clearTimeout(ocultar); ocultar = setTimeout(() => { controles.style.opacity = "0"; }, 2500); };
  r.capa.addEventListener("pointermove", revelar);
  r.capa.addEventListener("pointerdown", revelar);
  controles.addEventListener("focusin", revelar);
  r.escape = e => { if (e.key === "Escape" && reproduccion === r && !r.oculto) { e.preventDefault(); e.stopImmediatePropagation(); cerrarMixLocal(true); } };
  document.addEventListener("keydown", r.escape, true);
  document.body.append(r.capa);
  reproduccion = r;
  suspendido = false;
  void informar(r, "descargando");
  try { await leerLista(r); } catch {}
  if (reproduccion !== r) return;
  r.observer = new MutationObserver(ms => {
    if (reproduccion !== r) return;
    if (bloqueado()) { cerrarMixLocal(false); return; }
    if (r.oculto || r.capa.style.display === "none") return;
    if (!r.capa.isConnected) document.body.append(r.capa);
    arriba(r);
    // Otro elemento en la capa superior puede quedar por encima: volver a poner el player arriba.
    for (const m of ms) for (const n of m.addedNodes) {
      if (n !== r.capa && n.nodeType === 1 && r.capa.showPopover) {
        try { if (r.capa.matches(":popover-open")) r.capa.hidePopover(); r.capa.showPopover(); } catch {}
      }
    }
  });
  r.observer.observe(document.body, { childList: true });
  r.observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  await mostrar(r);
  if (reproduccion !== r) return;
  let n = 0;
  r.latido = setInterval(async () => {
    if (reproduccion !== r) return;
    if (bloqueado()) { cerrarMixLocal(false); return; }
    r.etiqueta();
    if (!r.oculto) {
      const v = r.capa.querySelector("video");
      if (!document.hidden && (!v || (!v.paused && v.readyState >= 2)) && r.blob) await informar(r, "listo");
    }
    if (++n % 3 === 0) { try { await leerLista(r); } catch {} }
  }, 10000);
}

async function consultar() {
  if (!lider || consultando || bloqueado()) return;
  consultando = true;
  try {
    await identificar();
    if (!equipo || equipo === "mix-mbp14") return;
    const id = equipo;
    const d = await api(API_DESPERTAR + "?receptor=" + encodeURIComponent(id));
    if (d.orden && id === equipo && !hechas.has(d.orden.id)) await abrirMixLocal(id, d.orden);
  } catch {} finally { consultando = false; }
}

export async function cerrarProtectorLocal() {
  window.dispatchEvent(new Event("mix-player-abrir"));
}

export async function iniciarReceptorMix() {
  if (iniciado || typeof window === "undefined" || window.top !== window.self) return;
  iniciado = true;
  window.Win95MixPantalla = {
    suspender: suspenderMix, restaurar: restaurarMix,
    activo: () => !!reproduccion && reproduccion.capa.style.display !== "none"
  };
  document.addEventListener("visibilitychange", () => {
    const r = reproduccion;
    if (!r) return;
    const v = r.capa.querySelector("video");
    if (document.hidden) v?.pause();
    else if (!r.oculto) {
      if (v) v.play().then(() => confirmar(r)).catch(() => {});
      else confirmar(r);
    }
  });
  window.addEventListener("storage", e => {
    if (e.key === "admira.win95.salida") { cerrarMixLocal(false); lider = false; }
    if (e.key === ASOC) void identificar();
  });
  new MutationObserver(() => { if (reproduccion) reproduccion.etiqueta(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  if (!/Android/i.test(navigator.userAgent)) { await identificar(); return; }
  try {
    const h = await Promise.race([
      navigator.userAgentData?.getHighEntropyValues?.(["model"]),
      new Promise(ok => setTimeout(() => ok(null), 800))
    ]);
    modelo = h?.model || "";
  } catch {}
  await identificar();
  const activar = () => {
    lider = true;
    const ciclo = async () => {
      await consultar();
      setTimeout(ciclo, document.hidden ? 15000 : 4000);
    };
    void ciclo();
  };
  if (navigator.locks?.request) navigator.locks.request("admira-mix-despertar", () => {
    activar(); return new Promise(() => {});
  });
  else activar();
}
