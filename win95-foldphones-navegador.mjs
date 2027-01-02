/** Presencia y recepción de órdenes de FoldPhones en el navegador de Win95. */
import { fpDetectarNavegador, FP_LATIDO, FP_DUO, FP_FOLD } from "./win95-foldphones-navegador-lib.mjs?v=20270102-fp-v2";
import { DEMOS } from "./win95-demos-lib.mjs?v=20270102-foldphones";
import { fpUrl } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";

const API = "/api/win95/foldphones";
const ASOCIACION = "admira.foldphones.asociacion";
const CLIENTE = "admira.foldphones.cliente";
const HECHAS = "admira.foldphones.hechas";
const memoria = new Map();
const t = (es, en) => {
  try { if (globalThis.AdmiraIdioma?.t) return globalThis.AdmiraIdioma.t(es, en); } catch {}
  return /^en\b/i.test(document.documentElement.lang || "") ? en : es;
};
function leer(k) { try { return localStorage.getItem(k) ?? memoria.get(k) ?? null; } catch { return memoria.get(k) ?? null; } }
function escribir(k, v) { memoria.set(k, v); try { localStorage.setItem(k, v); } catch {} }

let automatico = null, iniciado = false, lider = false, ocupado = null, repetir = false;
let modelo = "", plataforma = "", ultimoLatido = 0, silenciado = null;
const pendientesAcuse = new Map(), resultadoLocal = new Map();
const navegadorCanal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("admira-foldphones") : null;

