/** Previo de solo lectura. Nunca crea un player de señalización en el Mac. */
export function fuentesStock(pieza) {
  if (!pieza || !/^\d{12,14}-[a-z0-9_-]{2,64}$/i.test(pieza.id || "")) return [];
  const original = "https://api.admira.store/stock/asset/" + pieza.id;
  const dir = "https://stock.admira.store/stock/" + pieza.id + "/";
  if (pieza.tipo === "image") return [["img", original]];
  if (pieza.tipo !== "video" && pieza.tipo !== "auto") return [];
  const lista = [["video", dir + "asset.mp4"], ["video", original], ["video", dir + "asset-h264.mp4"]];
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
  const m = p.media;
  if (!m) return;
  p.media = null;
  m.onerror = m.onloadedmetadata = m.onplaying = m.onload = m.onwaiting = null;
  if (m.tagName === "VIDEO") m.pause();
  m.removeAttribute("src");
  if (m.tagName === "VIDEO") m.load();
  m.remove();
}

function cargar(p, indice) {
  soltar(p);
  const origen = p.fuentes[indice];
  if (!origen) { fase(p, "error", "Sin previo"); return; }
  const [tipo, url] = origen;
  const m = p.media = document.createElement(tipo);
  m.setAttribute("aria-hidden", "true");
  m.draggable = false;
  m.onerror = () => { if (p.media === m) cargar(p, indice + 1); };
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
  m.src = url;
}

function crear(id) {
  const caja = document.createElement("div");
  caja.className = "xo-retransmision";
  const aviso = document.createElement("span"), etiqueta = document.createElement("span");
  aviso.className = "xo-espera";
  etiqueta.className = "xo-etiqueta";
  caja.append(aviso, etiqueta);
  return { caja, aviso, etiqueta, nombre: id === "samsung-fold" ? "Fold 8" : "iPhone Duo" };
}

export function limpiarPrevios(v) {
  for (const p of v.previos.values()) { soltar(p); p.caja.remove(); }
  v.previos.clear();
}

export function pintarPrevios(v) {
  if (!v.live || document.hidden || !v.cuerpo.isConnected || v.cuerpo.closest("#xpw")?.style.display === "none") {
    limpiarPrevios(v); return;
  }
  const vistos = new Set();
  for (const marca of v.cuerpo.querySelectorAll(".xo-el [data-monitor]")) {
    const rect = marca.closest(".xo-el"), id = marca.dataset.monitor;
    const s = v.datos?.[id], clave = rect.dataset.el;
    if (!s || !["emitiendo", "pausa"].includes(s.estado)) continue;
    vistos.add(clave);
    const p = v.previos.get(clave) || crear(id);
    v.previos.set(clave, p);
    if (p.caja.parentNode !== rect) rect.appendChild(p.caja);
    p.s = s;
    p.muestra = v.muestra;
    const pieza = s.pieza?.id || "";
    if (p.id !== pieza || (p.tipo !== s.pieza?.tipo && p.media?.tagName !== "VIDEO")) {
      p.id = pieza;
      p.tipo = s.pieza?.tipo;
      p.fuentes = fuentesStock(s.pieza);
      cargar(p, 0);
    } else ajustar(p);
  }
  for (const [clave, p] of v.previos) {
    if (!vistos.has(clave)) { soltar(p); p.caja.remove(); v.previos.delete(clave); }
  }
}
