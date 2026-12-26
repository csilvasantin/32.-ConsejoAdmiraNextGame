import { copia } from "./win95-xpaceos-lista.mjs?v=20261214-iot9";
import { canal, etiquetas, cajaTotal, huella } from "./win95-xpaceos-lib.mjs?v=20261214-iot8";
import { pintarMural, pararMural, pintarPagina } from "./win95-xpaceos-mural.mjs?v=20261218-protector2";

/** Previo de solo lectura. Nunca crea un player de señalización en el Mac. */
export function fuentesStock(pieza) {
  if (pieza && ["taza","stream-deck","admiranext01","admiranext05"].includes(pieza.tipo)) {
    const img = "/api/win95/iot?imagen=" + pieza.tipo + "&v=" + encodeURIComponent(pieza.revision);
    if (pieza.tipo.startsWith("admiranext")) return (pieza.caras||[]).map(n=>["img",img+"&lcd="+n]);
    return [["img",img]];
  }
  if (!pieza || !/^(?:\d{12,14}-[a-z0-9_-]{2,64}|auto-[a-f0-9]{20})$/i.test(pieza.id || "")) return [];
  const original = "https://api.admira.store/stock/asset/" + pieza.id;
  const dir = "https://stock.admira.store/stock/" + pieza.id + "/";
  if (pieza.tipo === "poster") return [["img",dir+"poster.jpg"],["img",dir+"thumbnail.jpg"]];
  if (pieza.tipo === "image") return [["img", original],["img",dir+"poster.jpg"]];
  if (pieza.tipo !== "video" && pieza.tipo !== "auto") return [];
  const rutas = pieza.id.startsWith("auto-") ? [original, dir+"asset.mp4"] : [dir+"asset.mp4", original];
  const lista = [...rutas,dir+"asset-h264.mp4"].map(url=>["video",url]);
  if (pieza.tipo === "auto") lista.push(["img", original]);
  return lista;
}

export function posicion(s, transcurrido, duracion) {
  const t = s.pieza?.segundos;
  if (!Number.isFinite(t) || t < 0) return null;
  let p = t + (s.estado === "pausa" ? 0 : Math.max(0, transcurrido));
  if (Number.isFinite(duracion) && duracion > 0) p %= duracion;
  return p;
}

function fase(p, nombre, mensaje = "") {
  p.caja.dataset.fase = nombre;
  p.aviso.textContent = mensaje;
  p.etiqueta.textContent = p.nombre + (nombre === "pausa" ? " · Pausa" : "");
  if (p.media) p.media.hidden = !!mensaje;
}

function ajustar(p) {
  const m = p.media;
  if (!m || m.tagName !== "VIDEO" || !m.readyState) return;
  const pausa = p.s.estado === "pausa";
  const t = posicion(p.s, (performance.now() - p.muestra) / 1000, m.duration);
  if (t !== null && !m.seeking && Math.abs(m.currentTime - t) > (pausa ? 0.12 : 0.75)) {
    try { m.currentTime = t; } catch {}
  }
  if (pausa) { m.pause(); fase(p, "pausa"); }
  else if (m.paused) {
    m.play().catch((e) => {
      if (p.media === m && e.name === "NotAllowedError") fase(p, "espera", "Pulsa LIVE para reintentar");
    });
  }
}

function soltar(p) {
  p.mosaico?.remove(); p.mosaico=null;
  const m = p.media;
  if (!m) return;
  p.media = null;
  if(p.blob){URL.revokeObjectURL(p.blob);p.blob=null;}
  m.onerror = m.onloadedmetadata = m.onplaying = m.onload = m.onwaiting = null;
  if (m.tagName === "VIDEO") m.pause();
  m.removeAttribute("src");
  if (m.tagName === "VIDEO") m.load();
  m.remove();
}

