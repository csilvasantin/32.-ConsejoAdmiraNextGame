/**
 * Ventana de los asistentes (#asistf) · bloques redimensionables (24-12-2026, Carlos:
 * «los bloques de la ventana de los asistentes tienen que poder ser resizables»).
 *
 * Separadores horizontales estilo Win95 (cursor ns-resize, relieve biselado y grip de puntitos) entre:
 *   bocadillo (#asistGlobo) · panel del asistente (#asistMusicologo / #asistTaller) · escenario (#asistCara) ·
 *   zona inferior (Demo/Estilo, Interactuar/Música y vídeo de YouTube #musVideoBox).
 * Arrastrar con ratón/táctil (pointer events) cambia la altura del bloque de encima; doble clic vuelve al tamaño por defecto.
 * Las alturas se recuerdan en localStorage. Nunca se oculta el cursor.
 */
const CLAVE = "admiranext.asistf.bloques.v1";
const MIN = { globo: 36, panel: 64, cara: 44, inferior: 48 };
const ALTO_SPLIT = 6;

let instalado = false;
let alturas = {};
let observador = null;
let pendiente = 0;

function leer() {
  try { const d = JSON.parse(localStorage.getItem(CLAVE) || "{}"); return d && typeof d === "object" ? d : {}; } catch { return {}; }
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(alturas)); } catch { /* sin almacenamiento */ }
}

function cuerpo() {
  const w = document.querySelector("#asistf");
  return w ? w.querySelector(":scope > .body") : null;
}

function visible(el) {
  return !!el && !el.hidden && getComputedStyle(el).display !== "none";
}

/** Bloques en orden vertical. */
function bloques(body) {
  const hijos = Array.from(body.children);
  const globo = hijos.find((e) => e.id === "asistGlobo");
  const panel = hijos.find((e) => (e.id === "asistMusicologo" || e.id === "asistTaller") && visible(e));
  const cara = hijos.find((e) => e.id === "asistCara");
  const lista = [];
  if (globo) lista.push({ tipo: "globo", el: globo });
  if (panel) lista.push({ tipo: "panel", el: panel });
  if (cara) lista.push({ tipo: "cara", el: cara });
  // Subventanas cerradas con su cruz (24-12-2026): no cuentan para separadores ni alturas.
  return lista.filter((b) => !cerrado(b.tipo));
}

// ---- Subventanas cerrables con la cruz típica de Win95 (24-12-2026, Carlos:
// «las 4 subventanas del asistente se tienen que poder no solo resizar sino también cerrar con la tipica cruz») ----
const SUBVENTANAS = [
  { tipo: "globo", nombre: "Globo", en: "Bubble" },
  { tipo: "panel", nombre: "Musicólogo", en: "Panel" },
  { tipo: "cara", nombre: "Nube", en: "Cloud" },
  { tipo: "inferior", nombre: "Demos/Vídeo", en: "Demos/Video" },
];
const IDS_INFERIOR = ["asistDemos", "asistIot", "musVideoBox"];
let cerrados = new Set();
// Pantalla completa de una zona (24-12-2026, Carlos: «que cada zona se pueda poner a pantalla completa igual que cerrar»).
let zonaFull = null;
let ventanaMaximizadaPorZona = false;
let estiloVentanaPrevio = null;

function cerrado(tipo) { return cerrados.has(tipo); }

function enIngles() {
  try { return /^en/i.test(new URL(location.href).searchParams.get("lang") || localStorage.getItem("admira-idioma") || document.documentElement.lang || "es"); } catch { return false; }
}

function elementosDe(body, tipo) {
  const hijos = Array.from(body.children);
  if (tipo === "globo") return hijos.filter((e) => e.id === "asistGlobo");
  if (tipo === "panel") return hijos.filter((e) => e.id === "asistMusicologo" || e.id === "asistTaller");
  if (tipo === "cara") return hijos.filter((e) => e.id === "asistCara");
  if (tipo === "inferior") return hijos.filter((e) => IDS_INFERIOR.includes(e.id));
  return [];
}

