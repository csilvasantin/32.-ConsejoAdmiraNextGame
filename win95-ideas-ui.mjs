/** Ventana «Nuevas Ideas» (Bandeja → Sin publicar → Nuevas Ideas). Carlos t1475u, 01-12-2026.
 *  Carpetas con ideas (título + texto) guardadas en /api/win95/ideas (KV, solo con sesión).
 *  «Al consejero» manda la idea a un consejero (/api/win95/escribir-consejero, el de Ver → Ordenadores
 *  y agentes) y «Convertir en misión» crea un encargo real para un DeepAgent (/api/win95/arquitecto,
 *  el de «Nuevo mensaje»). Cada envío queda anotado en el historial de la idea.
 *
 *  Máquinas de la misión (Carlos t485u, 02-12-2026): DeepAgent y equipo por separado, como en
 *  «Nuevo mensaje». Equipos: MacStudio, MacMini, MBP14, MBP16 y AdmiraNeXT01–05. El POST lleva
 *  { agente, equipo, accion, msg_id } (destinoManual del arquitecto → target_persona + target_machine).
 */
import { textoParaEnviar, contarPorCarpeta, ESTADOS_IDEA, CARPETA_RAIZ } from "./win95-ideas-lib.mjs";
import { AGENTES_ENVIO, EQUIPOS_ELEGIBLES, agenteEnvio, equipoElegible } from "./win95-envio-lib.mjs";

export const IDEAS_URL = "/api/win95/ideas";
export const CONSEJEROS = [
  ["jobs", "Steve Jobs"], ["wozniak", "Steve Wozniak"], ["disney", "Walt Disney"], ["lucas", "George Lucas"],
  ["musk", "Elon Musk"], ["huang", "Jensen Huang"], ["murati", "Mira Murati"], ["lasseter", "John Lasseter"], ["ive", "Jony Ive"],
];
/** DeepAgents a los que se puede convertir una idea en misión. Por defecto, Trinity. */
export const AGENTES_IDEAS = AGENTES_ENVIO;
/** Equipos a los que se puede enviar la misión (ids de win95-envio-lib / flota). Orden canónico de la flota. */
export const IDEAS_EQUIPOS_IDS = ["macstudio", "macmini", "mbp14", "mbp16", "admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"];
export const IDEAS_EQUIPOS = IDEAS_EQUIPOS_IDS.map((id) => equipoElegible(id)).filter(Boolean);
export const AGENTE_DEFECTO = "trinity";
export const EQUIPO_DEFECTO = "macstudio";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function opcionesAgentes() {
  return AGENTES_IDEAS.map((a) => `<option value="${esc(a.id)}"${a.id === AGENTE_DEFECTO ? " selected" : ""}>${esc(a.nombre)}</option>`).join("");
}

export function opcionesEquipos() {
  const out = [];
  let grupo = null;
  for (const e of IDEAS_EQUIPOS) {
    if (e.grupo !== grupo) {
      if (grupo) out.push("</optgroup>");
      out.push(`<optgroup label="${esc(e.grupo)}">`);
      grupo = e.grupo;
    }
    out.push(`<option value="${esc(e.id)}"${e.id === EQUIPO_DEFECTO ? " selected" : ""}>${esc(e.etiqueta)}</option>`);
  }
  if (grupo) out.push("</optgroup>");
  return out.join("");
}

/** Etiqueta que se anota en el historial y en el estado: «Trinity · AdmiraNeXT03». */
export function etiquetaDestinoIdea(agente, equipo) {
  const a = agenteEnvio(agente);
  const e = equipoElegible(equipo);
  if (!a || !e) return "";
  return `${a.nombre} · ${e.etiqueta}`;
}

/** Cuerpo de POST /api/win95/arquitecto al convertir una idea en misión. */
export function cuerpoMisionIdea({ agente, equipo, accion, msg_id }) {
  return { agente: String(agente || ""), equipo: String(equipo || ""), accion, msg_id };
}

