/** Ventana «Ideas del Consejo (#idea)» de Win95 (Carlos t1584u, 12-dic-2026).
 *  Bandeja → Conversaciones → «Ideas del Consejo». Enseña el plan que el Consejo hace a cada pieza del Stock con #idea:
 *  estado (pendiente / en elaboración / listo), responsable, Dream · Plan · Do · Review, cómo lo abordaría cada consejero,
 *  primer paso y riesgos. Datos en /api/win95/ideas-tag. «Rehacer plan» vuelve a pasarlo; «Abrir en Nuevas Ideas» lleva a la
 *  copia del plan donde están los botones «Al consejero» y «Convertir en misión».
 */
import { ESTADOS } from "./win95-idea-tag-lib.mjs";

export const URL_API = "/api/win95/ideas-tag";
export const REFRESCO_MS = 60000;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const enlace = (u, t) => /^https:\/\//.test(String(u || "")) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(t) + "</a>" : "";

export function etiquetaEstado(e) { return ESTADOS[e] || ESTADOS.pendiente; }
export function horaMadrid(ms) {
  if (!ms) return "";
  try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ms)) + " (hora de Madrid)"; } catch (_) { return ""; }
}

/** Fila de la lista. */
export function filaHtml(p, sel) {
  const e = p.estado || "pendiente";
  return '<div class="it-row' + (sel ? " sel" : "") + '" data-plan="' + esc(p.stockId) + '" role="option">' +
    '<span class="it-est it-' + esc(e) + '">' + esc(etiquetaEstado(e)) + "</span> " + (p.deSerie ? '<span class="it-est it-serie" title="' + esc(p.motivoSerie || "") + '">de serie</span> ' : "") +
    '<b>' + esc(p.titulo || p.stockId) + "</b>" + (p.dueno ? '<br><span class="it-due">Responsable: ' + esc(p.dueno.persona) + "</span>" : "") + "</div>";
}

/** Detalle del plan (todo en palabras llanas). */
export function detalleHtml(p) {
  if (!p) return '<p class="it-vacio">Elige una idea de la lista. Cuando escribes a mano la etiqueta #idea en un contenido del Stock (o #ideaSteve, #ideaWoz…, para elegir consejero), aquí aparece el plan del Consejo. La etiqueta «idea» que el Stock pone de serie al importar no cuenta.</p>';
  if (p.estado !== "listo") return '<h3>' + esc(p.titulo || p.stockId) + '</h3><p><span class="it-est it-' + esc(p.estado) + '">' + esc(etiquetaEstado(p.estado)) + "</span> El plan se termina en la próxima pasada (al actualizar esta ventana).</p>";
  const li = (a) => a.map((x) => "<li>" + esc(x) + "</li>").join("");
  return '<h3>' + esc(p.titulo) + "</h3>" +
    (p.deSerie ? '<p class="it-serie-aviso"><span class="it-est it-serie">de serie</span> ' + esc(p.motivoSerie || "Hecho por la etiqueta «idea» que el Stock pone de serie, no por una etiqueta puesta a mano.") + "</p>" : "") +
    '<p class="it-meta"><span class="it-est it-listo">' + esc(etiquetaEstado(p.estado)) + "</span> Proyecto: <b>" + esc(p.proyecto) + "</b> · Responsable: <b>" + esc(p.dueno.persona) + "</b> (" + esc(p.dueno.cargo) + ") · Integra: " + esc(p.integra) +
    (p.creado ? " · " + esc(horaMadrid(p.creado)) : "") + "</p>" +
    '<p class="it-meta">Por qué ' + esc(p.dueno.persona) + ": " + esc(p.dueno.motivo) + ".</p>" +
    (p.resumen ? '<details><summary>De qué va la pieza</summary><p>' + esc(p.resumen) + "</p></details>" : "") +
    '<h4>Dream · qué queremos</h4><p>' + esc(p.dream) + "</p>" +
    "<h4>Plan · quién y cómo</h4><ul>" + li(p.plan) + "</ul>" +
    "<h4>Cómo lo abordaría cada consejero</h4><ul>" + p.aportes.map((a) => "<li><b>" + esc(a.persona) + "</b> (" + esc(a.especialidad) + "): " + esc(a.enfoque) + "</li>").join("") + "</ul>" +
    '<h4>Do · primer paso</h4><p class="it-paso">' + esc(p.hacer.primerPaso) + "</p>" + (p.hacer.pasos.length > 1 ? "<ul>" + li(p.hacer.pasos.slice(1)) + "</ul>" : "") +
    "<h4>Review · cómo sabremos que funciona</h4><ul>" + li(p.review) + "</ul>" +
    "<h4>Riesgos</h4><ul>" + li(p.riesgos) + "</ul>" +
    '<p class="it-meta">' + [enlace(p.enlace, "Enlace original"), enlace(p.stockUrl, "Pieza en el Stock")].filter(Boolean).join(" · ") +
    (p.etiquetas && p.etiquetas.length ? " · Etiquetas: " + esc(p.etiquetas.map((t) => "#" + t).join(" ")) : "") + "</p>" +
    '<p class="it-meta">Cómo se hizo: ' + esc(p.motor || "reglas") + ". Reparto por palabras clave: " + esc(Object.entries((p.reparto && p.reparto.puntos) || {}).map(([k, n]) => k + " " + n).join(", ") || "sin coincidencias") + ".</p>";
}

