import { botonesHowto, botonHowto, detalleIdeaIA } from "./win95-idea-howto-ui.mjs";
/** Ventana «Ideas del Consejo (#idea)» de Win95 (Carlos t1584u, 12-dic-2026).
 *  Bandeja → Conversaciones → «Ideas del Consejo». Enseña el plan que el Consejo hace a cada pieza del Stock con #idea:
 *  estado (pendiente / en elaboración / listo), responsable, Dream · Plan · Do · Review, cómo lo abordaría cada consejero,
 *  primer paso y riesgos. Datos en /api/win95/ideas-tag. «Rehacer plan» vuelve a pasarlo; «Abrir en Nuevas Ideas» lleva a la
 *  copia del plan donde están los botones «Al consejero» y «Convertir en misión».
 */
import { ESTADOS } from "./win95-idea-tag-lib.mjs";
import { tarjetas, tieneAdjuntos, textoEncargoAdjuntos, NOTA_IA } from "./win95-idea-adjuntos-lib.mjs";
import { opcionesAgentes, opcionesEquipos, opcionesEntrega, cuerpoMisionIdea, textoTrasMision, AGENTE_DEFECTO, EQUIPO_DEFECTO, ENTREGA_DEFECTO, etiquetaDestinoIdea } from "./win95-ideas-ui.mjs";
import { agenteEnvio, equipoElegible } from "./win95-envio-lib.mjs";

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
    (tieneAdjuntos(p) ? '<span class="it-clip" data-adj="' + esc(p.stockId) + '" role="button" title="Abrir los 3 ficheros adjuntos de esta idea: lo que ha mirado y lo que ha creado el consejero">📎</span> ' : "") +
    '<b>' + esc(p.titulo || p.stockId) + "</b>" + (p.tipo === 'ideaIA' ? '<br>Stock #'+esc(p.numero)+' · '+botonHowto(p.stockId) : '') + (p.dueno ? '<br><span class="it-due">Responsable: ' + esc(p.dueno.persona) + "</span>" : "") + "</div>";
}