const CSS = `
#ideasw{display:none;flex-direction:column;box-sizing:border-box;font:11px 'MS Sans Serif',Tahoma,sans-serif}
#ideasw .id-bar{display:flex;flex-wrap:wrap;gap:3px;padding:3px 2px;align-items:center}
#ideasw .id-bar .btn{min-width:0;height:21px;padding:0 6px}
#ideasw .id-bar select{font:inherit;height:21px;max-width:130px}
#ideasw .id-bar select[data-ideas="agente"]{max-width:92px}
#ideasw .id-bar select[data-ideas="equipo"]{max-width:148px}
#ideasw .id-main{flex:1;display:flex;gap:3px;min-height:0;padding:0 2px}
#ideasw .id-pane{background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf,inset 2px 2px #000,inset -2px -2px #c0c0c0;padding:3px;overflow:auto;min-height:0}
#ideasw .id-fold{width:24%;min-width:90px}
#ideasw .id-list{width:30%;min-width:100px}
#ideasw .id-ed{flex:1;display:flex;flex-direction:column;gap:3px;background:#c0c0c0;box-shadow:none;padding:0}
#ideasw .id-it{padding:1px 3px;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ideasw .id-it.on{background:#000080;color:#fff}
#ideasw .id-it small{opacity:.75}
#ideasw input.id-t,#ideasw textarea.id-x,#ideasw input.id-new{font:inherit;border:0;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf,inset 2px 2px #000,inset -2px -2px #c0c0c0;padding:3px 4px;background:#fff;color:#000;box-sizing:border-box;width:100%}
#ideasw textarea.id-x{flex:1;resize:none;min-height:60px}
#ideasw .id-h{max-height:72px;overflow:auto;background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf;padding:2px 4px;font-size:10px;color:#000080}
#ideasw .id-st{margin:3px 2px 0;padding:1px 4px;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ideasw .id-empty{color:#808080;padding:6px}
`;