const CSS = "#ideastagw{display:none;flex-direction:column;box-sizing:border-box;font:11px 'MS Sans Serif',Tahoma,sans-serif;cursor:default}" +
  "#ideastagw .it-bar{display:flex;flex-wrap:wrap;gap:3px;padding:3px 2px;align-items:center}" +
  "#ideastagw .it-bar .btn{min-width:0;height:21px;padding:0 6px;cursor:default}" +
  "#ideastagw .it-main{flex:1;display:flex;gap:3px;min-height:0;padding:0 2px}" +
  "#ideastagw .it-pane{background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf,inset 2px 2px #000,inset -2px -2px #c0c0c0;padding:4px;overflow:auto;min-height:0}" +
  "#ideastagw .it-list{width:34%;min-width:120px}#ideastagw .it-det{flex:1;line-height:1.35}" +
  "#ideastagw .it-row{padding:3px;border-bottom:1px dotted #c0c0c0}#ideastagw .it-row.sel{background:#000080;color:#fff}" +
  "#ideastagw .it-due{color:#555}#ideastagw .it-row.sel .it-due{color:#dfe}" +
  "#ideastagw .it-est{display:inline-block;padding:0 4px;border:1px solid #808080;font-size:10px;background:#ffffe0;color:#000}" +
  "#ideastagw .it-serie{background:#e0e0e0;color:#444}#ideastagw .it-serie-aviso{background:#f0f0f0;border:1px solid #a0a0a0;padding:3px}" +
  "#ideastagw .it-listo{background:#d8f5d0}#ideastagw .it-elaborando{background:#fff0c0}#ideastagw .it-error{background:#f8d0d0}" +
  "#ideastagw h3{margin:2px 0 4px;font-size:13px}#ideastagw h4{margin:8px 0 2px;font-size:11px;color:#000080}" +
  "#ideastagw ul{margin:2px 0 2px 16px;padding:0}#ideastagw p{margin:2px 0}#ideastagw .it-meta{color:#444}" +
  "#ideastagw .it-paso{background:#ffffe0;padding:3px;border:1px solid #c0c0a0}#ideastagw .it-vacio{color:#555}" +
  "#ideastagw .it-st{padding:2px 4px;border-top:1px solid #808080;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";