function existe(body, tipo) {
  if (tipo === "inferior") return elementosDe(body, tipo).length > 0;
  const els = elementosDe(body, tipo);
  if (tipo === "panel") return els.some((e) => !e.hidden);
  return els.length > 0;
}

function nombreDe(body, tipo) {
  const en = enIngles();
  if (tipo === "panel") {
    const t = elementosDe(body, "panel").find((e) => !e.hidden);
    if (t && t.id === "asistTaller") return en ? "Workshop" : "Taller";
    if (t) return en ? "Musicologist" : "Musicólogo";
    return en ? "Panel" : "Panel";
  }
  const s = SUBVENTANAS.find((x) => x.tipo === tipo);
  return en ? s.en : s.nombre;
}

function guardarCerrados() {
  alturas.cerrados = Array.from(cerrados);
  guardar();
}

export function cerrarSubventana(tipo) {
  if (!SUBVENTANAS.some((x) => x.tipo === tipo)) return;
  if (zonaFull) salirZonaPantallaCompleta();
  cerrados.add(tipo);
  guardarCerrados();
  colocarSplitters();
}

export function abrirSubventana(tipo) {
  if (tipo === "todas") cerrados.clear();
  else cerrados.delete(tipo);
  guardarCerrados();
  colocarSplitters();
}

export function subventanasCerradas() { return Array.from(cerrados); }

function crearCruz(tipo) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "asist-cerrar-sub x";
  b.dataset.sub = tipo;
  b.textContent = "×";
  const poner = () => {
    const body = cuerpo();
    const n = body ? nombreDe(body, tipo) : tipo;
    const t = enIngles() ? "Close " + n : "Cerrar " + n;
    b.title = t;
    b.setAttribute("aria-label", t);
  };
  poner();
  for (const ev of ["pointerdown", "mousedown", "dblclick"]) b.addEventListener(ev, (e) => e.stopPropagation());
  b.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    cerrarSubventana(tipo);
  });
  return b;
}


// ---- Pantalla completa por zona (24-12-2026, Carlos 12:26: «que cada zona se pueda poner a pantalla completa igual que cerrar») ----
function ventana() { return document.querySelector("#asistf"); }

function ponerEtiquetaMax(b, tipo) {
  const body = cuerpo();
  const n = body ? nombreDe(body, tipo) : tipo;
  const activa = zonaFull === tipo;
  const t = activa ? (enIngles() ? "Restore " : "Restaurar ") + n : (enIngles() ? "Full screen " : "Pantalla completa ") + n;
  b.title = t;
  b.setAttribute("aria-label", t);
  b.setAttribute("aria-pressed", activa ? "true" : "false");
  const g = activa ? "❐" : "□";
  if (b.textContent !== g) b.textContent = g;
}

function crearMax(tipo) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "asist-max-sub x";
  b.dataset.sub = tipo;
  ponerEtiquetaMax(b, tipo);
  for (const ev of ["pointerdown", "mousedown", "dblclick"]) b.addEventListener(ev, (e) => e.stopPropagation());
  b.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (zonaFull === tipo) salirZonaPantallaCompleta();
    else pantallaCompletaZona(tipo);
  });
  return b;
}

function maximizarVentana(w) {
  if (typeof window.winMaximize === "function") { window.winMaximize(w); return w.classList.contains("max"); }
  const b = w.querySelector(':scope > .tb [data-max="asistf"]');
  if (b) { b.click(); return w.classList.contains("max"); }
  return false;
}
function restaurarVentana(w) {
  if (typeof window.winRestore === "function") { window.winRestore(w); return; }
  const b = w.querySelector(':scope > .tb [data-max="asistf"]');
  if (b && w.classList.contains("max")) b.click();
}