function cargar(p, indice) {
  soltar(p);
  if (p.tipo?.startsWith("admiranext") && p.fuentes.length) {
    const panel=p.mosaico=document.createElement("div");
    panel.className="xo-ventiladores";
    fase(p,"espera","Cargando…");
    p.caja.prepend(panel);
    let ok=0, fallos=0;
    for (const [,url] of p.fuentes) {
      const img=document.createElement("img");
      img.alt=""; img.draggable=false;
      img.onload=()=>{ if (p.mosaico===panel && !ok++) fase(p,"directo"); };
      img.onerror=()=>{ if (p.mosaico===panel && ++fallos===p.fuentes.length) fase(p,"error","Sin imagen"); };
      panel.append(img); img.src=url;
    }
    return;
  }
  const origen = p.fuentes[indice];
  if (!origen) { fase(p, "error", "Sin previo"); return; }
  const [tipo, url] = origen;
  const m = p.media = document.createElement(tipo);
  m.setAttribute("aria-hidden", "true");
  m.draggable = false;
  if (p.tipo==="taza") m.style.imageRendering="pixelated";
  const puedeCors = (u) => {
    const s = String(u || "");
    if (!s || /^(blob|data):/i.test(s)) return false;
    if (s.startsWith("/") && !s.startsWith("//")) return true;
    try {
      const base = typeof location !== "undefined" && location?.origin ? location.origin : "https://www.admira.live";
      const parsed = new URL(s, base);
      return parsed.origin === base || (parsed.protocol === "https:" && (parsed.hostname === "stock.admira.store" || parsed.hostname === "api.admira.store"));
    } catch { return false; }
  };
  let urlActual = url;
  let reintentadoSinCors = false;
  const asignarSrc = (u) => {
    urlActual = u;
    if (tipo === "video" && !reintentadoSinCors && puedeCors(u)) m.crossOrigin = "anonymous";
    m.src = u;
  };
  m.onerror = () => {
    if (p.media !== m) return;
    if (tipo === "video" && m.crossOrigin === "anonymous" && !reintentadoSinCors && urlActual) {
      reintentadoSinCors = true;
      m.removeAttribute("crossorigin");
      m.crossOrigin = null;
      m.src = urlActual;
      try { m.load(); } catch {}
      return;
    }
    cargar(p, indice + 1);
  };
  if (tipo === "video") {
    m.muted = m.defaultMuted = m.playsInline = m.loop = true;
    m.disablePictureInPicture = true;
    m.preload = "auto";
    m.onloadedmetadata = () => ajustar(p);
    m.onplaying = () => fase(p, "directo");
    m.onwaiting = () => { p.caja.dataset.fase = "espera"; };
  } else {
    m.alt = "";
    m.onload = () => fase(p, "directo");
  }
  fase(p, "espera", "Cargando…");
  p.caja.prepend(m);
  if(p.s.playlist==="#IoT" && indice===0) {
    copia(p.id).then(blob=>{
      if(p.media!==m){if(blob)URL.revokeObjectURL(blob);return;}
      p.blob=blob;asignarSrc(blob||url);
    });
  } else asignarSrc(url);
}

function crear(id) {
  const caja = document.createElement("div");
  caja.className = "xo-retransmision";
  const aviso = document.createElement("span"), etiqueta = document.createElement("span");
  aviso.className = "xo-espera";
  etiqueta.className = "xo-etiqueta";
  caja.append(aviso, etiqueta);
  return { caja, aviso, etiqueta, nombre: etiquetas[id] || id };
}

export function limpiarPrevios(v) {
  pararMural(v);
  for (const p of v.previos.values()) { soltar(p); p.caja.remove(); }
  v.previos.clear();
}

// Sin LIVE se conserva la imagen o el GIF publicado y se usa un póster
// para vídeos. Nunca se inicia un segundo player para la hoja.
export function piezaPrevia(pieza,live) {
  if(!live && ["video","auto"].includes(pieza?.tipo))return {...pieza,tipo:"poster"};
  return pieza;
}

export function recibir(p,s,muestra,live=true) {
  p.s=s; p.muestra=muestra;
  const pieza=piezaPrevia(s.pieza,live);
  p.pagina=pieza?.tipo==="interactivo"?pieza.id:null;
  if(!p.caja.classList.contains("xo-origen")) pintarPagina(p.caja,p.pagina);
  if (p.id!==(pieza?.id||"") || p.tipo!==pieza?.tipo) {
    p.id=pieza?.id||"";
    p.tipo=pieza?.tipo;
    if(p.pagina) { soltar(p); fase(p,"directo"); return; }
    p.fuentes=fuentesStock(pieza);
    cargar(p,0);
  } else ajustar(p);
}