function manual() {
  const m = leer(ASOCIACION);
  return [FP_DUO, FP_FOLD].includes(m) ? m : null;
}
function detectar() {
  const d = fpDetectarNavegador({ ua: navigator.userAgent, platform: plataforma || navigator.userAgentData?.platform || "",
    model: modelo, ancho: window.screen?.width, alto: window.screen?.height });
  if (d) automatico = d;
  return automatico;
}
export function fpEsteNavegador() { return manual() || detectar(); }
function cliente() {
  let id = leer(CLIENTE);
  if (!id) { id = crypto.randomUUID(); escribir(CLIENTE, id); }
  return id;
}
function cambio() { window.dispatchEvent(new Event("foldphones-cambio")); }
function bloqueado() {
  return document.documentElement.classList.contains("gate-locked") || !!document.getElementById("admira-gate");
}
async function pedir(body) {
  const r = await fetch(API, { method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.ok) { const e = new Error("FoldPhones"); e.status = r.status; throw e; }
  return d;
}
export async function fpAsociarNavegador(equipo) {
  if (![FP_DUO, FP_FOLD].includes(equipo)) return false;
  escribir(ASOCIACION, equipo);
  cambio();
  await iniciarNavegadorFoldPhones();
  if (!lider) { navegadorCanal?.postMessage({ tipo: "latido" }); return true; }
  if (ocupado) await ocupado;
  return await ciclo(true);
}

function aviso(texto, o) {
  let w = document.getElementById("fp-aviso-navegador");
  if (!w) {
    if (!document.getElementById("fp-aviso-estilos")) {
      const s = document.createElement("style"); s.id = "fp-aviso-estilos";
      s.textContent =
        '#fp-aviso-navegador{position:absolute;z-index:99999;left:50%;top:32px;transform:translateX(-50%);width:min(420px,calc(100% - 20px));max-height:75%;overflow:auto;box-sizing:border-box;background:rgba(0,15,5,.94);color:#82e68c;border:2px solid #82e68c;box-shadow:0 3px 14px #0008;padding:10px;font:13px/18px "Courier New",monospace}' +
        '#fp-aviso-navegador header{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;color:#82e68c;border-bottom:1px solid #82e68c;padding-bottom:5px}' +
        '#fp-aviso-navegador button{background:#c0c0c0;color:#000;border:2px outset #fff;font:12px Tahoma,Arial;cursor:pointer;padding:2px 7px}' +
        '#fp-aviso-navegador .fp-msg{white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0;padding-bottom:8px;border-bottom:1px solid #82e68c55}' +
        '#fp-aviso-navegador a{color:#a9ffb2}#fp-aviso-navegador img,#fp-aviso-navegador video{display:block;max-width:100%;max-height:48vh;margin:6px auto}' +
        '#fp-aviso-navegador iframe{display:block;width:100%;height:45vh;border:0;background:white;margin-top:6px}';
      document.head.append(s);
    }
    w = document.createElement("section"); w.id = "fp-aviso-navegador";
    w.setAttribute("role", "status"); w.setAttribute("aria-live", "polite");
    const h = document.createElement("header"), b = document.createElement("b"), x = document.createElement("button");
    const nombre = fpEsteNavegador() === FP_DUO ? "iPhone Duo" : "Samsung Galaxy Z Fold8 Ultra";
    b.textContent = "FoldPhones · " + nombre;
    x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", t("Cerrar", "Close"));
    x.onclick = () => { for (const m of w.querySelectorAll("video,audio")) m.pause(); w.remove(); };
    const c = document.createElement("div"); c.className = "fp-mensajes";
    const host = document.getElementById("stage") || document.body;
    if (host === document.body) w.style.position = "fixed";
    h.append(b, x); w.append(h, c); host.append(w);
    for (const ev of ["pointerdown", "dblclick", "contextmenu", "keydown"]) w.addEventListener(ev, e => e.stopPropagation());
  }
  const c = w.querySelector(".fp-mensajes");
  const m = document.createElement("div"); m.className = "fp-msg"; m.dataset.fpOrden = o?.id || "";
  const p = document.createElement("div"); p.textContent = texto; m.append(p); c.append(m);
  while (c.children.length > 6) {
    for (const media of c.firstElementChild.querySelectorAll("video,audio")) media.pause();
    c.firstElementChild.remove();
  }
  m.scrollIntoView({ block: "nearest" });
  return m;
}

const imagenes = new Map();
async function cargarImagen(url) {
  if (!imagenes.has(url)) {
    if (imagenes.size > 100) imagenes.clear();
    imagenes.set(url, new Promise(ok => {
      const im = new Image(); im.crossOrigin = "anonymous";
      const timer = setTimeout(() => ok(null), 1200);
      im.onload = () => { clearTimeout(timer); ok(im); };
      im.onerror = () => { clearTimeout(timer); ok(null); };
      im.src = url;
    }));
  }
  return imagenes.get(url);
}

/** Recrea la vista visible de Win95 en un canvas, sin copiar valores de formularios. */
export async function capturarVistaWin95(opciones = {}) {
  const W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight);
  const k = Math.min(Math.max(1, window.devicePixelRatio || 1), 1280 / Math.max(W, H));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(W * k)); canvas.height = Math.max(1, Math.round(H * k));
  const ctx = canvas.getContext("2d");
  ctx.scale(k, k);
  ctx.fillStyle = "#008080"; ctx.fillRect(0, 0, W, H);
  let restantes = 3000;

  function privado(el) {
    if (el.matches("[data-private],[data-privado],#mail,#icq,#icqc,input[type=password]")) return true;
    if (!el.matches(".win,[role=dialog]")) return false;
    const titulo = (el.querySelector(":scope > .tb")?.textContent || "") + " " + (el.getAttribute("aria-label") || "");
    return /correo|e-?mail|gmail|telegram|contraseña|password|bandeja de entrada/i.test(titulo);
  }
  function dibujarMedio(el, r, ajuste = "fill") {
    try {
      const iw = el.videoWidth || el.naturalWidth || el.width || r.width;
      const ih = el.videoHeight || el.naturalHeight || el.height || r.height;
      if (ajuste === "contain" || ajuste === "cover") {
        const f = ajuste === "contain" ? Math.min(r.width / iw, r.height / ih) : Math.max(r.width / iw, r.height / ih);
        const w = iw * f, h = ih * f;
        ctx.save(); ctx.beginPath(); ctx.rect(r.left, r.top, r.width, r.height); ctx.clip();
        ctx.drawImage(el, r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h); ctx.restore();
      } else ctx.drawImage(el, r.left, r.top, r.width, r.height);
    } catch {}
  }
  async function svg(el, r) {
    try {
      const copia = el.cloneNode(true);
      copia.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      copia.setAttribute("width", String(r.width)); copia.setAttribute("height", String(r.height));
      const originales = [el, ...el.querySelectorAll("*")], copias = [copia, ...copia.querySelectorAll("*")];
      originales.forEach((n, i) => {
        const c = copias[i]; if (!c) return;
        const cs = getComputedStyle(n);
        for (const p of ["fill", "stroke", "stroke-width", "opacity", "color"]) c.style?.setProperty(p, cs.getPropertyValue(p));
        for (const a of [...c.attributes]) {
          if (/^(href|xlink:href)$/.test(a.name) && !a.value.startsWith("#") && !a.value.startsWith("data:image/")) c.removeAttribute(a.name);
          if (/^on/i.test(a.name)) c.removeAttribute(a.name);
        }
      });
      const imgs = [...el.querySelectorAll("image")];
      for (let i = 0; i < imgs.length; i++) {
        const src = imgs[i].getAttribute("href") || imgs[i].getAttribute("xlink:href");
        if (!src || src.startsWith("data:")) continue;
        const u = new URL(src, location.href);
        if (u.origin !== location.origin) continue;
        const im = await cargarImagen(u.href);
        if (im) {
          const c = document.createElement("canvas");
          c.width = Math.min(128, im.naturalWidth || 32); c.height = Math.min(128, im.naturalHeight || 32);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
          copia.querySelectorAll("image")[i]?.setAttribute("href", c.toDataURL("image/png"));
        }
      }
      const xml = new XMLSerializer().serializeToString(copia);
      const im = await cargarImagen("data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml));
      if (im) dibujarMedio(im, r);
    } catch {}
  }

  async function pintar(el, profundidad = 0) {
    if (--restantes < 0 || profundidad > 80) return;
    if (el.matches("script,style,link,template,noscript,#crt-fx")) return;
    const s = getComputedStyle(el);
    if (s.display === "none" || Number(s.opacity) === 0) return;
    const r = el.getBoundingClientRect();
    const visible = s.visibility !== "hidden" && s.visibility !== "collapse";
    const dentro = r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H;
    const recorta = s.overflowX !== "visible" || s.overflowY !== "visible";
    const raiz = el === document.body || el === document.documentElement;
    if (!dentro && recorta && !raiz && r.width > 0) return;
    ctx.save();
    try {
      if (Number(s.opacity) < 1) ctx.globalAlpha *= Number(s.opacity);
      const escala = el.offsetWidth ? r.width / el.offsetWidth : 1;
      if (dentro && visible) {
        if (privado(el)) {
          ctx.fillStyle = "#c0c0c0"; ctx.fillRect(r.left, r.top, r.width, r.height);
          ctx.fillStyle = "#333"; ctx.font = "12px Tahoma,Arial,sans-serif"; ctx.textBaseline = "top";
          ctx.fillText(t("Contenido privado oculto", "Private content hidden"), r.left + 8, r.top + 8);
          return;
        }
        if (s.backgroundColor && s.backgroundColor !== "transparent" && s.backgroundColor !== "rgba(0, 0, 0, 0)") {
          ctx.fillStyle = s.backgroundColor; ctx.fillRect(r.left, r.top, r.width, r.height);
        }
        if (s.backgroundImage && s.backgroundImage !== "none") {
          if (s.backgroundImage.includes("gradient(")) {
            try {
              const colores = s.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/ig);
              if (colores?.length) {
                const g = /to bottom|to top|180deg/.test(s.backgroundImage) ?
                  ctx.createLinearGradient(r.left, r.top, r.left, r.bottom) : ctx.createLinearGradient(r.left, r.top, r.right, r.top);
                colores.forEach((c, i) => g.addColorStop(colores.length === 1 ? 0 : i / (colores.length - 1), c));
                ctx.fillStyle = g; ctx.fillRect(r.left, r.top, r.width, r.height);
              }
            } catch {}
          } else {
            const url = /^url\(["']?(.*?)["']?\)$/.exec(s.backgroundImage)?.[1];
            if (url) {
              try {
                const u = new URL(url, location.href);
                if (u.origin === location.origin || u.protocol === "data:") {
                  const im = await cargarImagen(u.href);
                  if (im) dibujarMedio(im, r, s.backgroundSize === "cover" ? "cover" : s.backgroundSize === "contain" ? "contain" : "fill");
                }
              } catch {}
            }
          }
        }
        for (const lado of ["Top", "Right", "Bottom", "Left"]) {
          const ancho = parseFloat(s["border" + lado + "Width"]) * escala;
          if (ancho > 0 && !["none", "hidden"].includes(s["border" + lado + "Style"])) {
            ctx.fillStyle = s["border" + lado + "Color"];
            if (lado === "Top") ctx.fillRect(r.left, r.top, r.width, ancho);
            if (lado === "Bottom") ctx.fillRect(r.left, r.bottom - ancho, r.width, ancho);
            if (lado === "Left") ctx.fillRect(r.left, r.top, ancho, r.height);
            if (lado === "Right") ctx.fillRect(r.right - ancho, r.top, ancho, r.height);
          }
        }
        if (el instanceof HTMLImageElement) {
          if (el.complete && el.naturalWidth) {
            try {
              const u = new URL(el.currentSrc || el.src, location.href);
              if (u.origin === location.origin || ["data:", "blob:"].includes(u.protocol)) dibujarMedio(el, r, s.objectFit);
              else {
                const im = await cargarImagen(u.href);
                if (im) dibujarMedio(im, r, s.objectFit);
              }
            } catch {}
          }
          return;
        }
        if (el instanceof HTMLCanvasElement || el instanceof HTMLVideoElement) {
          try {
            const c = document.createElement("canvas"); c.width = c.height = 1;
            c.getContext("2d").drawImage(el, 0, 0, 1, 1); c.toDataURL();
            dibujarMedio(el, r, s.objectFit);
          } catch {
            if (el instanceof HTMLVideoElement) { ctx.fillStyle = "#111"; ctx.fillRect(r.left, r.top, r.width, r.height); }
          }
          return;
        }
        if (el instanceof SVGSVGElement) { await svg(el, r); return; }
        if (el.matches("iframe,object,embed")) {
          ctx.fillStyle = "#ddd"; ctx.fillRect(r.left, r.top, r.width, r.height);
          ctx.fillStyle = "#333"; ctx.font = "11px Tahoma,Arial,sans-serif"; ctx.textBaseline = "top";
          ctx.fillText(el.title || t("Contenido incrustado", "Embedded content"), r.left + 5, r.top + 5, Math.max(1, r.width - 10));
          return;
        }
        if (el.matches("input,textarea,select")) {
          if (el.matches("input[type=button],input[type=submit],select")) {
            ctx.fillStyle = s.color; ctx.font = Math.max(1, parseFloat(s.fontSize) * escala) + "px " + s.fontFamily;
            ctx.textBaseline = "middle";
            const texto = el.matches("select") ? el.selectedOptions?.[0]?.textContent || "" : el.value;
            ctx.fillText(texto, r.left + 5, r.top + r.height / 2, Math.max(1, r.width - 10));
          }
          return;
        }
      }
      if (recorta && !raiz) {
        ctx.beginPath(); ctx.rect(r.left, r.top, Math.max(0, r.width), Math.max(0, r.height)); ctx.clip();
      }
      const hijos = [...el.childNodes].map((n, i) => {
        let z = 0;
        if (n.nodeType === 1) {
          const cs = getComputedStyle(n);
          if (cs.zIndex !== "auto") z = parseInt(cs.zIndex, 10) || 0;
        }
        return { n, i, z };
      }).sort((a, b) => a.z - b.z || a.i - b.i);
      for (const { n } of hijos) {
        if (restantes <= 0) break;
        if (n.nodeType === 1) await pintar(n, profundidad + 1);
        else if (n.nodeType === 3 && visible && n.nodeValue.trim()) {
          const size = Math.max(1, (parseFloat(s.fontSize) || 12) * escala);
          ctx.fillStyle = s.color;
          ctx.font = [s.fontStyle, s.fontWeight, size + "px", s.fontFamily].join(" ");
          ctx.textBaseline = "alphabetic";
          let cuenta = 0;
          for (const palabra of n.nodeValue.matchAll(/\S+/g)) {
            if (++cuenta > 300) break;
            const range = document.createRange();
            range.setStart(n, palabra.index); range.setEnd(n, palabra.index + palabra[0].length);
            const q = range.getBoundingClientRect();
            if (!q.width || q.right < 0 || q.bottom < 0 || q.left > W || q.top > H) continue;
            let texto = palabra[0];
            if (s.textTransform === "uppercase") texto = texto.toUpperCase();
            if (s.textTransform === "lowercase") texto = texto.toLowerCase();
            const m = ctx.measureText(texto);
            const asc = m.fontBoundingBoxAscent || size * .8;
            ctx.fillText(texto, q.left, q.top + asc, Math.max(1, q.width + 1));
          }
        }
      }
    } finally { ctx.restore(); }
  }
  await pintar(document.body);
  if (opciones.banda === false) {
    for (const calidad of [.72, .55, .4, .28]) {
      const datos = canvas.toDataURL("image/jpeg", calidad);
      if (datos.length < 900000) return datos;
    }
    return canvas.toDataURL("image/jpeg", .22);
  }
  const banda = Math.max(22, Math.round(H * .035));
  const final = document.createElement("canvas");
  final.width = canvas.width; final.height = canvas.height + Math.round(banda * k);
  const fc = final.getContext("2d");
  fc.drawImage(canvas, 0, 0);
  fc.fillStyle = "#102014"; fc.fillRect(0, canvas.height, final.width, final.height - canvas.height);
  fc.fillStyle = "#a9ffb2";
  let fs = 12 * k;
  const texto = t("Captura de la vista de Win95 · No es la pantalla real del móvil", "Win95 view capture · Not the phone's actual screen");
  fc.font = fs + "px Tahoma,Arial,sans-serif";
  if (fc.measureText(texto).width > final.width - 12) fs *= (final.width - 12) / fc.measureText(texto).width;
  fc.font = fs + "px Tahoma,Arial,sans-serif"; fc.textBaseline = "middle";
  fc.fillText(texto, 6, canvas.height + (final.height - canvas.height) / 2);
  for (const calidad of [.82, .65, .45, .3]) {
    const datos = final.toDataURL("image/jpeg", calidad);
    if (datos.length < 1000000) return datos;
  }
  throw new Error("Captura demasiado grande");
}

function medios() {
  const out = [...document.querySelectorAll("audio,video")];
  for (const f of document.querySelectorAll("iframe")) {
    try { if (f.contentDocument) out.push(...f.contentDocument.querySelectorAll("audio,video")); } catch {}
  }
  return out;
}
function girar(valor) {
  const stage = document.getElementById("stage") || document.body;
  const a = Number(valor);
  if (![0, 90, 180, 270].includes(a)) throw new Error("Giro no válido");
  if (!stage.hasAttribute("data-fp-origen")) stage.setAttribute("data-fp-origen", stage.style.transformOrigin || "");
  stage.style.rotate = ""; stage.style.translate = ""; stage.style.scale = "";
  stage.style.transformOrigin = stage.getAttribute("data-fp-origen") || "";
  if (!a) { stage.removeAttribute("data-fp-origen"); return; }
  const base = stage.getBoundingClientRect();
  const lateral = a === 90 || a === 270;
  const factor = Math.min(window.innerWidth / (lateral ? base.height : base.width), window.innerHeight / (lateral ? base.width : base.height));
  stage.style.transformOrigin = "50% 50%";
  stage.style.rotate = a + "deg";
  stage.style.scale = String(factor);
  const actual = stage.getBoundingClientRect();
  const dx = window.innerWidth / 2 - (actual.left + actual.width / 2);
  const dy = window.innerHeight / 2 - (actual.top + actual.height / 2);
  stage.style.translate = dx + "px " + dy + "px";
}


let tvEstado = null;
function pararTv() {
  if (!tvEstado) return;
  clearInterval(tvEstado.timer);
  clearTimeout(tvEstado.imageTimer);
  const m = tvEstado.capa?.querySelector("img,video");
  if (m?.tagName === "VIDEO") { try { m.pause(); } catch {} }
  globalThis.Win95TvMando?.closeFor(fpMando);
  globalThis.Win95TvMando?.stopPrefetch("fold");
  tvEstado.capa?.remove();
  if (tvEstado.blobLocal) globalThis.Win95TvMando?.release(tvEstado.blobLocal);
  tvEstado = null;
}
function capaTv() {
  let capa = document.getElementById("fp-admira-tv");
  if (capa) return capa;
  capa = document.createElement("div");
  capa.id = "fp-admira-tv";
  capa.setAttribute("data-fp-tv", "1");
  capa.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden";
  document.body.append(capa);
  return capa;
}
function pintarMedioTv(item, recorte, local) {
  const capa = capaTv();
  const url = fpUrl(item?.url);
  if (!url) return;
  const tipo = item.tipo === "image" || /\.(png|jpe?g|gif|webp|avif)(?:[?#]|$)/i.test(url) ? "img" : "video";
  if (!local && tvEstado && globalThis.Win95TvMando && globalThis.Win95MediaCache && !/^(blob:|data:)/i.test(url)) {
    const estado = tvEstado;
    if (estado.urlActual === url) return;
    const tok = estado.carga = (estado.carga || 0) + 1;
    estado.urlActual = url;
    estado.item = item;
    estado.cargando = true;
    const anterior = capa.querySelector("video");
    try { anterior?.pause(); } catch {}
    globalThis.Win95TvMando.obtain(url, tipo === "img" ? "image" : "video").then(r => {
      if (tvEstado !== estado || estado.carga !== tok) {
        if (r.local) globalThis.Win95TvMando.release(r.url);
        return;
      }
      estado.cargando = false;
      const viejo = estado.blobLocal;
      estado.blobLocal = r.local ? r.url : "";
      pintarMedioTv(item, recorte, { src: r.url });
      if (viejo && viejo !== estado.blobLocal) globalThis.Win95TvMando.release(viejo);
      globalThis.Win95TvMando.prefetch(estado.items, fpActual().index, "fold");
    });
    return;
  }
  let m = capa.querySelector("img,video");
  const src = local ? local.src : url;
  if (!m || m.tagName.toLowerCase() !== tipo || m.getAttribute("src") !== src) {
    const mando = capa.querySelector("#admiraTvMando");
    capa.replaceChildren();
    if (mando) capa.append(mando);
    m = document.createElement(tipo);
    m.src = src;
    if (tvEstado) { tvEstado.urlActual = url; tvEstado.item = item; }
    m.style.cssText = "max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;background:#000";
    if (tipo === "video") {
      m.volume = tvEstado?.volumen ?? 1;
      m.playsInline = true;
      m.autoplay = true;
      m.loop = false;
      m.controls = false;
      if (silenciado !== null) m.muted = silenciado;
      m.onended = () => { if (tvEstado?.modo === "random" || tvEstado?.manual) siguienteRandom(); };
    }
    capa.prepend(m);
    if (tipo === "video") { if (!tvEstado?.pausado) m.play?.().catch(() => {}); }
    else if (tvEstado?.modo === "random" || tvEstado?.manual) programarImagenTv();
  }
  if (recorte && recorte.plano && recorte.zona) {
    const [pw, ph] = recorte.plano;
    const [x, y, w, h] = recorte.zona;
    if (pw > 0 && ph > 0 && w > 0 && h > 0) {
      m.style.objectFit = "fill";
      m.style.width = (pw / w * 100) + "%";
      m.style.height = (ph / h * 100) + "%";
      m.style.maxWidth = "none";
      m.style.maxHeight = "none";
      m.style.position = "absolute";
      m.style.left = (-x / w * 100) + "%";
      m.style.top = (-y / h * 100) + "%";
    }
  }
}
function programarImagenTv() {
  if (!tvEstado) return;
  const estado = tvEstado;
  clearTimeout(estado.imageTimer);
  estado.imageTimer = setTimeout(() => {
    if (tvEstado !== estado) return;
    if (estado.pausado) { programarImagenTv(); return; }
    siguienteRandom();
  }, 8000);
}
function siguienteRandom() {
  if (!tvEstado || (tvEstado.modo !== "random" && !tvEstado.manual) || !tvEstado.items.length) return;
  tvEstado.i = (tvEstado.i + 1) % tvEstado.items.length;
  pintarMedioTv(tvEstado.items[tvEstado.i]);
}
function fpIrA(i) {
  if (!tvEstado || !tvEstado.items.length) return;
  clearTimeout(tvEstado.imageTimer);
  const n = tvEstado.items.length;
  tvEstado.i = ((i % n) + n) % n;
  tvEstado.manual = true;
  tvEstado.pausado = false;
  const item = tvEstado.items[tvEstado.i];
  const capa = tvEstado.capa;
  if (tvEstado.urlActual === fpUrl(item.url)) {
    const m = capa?.querySelector("img,video");
    if (m?.tagName === "VIDEO") { try { m.currentTime = 0; m.play()?.catch(() => {}); } catch {} }
    else if (m?.tagName === "IMG") programarImagenTv();
    return;
  }
  pintarMedioTv(item);
}
function fpActual() {
  if (!tvEstado) return { item: {}, index: -1 };
  const url = tvEstado.urlActual || "";
  let index = tvEstado.items.findIndex(x => fpUrl(x.url) === url);
  if (tvEstado.items[tvEstado.i] && fpUrl(tvEstado.items[tvEstado.i].url) === url) index = tvEstado.i;
  const item = Object.assign({}, tvEstado.item || {}, index >= 0 ? tvEstado.items[index] : {});
  if (url && !item.url) item.url = url;
  return { item, index };
}
const fpMando = {
  active() {
    const c = tvEstado?.capa;
    if (!c || !c.isConnected || bloqueado()) return false;
    const ley = document.getElementById("ssLey");
    return !(ley && getComputedStyle(ley).display !== "none");
  },
  host() { return tvEstado?.capa || null; },
  opened() { if (tvEstado && !tvEstado.cargando) globalThis.Win95TvMando?.prefetch(tvEstado.items, tvEstado.i, "fold"); },
  state() {
    const { item, index } = fpActual();
    const m = tvEstado.capa?.querySelector("img,video");
    const v = m?.tagName === "VIDEO" ? m : null;
    const d = v && isFinite(v.duration) && v.duration > 0 ? v.duration : Number(item.duracion || 0);
    return {
      current: item, items: tvEstado.items, index, playlist: "admira.tv · FoldPhones",
      duration: d, elapsed: v && !tvEstado.cargando ? v.currentTime || 0 : 0,
      seekable: !!v && !tvEstado.cargando && isFinite(v.duration) && v.duration > 0,
      image: m?.tagName === "IMG", playing: !tvEstado.pausado && (tvEstado.cargando || (v ? !v.paused : !!m)),
      muted: v ? v.muted : !!silenciado, volume: tvEstado.volumen ?? (v ? v.volume : 1),
      thumbnail: item.miniatura || (m?.tagName === "IMG" ? m.src : ""),
      media: tvEstado.cargando ? null : m,
      sync: tvEstado.modo !== "random" && !tvEstado.manual
    };
  },
  prev() { if (tvEstado) { const i = fpActual().index; fpIrA((i < 0 ? tvEstado.i : i) - 1); } },
  next() { if (tvEstado) { const i = fpActual().index; fpIrA((i < 0 ? tvEstado.i : i) + 1); } },
  goto(i) { fpIrA(i); },
  play() {
    if (!tvEstado) return;
    tvEstado.pausado = !tvEstado.pausado;
    const v = tvEstado.capa?.querySelector("video");
    if (v && !tvEstado.cargando) { if (tvEstado.pausado) v.pause(); else v.play()?.catch(() => {}); }
  },
  mute() {
    if (!tvEstado) return;
    const v = tvEstado.capa?.querySelector("video");
    const actual = v ? v.muted : !!silenciado;
    silenciado = !actual;
    if (v) v.muted = silenciado;
  },
  volume(n) {
    if (!tvEstado) return;
    tvEstado.volumen = Math.max(0, Math.min(1, n / 100));
    const v = tvEstado.capa?.querySelector("video");
    if (v) {
      v.volume = tvEstado.volumen;
      if (n > 0 && v.muted) { v.muted = false; silenciado = false; }
    }
  },
  seek(k) {
    const v = tvEstado?.capa?.querySelector("video");
    if (v && isFinite(v.duration)) v.currentTime = k * v.duration;
  },
  exit() {
    try { if (document.fullscreenElement) document.exitFullscreen()?.catch(() => {}); } catch {}
    pararTv();
  }
};
let fpMandoRegistrado = false;
function registrarMandoTv() {
  if (!fpMandoRegistrado && globalThis.Win95TvMando) {
    globalThis.Win95TvMando.register(fpMando);
    fpMandoRegistrado = true;
  }
}
async function leerJson(url) {
  const r = await fetch(url, { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(8000) });
  return r.ok ? r.json() : null;
}
async function arrancarTv(modo) {
  pararTv();
  const equipo = fpEsteNavegador();
  if (!equipo) return { estado: "fallida" };
  const claveLista = "win95.admiratv.fold.lista.v1." + equipo;
  let lista = await leerJson(API + "?lista=" + encodeURIComponent(equipo)).catch(() => null);
  try {
    if (lista && Array.isArray(lista.items)) {
      const copia = JSON.stringify({ items: lista.items });
      if (localStorage.getItem(claveLista) !== copia) localStorage.setItem(claveLista, copia);
    } else if (!lista) lista = JSON.parse(localStorage.getItem(claveLista) || "null");
  } catch {}
  const items = Array.isArray(lista?.items) ? lista.items.filter(x => fpUrl(x.url)) : [];
  if (modo === "random") {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }
  tvEstado = { modo, items, i: 0, capa: null, timer: null };
  capaTv();
  tvEstado.capa = document.getElementById("fp-admira-tv");
  registrarMandoTv();
  const propio = tvEstado;
  const seguir = async () => {
    if (!tvEstado || tvEstado !== propio || tvEstado.manual) return;
    if (tvEstado.modo === "random") {
      if (tvEstado.items.length && !tvEstado.capa?.querySelector("img,video")) pintarMedioTv(tvEstado.items[0]);
      return;
    }
    let muro = null, sinMuro = false;
    try { muro = await leerJson(API + "?muro=" + encodeURIComponent(equipo)); }
    catch { sinMuro = true; }
    if (!sinMuro && !muro && globalThis.navigator?.onLine === false) sinMuro = true;
    if (sinMuro) {
      if (tvEstado !== propio || tvEstado.manual) return;
      if (!tvEstado.capa?.querySelector("img,video") && tvEstado.items.length)
        pintarMedioTv(tvEstado.items[tvEstado.i % tvEstado.items.length]);
      return;
    }
    if (tvEstado !== propio || tvEstado.manual) return;
    const activo = muro?.active && ((tvEstado.modo === "sincro" && muro.mode === "sync") || (tvEstado.modo === "extendido" && muro.mode === "extended") || muro.mode === "sync" || muro.mode === "extended");
    if (activo && muro.media) {
      const media = muro.media;
      const pieza = media.kind === "iot" && Array.isArray(media.lista) ? { url: "https://stock.admira.store/stock/" + media.lista[0] + "/asset.mp4", tipo: "video" }
        : { url: media.url, tipo: media.type === "image" ? "image" : "video" };
      const zona = muro.zona || muro.zonas?.[muro.screen] || null;
      pintarMedioTv(pieza, tvEstado.modo === "extendido" && muro.plano && zona ? { plano: muro.plano, zona } : null);
      return;
    }
    if (tvEstado.items.length) pintarMedioTv(tvEstado.items[tvEstado.i % tvEstado.items.length]);
  };
  await seguir();
  if (modo !== "random") tvEstado.timer = setInterval(() => { void seguir(); }, 2500);
  tvEstado.timer?.unref?.();
  return { estado: "ejecutada" };
}

async function subirVista() {
  const equipo = fpEsteNavegador();
  if (!lider || !equipo || bloqueado() || document.hidden) return;
  try {
    const captura = await capturarVistaWin95({ banda: false });
    if (typeof captura !== "string" || !captura.startsWith("data:image/jpeg")) return;
    await pedir({ equipo, cliente: cliente(), navegador: "vista", captura, tv: !!document.getElementById("fp-admira-tv"), modo: tvEstado?.modo || "" });
  } catch {}
}

async function ejecutar(o, confirmarTarde) {
  switch (o.accion) {
    case "mensaje":
      aviso(o.valor, o); return { estado: "ejecutada" };
    case "abrir_app": {
      const id = String(o.valor || ""), br = window.Win95FoldPhonesPuente || window;
      if (id === "xpaceos" && typeof br.openXpacio === "function") { br.openXpacio(); return { estado: "ejecutada" }; }
      if ((id === "foldphones" || id === "planeta") && typeof br.openXpacio === "function") {
        br.openXpacio();
        if (typeof br.xpElegir === "function") br.xpElegir(id);
        return { estado: "ejecutada" };
      }
      if (id === "energia" && typeof br.openEnergia === "function") { br.openEnergia(); return { estado: "ejecutada" }; }
      if (id === "verag" && typeof br.openVerAg === "function") { br.openVerAg(); return { estado: "ejecutada" }; }
      if (typeof br.openApp === "function") { br.openApp(id); return { estado: "ejecutada" }; }
      aviso(t("No se pudo abrir la aplicación: ", "Could not open app: ") + id, o);
      return { estado: "fallida" };
    }
    case "abrir_demo": {
      const d = DEMOS.find((x) => x.id === o.valor), br = window.Win95FoldPhonesPuente || window;
      if (d && typeof br.openStartDemo === "function") { br.openStartDemo(d); return { estado: "ejecutada" }; }
      aviso(t("No se encontró la demo: ", "Demo not found: ") + String(o.valor || ""), o);
      return { estado: "fallida" };
    }
    case "captura": {
      const captura = await capturarVistaWin95();
      return { estado: "ejecutada", captura, tipoCaptura: "win95" };
    }
    case "lanzar_sincro": return arrancarTv("sincro");
    case "lanzar_extendido": return arrancarTv("extendido");
    case "lanzar_random": return arrancarTv("random");
    case "matar_tv": pararTv(); return { estado: "ejecutada" };
    case "mute":
    case "unmute":
      silenciado = o.accion === "mute";
      for (const m of medios()) m.muted = silenciado;
      return { estado: "ejecutada" };
    case "pause":
      for (const m of medios()) m.pause();
      return { estado: "ejecutada" };
    case "play": {
      const ms = medios().filter(m => m.currentSrc || m.src);
      if (!ms.length) throw new Error("Sin contenido");
      try {
        await Promise.all(ms.map(m => m.play()));
        return { estado: "ejecutada" };
      } catch {
        const m = aviso(t("Pulsa para reanudar el contenido.", "Press to resume content."), o);
        const b = document.createElement("button"); b.textContent = t("Reproducir", "Play");
        b.onclick = async () => { try { await Promise.all(ms.map(x => x.play())); b.remove(); await confirmarTarde(); } catch {} };
        m.append(b); return { estado: "entregada", detalle: "interaccion" };
      }
    }
    case "girar":
      girar(o.valor); return { estado: "ejecutada" };
    case "url": {
      const url = fpUrl(o.valor); if (!url) throw new Error("URL no válida");
      const m = aviso(t("Abrir página: ", "Open page: ") + new URL(url).hostname, o);
      const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.textContent = t("Abrir en otra pestaña", "Open in another tab"); m.append(a);
      const frame = document.createElement("iframe");
      frame.title = t("Página solicitada", "Requested page");
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-popups allow-same-origin");
      frame.referrerPolicy = "no-referrer";
      const cargado = new Promise(ok => {
        const timer = setTimeout(() => ok(false), 5000);
        frame.onload = () => { clearTimeout(timer); ok(true); };
        frame.onerror = () => { clearTimeout(timer); ok(false); };
      });
      frame.src = url; m.append(frame);
      return await cargado ? { estado: "ejecutada" } : { estado: "entregada", detalle: "enlace" };
    }
    case "contenido":
    case "etiqueta":
    case "next":
    case "prev": {
      const medio = o.medio, url = fpUrl(medio?.url);
      if (!url) {
        aviso(t("No se pudo cargar el contenido solicitado.", "The requested content could not be loaded."), o);
        return { estado: "fallida" };
      }
      const m = aviso(medio.titulo || t("Contenido", "Content"), o);
      if (medio.tipo === "image" || /\.(png|jpe?g|gif|webp|avif)(?:[?#]|$)/i.test(url)) {
        const im = document.createElement("img"); im.alt = medio.titulo || ""; im.src = url; m.append(im);
        await im.decode(); return { estado: "ejecutada" };
      }
      const v = document.createElement(medio.tipo === "audio" ? "audio" : "video");
      v.controls = true; v.playsInline = true; v.src = url;
      if (silenciado !== null) v.muted = silenciado;
      m.append(v);
      try {
        await v.play(); return { estado: "ejecutada" };
      } catch {
        if (v.error) return { estado: "fallida" };
        v.addEventListener("playing", () => { void confirmarTarde(); }, { once: true });
        return { estado: "entregada", detalle: "interaccion" };
      }
    }
    default: return { estado: "fallida" };
  }
}

function recordar(id) {
  let ids = []; try { ids = JSON.parse(leer(HECHAS) || "[]"); } catch {}
  escribir(HECHAS, JSON.stringify([...ids.filter(x => x !== id), id].slice(-80)));
}
function hecha(id) {
  try { return JSON.parse(leer(HECHAS) || "[]").includes(id); } catch { return false; }
}
async function enviarAcuses() {
  for (const [id, body] of pendientesAcuse) {
    try { await pedir(body); pendientesAcuse.delete(id); }
    catch (e) {
      if (e.status === 409 || e.status === 400) pendientesAcuse.delete(id);
      else throw e;
    }
  }
}

async function hacerCiclo(latido) {
  const equipo = fpEsteNavegador();
  if (!equipo || bloqueado()) return false;
  try {
    await enviarAcuses();
    const pantalla = (window.screen?.width || 0) + "x" + (window.screen?.height || 0);
    const base = { equipo, cliente: cliente(), manual: !!manual(), pantalla };
    let d = await pedir({ ...base, navegador: latido ? "latido" : "recoger" });
    if (d.requiereLatido) { d = await pedir({ ...base, navegador: "latido" }); latido = true; }
    if (latido) { ultimoLatido = Date.now(); cambio(); }
    if (d.remotoActivo?.sesionId && !bloqueado()) {
      import("./win95-foldphones-remoto-agente.mjs?v=20270102-fp-remoto1").then((m) => {
        m.activarAgenteRemoto({ equipo, cliente: base.cliente, sesionId: d.remotoActivo.sesionId, origen: d.remotoActivo.origen, api: API });
      }).catch(() => {});
    }
    for (const o of d.ordenes || []) {
      if (fpEsteNavegador() !== equipo || bloqueado()) break;
      const acuse = extra => ({ ...base, navegador: "acuse", id: o.id, ...extra });
      if (hecha(o.id)) {
        const previo = resultadoLocal.get(o.id) || { estado: "fallida" };
        pendientesAcuse.set(o.id, acuse(previo)); await enviarAcuses();
        continue;
      }
      await pedir(acuse({ estado: "entregada" }));
      recordar(o.id);
      let resultado;
      const tarde = async () => {
        const r = { estado: "ejecutada" };
        resultadoLocal.set(o.id, r);
        pendientesAcuse.set(o.id, acuse(r));
        try { await enviarAcuses(); } catch {}
        cambio();
      };
      try { resultado = await ejecutar(o, tarde); }
      catch { resultado = { estado: "fallida" }; }
      // Si el usuario inició el contenido antes de terminar, conserva su resultado.
      resultado = resultadoLocal.get(o.id)?.estado === "ejecutada" ? resultadoLocal.get(o.id) : resultado;
      resultadoLocal.set(o.id, resultado);
      pendientesAcuse.set(o.id, acuse(resultado));
      await enviarAcuses();
      cambio();
    }
    while (resultadoLocal.size > 30) resultadoLocal.delete(resultadoLocal.keys().next().value);
    return true;
  } catch { return false; }
}
function ciclo(latido = false) {
  if (!lider) return Promise.resolve(false);
  if (ocupado) { repetir = repetir === "latido" || latido ? "latido" : "recoger"; return ocupado; }
  ocupado = hacerCiclo(latido).finally(() => {
    ocupado = null;
    if (repetir) {
      const siguiente = repetir; repetir = false;
      setTimeout(() => { void ciclo(siguiente === "latido"); }, 0);
    }
  });
  return ocupado;
}

function activar() {
  lider = true;
  void ciclo(true);
  let ultimo = 0;
  setInterval(() => {
    if (!fpEsteNavegador()) return;
    const ahora = Date.now();
    if (ahora - ultimoLatido >= FP_LATIDO) void ciclo(true);
    else if (!document.hidden && ahora - ultimo >= 3500) { ultimo = ahora; void ciclo(false); }
  }, 2500);
  setInterval(() => { void subirVista(); }, 5000);
}
let inicio = null;
export function iniciarNavegadorFoldPhones() {
  if (inicio) return inicio;
  if (window.top !== window.self) return Promise.resolve();
  import("./win95-xpaceos-despertar-receptor.mjs").then(m => m.iniciarReceptorMix()).catch(() => {});
  inicio = arrancar();
  return inicio;
}
async function arrancar() {
  if (iniciado) return;
  iniciado = true;
  if (/Android/i.test(navigator.userAgent) || navigator.userAgentData?.platform === "Android") {
    try {
      const h = await Promise.race([
        navigator.userAgentData?.getHighEntropyValues?.(["model", "platform"]),
        new Promise(ok => setTimeout(() => ok(null), 800)),
      ]);
      if (h) { modelo = h.model || ""; plataforma = h.platform || ""; automatico = null; detectar(); }
    } catch {}
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void ciclo(true); });
  window.addEventListener("pageshow", e => { if (e.persisted) void ciclo(true); });
  window.addEventListener("online", () => { void ciclo(true); });
  window.addEventListener("foldphones-orden", () => { if (lider) void ciclo(false); else navegadorCanal?.postMessage({ tipo: "recoger" }); });
  window.addEventListener("storage", e => { if (e.key === ASOCIACION) { cambio(); void ciclo(true); } });
  if (navegadorCanal) navegadorCanal.onmessage = e => { if (lider) { cambio(); void ciclo(e.data?.tipo === "latido"); } };
  document.addEventListener("play", e => {
    if (silenciado !== null && e.target instanceof HTMLMediaElement) e.target.muted = silenciado;
  }, true);
  let estabaBloqueado = bloqueado();
  new MutationObserver(() => {
    const ahora = bloqueado();
    if (estabaBloqueado && !ahora) void ciclo(true);
    estabaBloqueado = ahora;
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  if (document.body) new MutationObserver(ms => {
    for (const m of ms) for (const n of m.removedNodes)
      if (n.nodeType === 1 && n.id === "admira-gate" && !bloqueado()) void ciclo(true);
  }).observe(document.body, { childList: true });

  // Una sola pestaña de este navegador recoge las órdenes.
  if (navigator.locks?.request) {
    void navigator.locks.request("admira-foldphones-receptor", () => {
      activar();
      return new Promise(() => {});
    });
    for (let i = 0; i < 10 && !lider; i++) await new Promise(ok => setTimeout(ok, 20));
  } else activar();
  cambio();
}