export function pantallaCompletaZona(tipo) {
  const body = cuerpo();
  const w = ventana();
  if (!body || !w || !SUBVENTANAS.some((x) => x.tipo === tipo) || !existe(body, tipo)) return;
  if (zonaFull === tipo) return;
  if (zonaFull) { zonaFull = tipo; if (cerrados.has(tipo)) { cerrados.delete(tipo); guardarCerrados(); } colocarSplitters(); return; }
  zonaFull = tipo;
  // Si la zona estaba cerrada, se abre para verla.
  if (cerrados.has(tipo)) { cerrados.delete(tipo); guardarCerrados(); }
  // Verdadera pantalla completa: si la ventana no estaba maximizada, se maximiza y se recuerda para restaurarla luego.
  ventanaMaximizadaPorZona = false;
  estiloVentanaPrevio = w.getAttribute("style");
  if (!w.classList.contains("max") && !w.classList.contains("teatro")) ventanaMaximizadaPorZona = maximizarVentana(w);
  colocarSplitters();
}

export function salirZonaPantallaCompleta() {
  if (!zonaFull) return;
  zonaFull = null;
  const w = ventana();
  if (w && ventanaMaximizadaPorZona && w.classList.contains("max")) {
    restaurarVentana(w);
    // Exactamente el tamaño y la posición anteriores (el restaurado de Win95 reajusta la posición al escritorio).
    if (estiloVentanaPrevio != null) w.setAttribute("style", estiloVentanaPrevio);
  }
  ventanaMaximizadaPorZona = false;
  estiloVentanaPrevio = null;
  colocarSplitters();
}

export function zonaPantallaCompleta() { return zonaFull; }

function aplicarPantallaCompleta(body) {
  const w = ventana();
  // Si la zona a pantalla completa deja de existir, se sale.
  if (zonaFull && !existe(body, zonaFull)) { zonaFull = null; if (w && ventanaMaximizadaPorZona && w.classList.contains("max")) restaurarVentana(w); ventanaMaximizadaPorZona = false; }
  for (const s of SUBVENTANAS) {
    for (const el of elementosDe(body, s.tipo)) {
      const oculta = !!zonaFull && zonaFull !== s.tipo;
      el.classList.toggle("asist-zona-oculta", oculta);
      el.classList.toggle("asist-zona-full", !!zonaFull && zonaFull === s.tipo);
    }
  }
  if (zonaFull) body.dataset.zonaFull = zonaFull; else delete body.dataset.zonaFull;
  if (w) w.classList.toggle("asist-zona-pantalla", !!zonaFull);
  for (const b of body.querySelectorAll(".asist-max-sub")) ponerEtiquetaMax(b, b.dataset.sub);
}

function alPulsarEscape(e) {
  if (!zonaFull || (e.key !== "Escape" && e.key !== "Esc")) return;
  const w = ventana();
  if (w && w.classList.contains("teatro")) return;
  e.preventDefault();
  e.stopPropagation();
  salirZonaPantallaCompleta();
}

function barraRestaurar(body) {
  let barra = body.querySelector(":scope > .asist-restaurar");
  if (!barra) {
    barra = document.createElement("div");
    barra.className = "asist-restaurar";
    barra.setAttribute("role", "toolbar");
    barra.setAttribute("aria-label", "Subventanas cerradas del asistente");
    body.prepend(barra);
  } else if (body.firstElementChild !== barra) {
    body.prepend(barra);
  }
  return barra;
}