export function fuenteDisponible(datos,preferida) {
  return [preferida,"samsung-fold","galaxy-z-fold5","iphone-duo-fisico","iphone-pro-max","iphone-14-pro-max-macstudio","galleon-100","apple-watch-ultra","eink-sy11-ab","taza"]
    .find(id=>id && datos?.[id]?.pieza && !["stream-deck","admiranext01","admiranext05"].includes(id) && ["emitiendo","pausa","gemelo"].includes(datos[id].estado));
}

export function salida(v,rects,plano) {
  const id=v.fuente || fuenteDisponible(v.datos);
  const s=v.datos?.[id];
  const key="fuente-"+id;
  if (v.previos.size && !v.previos.has(key)) limpiarPrevios(v);
  let p=v.previos.get(key);
  if (!s?.pieza || !["emitiendo","pausa","gemelo"].includes(s.estado)) { limpiarPrevios(v); p=null; }
  else {
    if (!p) {
      p=crear(id);
      p.caja.classList.add("xo-origen");
      v.previos.set(key,p);
    }
    if (!p.caja.isConnected) v.cuerpo.append(p.caja);
    recibir(p,s,s.muestra??v.muestra);
  }
  if (v.mural && p && v.mural.fuente===p && v.mural.salas.length===rects.length && v.mural.salas.every(f=>f.caja.isConnected)) return;
  const salas=rects.map(({host,rect,nombre,id})=>{
    const f=crear(id);
    f.etiqueta.textContent=nombre;
    f.caja.dataset.fase="mural";
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.min(2400,Math.round((host.clientWidth||300)*devicePixelRatio)));
    canvas.height=Math.max(1,Math.min(2400,Math.round((host.clientHeight||180)*devicePixelRatio)));
    if (id==="taza") {
      canvas.width=rect.w>rect.h?32:16; canvas.height=rect.w>rect.h?16:32;
      canvas.style.imageRendering="pixelated";
    }
    canvas.hidden=true; f.caja.prepend(canvas); host.append(f.caja);
    return {...f,id,canvas,rect};
  });
  pintarMural(v,p,salas,plano);
  if(v.mural) v.mural.fuente=p;
}

export function pintarPrevios(v) {
  if (document.hidden || !v.cuerpo.isConnected || v.cuerpo.closest("#xpw")?.style.display === "none") {
    limpiarPrevios(v); return;
  }
  if (v.modo) {
    const els=v.disp.elementos;
    const rects=[];
    for (const host of v.cuerpo.querySelectorAll(".xo-el[data-el]")) {
      const e=els.find(x=>x.id===host.dataset.el);
      if (e) rects.push({host,id:e.gemelo,nombre:etiquetas[e.gemelo]||e.nombre,rect:{x:e.x,y:e.y,...huella(e)}});
    }
    salida(v,rects,cajaTotal(els));
    return;
  }
  const vistos = new Set();
  for (const marca of v.cuerpo.querySelectorAll(".xo-el [data-monitor],.xo-grande [data-monitor]")) {
    const rect = marca.closest(".xo-el,.xo-grande"), id = marca.dataset.monitor;
    const s = v.datos?.[canal(id)], clave = rect.dataset.el;
    if (!s?.pieza || !["emitiendo", "pausa","gemelo","ultimo"].includes(s.estado) || (v.lupa && !rect.classList.contains("xo-grande"))) continue;
    vistos.add(clave);
    const p = v.previos.get(clave) || crear(id);
    v.previos.set(clave, p);
    if (p.caja.parentNode !== rect) rect.appendChild(p.caja);
    p.caja.dataset.senal=s.estado;
    p.caja.dataset.live=String(v.live);
    p.nombre=(id==="win95"?"Win95 · Protector":etiquetas[id]||id)+(s.estado==="gemelo"?" · GIF":s.estado==="ultimo"?" · Último":!v.live?" · Previo":"");
    p.etiqueta.textContent=p.nombre+(s.estado==="pausa"?" · Pausa":"");
    recibir(p,s,s.muestra??v.muestra,v.live);
  }
  for (const [clave, p] of v.previos) {
    if (!vistos.has(clave)) { soltar(p); p.caja.remove(); v.previos.delete(clave); }
  }
}
