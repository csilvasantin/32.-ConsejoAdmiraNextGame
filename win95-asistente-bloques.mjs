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
  return lista;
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
  ].join("\n");
  document.head.append(s);
}

/** Coloca/actualiza los separadores según los bloques visibles. */
export function colocarSplitters() {
  const body = cuerpo();
  if (!body) return;
  estilo();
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
  if (!instalado) {
    instalado = true;
    alturas = leer();
    observador = new MutationObserver(() => {
      if (pendiente) return;
      pendiente = requestAnimationFrame(() => { pendiente = 0; colocarSplitters(); });
    });
    observador.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  }
  colocarSplitters();
}

export function alturasBloques() { return { ...alturas }; }
