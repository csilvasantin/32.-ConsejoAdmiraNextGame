/** Previsualización del arrastre y segmentos de vídeos largos (Carlos, 30-dic-2026, 12:51 y 12:55 CET). */
const metas = new Map();
const cargando = new Map();
const segmentos = new Map();

function el(tag, texto, clase) {
  const n = document.createElement(tag);
  if (texto != null) n.textContent = texto;
  if (clase) n.className = clase;
  return n;
}

export function tiempoPrevio(v) {
  const n = Number(v);
  if (v == null || v === "" || !Number.isFinite(n) || n < 0) return "";
  const s = Math.floor(n), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(s % 60).padStart(2, "0");
}

function urlImagen(v) {
  if (typeof v !== "string" || !v) return "";
  if (/^data:image[/](png|jpeg|webp|gif);/i.test(v) || v.startsWith("blob:")) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.href : "";
  } catch { return ""; }
}

export function youtubePrevio(...valores) {
  for (const v of valores) {
    const s = String(v || "");
    const m = /(?:youtube[.]com[/](?:watch[?](?:[^# ]*&)?v=|shorts[/]|embed[/]|live[/])|youtu[.]be[/]|(?:i[.]ytimg[.]com|img[.]youtube[.]com)[/]vi[/])([A-Za-z0-9_-]{11})/i.exec(s);
    if (m) return m[1];
  }
  return "";
}

export function imagenesPrevio(id, ...datos) {
  const ds = datos.filter((x) => x && typeof x === "object");
  const out = [];
  const add = (u) => { const s = urlImagen(u); if (s && !out.includes(s)) out.push(s); };
  const vals = [];
  for (const d of ds) vals.push(d.youtubeId ? "https://youtu.be/" + d.youtubeId : "", d.prompt, d.youtube, d.youtubeUrl, d.source, d.externalRef, d.thumbnail, d.poster);
  const yt = youtubePrevio(...vals);
  if (yt) add("https://i.ytimg.com/vi/" + yt + "/hqdefault.jpg");
  for (const d of ds) for (const k of ["fotograma", "thumbnail", "poster", "thumb", "miniatura", "imagen"]) add(d[k]);
  if (id) {
    add("https://stock.admira.store/stock/" + encodeURIComponent(id) + "/poster.jpg");
    add("https://api.admira.store/stock/poster/" + encodeURIComponent(id));
  }
  for (const d of ds) if (/^(image|imagen)$/i.test(String(d.type || d.tipo || ""))) add(d.url);
  return out;
}

function idDe(p) {
  if (!p || typeof p !== "object") return "";
  const u = String(p.url || "");
  const m = /^https:..(?:stock[.]admira[.]store[/]stock[/]|api[.]admira[.]store[/]stock[/]asset[/])([A-Za-z0-9][A-Za-z0-9_-]{2,79})(?:[/?#]|$)/i.exec(u);
  if (m) return m[1];
  if (/^(?:blob:|file:|data:)/i.test(u)) return "";
  const id = String(p.stockId || p.id || "").replace(/^(?:stock-|default:)/, "");
  return /^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/.test(id) ? id : "";
}

export function vistaPrevia(p, extra = {}) {
  const id = idDe(p);
  const dur = Number(p && (p.duracion || p.duracionSeg || p.durationSeconds || p.duration || p.dur)) || 0;
  return {
    id,
    titulo: String(p && (p.titulo || p.title) || "Contenido"),
    duracion: dur > 0 ? dur : 0,
    tipo: String(p && (p.tipo || p.type) || ""),
    url: String(p && p.url || ""),
    datos: p ? { thumbnail: p.thumbnail, poster: p.poster, thumb: p.thumb, prompt: p.prompt, type: p.type || p.tipo } : {},
    ...extra,
  };
}

export function datosPrevios(v) {
  const m = v && v.id ? metas.get(v.id) : null;
  return { ...(m || {}), segmento: !!(v && v.segmento) };
}

const ESPERAS_REINTENTO = [1000, 2000, 4000];
// Tras agotar los reintentos rápidos: 60 s, 120 s, 240 s y 300 s (tope). Cuatro intentos como máximo.
export const ESPERAS_DIFERIDAS = [60000, 120000, 240000, 300000];
const metasDiferidas = new Map();
function temporizadorDiferido(fn, ms) {
  const t = setTimeout(fn, ms);
  t?.unref?.();
  return t;
}
const esperarReintento = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const estadoTransitorio = (status) => status === 408 || status === 425 || status === 429 || status >= 500;
function errorCarga(mensaje, temporal) {
  const e = new Error(mensaje);
  e.temporal = !!temporal;
  return e;
}

async function pedirMetadatos(v, diferido = false) {
  const intentos = diferido ? 1 : ESPERAS_REINTENTO.length + 1;
  for (let intento = 0; intento < intentos; intento++) {
    let temporal = false;
    try {
      const r = await fetch("https://stock.admira.store/stock/" + encodeURIComponent(v.id) + "/meta.json", { credentials: "omit", signal: AbortSignal.timeout(8000) });
      if (r.ok) {
        const m = await r.json();
        if (!m || typeof m !== "object") return { datos: null, temporal: false };
        const limpio = { thumbnail: m.thumbnail, poster: m.poster, prompt: m.prompt, externalRef: m.externalRef, type: m.type, url: m.url,
          durationSeconds: Number(m.durationSeconds) || 0, size: Number(m.size) || 0 };
        if (metas.size > 500) metas.delete(metas.keys().next().value);
        metas.set(v.id, limpio);
        return { datos: limpio, temporal: false };
      }
      temporal = estadoTransitorio(r.status);
    } catch { temporal = true; }
    if (!temporal || intento === intentos - 1) return { datos: null, temporal };
    await esperarReintento(ESPERAS_REINTENTO[intento]);
  }
  return { datos: null, temporal: false };
}

function avisarMeta(fn, m) {
  try { fn(m); } catch { /* una vista cerrada no impide avisar a las demás */ }
}
function programarMetaDiferida(id) {
  const d = metasDiferidas.get(id);
  if (!d || d.timer != null) return;
  if (d.n >= ESPERAS_DIFERIDAS.length) { d.final = true; d.avisos.clear(); return; }
  const espera = ESPERAS_DIFERIDAS[d.n++];
  d.timer = temporizadorDiferido(async () => {
    d.timer = null;
    let r;
    try { r = await pedirMetadatos(d.v, true); }
    catch { r = { datos: null, temporal: true }; }
    if (metasDiferidas.get(id) !== d) return;
    if (r.datos) {
      metasDiferidas.delete(id);
      for (const fn of d.avisos) avisarMeta(fn, r.datos);
      d.avisos.clear();
    } else if (r.temporal) programarMetaDiferida(id);
    else { d.n = ESPERAS_DIFERIDAS.length; d.final = true; d.avisos.clear(); }
  }, espera);
}

export function cargarPrevio(v, alLlegar) {
  if (!v || !v.id) return Promise.resolve(null);
  if (metas.has(v.id)) { if (alLlegar) alLlegar(metas.get(v.id)); return Promise.resolve(metas.get(v.id)); }
  let p = cargando.get(v.id);
  const diferido = metasDiferidas.get(v.id);
  if (!p && diferido) {
    if (alLlegar && !diferido.final) {
      diferido.avisos.add(alLlegar);
      if (diferido.avisos.size > 30) diferido.avisos.delete(diferido.avisos.values().next().value);
    }
    return Promise.resolve(null);
  }
  if (!p) {
    p = (async () => {
      try {
        const r = await pedirMetadatos(v);
        if (!r.datos && r.temporal) {
          if (metasDiferidas.size >= 500) {
            for (const [k, d] of metasDiferidas) {
              if (d.timer == null) { metasDiferidas.delete(k); break; }
            }
          }
          metasDiferidas.set(v.id, { v, n: 0, timer: null, avisos: new Set() });
          programarMetaDiferida(v.id);
        }
        return r.datos;
      } finally { cargando.delete(v.id); }
    })();
    cargando.set(v.id, p);
  }
  if (alLlegar) p.then((m) => {
    if (m) alLlegar(m);
    else {
      const d = metasDiferidas.get(v.id);
      if (d && (d.timer != null || !metas.has(v.id) && d.n <= ESPERAS_DIFERIDAS.length)) {
        d.avisos.add(alLlegar);
        if (d.avisos.size > 30) d.avisos.delete(d.avisos.values().next().value);
      } else if (metas.has(v.id)) alLlegar(metas.get(v.id));
    }
  });
  return p;
}

export function duracionPrevio(v) {
  if (!v) return 0;
  if (v.duracion > 0) return v.duracion;
  if (v.segmento) return 0;
  const m = metas.get(v.id);
  return m && m.durationSeconds > 0 ? m.durationSeconds : 0;
}

const fotogramas = new Map();
function capturarFotograma(caja, v, medio) {
  const url = String(medio.url || v.url || "");
  if (!/^https:..(?:stock[.]admira[.]store|api[.]admira[.]store)[/]/i.test(url)) return false;
  const tipo = String(medio.type || v.tipo || "");
  if (!/^(video|animation)$/i.test(tipo)) return false;
  const segundo = v.segmento ? Number(v.inicio) + 0.2 : 1;
  const clave = v.id + ":" + segundo;
  const poner = (src) => {
    const img = el("img"); img.alt = ""; img.draggable = false; img.src = src;
    caja.replaceChildren(img);
  };
  if (fotogramas.has(clave)) { poner(fotogramas.get(clave)); return true; }

  // Si ese mismo fotograma ya está en el reproductor, se copia sin descargar nada.
  try {
    const actual = document.querySelector("#mpStage video.mpVid.on");
    if (actual && actual.readyState >= 2 && (!v.segmento || Math.abs(actual.currentTime - segundo) < 2) &&
        url && (actual.currentSrc === url || actual.src === url || document.querySelector("#mpStage")?._mpId === v.id)) {
      const c = document.createElement("canvas"); c.width = 160; c.height = 90;
      c.getContext("2d").drawImage(actual, 0, 0, 160, 90);
      const src = c.toDataURL("image/jpeg", .75);
      poner(src); return true;
    }
  } catch {}

  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.preload = "auto"; video.crossOrigin = "anonymous";
  let fin = false;
  const terminar = () => {
    if (fin) return; fin = true;
    clearTimeout(t);
    video.removeAttribute("src");
    try { video.load(); } catch {}
  };
  const t = setTimeout(terminar, 8000);
  video.addEventListener("loadedmetadata", () => {
    try { video.currentTime = Math.min(segundo, Math.max(0, (video.duration || 1) - .1)); } catch { terminar(); }
  }, { once: true });
  const capturar = () => {
    if (fin || video.readyState < 2) return;
    try {
      const c = document.createElement("canvas"); c.width = 160; c.height = 90;
      c.getContext("2d").drawImage(video, 0, 0, 160, 90);
      const src = c.toDataURL("image/jpeg", .75);
      if (fotogramas.size > 60) fotogramas.delete(fotogramas.keys().next().value);
      fotogramas.set(clave, src);
      poner(src);
    } catch {}
    terminar();
  };
  video.addEventListener("seeked", capturar, { once: true });
  video.addEventListener("error", terminar, { once: true });
  video.src = url;
  return true;
}

export function miniaturaPrevio(v, clase = "") {
  const caja = el("span", null, "xo-previo-img " + clase);
  caja.setAttribute("aria-hidden", "true");
  const icono = () => { caja.replaceChildren(el("span", "▶", "xo-previo-vacio")); };
  icono();
  if (!v) return caja;
  let usadas = new Set(), firma = "";
  const actualizar = (forzar = false) => {
    const m = datosPrevios(v);
    const lista = imagenesPrevio(v.id, v.datos, { ...m, url: m.url || v.url }, { type: v.tipo, url: v.url });
    const nueva = lista.join("|");
    if (!forzar && nueva === firma) return;
    firma = nueva;
    let i = 0;
    const siguiente = () => {
      while (i < lista.length && usadas.has(lista[i])) i++;
      if (i >= lista.length) {
        icono();
        if (!capturarFotograma(caja, v, m)) {}
        return;
      }
      const u = lista[i++];
      usadas.add(u);
      const img = el("img");
      img.alt = ""; img.draggable = false; img.referrerPolicy = "no-referrer";
      img.onerror = siguiente;
      img.src = u;
      caja.replaceChildren(img);
    };
    siguiente();
  };
  actualizar();
  cargarPrevio(v, () => {
    usadas = new Set();
    // Conserva una imagen ya cargada si sigue siendo la preferida.
    const m = datosPrevios(v);
    const preferida = imagenesPrevio(v.id, v.datos, { ...m, url: m.url || v.url }, { type: v.tipo, url: v.url })[0];
    const actual = caja.querySelector("img");
    if (actual && actual.src === preferida) return;
    actualizar(true);
  });
  // Para un segmento, intenta mostrar su propio fotograma si el vídeo original ya está cargado.
  if (v.segmento) {
    const clave = v.id + ":" + (Number(v.inicio) + .2);
    if (fotogramas.has(clave)) {
      const img = el("img"); img.alt = ""; img.src = fotogramas.get(clave); caja.replaceChildren(img);
    } else {
      let intentado = false;
      const intentar = () => {
        if (intentado) return;
        intentado = true;
        setTimeout(() => { if (caja.isConnected) capturarFotograma(caja, v, { ...(metas.get(v.id) || {}), type: (metas.get(v.id) || {}).type || v.tipo, url: (metas.get(v.id) || {}).url || v.url }); }, 0);
      };
      setTimeout(intentar, 50);
    }
  }
  return caja;
}

export function grupoPrevios(p, pequeno = false) {
  const vs = Array.isArray(p && p.previos) && p.previos.length ? p.previos : [];
  const tipo = p && p.toda ? "mosaico" : vs.length > 1 ? "pila" : "unica";
  const caja = el("span", null, "xo-previo " + tipo + (pequeno ? " pequeno" : ""));
  const n = pequeno ? 1 : tipo === "mosaico" ? 4 : tipo === "pila" ? 3 : 1;
  for (const v of vs.slice(0, n)) caja.appendChild(miniaturaPrevio(v));
  if (vs.length > 1 && !pequeno && tipo === "pila") caja.appendChild(el("b", String(vs.length), "xo-previo-cuenta"));
  return caja;
}

export const CSS_PREVIO = [
".xo-previo{position:relative;display:flex;flex:none;width:112px;height:66px;align-items:center;justify-content:center}",
".xo-previo-img{position:relative;display:block;width:112px;height:64px;overflow:hidden;background:#101010;border:1px solid #404040;box-sizing:border-box}",
".xo-previo-img img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;user-select:none}",
".xo-previo-vacio{display:grid;place-items:center;width:100%;height:100%;background:#000080;color:#fff}",
".xo-previo.pila{width:122px;height:72px}.xo-previo.pila .xo-previo-img{position:absolute;width:108px;height:60px;left:0;top:0}",
".xo-previo.pila .xo-previo-img:nth-child(1){left:0;top:0;z-index:3}.xo-previo.pila .xo-previo-img:nth-child(2){left:5px;top:5px;z-index:2}.xo-previo.pila .xo-previo-img:nth-child(3){left:10px;top:10px;z-index:1}",
".xo-previo.mosaico{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:1px;width:112px;height:66px;background:#404040;border:1px solid #404040}.xo-previo.mosaico .xo-previo-img{width:100%;height:100%;border:0}",
".xo-previo-cuenta{position:absolute;right:-4px;bottom:-4px;z-index:4;min-width:20px;padding:1px 4px;background:#000080;color:#fff;border:1px solid #fff;text-align:center;font:bold 12px Tahoma,Arial,sans-serif}",
".xo-previo.pequeno,.xo-previo.pequeno.pila,.xo-previo.pequeno.mosaico{display:block;width:48px;height:28px;border:0}",
".xo-previo.pequeno .xo-previo-img{position:static;width:48px;height:28px}",
"#mpList .mp-seg-toggle{flex:none;padding:0 3px;color:#ffb000;font-weight:bold;cursor:pointer;user-select:none}",
"#mpList .mp-seg{display:flex;align-items:center;gap:6px;min-height:22px;padding:2px 5px 2px 22px;color:#7fe07f;font:12px 'MS Sans Serif',Tahoma,Arial,sans-serif;touch-action:none;cursor:grab;box-sizing:border-box}",
"#mpList .mp-seg .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
"#mpList .mp-seg .rango{flex:none;color:#c8c8c8;font-variant-numeric:tabular-nums}",
"#mpList .mp-seg .dur{flex:none;min-width:35px;text-align:right;font-variant-numeric:tabular-nums}",
"#mpList .mp-seg.elegida{background:#d4d0c8;color:#000}#mpList .mp-seg.elegida .rango{color:#000}",
"#mpList .mp-seg.sonando{background:#000080;color:#fff}#mpList .mp-seg.sonando .rango{color:#fff}",
"#mpList .mp-seg:focus{outline:1px dotted currentColor;outline-offset:-2px}"
].join(String.fromCharCode(10));

/* ---- Segmentos en la lista acoplada ---- */
let listaObservada = null, obs = null, intervalo = null, contextoSeg = null, pintando = false;
const abiertos = new Set();
// Desplegar solo el vídeo largo que suena (Carlos, 1-ene-2027). Si la persona lo pliega, se respeta para ese vídeo.
const CLAVE_PLEGADOS = "win95.amp.segmentos.plegados.v1";
const plegadosManual = new Set();
try {
  const g = JSON.parse(localStorage.getItem(CLAVE_PLEGADOS) || "[]");
  if (Array.isArray(g)) for (const x of g) if (typeof x === "string") plegadosManual.add(x);
} catch {}
const autoDesplegados = new Set();
function recordarPlegado(id, plegado) {
  if (plegado) plegadosManual.add(id); else plegadosManual.delete(id);
  try { localStorage.setItem(CLAVE_PLEGADOS, JSON.stringify([...plegadosManual].slice(-200))); } catch {}
}
let seleccion = [], ancla = null;
const cola = [];
let activos = 0;
const sinAcceso = { valor: false };

// ES/EN (norma AdmiraNeXT): los textos del segmentador siguen el idioma de la página.
function enSeg() {
  try {
    if (window.AdmiraIdioma && typeof window.AdmiraIdioma.lang === "function") return String(window.AdmiraIdioma.lang()).slice(0, 2) === "en";
    return String(localStorage.getItem("admiranext_expert_lang") || localStorage.getItem("xtanco_lang") || document.documentElement.lang || "es").slice(0, 2) === "en";
  } catch { return false; }
}
const tSeg = (es, en) => (enSeg() ? en : es);

export function limpiarSeleccionSegmentos() {
  if (!seleccion.length) return;
  seleccion = []; ancla = null;
  document.querySelectorAll("#mpList .mp-seg.elegida").forEach((x) => { x.classList.remove("elegida"); x.setAttribute("aria-selected", "false"); });
}

function listaMedia() {
  const d = {};
  document.dispatchEvent(new CustomEvent("admira-mp-lista", { detail: d }));
  return d;
}
const claveSeg = (id, i) => id + "@" + i;

export function segmentosArrastrados(zona) {
  if (!zona) return null;
  const key = zona.dataset.seg;
  const keys = seleccion.includes(key) ? seleccion : [key];
  const out = [];
  const d = listaMedia();
  for (const k of keys) {
    const cut = k.lastIndexOf("@"), id = k.slice(0, cut), i = Number(k.slice(cut + 1));
    const s = segmentos.get(id)?.lista?.[i];
    if (!s) continue;
    const p = (d.lista || []).find((x) => idDe(x) === id);
    const fin = s.fin != null ? s.fin : null;
    const v = vistaPrevia(p || { id, titulo: s.titulo }, {
      titulo: s.titulo, segmento: true, inicio: s.inicio, fin,
      duracion: fin != null ? Math.max(0, fin - s.inicio) : 0,
    });
    v.id = id;
    out.push(v);
  }
  if (!out.length) return null;
  return {
    id: out[0].id,
    titulo: out.length > 1 ? out.length + " segmentos" : out[0].titulo,
    nombre: out[0].titulo,
    segmentos: out.map((v) => ({ id: v.id, inicio: v.inicio, fin: v.fin, titulo: v.titulo })),
    previos: out,
    ...(out.length > 100 ? { error: "Se pueden enviar como máximo 100 segmentos." } : {}),
  };
}

const segmentosDiferidos = new Map(); // id -> número de reintentos diferidos programados
const temporizadoresSegmentos = new Map(); // id -> temporizador pendiente
function programarSegmentoDiferido(id, p) {
  if (sinAcceso.valor || temporizadoresSegmentos.has(id)) return;
  const n = segmentosDiferidos.get(id) || 0;
  if (n >= ESPERAS_DIFERIDAS.length) return;
  segmentosDiferidos.set(id, n + 1);
  temporizadoresSegmentos.set(id, temporizadorDiferido(() => {
    temporizadoresSegmentos.delete(id);
    if (sinAcceso.valor) return;
    const actual = segmentos.get(id);
    if (actual && actual.estado !== "error") return;
    segmentos.delete(id);
    encolar(id, p, true);
  }, ESPERAS_DIFERIDAS[n]));
}
function cancelarSegmentosDiferidos() {
  for (const t of temporizadoresSegmentos.values()) clearTimeout(t);
  temporizadoresSegmentos.clear();
}
function encolar(id, p, tardio = false) {
  if (segmentos.has(id)) return;
  segmentos.set(id, { estado: "cargando" });
  cola.push({ id, p, tardio });
  procesar();
}
function procesar() {
  while (activos < 2 && cola.length && !sinAcceso.valor) {
    const { id, p, tardio } = cola.shift();
    activos++;
    (async () => {
      try {
        const m = await cargarPrevio(vistaPrevia(p));
        const d = listaMedia();
        const idx = (d.lista || []).findIndex((x) => idDe(x) === id);
        const dur = Number((d.durs || [])[idx]) || Number(p.duracion || p.duracionSeg) || Number(m && m.durationSeconds) || 0;
        const tipo = String((m && m.type) || p.tipo || p.type || "video").toLowerCase();
        if (!["video", "animation", ""].includes(tipo)) { segmentos.set(id, { estado: "ok", lista: [] }); return; }
        // Solo se consultan capítulos de vídeos largos; si aún no se conoce la duración, se usa el tamaño.
        const largo = dur ? dur >= 120 : !m || Number(m.size) >= 15 * 1024 * 1024;
        const q = new URLSearchParams({ segmentos: id });
        if (dur) q.set("duracion", String(Math.round(dur * 100) / 100));
        if (!largo) { segmentos.set(id, { estado: "corto", lista: [] }); return; }
        const f = contextoSeg?.fetch || fetch;
        const ultimo = tardio ? 0 : ESPERAS_REINTENTO.length;
        for (let intento = 0; intento <= ultimo; intento++) {
          try {
            if (sinAcceso.valor) return;
            const r = await f("/api/win95/xpaceos-emision?" + q, { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
            if (r.status === 401 || r.status === 403) {
              sinAcceso.valor = true; cola.length = 0;
              cancelarSegmentosDiferidos();
              segmentos.clear();
              limpiarLista();
              return;
            }
            let j;
            try { j = await r.json(); }
            catch {
              if (r.ok || estadoTransitorio(r.status)) throw errorCarga("respuesta", true);
              j = {};
            }
            if (r.ok && j && j.ok && Array.isArray(j.segmentos)) {
              segmentos.set(id, { estado: "ok", lista: j.segmentos, dur, at: Date.now() });
              break;
            }
            // El servidor anterior devolvía 404 «pieza» también cuando fallaba la lectura de metadatos.
            const temporal = estadoTransitorio(r.status) || !!(j && j.temporal) || (r.status === 404 && j && j.error === "pieza");
            throw errorCarga("segmentos " + r.status, temporal);
          } catch (e) {
            const temporal = e && typeof e.temporal === "boolean" ? e.temporal : true;
            if (!temporal || intento === ultimo || sinAcceso.valor) throw e;
            await esperarReintento(ESPERAS_REINTENTO[intento]);
          }
        }
      } catch (e) {
        segmentos.set(id, { estado: "error", lista: [], at: Date.now() });
        const temporal = e && typeof e.temporal === "boolean" ? e.temporal : true;
        if (temporal) programarSegmentoDiferido(id, p);
      }
      finally {
        const fin = segmentos.get(id);
        if (fin && (fin.estado === "ok" || fin.estado === "corto")) segmentosDiferidos.delete(id);
        activos--; procesar(); programar();
      }
    })();
  }
}

function limpiarLista() {
  document.querySelectorAll("#mpList .mp-seg,#mpList .mp-seg-toggle").forEach((x) => x.remove());
  seleccion = []; ancla = null;
}

function marcar() {
  const box = listaObservada;
  if (!box) return;
  const d = listaMedia();
  for (const s of box.querySelectorAll(".mp-seg")) {
    const on = seleccion.includes(s.dataset.seg);
    s.classList.toggle("elegida", on);
    s.setAttribute("aria-selected", on ? "true" : "false");
    // Igual que Winamp: se resalta el segmento donde está ahora la reproducción del vídeo que suena.
    let on2 = !!d.sonando && d.sonando === s.dataset.seg;
    if (!d.sonando && d.actualId && d.actualId === s.dataset.seg.slice(0, s.dataset.seg.lastIndexOf("@")) && Number.isFinite(Number(d.tiempo))) {
      const ini = Number(s.dataset.inicio), fin = s.dataset.fin === "" ? Infinity : Number(s.dataset.fin), t = Number(d.tiempo);
      on2 = t + 0.25 >= ini && t < fin;
    }
    s.classList.toggle("sonando", on2);
  }
}

function pintarSegmentos() {
  if (pintando) return;
  const box = document.getElementById("mpList");
  if (box !== listaObservada) observar(box);
  if (!box || sinAcceso.valor) return;
  pintando = true;
  try {
    const d = listaMedia(), lista = d.lista || [];
    for (const row of [...box.querySelectorAll(":scope > .it[data-i]")]) {
      const i = Number(row.getAttribute("data-i")), p = lista[i], id = idDe(p);
      if (!id) continue;
      let info = segmentos.get(id);
      const dur = Number((d.durs || [])[i]) || Number(p.duracion || p.duracionSeg) || 0;
      if (info && info.estado === "corto" && dur >= 120) { segmentos.delete(id); info = null; }
      // Los reintentos rápidos y diferidos son limitados; repintar la lista no los reinicia.
      if (!info) { encolar(id, p); info = segmentos.get(id); }
      const segs = info && info.lista || [];
      // Índice para la barra de estado del Admira Media Player (segmento que suena), esté plegado o no.
      try {
        const pub = (window.AdmiraMpIndices = window.AdmiraMpIndices || {});
        if (segs.length >= 2) pub[id] = segs.map((x, j) => ({ inicio: x.inicio, fin: x.fin, titulo: x.titulo, clave: claveSeg(id, j) }));
      } catch {}
      let b = row.querySelector(":scope > .mp-seg-toggle");
      if (segs.length < 2) { b?.remove(); continue; }
      // Solo mientras reproduce: se despliega una vez; si la persona lo plegó, no se vuelve a abrir.
      if (d.reproduciendo && d.actualId === id && !abiertos.has(id) && !plegadosManual.has(id) && !autoDesplegados.has(id)) {
        abiertos.add(id);
        autoDesplegados.add(id);
      }
      if (!b) {
        b = el("span", "", "mp-seg-toggle");
        b.setAttribute("role", "button"); b.tabIndex = 0;
        const alternar = (e) => {
          e.preventDefault(); e.stopPropagation();
          if (abiertos.has(id)) { abiertos.delete(id); recordarPlegado(id, true); }
          else { abiertos.add(id); recordarPlegado(id, false); }
          pintarSegmentos();
          row.querySelector(".mp-seg-toggle")?.focus({ preventScroll: true });
        };
        b.addEventListener("pointerdown", (e) => e.stopPropagation());
        b.addEventListener("click", alternar);
        b.addEventListener("dblclick", (e) => { e.preventDefault(); e.stopPropagation(); });
        b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); alternar(e); } });
        row.insertBefore(b, row.querySelector(".dur"));
      }
      const abierto = abiertos.has(id);
      const texto = (abierto ? "▾ " : "▸ ") + segs.length;
      if (b.textContent !== texto) b.textContent = texto;
      b.setAttribute("aria-expanded", String(abierto));
      b.setAttribute("aria-label", enSeg()
        ? (abierto ? "Collapse" : "Expand") + " the " + segs.length + " segments of " + (p.titulo || "this video")
        : (abierto ? "Plegar" : "Desplegar") + " los " + segs.length + " segmentos de " + (p.titulo || "este vídeo"));
      b.title = b.getAttribute("aria-label");
      const firma = abierto ? id + ":" + i + ":" + dur + ":" + segs.length : "";
      if ((row._mpSegFirma || "") === firma) continue;
      while (row.nextElementSibling && row.nextElementSibling.classList.contains("mp-seg")) row.nextElementSibling.remove();
      row._mpSegFirma = firma;
      if (!abierto) continue;
      const frag = document.createDocumentFragment();
      segs.forEach((s, k) => {
        const fin = s.fin != null ? s.fin : dur > s.inicio ? dur : 0;
        const sub = el("div", null, "mp-seg");
        sub.dataset.seg = claveSeg(id, k);
        sub.dataset.inicio = String(s.inicio);
        sub.dataset.fin = fin ? String(fin) : "";
        sub.setAttribute("role", "option"); sub.tabIndex = -1;
        const rango = tiempoPrevio(s.inicio) + "–" + (fin ? tiempoPrevio(fin) : "final");
        sub.append(el("span", (i + 1) + "." + (k + 1), "num"), el("span", s.titulo, "t"), el("span", rango, "rango"), el("span", fin ? tiempoPrevio(fin - s.inicio) : "--:--", "dur"));
        sub.title = s.titulo + " · " + rango + " · " + tSeg("desde ", "from ") + tiempoPrevio(s.inicio) + tSeg(" · clic para reproducir", " · click to play") + tSeg(" · Ctrl o Mayús para elegir varios · Arrastra a una pantalla de XpaceOS", " · Ctrl or Shift to select several · Drag to an XpaceOS screen");
        frag.appendChild(sub);
      });
      row.after(frag);
    }
    // Quita subfilas que hayan quedado separadas de su vídeo.
    for (const sub of [...box.querySelectorAll(":scope > .mp-seg")]) {
      let prev = sub.previousElementSibling;
      while (prev && prev.classList.contains("mp-seg")) prev = prev.previousElementSibling;
      const p = prev && lista[Number(prev.getAttribute("data-i"))];
      const id = sub.dataset.seg.slice(0, sub.dataset.seg.lastIndexOf("@"));
      if (!p || idDe(p) !== id || !abiertos.has(id)) sub.remove();
    }
    marcar();
    pintarAvisoReintentos();
  } finally { pintando = false; }
}

function idiomaEn() {
  try { return !!(window.AdmiraIdioma && window.AdmiraIdioma.lang && window.AdmiraIdioma.lang() === "en"); } catch { return false; }
}
function segmentosAgotados() {
  const ids = [];
  for (const [id, info] of segmentos) {
    if (!info || info.estado !== "error") continue;
    if (temporizadoresSegmentos.has(id)) continue;
    const n = segmentosDiferidos.get(id) || 0;
    if (n >= ESPERAS_DIFERIDAS.length || n === 0) ids.push(id);
  }
  return ids;
}
function pintarAvisoReintentos() {
  const box = document.getElementById("mpList");
  if (!box) return;
  const ids = segmentosAgotados();
  let aviso = document.getElementById("mpSegAgotado");
  if (!ids.length) { aviso?.remove(); return; }
  if (!aviso) {
    aviso = el("div", "", "mp-seg-agotado");
    aviso.id = "mpSegAgotado";
    aviso.setAttribute("role", "alert");
    aviso.style.cssText = "display:flex;gap:6px;align-items:center;padding:4px 6px;margin:2px;border:1px solid #808080;background:#ffffe1;font:11px MS Sans Serif,Tahoma,sans-serif";
    const txt = el("span", "", "mp-seg-agotado-txt");
    const btn = el("button", "", "btn");
    btn.type = "button";
    btn.id = "mpSegReintentar";
    btn.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      for (const id of segmentosAgotados()) {
        segmentosDiferidos.delete(id);
        const t = temporizadoresSegmentos.get(id);
        if (t) clearTimeout(t);
        temporizadoresSegmentos.delete(id);
        segmentos.delete(id);
      }
      pintarSegmentos();
    });
    aviso.append(txt, btn);
  }
  const en = idiomaEn();
  const txt = aviso.querySelector(".mp-seg-agotado-txt");
  const btn = aviso.querySelector("#mpSegReintentar");
  if (txt) txt.textContent = en ? "Could not load the segments after the retries." : "No se pudieron cargar los segmentos tras los reintentos.";
  if (btn) btn.textContent = en ? "Retry" : "Reintentar";
  if (aviso.parentNode !== box.parentNode) box.parentNode.insertBefore(aviso, box);
}
let programado = false;
function programar() {
  if (programado) return;
  programado = true;
  setTimeout(() => { programado = false; pintarSegmentos(); }, 0);
}
function observar(box) {
  obs?.disconnect(); obs = null;
  listaObservada = box;
  if (!box) return;
  obs = new MutationObserver((cambios) => {
    const propio = (n) => n.nodeType === 1 && (n.classList.contains("mp-seg") || n.classList.contains("mp-seg-toggle"));
    if (cambios.some((c) => [...c.addedNodes, ...c.removedNodes].some((n) => !propio(n)))) programar();
  });
  obs.observe(box, { childList: true, subtree: true });
}

let instalado = false;
let idiomaEscuchado = false;
function elegir(sub, e) {
  const key = sub.dataset.seg;
  if (e.shiftKey && ancla) {
    const all = [...document.querySelectorAll("#mpList .mp-seg")].map((x) => x.dataset.seg);
    const a = all.indexOf(ancla), b = all.indexOf(key);
    const rango = a >= 0 && b >= 0 ? all.slice(Math.min(a, b), Math.max(a, b) + 1) : [key];
    seleccion = e.ctrlKey || e.metaKey ? [...new Set([...seleccion, ...rango])] : rango;
  } else if (e.ctrlKey || e.metaKey) {
    seleccion = seleccion.includes(key) ? seleccion.filter((x) => x !== key) : [...seleccion, key];
    ancla = key;
  } else { seleccion = [key]; ancla = key; }
  document.dispatchEvent(new CustomEvent("admira-mp-segmento", { detail: { accion: "seleccionar" } }));
  marcar();
}
// Clic simple: salta a ese segmento y sigue reproduciendo el vídeo entero (como Winamp).
function saltarComoWinamp(sub) {
  const key = sub.dataset.seg, cut = key.lastIndexOf("@"), id = key.slice(0, cut), k = Number(key.slice(cut + 1));
  const segs = segmentos.get(id)?.lista || [], s = segs[k];
  if (!s) return;
  const lista = segs.map((x, j) => ({ inicio: x.inicio, fin: x.fin, titulo: x.titulo, clave: claveSeg(id, j) }));
  document.dispatchEvent(new CustomEvent("admira-mp-segmento", { detail: { accion: "saltar", id, indice: k, segmentos: lista } }));
  setTimeout(marcar, 100);
}

function reproducir(sub) {
  const key = sub.dataset.seg, cut = key.lastIndexOf("@"), id = key.slice(0, cut), k = Number(key.slice(cut + 1));
  const segs = segmentos.get(id)?.lista || [], s = segs[k];
  if (!s) return;
  const keys = seleccion.includes(key) && seleccion.length > 1 ? seleccion : [key];
  const cadena = [];
  for (const x of keys) {
    const c = x.lastIndexOf("@");
    if (x.slice(0, c) !== id) continue;
    const seg = segs[Number(x.slice(c + 1))];
    if (seg) cadena.push({ inicio: seg.inicio, fin: seg.fin, titulo: seg.titulo, clave: x });
  }
  const orden = cadena.findIndex((x) => x.clave === key);
  const reproduccion = orden > 0 ? [...cadena.slice(orden), ...cadena.slice(0, orden)] : cadena;
  document.dispatchEvent(new CustomEvent("admira-mp-segmento", { detail: { accion: "reproducir", id, segmentos: reproduccion } }));
  setTimeout(marcar, 100);
}

export function montarSegmentos(ctx) {
  if (typeof document === "undefined") return;
  contextoSeg = ctx || {};
  if (!instalado) {
    instalado = true;
    document.addEventListener("click", (e) => {
      const sub = e.target?.closest?.("#mpList .mp-seg");
      if (sub) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.detail > 1) return;
        elegir(sub, e);
        if (!(e.ctrlKey || e.metaKey || e.shiftKey)) saltarComoWinamp(sub);
        return;
      }
      if (e.target?.closest?.("#mpList .it,#mpListAll")) limpiarSeleccionSegmentos();
    }, true);
    document.addEventListener("dblclick", (e) => {
      const sub = e.target?.closest?.("#mpList .mp-seg");
      if (sub) { e.preventDefault(); e.stopImmediatePropagation(); reproducir(sub); }
    }, true);
    document.addEventListener("keydown", (e) => {
      const sub = e.target?.closest?.("#mpList .mp-seg");
      if (sub && e.key === "Enter") { e.preventDefault(); e.stopImmediatePropagation(); reproducir(sub); }
    }, true);
  }
  pintarSegmentos();
  if (!idiomaEscuchado) {
    idiomaEscuchado = true;
    window.addEventListener("admira:languagechange", () => {
      for (const row of document.querySelectorAll("#mpList .it")) {
        row._mpSegFirma = "";
        while (row.nextElementSibling && row.nextElementSibling.classList.contains("mp-seg")) row.nextElementSibling.remove();
      }
      programar();
    });
  }
  if (!intervalo) {
    intervalo = setInterval(() => {
      if (document.hidden) return;
      if (sinAcceso.valor) return;
      pintarSegmentos();
    }, 1500);
    intervalo?.unref?.();
  }
}
export function reactivarSegmentos() { sinAcceso.valor = false; }