const hora = (ms) => { try { return new Date(ms).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };

export function crearIdeas(env) {
  const doc = env.document || document;
  const st = { carpetas: [], ideas: [], sel: CARPETA_RAIZ, idea: null, cargado: false, ocupado: false };
  let w = null;

  function req(method, body) {
    return fetch(IDEAS_URL + (method === "GET" ? "?nc=" + Date.now() : ""), {
      method, cache: "no-store", credentials: "same-origin",
      headers: body ? { "content-type": "application/json", accept: "application/json" } : { accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }).then((r) => r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })).then((j) => (r.status === 401 ? { ok: false, error: "inicia sesión en admira.live" } : j)));
  }
  function postJson(url, body) {
    return fetch(url, { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) })
      .then((r) => r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })).then((j) => (r.status === 401 ? { ok: false, error: "inicia sesión en admira.live" } : j)));
  }
  const estado = (t) => { const s = w && w.querySelector(".id-st"); if (s) s.textContent = t; };
  function aplicarDatos(j) { if (j && Array.isArray(j.carpetas)) { st.carpetas = j.carpetas; st.ideas = j.ideas || []; st.cargado = true; } }
  const ideaSel = () => st.ideas.find((i) => i.id === st.idea) || null;
  const carpetaNombre = (id) => (st.carpetas.find((c) => c.id === id) || {}).nombre || "";

  function crearVentana() {
    if (!doc.getElementById("ideasCss")) { const s = doc.createElement("style"); s.id = "ideasCss"; s.textContent = CSS; doc.head.appendChild(s); }
    w = doc.createElement("div"); w.id = "ideasw"; w.className = "win"; w.setAttribute("aria-label", "Nuevas Ideas");
    Object.assign(w.style, { left: "50px", top: "26px", width: "620px", height: "400px" });
    w.innerHTML = '<div class="tb"><span data-ico="folder"></span><span class="t">Nuevas Ideas · Sin publicar</span><span class="x" data-ideas="min">_</span><span class="x gap" data-ideas="close">×</span></div>' +
      '<div class="id-bar"><button class="btn" data-ideas="carpeta" title="Crear una carpeta con información">Nueva carpeta</button>' +
      '<button class="btn" data-ideas="idea" title="Crear una idea en la carpeta abierta">Nueva idea</button>' +
      '<button class="btn" data-ideas="guardar">Guardar</button><button class="btn" data-ideas="borrar">Borrar</button>' +
      '<select data-ideas="cons" title="Consejero" aria-label="Consejero">' + CONSEJEROS.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join("") + '</select>' +
      '<button class="btn" data-ideas="enviar" title="Mandar la idea al consejero para trabajarla juntos">Al consejero</button></div>' +
      '<div class="id-bar"><select data-ideas="agente" title="DeepAgent" aria-label="DeepAgent">' + opcionesAgentes() + '</select>' +
      '<select data-ideas="equipo" title="Máquina donde se ejecuta la misión" aria-label="Máquina">' + opcionesEquipos() + '</select>' +
      '<button class="btn" data-ideas="mision" title="Crear un encargo real para el DeepAgent en la máquina elegida">Convertir en misión</button></div>' +
      '<div class="id-main"><div class="id-pane id-fold" role="tree"></div><div class="id-pane id-list" role="listbox"></div>' +
      '<div class="id-pane id-ed"><input class="id-t" maxlength="120" placeholder="Título de la idea"><textarea class="id-x" maxlength="6000" placeholder="Información, enlaces, notas… (sin contraseñas ni tokens)"></textarea><div class="id-h"></div></div></div>' +
      '<div class="id-st">Nuevas Ideas: crea carpetas, escribe ideas, trabájalas con los consejeros y conviértelas en misiones.</div>';
    env.desk().appendChild(w);
    w.querySelectorAll("[data-ico]").forEach((el) => { if (!el.firstChild && env.icons && env.icons[el.getAttribute("data-ico")]) el.innerHTML = env.icons[el.getAttribute("data-ico")]; });
    try { env.makeDraggable(w.querySelector(".tb"), w); } catch (_) {}
    try { env.attachResize && env.attachResize(w); } catch (_) {}
    w.addEventListener("pointerdown", () => { try { env.focusWin(w); } catch (_) {} });
    w.addEventListener("click", onClick);
    return w;
  }

  function pintar() {
    if (!w) return;
    const n = contarPorCarpeta(st);
    const fold = w.querySelector(".id-fold");
    let h = st.carpetas.map((c) => `<div class="id-it${c.id === st.sel ? " on" : ""}" data-carpeta="${esc(c.id)}" title="${esc(c.nombre)}">📁 ${esc(c.nombre)}${n[c.id] ? " (" + n[c.id] + ")" : ""}</div>`).join("");
    if (st.nuevaCarpeta) h += '<div style="padding:3px 0"><input class="id-new" maxlength="60" placeholder="Nombre de la carpeta"><button class="btn" data-ideas="carpeta-ok" style="min-width:0;height:19px;margin-top:2px">Crear</button> <button class="btn" data-ideas="carpeta-no" style="min-width:0;height:19px">Cancelar</button></div>';
    fold.innerHTML = h || '<div class="id-empty">Sin carpetas</div>';
    const list = w.querySelector(".id-list");
    const ideas = st.ideas.filter((i) => i.carpeta === st.sel).sort((a, b) => (b.editada || 0) - (a.editada || 0));
    list.innerHTML = ideas.length ? ideas.map((i) => `<div class="id-it${i.id === st.idea ? " on" : ""}" data-idea="${esc(i.id)}" title="${esc(i.titulo)}">💡 ${esc(i.titulo)} <small>· ${esc(ESTADOS_IDEA[i.estado] || "")}</small></div>`).join("")
      : `<div class="id-empty">${st.cargado ? "Carpeta vacía. Pulsa «Nueva idea»." : "Inicia sesión en admira.live para ver tus ideas."}</div>`;
    const i = ideaSel();
    const t = w.querySelector(".id-t"), x = w.querySelector(".id-x"), hh = w.querySelector(".id-h");
    t.disabled = x.disabled = !i;
    if (!i) { t.value = ""; x.value = ""; hh.textContent = "Elige o crea una idea."; }
    else {
      if (t._para !== i.id) { t.value = i.titulo; x.value = i.texto; t._para = i.id; }
      hh.innerHTML = (i.historial.length ? i.historial.slice().reverse().map((e) => esc(hora(e.cuando) + " · " + (e.tipo === "mision" ? "Misión → " + e.a + (e.encargo ? " · encargo #" + e.encargo : "") : e.tipo === "consejero" ? "Enviada a " + e.a : e.nota))).join("<br>") : "Estado: " + esc(ESTADOS_IDEA[i.estado]) + " · sin envíos todavía.");
    }
    if (st.nuevaCarpeta) { const inp = fold.querySelector(".id-new"); if (inp) { inp.focus(); inp.onkeydown = (e) => { if (e.key === "Enter") crearCarpeta(); if (e.key === "Escape") { st.nuevaCarpeta = false; pintar(); } }; } }
  }

  function cargar() {
    estado("Cargando Nuevas Ideas…");
    return req("GET").then((j) => { if (j && j.ok) { aplicarDatos(j); estado(st.ideas.length + " ideas en " + st.carpetas.length + " carpetas."); } else estado("No cargadas: " + ((j && j.error) || "error")); pintar(); })
      .catch(() => { estado("No cargadas: sin conexión."); pintar(); });
  }
  function op(body, ok) {
    if (st.ocupado) return Promise.resolve(null);
    st.ocupado = true;
    return req("POST", body).then((j) => { st.ocupado = false; if (j && j.ok) { aplicarDatos(j); if (ok) ok(j); } else estado("No guardado: " + ((j && j.error) || "error")); pintar(); return j; })
      .catch(() => { st.ocupado = false; estado("No guardado: sin conexión."); });
  }
  function crearCarpeta() {
    const inp = w.querySelector(".id-new"); const nombre = inp ? inp.value.trim() : "";
    if (nombre.length < 2) { estado("Pon un nombre a la carpeta."); return; }
    op({ op: "carpeta", nombre }, (j) => { st.nuevaCarpeta = false; st.sel = j.item.id; st.idea = null; estado("Carpeta «" + j.item.nombre + "» creada."); });
  }
  function guardar() {
    const i = ideaSel(); if (!i) return Promise.resolve(null);
    const titulo = w.querySelector(".id-t").value, texto = w.querySelector(".id-x").value;
    if (titulo === i.titulo && texto === i.texto) return Promise.resolve({ ok: true });
    return op({ op: "editar", id: i.id, titulo, texto }, () => estado("Idea guardada."));
  }

  function onClick(e) {
    const a = e.target.closest("[data-ideas]"), act = a && a.getAttribute("data-ideas");
    const c = e.target.closest("[data-carpeta]"), id = e.target.closest("[data-idea]");
    if (c) { guardar(); st.sel = c.getAttribute("data-carpeta"); st.idea = null; pintar(); return; }
    if (id) { guardar(); st.idea = id.getAttribute("data-idea"); pintar(); return; }
    if (!act) return;
    if (act === "close") { cerrar(); return; }
    if (act === "min") { try { env.minimize("ideasw"); } catch (_) {} return; }
    if (act === "carpeta") { st.nuevaCarpeta = true; pintar(); return; }
    if (act === "carpeta-ok") { crearCarpeta(); return; }
    if (act === "carpeta-no") { st.nuevaCarpeta = false; pintar(); return; }
    if (act === "idea") { op({ op: "idea", carpeta: st.sel, titulo: "Idea nueva " + hora(Date.now()), texto: "" }, (j) => { st.idea = j.item.id; estado("Idea creada: escribe el título y el texto y pulsa Guardar."); setTimeout(() => { const t = w.querySelector(".id-t"); if (t) { t.focus(); t.select(); } }, 0); }); return; }
    if (act === "guardar") { guardar(); return; }
    if (act === "borrar") {
      const i = ideaSel();
      if (i) { op({ op: "borrar", id: i.id }, () => { st.idea = null; estado("Idea borrada."); }); return; }
      if (st.sel !== CARPETA_RAIZ) op({ op: "borrar-carpeta", id: st.sel }, () => { st.sel = CARPETA_RAIZ; estado("Carpeta borrada."); });
      return;
    }
    if (act === "enviar" || act === "mision") {
      const i = ideaSel(); if (!i) { estado("Elige una idea primero."); return; }
      Promise.resolve(guardar()).then(() => {
        const idea = ideaSel(); if (!idea) return;
        if (act === "enviar") {
          const sel = w.querySelector('[data-ideas="cons"]'), persona = sel.value, nombre = sel.options[sel.selectedIndex].text;
          estado("Enviando a " + nombre + "…");
          postJson("/api/win95/escribir-consejero", { persona, maquina: "macstudio", texto: textoParaEnviar(idea, { carpeta: carpetaNombre(idea.carpeta) }), msg_id: "idea-" + idea.id + "-" + Date.now() })
            .then((j) => { if (j && j.ok) op({ op: "evento", id: idea.id, tipo: "consejero", a: nombre }, () => estado("Enviada a " + nombre + ". La respuesta llega a la Bandeja.")); else estado("No enviada: " + ((j && j.error) || "error")); })
            .catch(() => estado("No enviada: sin conexión."));
        } else {
          const ag = w.querySelector('[data-ideas="agente"]'), eq = w.querySelector('[data-ideas="equipo"]');
          const agente = ag.value, equipo = eq.value, nombre = etiquetaDestinoIdea(agente, equipo) || ((ag.options[ag.selectedIndex] || {}).text + " · " + (eq.options[eq.selectedIndex] || {}).text);
          if (!agenteEnvio(agente) || !equipoElegible(equipo)) { estado("Elige un DeepAgent y una máquina de la lista."); return; }
          estado("Creando misión para " + nombre + "…");
          postJson("/api/win95/arquitecto", cuerpoMisionIdea({ agente, equipo, accion: textoParaEnviar(idea, { carpeta: carpetaNombre(idea.carpeta), para: "mision" }), msg_id: ("idea" + Date.now()).slice(0, 60) }))
            .then((j) => { if (j && j.ok) { op({ op: "evento", id: idea.id, tipo: "mision", a: nombre, encargo: j.encargo || 0 }, () => estado("Misión creada para " + nombre + (j.encargo ? " · encargo #" + j.encargo : "") + ". Síguela en «Misiones a DeepAgents».")); try { env.onMision && env.onMision(); } catch (_) {} } else estado("Misión no creada: " + ((j && j.error) || "error")); })
            .catch(() => estado("Misión no creada: sin conexión."));
        }
      });
    }
  }

  function abrir() {
    if (!w) crearVentana();
    w.style.display = "flex"; w.setAttribute("data-display", "flex");
    try { env.addTask("ideasw", "Nuevas Ideas", "folder", [w]); } catch (_) {}
    try { env.focusWin(w); } catch (_) {}
    pintar(); cargar();
    return w;
  }
  function cerrar() { guardar(); if (w) w.style.display = "none"; try { env.removeTask("ideasw"); } catch (_) {} }
  return { abrir, cerrar, estado: st, cargar };
}