function aplicarCierres(body) {
  // Solo cuentan las subventanas que existen ahora (p. ej. el panel solo existe con El Musicólogo o un taller).
  const existentes = SUBVENTANAS.filter((s) => existe(body, s.tipo)).map((s) => s.tipo);
  for (const s of SUBVENTANAS) {
    for (const el of elementosDe(body, s.tipo)) {
      const c = cerrados.has(s.tipo);
      if (c && !el.classList.contains("asist-sub-cerrada")) el.classList.add("asist-sub-cerrada");
      if (!c && el.classList.contains("asist-sub-cerrada")) el.classList.remove("asist-sub-cerrada");
      if (getComputedStyle(el).position === "static" && !el.dataset.posRelSub) { el.style.position = "relative"; el.dataset.posRelSub = "1"; }
      let cruz = el.querySelector(".asist-cerrar-sub");
      const anfitrion = s.tipo !== "inferior" || el.id === "asistDemos" || (!body.querySelector(":scope > #asistDemos") && el === elementosDe(body, "inferior")[0]);
      if (!anfitrion) { if (cruz) cruz.remove(); continue; }
      if (s.tipo === "panel") {
        // La cruz vive en la cabecera del panel, a la derecha de la insignia de estado.
        const hd = el.querySelector(":scope > .mus-hd, :scope > [class$='-hd'], :scope > header") || el.firstElementChild;
        if (!cruz && hd && hd !== el) { cruz = crearCruz(s.tipo); hd.append(cruz); }
        else if (!cruz) { cruz = crearCruz(s.tipo); el.append(cruz); }
        if (cruz && hd && cruz.parentElement !== hd && hd !== el) hd.append(cruz);
      } else if (!cruz) { cruz = crearCruz(s.tipo); el.append(cruz); }
      // Pantalla completa: botón □ / ❐ justo a la izquierda de la cruz ×.
      let mx = el.querySelector(".asist-max-sub");
      if (!mx && cruz) { mx = crearMax(s.tipo); cruz.before(mx); }
      if (mx && cruz && (mx.nextElementSibling !== cruz || mx.parentElement !== cruz.parentElement)) cruz.before(mx);
    }
  }
  const cerradasVisibles = existentes.filter((t) => cerrados.has(t));
  const barra = body.querySelector(":scope > .asist-restaurar");
  if (!cerradasVisibles.length) {
    if (barra) barra.remove();
  } else {
    const b = barraRestaurar(body);
    const en = enIngles();
    const firma = cerradasVisibles.join("|") + "|" + existentes.map((t) => nombreDe(body, t)).join("|") + (en ? "|en" : "|es");
    if (b.dataset.firma !== firma) {
      b.dataset.firma = firma;
      b.replaceChildren();
      const rot = document.createElement("span");
      rot.className = "asist-restaurar-t";
      rot.textContent = en ? "Closed:" : "Cerradas:";
      b.append(rot);
      for (const t of cerradasVisibles) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn asist-reabrir";
        btn.dataset.sub = t;
        btn.textContent = "+ " + nombreDe(body, t);
        btn.title = (en ? "Reopen " : "Volver a abrir ") + nombreDe(body, t);
        btn.addEventListener("click", (e) => { e.stopPropagation(); abrirSubventana(t); });
        b.append(btn);
      }
      if (cerradasVisibles.length > 1) {
        const todas = document.createElement("button");
        todas.type = "button";
        todas.className = "btn asist-reabrir-todas";
        todas.textContent = en ? "Restore all" : "Restaurar todas";
        todas.title = en ? "Reopen all closed subwindows" : "Volver a abrir todas las subventanas cerradas";
        todas.addEventListener("click", (e) => { e.stopPropagation(); abrirSubventana("todas"); });
        b.append(todas);
      }
    }
  }
  // Reparto del espacio vertical: el último bloque grande abierto crece.
  const abiertas = existentes.filter((t) => !cerrados.has(t));
  let crece = "";
  if (cerradasVisibles.length) {
    const video = body.querySelector(":scope > #musVideoBox");
    if (abiertas.includes("inferior") && video && !video.hidden) crece = "inferior";
    else if (abiertas.includes("cara")) crece = "cara";
    else if (abiertas.includes("panel")) crece = "panel";
    else if (abiertas.includes("globo")) crece = "globo";
    else if (abiertas.includes("inferior")) crece = "inferior";
  }
  if (crece) body.dataset.crece = crece; else delete body.dataset.crece;
  aplicarPantallaCompleta(body);
}