/** Detalle del plan (todo en palabras llanas). */
export function detalleHtml(p) {
  if (!p) return '<p class="it-vacio">Elige una idea de la lista. Cuando escribes a mano la etiqueta #idea en un contenido del Stock (o #ideaSteve, #ideaWoz…, para elegir consejero), aquí aparece el plan del Consejo. La etiqueta «idea» que el Stock pone de serie al importar no cuenta.</p>';
  if (p.tipo === "ideaIA" && p.acciones) return detalleIdeaIA(p);
  if (p.estado !== "listo") return '<h3>' + esc(p.titulo || p.stockId) + '</h3><p><span class="it-est it-' + esc(p.estado) + '">' + esc(etiquetaEstado(p.estado)) + "</span> El plan se termina en la próxima pasada (al actualizar esta ventana).</p>";
  const li = (a) => a.map((x) => "<li>" + esc(x) + "</li>").join("");
  return '<h3>' + esc(p.titulo) + "</h3>" + (p.tipo === 'ideaIA' ? '<p>'+botonesHowto(p.stockId)+'</p>' : '') +
    (p.deSerie ? '<p class="it-serie-aviso"><span class="it-est it-serie">de serie</span> ' + esc(p.motivoSerie || "Hecho por la etiqueta «idea» que el Stock pone de serie, no por una etiqueta puesta a mano.") + "</p>" : "") +
    '<p class="it-meta"><span class="it-est it-listo">' + esc(etiquetaEstado(p.estado)) + "</span> Proyecto: <b>" + esc(p.proyecto) + "</b> · Responsable: <b>" + esc(p.dueno.persona) + "</b> (" + esc(p.dueno.cargo) + ") · Integra: " + esc(p.integra) +
    (p.creado ? " · " + esc(horaMadrid(p.creado)) : "") + "</p>" +
    (tieneAdjuntos(p) ? '<p><button class="btn it-clipbtn" data-it="adjuntos" title="Ver los 3 ficheros adjuntos y encargar la idea a los DeepAgents">📎 Ver los 3 ficheros adjuntos</button></p>' : "") +
    '<p class="it-meta">Por qué ' + esc(p.dueno.persona) + ": " + esc(p.dueno.motivo) + ".</p>" +
    (p.resumen ? '<details><summary>De qué va la pieza</summary><p>' + esc(p.resumen) + "</p></details>" : "") +
    '<h4>Dream · qué queremos</h4><p>' + esc(p.dream) + "</p>" +
    "<h4>Plan · quién y cómo</h4><ul>" + li(p.plan) + "</ul>" +
    "<h4>Cómo lo abordaría cada consejero</h4><ul>" + p.aportes.map((a) => "<li><b>" + esc(a.persona) + "</b> (" + esc(a.especialidad) + "): " + esc(a.enfoque) + "</li>").join("") + "</ul>" +
    '<h4>Do · primer paso</h4><p class="it-paso">' + esc(p.hacer.primerPaso) + "</p>" + (p.hacer.pasos.length > 1 ? "<ul>" + li(p.hacer.pasos.slice(1)) + "</ul>" : "") +
    "<h4>Review · cómo sabremos que funciona</h4><ul>" + li(p.review) + "</ul>" +
    "<h4>Riesgos</h4><ul>" + li(p.riesgos) + "</ul>" +
    '<p class="it-meta">' + [enlace(p.enlace, "Enlace original"), enlace(p.stockUrl, "Pieza en el Stock")].filter(Boolean).join(" · ") +
    (p.etiquetas && p.etiquetas.length ? " · Etiquetas: " + esc(p.etiquetas.map((t) => /^#?(ideaia|ideasai)$/i.test(t) ? "#ideaIA" : "#" + t.replace(/^#/,"")).join(" ")) : "") + "</p>" +
    '<p class="it-meta">Cómo se hizo: ' + esc(p.motor || "reglas") + ". Reparto por palabras clave: " + esc(Object.entries((p.reparto && p.reparto.puntos) || {}).map(([k, n]) => k + " " + n).join(", ") || "sin coincidencias") + ".</p>";
}

export const URL_LAMINA = (stockId, n, descargar) => URL_API + "?adjunto=" + encodeURIComponent(stockId) + "&n=" + n + (descargar ? "&descargar=1" : "");
const TIPOS = { video: "vídeo", image: "imagen" };

/** Vista «📎 Adjuntos»: 3 tarjetas = 3 ficheros. Cada una junta la lámina que ha creado el consejero y la pieza del Stock que ha mirado. */
export function adjuntosHtml(p, dest = {}) {
  if (!tieneAdjuntos(p)) return '<p class="it-vacio">Esta idea todavía no tiene adjuntos. Se preparan en la siguiente pasada (al actualizar esta ventana).</p>';
  const a = p.adjuntos, persona = (a.consejero && a.consejero.persona) || (p.dueno && p.dueno.persona) || "el consejero";
  const cards = tarjetas(p).map((t) => {
    const ver = URL_LAMINA(p.stockId, t.n, false), bajar = URL_LAMINA(p.stockId, t.n, true);
    const m = t.miro;
    const miro = m ? '<div class="it-miro"><b>Lo que miró</b> · ' + esc(TIPOS[m.tipo] || "pieza") + " del Stock:<br>" +
      (m.thumb && /^https:\/\//.test(m.thumb) ? '<img class="it-mini" src="' + esc(m.thumb) + '" alt="" loading="lazy"> ' : "") + "<b>" + esc(m.titulo) + "</b>" +
      '<br><span class="it-meta">' + esc(m.motivo || "") + "</span>" + (m.url ? '<br>' + enlace(m.url, "Abrir en el Stock") : "") + "</div>"
      : '<div class="it-miro it-sinref"><b>Lo que miró</b>: no hay una pieza del Stock lo bastante parecida para esta tarjeta (no se rellena con piezas sin relación).</div>';
    return '<div class="it-card"><div class="it-card-h">' + t.n + " · " + esc(t.etiqueta) + " — " + esc(t.pregunta) + "</div>" +
      '<a href="' + esc(ver) + '" target="_blank" rel="noopener noreferrer" title="Abrir la lámina grande"><img class="it-lam" src="' + esc(ver) + '" alt="' + esc("Lámina " + t.n + ": " + t.etiqueta) + '" loading="lazy"></a>' +
      '<div class="it-card-a"><b>Lo que creó</b> · ' + esc(persona) + ": lámina " + esc(t.etiqueta) + ' · <a href="' + esc(ver) + '" target="_blank" rel="noopener noreferrer">Abrir</a> · <a href="' + esc(bajar) + '">Guardar</a></div>' + miro + "</div>";
  }).join("");
  const opt = (html, v) => html.replace(" selected", "").replace('value="' + esc(v) + '"', 'value="' + esc(v) + '" selected');
  const d = { agente: dest.agente || AGENTE_DEFECTO, equipo: dest.equipo || EQUIPO_DEFECTO, entrega: dest.entrega || ENTREGA_DEFECTO };
  const previos = (p.encargos || []).length ? '<p class="it-meta">Ya encargado: ' + p.encargos.map((e) => "#" + esc(e.encargo) + " a " + esc(e.a || "DeepAgents") + (e.cuando ? " (" + esc(horaMadrid(e.cuando)) + ")" : "")).join("; ") + ".</p>" : "";
  return '<h3>📎 Adjuntos · ' + esc(p.titulo) + '</h3>' +
    '<p class="it-meta">Tres tarjetas = tres ficheros para desarrollar la idea. Cada una junta lo que <b>' + esc(persona) + '</b> ha creado (una lámina) con lo que ha mirado (una pieza parecida del Stock). Hecho con reglas fijas, sin coste.</p>' +
    '<p><button class="btn" data-it="plan">← Volver al plan</button></p><div class="it-cards">' + cards + "</div>" +
    '<div class="it-enc"><h4>Encargar a los DeepAgents</h4><div class="it-bar">' +
    '<select data-it-sel="agente" aria-label="DeepAgent">' + opt(opcionesAgentes(), d.agente) + "</select>" +
    '<select data-it-sel="equipo" aria-label="Máquina">' + opt(opcionesEquipos(), d.equipo) + "</select>" +
    '<select data-it-sel="entrega" aria-label="Interfaz">' + opt(opcionesEntrega(), d.entrega) + "</select>" +
    '<button class="btn" data-it="encargar" title="Crea el encargo real con el plan, lo que miró y lo que creó. No se envía nada hasta que lo pulses.">Encargar a los DeepAgents</button></div>' +
    '<details><summary>Qué se enviará (solo al pulsar el botón)</summary><pre class="it-pre">' + esc(textoEncargoAdjuntos(p)) + "</pre></details>" + previos +
    '<p class="it-meta">' + esc(NOTA_IA) + "</p></div>";
}

const CSS = "#ideastagw{display:none;flex-direction:column;box-sizing:border-box;font:11px 'MS Sans Serif',Tahoma,sans-serif;cursor:default}" +
  "#ideastagw .it-bar{display:flex;flex-wrap:wrap;gap:3px;padding:3px 2px;align-items:center}" +
  "#ideastagw .it-bar .btn{min-width:0;height:21px;padding:0 6px;cursor:default}" +
  "#ideastagw .it-main{flex:1;display:flex;gap:3px;min-height:0;padding:0 2px}" +
  "#ideastagw .it-pane{background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf,inset 2px 2px #000,inset -2px -2px #c0c0c0;padding:4px;overflow:auto;min-height:0}" +
  "#ideastagw .it-list{width:34%;min-width:120px}#ideastagw .it-det{flex:1;line-height:1.35}" +
  "#ideastagw .it-row{padding:3px;border-bottom:1px dotted #c0c0c0}#ideastagw .it-row.sel{background:#000080;color:#fff}" +
  "#ideastagw .it-row.sel a:not(.btn){color:#fff}#ideastagw .it-row a.btn{color:#000}#ideastagw .it-due{color:#555}#ideastagw .it-row.sel .it-due{color:#dfe}" +
  "#ideastagw .it-est{display:inline-block;padding:0 4px;border:1px solid #808080;font-size:10px;background:#ffffe0;color:#000}" +
  "#ideastagw .it-serie{background:#e0e0e0;color:#444}#ideastagw .it-serie-aviso{background:#f0f0f0;border:1px solid #a0a0a0;padding:3px}" +
  "#ideastagw .it-clip{cursor:pointer;font-size:12px;padding:0 1px}#ideastagw .it-clip:hover{background:#ffffe0;outline:1px solid #808080}" +
  "#ideastagw .it-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px;margin:4px 0}" +
  "#ideastagw .it-card{border:2px solid;border-color:#fff #404040 #404040 #fff;background:#c0c0c0;padding:3px}" +
  "#ideastagw .it-card-h{background:#000080;color:#fff;padding:1px 4px;font-weight:bold}" +
  "#ideastagw .it-lam{display:block;width:100%;height:auto;margin:3px 0;border:1px solid #404040;background:#008080}" +
  "#ideastagw .it-card-a,#ideastagw .it-miro{background:#fff;padding:3px;margin-top:3px;box-shadow:inset 1px 1px #808080}" +
  "#ideastagw .it-mini{width:56px;height:56px;object-fit:cover;vertical-align:middle;border:1px solid #404040}#ideastagw .it-sinref{color:#555}" +
  "#ideastagw .it-enc{margin-top:6px;border-top:1px solid #808080}#ideastagw .it-enc .it-bar{display:flex;flex-wrap:wrap;gap:3px}#ideastagw .it-enc select{max-width:150px}" +
  "#ideastagw .it-pre{white-space:pre-wrap;background:#fff;padding:3px;margin:2px 0;font:10px 'Courier New',monospace;max-height:120px;overflow:auto}" +
  "#ideastagw .it-listo{background:#d8f5d0}#ideastagw .it-elaborando{background:#fff0c0}#ideastagw .it-error{background:#f8d0d0}" +
  "#ideastagw h3{margin:2px 0 4px;font-size:13px}#ideastagw h4{margin:8px 0 2px;font-size:11px;color:#000080}" +
  "#ideastagw ul{margin:2px 0 2px 16px;padding:0}#ideastagw p{margin:2px 0}#ideastagw .it-meta{color:#444}" +
  "#ideastagw .it-paso{background:#ffffe0;padding:3px;border:1px solid #c0c0a0}#ideastagw .it-vacio{color:#555}" +
  "#ideastagw .it-st{padding:2px 4px;border-top:1px solid #808080;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";

export function crearIdeasTag(env) {
  const doc = env.document || document;
  const fetchImpl = env.fetch || ((...a) => fetch(...a));
  const st = { planes: [], sel: null, cargando: false, vista: "plan", dest: {}, enviando: false };
  let w = null, timer = 0;
  const estado = (t) => { const s = w && w.querySelector(".it-st"); if (s) s.textContent = t; };
  const planSel = () => st.planes.find((p) => p.stockId === st.sel) || null;

  function pintar() {
    if (!w) return;
    const l = w.querySelector(".it-list"), d = w.querySelector(".it-det");
    l.innerHTML = st.planes.length ? st.planes.map((p) => filaHtml(p, p.stockId === st.sel)).join("") : '<p class="it-vacio">Todavía no hay ideas con #idea nuevas.</p>';
    const ps = planSel();
    d.innerHTML = st.vista === "adjuntos" && tieneAdjuntos(ps) ? adjuntosHtml(ps, st.dest) : detalleHtml(ps);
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
  const postJson = (url, body) => fetchImpl(url, { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })));
  function destino() {
    const g = (k, def) => { const el = w && w.querySelector('[data-it-sel="' + k + '"]'); return (el && el.value) || st.dest[k] || def; };
    const agente = g("agente", AGENTE_DEFECTO), equipo = g("equipo", EQUIPO_DEFECTO), entrega = g("entrega", ENTREGA_DEFECTO);
    return { agente, equipo, entrega, nombre: etiquetaDestinoIdea(agente, equipo, entrega) };
  }
  /** Solo se ejecuta al pulsar «Encargar a los DeepAgents»: crea el encargo real con el plan y sus adjuntos. */
  async function encargar() {
    const p = planSel(); if (!p || !tieneAdjuntos(p) || st.enviando) return;
    const d = destino();
    if (!agenteEnvio(d.agente) || !equipoElegible(d.equipo)) { estado("Elige un DeepAgent y una máquina de la lista."); return; }
    st.enviando = true; estado("Creando el encargo para " + d.nombre + "…");
    try {
      const j = await postJson("/api/win95/arquitecto", cuerpoMisionIdea({ agente: d.agente, equipo: d.equipo, entrega: d.entrega, accion: textoEncargoAdjuntos(p), msg_id: ("adj" + Date.now()).slice(0, 60) }));
      if (!(j && j.ok && j.encargo)) { estado("Encargo no creado: " + ((j && j.error) || "sin número de encargo")); return; }
      const a = await postJson(URL_API, { op: "encargado", stockId: p.stockId, encargo: j.encargo, a: d.nombre }).catch(() => null);
      if (a && a.ok) st.planes = a.planes || st.planes;
      if (p.ideaId) postJson("/api/win95/ideas", { op: "evento", id: p.ideaId, tipo: "mision", a: d.nombre, encargo: j.encargo }).catch(() => {});
      try { env.onMision && env.onMision(); } catch (_) {}
      pintar(); estado(textoTrasMision({ destinoNombre: d.nombre, encargo: j.encargo }));
    } catch (e) { estado("Encargo no creado: sin conexión."); }
    finally { st.enviando = false; const b = w && w.querySelector('[data-it="encargar"]'); if (b) b.disabled = false; }
  }
  function onClick(e) {
    const clip = e.target.closest("[data-adj]");
    if (clip) { st.sel = clip.getAttribute("data-adj"); st.vista = "adjuntos"; pintar(); return; }
    const row = e.target.closest("[data-plan]");
    if (row) { st.sel = row.getAttribute("data-plan"); st.vista = "plan"; pintar(); return; }
    const b = e.target.closest("[data-it]"); if (!b) return;
    const act = b.getAttribute("data-it");
    if (act === "close") { cerrar(); return; }
    if (act === "min") { try { env.minimize("ideastagw"); } catch (_) {} return; }
    if (act === "cargar") { cargar(); return; }
    if (act === "rehacer") { rehacer(); return; }
    if (act === "adjuntos") { if (planSel() && tieneAdjuntos(planSel())) { st.vista = "adjuntos"; pintar(); } else estado("Elige una idea con plan listo: los adjuntos salen en la siguiente pasada."); return; }
    if (act === "plan") { st.vista = "plan"; pintar(); return; }
    if (act === "encargar") { const b = e.target.closest("button"); if (b) b.disabled = true; encargar(); return; }
    if (act === "nuevas") { try { env.abrirNuevasIdeas && env.abrirNuevasIdeas(); estado("Abierta «Nuevas Ideas»: la idea está en la carpeta «Ideas del Stock (#idea)». Desde allí, «Al consejero» le pide su opinión."); } catch (_) {} }
  }
  function crearVentana() {
    if (!doc.getElementById("ideasTagCss")) { const s = doc.createElement("style"); s.id = "ideasTagCss"; s.textContent = CSS; doc.head.appendChild(s); }
    w = doc.createElement("div"); w.id = "ideastagw"; w.className = "win"; w.setAttribute("aria-label", "Ideas del Consejo");
    Object.assign(w.style, { left: "12px", top: "10px", width: "600px", height: "430px" });
    w.innerHTML = '<div class="tb"><span data-ico="folder"></span><span class="t">Ideas del Consejo (#idea)</span><span class="x" data-it="min">_</span><span class="x gap" data-it="close">×</span></div>' +
      '<div class="it-bar"><button class="btn" data-it="cargar" title="Mirar el Stock por si hay contenidos nuevos con #idea">Actualizar</button>' +
      '<button class="btn" data-it="rehacer" title="Volver a hacer el plan de la idea elegida">Rehacer plan</button>' +
      '<button class="btn" data-it="adjuntos" title="Ver los 3 ficheros adjuntos de la idea elegida (lo que ha mirado y creado el consejero) y encargarla a los DeepAgents">📎 Adjuntos</button>' +
      '<button class="btn" data-it="nuevas" title="Abrir la copia del plan en Nuevas Ideas para mandarlo a un consejero o convertirlo en misión">Abrir en Nuevas Ideas</button></div>' +
      '<div class="it-main"><div class="it-pane it-list" role="listbox"></div><div class="it-pane it-det"></div></div>' +
      '<div class="it-st">Ideas del Consejo: cada contenido del Stock con #idea recibe su plan.</div>';
    env.desk().appendChild(w);
    w.querySelectorAll("[data-ico]").forEach((el) => { if (!el.firstChild && env.icons && env.icons[el.getAttribute("data-ico")]) el.innerHTML = env.icons[el.getAttribute("data-ico")]; });
    try { env.makeDraggable(w.querySelector(".tb"), w); } catch (_) {}
    try { env.attachResize && env.attachResize(w); } catch (_) {}
    w.addEventListener("pointerdown", () => { try { env.focusWin(w); } catch (_) {} });
    w.addEventListener("click", onClick);
    w.addEventListener("change", (e) => { const s = e.target.closest && e.target.closest("[data-it-sel]"); if (s) st.dest[s.getAttribute("data-it-sel")] = s.value; });
    return w;
  }
  /** Desde la 📎 de «Nuevas Ideas» o del Stock: abre esta ventana en los adjuntos de esa pieza. */
  function abrirAdjuntos(stockId) {
    st.sel = String(stockId || st.sel || ""); st.vista = "adjuntos";
    const v = abrir();
    cargar().then(() => { if (!planSel()) { st.vista = "plan"; pintar(); estado("Esa idea aún no tiene plan en esta lista."); } else pintar(); });
    return v;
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
  return { abrir, abrirAdjuntos, cerrar, estado: st, cargar, encargar };
}