export function crearIdeasTag(env) {
  const doc = env.document || document;
  const fetchImpl = env.fetch || ((...a) => fetch(...a));
  const st = { planes: [], sel: null, cargando: false };
  let w = null, timer = 0;
  const estado = (t) => { const s = w && w.querySelector(".it-st"); if (s) s.textContent = t; };
  const planSel = () => st.planes.find((p) => p.stockId === st.sel) || null;

  function pintar() {
    if (!w) return;
    const l = w.querySelector(".it-list"), d = w.querySelector(".it-det");
    l.innerHTML = st.planes.length ? st.planes.map((p) => filaHtml(p, p.stockId === st.sel)).join("") : '<p class="it-vacio">Todavía no hay ideas con #idea nuevas.</p>';
    d.innerHTML = detalleHtml(planSel());
  }
  function cargar() {
    if (st.cargando) return Promise.resolve();
    st.cargando = true; estado("Mirando el Stock por si hay ideas nuevas con #idea…");
    return fetchImpl(URL_API + "?nc=" + Date.now(), { cache: "no-store", credentials: "same-origin", headers: { accept: "application/json" } })
      .then((r) => r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })).then((j) => (r.status === 401 ? { ok: false, error: "inicia sesión en admira.live" } : j)))
      .then((j) => {
        if (!j || !j.ok) { estado("No se pudo cargar: " + ((j && j.error) || "error")); return; }
        st.planes = j.planes || [];
        if (!st.sel && st.planes[0]) st.sel = st.planes[0].stockId;
        const listos = st.planes.filter((p) => p.estado === "listo").length;
        estado((j.nuevos && j.nuevos.length ? "Nuevas ideas con plan: " + j.nuevos.length + ". " : "") + listos + " planes listos de " + st.planes.length + " ideas. " + (j.aviso || "Sin coste: el plan sale de reglas fijas."));
        pintar();
      })
      .catch((e) => estado("No se pudo cargar (" + ((e && e.message) || "error") + ")."))
      .finally(() => { st.cargando = false; });
  }
  function rehacer() {
    const p = planSel(); if (!p) { estado("Elige una idea."); return; }
    estado("Rehaciendo el plan de «" + p.titulo + "»…");
    fetchImpl(URL_API, { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ op: "elaborar", stockId: p.stockId }) })
      .then((r) => r.json().catch(() => ({ ok: false })))
      .then((j) => { if (!j || !j.ok) { estado("No se pudo rehacer: " + ((j && j.error) || "error")); return; } st.planes = j.planes || st.planes; estado("Plan rehecho."); pintar(); })
      .catch(() => estado("No se pudo rehacer."));
  }
  function onClick(e) {
    const row = e.target.closest("[data-plan]");
    if (row) { st.sel = row.getAttribute("data-plan"); pintar(); return; }
    const b = e.target.closest("[data-it]"); if (!b) return;
    const act = b.getAttribute("data-it");
    if (act === "close") { cerrar(); return; }
    if (act === "min") { try { env.minimize("ideastagw"); } catch (_) {} return; }
    if (act === "cargar") { cargar(); return; }
    if (act === "rehacer") { rehacer(); return; }
    if (act === "nuevas") { try { env.abrirNuevasIdeas && env.abrirNuevasIdeas(); estado("Abierta «Nuevas Ideas»: la idea está en la carpeta «Ideas del Stock (#idea)». Desde allí, «Al consejero» le pide su opinión."); } catch (_) {} }
  }
  function crearVentana() {
    if (!doc.getElementById("ideasTagCss")) { const s = doc.createElement("style"); s.id = "ideasTagCss"; s.textContent = CSS; doc.head.appendChild(s); }
    w = doc.createElement("div"); w.id = "ideastagw"; w.className = "win"; w.setAttribute("aria-label", "Ideas del Consejo");
    Object.assign(w.style, { left: "12px", top: "10px", width: "600px", height: "430px" });
    w.innerHTML = '<div class="tb"><span data-ico="folder"></span><span class="t">Ideas del Consejo (#idea)</span><span class="x" data-it="min">_</span><span class="x gap" data-it="close">×</span></div>' +
      '<div class="it-bar"><button class="btn" data-it="cargar" title="Mirar el Stock por si hay contenidos nuevos con #idea">Actualizar</button>' +
      '<button class="btn" data-it="rehacer" title="Volver a hacer el plan de la idea elegida">Rehacer plan</button>' +
      '<button class="btn" data-it="nuevas" title="Abrir la copia del plan en Nuevas Ideas para mandarlo a un consejero o convertirlo en misión">Abrir en Nuevas Ideas</button></div>' +
      '<div class="it-main"><div class="it-pane it-list" role="listbox"></div><div class="it-pane it-det"></div></div>' +
      '<div class="it-st">Ideas del Consejo: cada contenido del Stock con #idea recibe su plan.</div>';
    env.desk().appendChild(w);
    w.querySelectorAll("[data-ico]").forEach((el) => { if (!el.firstChild && env.icons && env.icons[el.getAttribute("data-ico")]) el.innerHTML = env.icons[el.getAttribute("data-ico")]; });
    try { env.makeDraggable(w.querySelector(".tb"), w); } catch (_) {}
    try { env.attachResize && env.attachResize(w); } catch (_) {}
    w.addEventListener("pointerdown", () => { try { env.focusWin(w); } catch (_) {} });
    w.addEventListener("click", onClick);
    return w;
  }
  function abrir() {
    if (!w) crearVentana();
    w.style.display = "flex"; w.setAttribute("data-display", "flex");
    try { env.addTask("ideastagw", "Ideas del Consejo", "folder", [w]); } catch (_) {}
    try { env.focusWin(w); } catch (_) {}
    pintar(); cargar();
    clearInterval(timer); timer = setInterval(() => { if (w && w.style.display !== "none") cargar(); }, REFRESCO_MS);
    return w;
  }
  function cerrar() { clearInterval(timer); if (w) w.style.display = "none"; try { env.removeTask("ideastagw"); } catch (_) {} }
  return { abrir, cerrar, estado: st, cargar };
}