function aplicar(b) {
  const h = Number(alturas[b.tipo]);
  if (h > 0) {
    b.el.style.height = Math.max(MIN[b.tipo], Math.round(h)) + "px";
    b.el.style.flex = "none";
    b.el.dataset.altoFijo = "1";
  } else if (b.el.dataset.altoFijo) {
    b.el.style.height = "";
    b.el.style.flex = "";
    delete b.el.dataset.altoFijo;
  }
}

function crearSplitter(tipoArriba) {
  const s = document.createElement("div");
  s.className = "asist-split";
  s.dataset.arriba = tipoArriba;
  s.setAttribute("role", "separator");
  s.setAttribute("aria-orientation", "horizontal");
  s.title = "Arrastra para cambiar la altura · doble clic: tamaño por defecto";
  s.innerHTML = "<i></i>";
  let arr = null;
  s.addEventListener("pointerdown", (e) => {
    if (e.button && e.button !== 0) return;
    const body = cuerpo();
    const b = bloques(body).find((x) => x.tipo === tipoArriba);
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    arr = { y: e.clientY, h: b.el.offsetHeight, b, id: e.pointerId };
    try { s.setPointerCapture(e.pointerId); } catch { /* noop */ }
    s.classList.add("activo");
  });
  s.addEventListener("pointermove", (e) => {
    if (!arr || arr.id !== e.pointerId) return;
    const body = cuerpo();
    const escala = s.offsetHeight ? s.getBoundingClientRect().height / s.offsetHeight : 1;
    const dy = (e.clientY - arr.y) / (escala > 0 ? escala : 1);
    let h = arr.h + dy;
    // No dejar sin sitio a los bloques de debajo.
    const total = body.offsetHeight;
    const otros = bloques(body).filter((x) => x !== arr.b).reduce((a, x) => a + Math.min(x.el.offsetHeight, MIN[x.tipo] + 10), 0);
    const max = Math.max(MIN[arr.b.tipo], total - otros - MIN.inferior - 3 * ALTO_SPLIT);
    h = Math.max(MIN[arr.b.tipo], Math.min(max, h));
    alturas[arr.b.tipo] = Math.round(h);
    aplicar(arr.b);
  });
  const fin = (e) => {
    if (!arr) return;
    arr = null;
    s.classList.remove("activo");
    try { s.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    guardar();
  };
  s.addEventListener("pointerup", fin);
  s.addEventListener("pointercancel", fin);
  s.addEventListener("dblclick", (e) => {
    e.preventDefault();
    delete alturas[tipoArriba];
    guardar();
    const body = cuerpo();
    const b = bloques(body).find((x) => x.tipo === tipoArriba);
    if (b) aplicar(b);
  });
  return s;
}

function estilo() {
  if (document.querySelector("#asistBloquesEstilo")) return;
  const s = document.createElement("style");
  s.id = "asistBloquesEstilo";
  s.textContent = [
    "#asistf .asist-split{flex:none;height:6px;margin:1px 0;cursor:ns-resize;touch-action:none;position:relative;display:flex;align-items:center;justify-content:center;background:#c0c0c0;box-shadow:inset 0 1px #fff,inset 0 -1px #808080}",
    "#asistf .asist-split i{display:block;width:36px;height:2px;background:radial-gradient(circle,#404040 0.9px,transparent 1.1px) 0 0/4px 2px repeat-x}",
    "#asistf .asist-split:hover,#asistf .asist-split.activo{background:#b4b4b4}",
    "#asistf .asist-split.activo{box-shadow:inset 0 1px #808080,inset 0 -1px #fff}",
    "#asistf .body > #asistMusicologo[data-alto-fijo],#asistf .body > #asistTaller[data-alto-fijo]{overflow-y:auto;min-height:0}",
    "#asistf .body > #asistGlobo[data-alto-fijo]{min-height:0}",
    "#asistf .body > #asistCara{min-height:44px}",
    "#asistf .body > #asistCara[data-alto-fijo]{flex:none}",
    /* Si hay alturas fijadas, el escenario o el vídeo aprovechan lo que sobre. */
    "#asistf .body:has(> [data-alto-fijo]):not(:has(> #musVideoBox:not([hidden]))) > #asistCara:not([data-alto-fijo]){flex:1 1 auto;height:auto}",
    "#asistf .body > #musVideoBox:not([hidden]){flex:1 1 auto;min-height:48px}",
    "#asistf.teatro .asist-split{display:none}",
    /* Cruces de cierre de cada subventana y barra para reabrirlas (24-12-2026). */
    "#asistf .asist-sub-cerrada{display:none !important}",
    "#asistf .asist-cerrar-sub{position:absolute;right:3px;top:3px;z-index:6;width:16px;height:14px;margin:0;padding:0;border:0;background:#c0c0c0;color:#000;font:bold 11px/13px Arial,sans-serif;text-align:center;cursor:pointer;box-shadow:inset -1px -1px #000,inset 1px 1px #fff,inset -2px -2px #808080,inset 2px 2px #dfdfdf}",
    "#asistf .asist-cerrar-sub:active{box-shadow:inset -1px -1px #fff,inset 1px 1px #000,inset -2px -2px #dfdfdf,inset 2px 2px #808080}",
    "#asistf .asist-cerrar-sub:focus-visible{outline:1px dotted #000;outline-offset:-4px}",
    /* El globo ya tiene el altavoz arriba a la derecha: la cruz va justo a su izquierda. */
    "#asistf #asistGlobo > .asist-cerrar-sub{right:26px}",
    "#asistf #asistGlobo{padding-right:48px}",
    "#asistf.max #asistGlobo{padding-right:64px}",
    "#asistf.max #asistGlobo > .asist-cerrar-sub{right:34px;width:22px;height:20px;font-size:14px;line-height:18px}",
    /* Panel del asistente: la cruz en su cabecera, a la derecha de la insignia de estado. */
    "#asistf #asistMusicologo .asist-cerrar-sub,#asistf #asistTaller .asist-cerrar-sub{position:static;flex:none;margin-left:2px}",
    "#asistf #asistMusicologo > .mus-hd,#asistf #asistTaller > header{display:flex;align-items:center}",
    /* Demos/Vídeo: cruz al final de la fila de Demos, sin tapar selectores ni botones. */
    "#asistf #asistDemos > .asist-cerrar-sub{position:static;flex:none;margin-left:auto}",
    "#asistf .asist-restaurar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:0 0 4px;padding:2px 4px;background:#c0c0c0;box-shadow:inset -1px -1px #808080,inset 1px 1px #fff;font:10px Tahoma,sans-serif;color:#000}",
    "#asistf .asist-restaurar-t{color:#404040;margin-right:2px}",
    "#asistf .asist-restaurar .btn{font:10px Tahoma,sans-serif;padding:1px 6px;cursor:pointer}",
    "#asistf.teatro .asist-restaurar,#asistf.teatro .asist-cerrar-sub{display:none}",
    /* Pantalla completa por zona: botón □ / ❐ biselado junto a la cruz (24-12-2026). */
    "#asistf .asist-max-sub{position:absolute;right:21px;top:3px;z-index:6;width:16px;height:14px;margin:0;padding:0;border:0;background:#c0c0c0;color:#000;font:bold 9px/12px Arial,sans-serif;text-align:center;cursor:pointer;box-shadow:inset -1px -1px #000,inset 1px 1px #fff,inset -2px -2px #808080,inset 2px 2px #dfdfdf}",
    "#asistf .asist-max-sub:active{box-shadow:inset -1px -1px #fff,inset 1px 1px #000,inset -2px -2px #dfdfdf,inset 2px 2px #808080}",
    "#asistf .asist-max-sub:focus-visible{outline:1px dotted #000;outline-offset:-4px}",
    "#asistf #asistGlobo > .asist-max-sub{right:44px}",
    "#asistf #asistGlobo{padding-right:66px}",
    "#asistf.max #asistGlobo{padding-right:88px}",
    "#asistf.max #asistGlobo > .asist-max-sub{right:58px;width:22px;height:20px;font-size:12px;line-height:18px}",
    "#asistf #asistMusicologo .asist-max-sub,#asistf #asistTaller .asist-max-sub{position:static;flex:none;margin-left:2px}",
    "#asistf #asistDemos > .asist-max-sub{position:static;flex:none;margin-left:auto}",
    "#asistf #asistDemos > .asist-max-sub + .asist-cerrar-sub{margin-left:2px}",
    "#asistf.teatro .asist-max-sub{display:none}",
    "#asistf .asist-zona-oculta{display:none !important}",
    "#asistf .body[data-zona-full] > .asist-split,#asistf .body[data-zona-full] > .asist-restaurar{display:none !important}",
    "#asistf .body[data-zona-full] > .asist-zona-full{flex:1 1 auto !important;height:auto !important;max-height:none !important;min-height:0 !important}",
    "#asistf .body[data-zona-full=globo] > #asistGlobo{overflow:auto}",
    "#asistf .body[data-zona-full=panel] > #asistMusicologo,#asistf .body[data-zona-full=panel] > #asistTaller{overflow-y:auto}",
    "#asistf .body[data-zona-full=inferior] > #asistDemos,#asistf .body[data-zona-full=inferior] > #asistIot{flex:none !important;height:auto !important}",
    "#asistf .body[data-zona-full=inferior]:has(> #musVideoBox:not([hidden])) > #musVideoBox{flex:1 1 auto !important;height:auto !important;min-height:48px}",
    /* Con alguna subventana cerrada, las que quedan aprovechan el alto libre. */
    "#asistf .body[data-crece=cara] > #asistCara{flex:1 1 auto !important;height:auto !important;min-height:44px}",
    "#asistf .body[data-crece=panel] > #asistMusicologo,#asistf .body[data-crece=panel] > #asistTaller{flex:1 1 auto !important;height:auto !important;min-height:64px}",
    "#asistf .body[data-crece=globo] > #asistGlobo{flex:1 1 auto !important;height:auto !important}",
    "#asistf .body[data-crece=inferior] > #musVideoBox:not([hidden]){flex:1 1 auto !important;min-height:48px}",
    "#asistf .body[data-crece=inferior]:not(:has(> #musVideoBox:not([hidden]))) > #asistDemos{margin-bottom:auto}",
  ].join("\n");
  document.head.append(s);
}

/** Coloca/actualiza los separadores según los bloques visibles. */
export function colocarSplitters() {
  const body = cuerpo();
  if (!body) return;
  estilo();
  aplicarCierres(body);
  const lista = bloques(body);
  const deseados = lista.map((b) => b.tipo);
  const actuales = Array.from(body.querySelectorAll(":scope > .asist-split"));
  const firma = deseados.join("|");
  if (body.dataset.splitFirma !== firma || actuales.length !== deseados.length) {
    actuales.forEach((s) => s.remove());
    for (const b of lista) b.el.after(crearSplitter(b.tipo));
    body.dataset.splitFirma = firma;
  } else {
    // Reordenar si algún panel se ha vuelto a insertar.
    lista.forEach((b, i) => { if (b.el.nextElementSibling !== actuales[i]) b.el.after(actuales[i]); });
  }
  for (const b of lista) aplicar(b);
}

export function instalarBloquesAsistente() {
  const body = cuerpo();
  if (!body) return;
  window.Win95AsistenteBloques = { abrirSubventana, cerrarSubventana, subventanasCerradas, instalarBloquesAsistente };
  if (!instalado) {
    instalado = true;
    alturas = leer();
    cerrados = new Set(Array.isArray(alturas.cerrados) ? alturas.cerrados.filter((t) => SUBVENTANAS.some((s) => s.tipo === t)) : []);
    observador = new MutationObserver(() => {
      if (pendiente) return;
      pendiente = requestAnimationFrame(() => { pendiente = 0; colocarSplitters(); });
    });
    observador.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("keydown", alPulsarEscape, true);
  }
  colocarSplitters();
}

export function alturasBloques() { return { ...alturas }; }
