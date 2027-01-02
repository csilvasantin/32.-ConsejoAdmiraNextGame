import { botonesHowto } from "./win95-idea-howto-ui.mjs";
/** Ventana «Nuevas Ideas» (Bandeja → Sin publicar → Nuevas Ideas). Carlos t1475u / t485u / t486u.
 *  Carpetas e ideas en /api/win95/ideas. Al consejero y Convertir en misión usan los endpoints
 *  ya existentes. Se elige DeepAgent, máquina e interfaz (CLI = subAgente, Desktop App = DeepAgent).
 *  Autoguardado, edición con doble clic, arrastre entre carpetas, pegar imagen/URL y menú contextual.
 */
import { textoParaEnviar, contarPorCarpeta, ESTADOS_IDEA, CARPETA_RAIZ, tituloProvisional, textoPlano, sanitizarHtml, normalizarImagenes, normalizarEnlaces, urlEnlaceOk, MAX_IMAGENES, contieneSecretoIdea } from "./win95-ideas-lib.mjs";
import { AGENTES_ENVIO, agenteEnvio, equipoElegible, etiquetaTrabajo, nombreInterfaz, decidirApertura, NOMBRE_APP } from "./win95-envio-lib.mjs";

export const IDEAS_URL = "/api/win95/ideas";
export const CONSEJEROS = [
  ["jobs", "Steve Jobs"], ["wozniak", "Steve Wozniak"], ["disney", "Walt Disney"], ["lucas", "George Lucas"],
  ["musk", "Elon Musk"], ["huang", "Jensen Huang"], ["murati", "Mira Murati"], ["lasseter", "John Lasseter"], ["ive", "Jony Ive"],
];
export const AGENTES_IDEAS = AGENTES_ENVIO;
export const IDEAS_EQUIPOS_IDS = ["macstudio", "macmini", "mbp14", "mbp16", "admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"];
export const IDEAS_EQUIPOS = IDEAS_EQUIPOS_IDS.map((id) => equipoElegible(id)).filter(Boolean);
export const AGENTE_DEFECTO = "trinity";
export const EQUIPO_DEFECTO = "macstudio";
/** Los encargos a DeepAgents van primero a su app de escritorio. */
export const ENTREGA_DEFECTO = "desktop";
export const AUTOGUARDADO_MS = 800;
const IMG_MAX_LADO = 1600, IMG_MAX_BYTES = 1500000;

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** 📎 de las copias de un plan del Consejo: abre sus 3 ficheros adjuntos en «Ideas del Consejo». */
export function clipPlan(idea) {
  const m = /Pieza del Stock: ([A-Za-z0-9_-]{4,64})/.exec(String((idea && idea.texto) || ""));
  return m ? '<span class="id-clip" data-ideas="adjuntos" data-stock="' + esc(m[1]) + '" role="button" title="Abrir los 3 ficheros adjuntos de esta idea (lo que ha mirado y creado el consejero)">📎</span> ' : "";
}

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
export function opcionesEntrega() {
  return `<option value="desktop"${ENTREGA_DEFECTO === "desktop" ? " selected" : ""}>Desktop App</option><option value="cli"${ENTREGA_DEFECTO === "cli" ? " selected" : ""}>CLI</option>`;
}

/** Cómo trabaja: «Trinity · AdmiraNeXT03 · Desktop App» o «subTrinity · AdmiraNeXT03 · CLI». */
export function etiquetaDestinoIdea(agente, equipo, entrega) {
  return etiquetaTrabajo({ agente, equipo, entrega: entrega || ENTREGA_DEFECTO });
}

export function cuerpoMisionIdea({ agente, equipo, entrega, accion, msg_id, imagenes }) {
  const body = { agente: String(agente || ""), equipo: String(equipo || ""), entrega: String(entrega || ENTREGA_DEFECTO).toLowerCase() === "cli" ? "cli" : "desktop", accion, msg_id };
  const urls = (imagenes || []).map((x) => (typeof x === "string" ? x : x && x.url)).filter(Boolean);
  if (urls.length) body.imagenes = urls;
  return body;
}

export function planAperturaIdea({ agente, equipo, entrega, datos, abrir = true } = {}) {
  return decidirApertura({ agente, equipo, modo: entrega, abrir, datos });
}

/** Texto de la barra tras crear la misión; si hay relay, incluye su resultado. */
export function textoTrasMision({ destinoNombre, encargo, decision, salidaRelay } = {}) {
  let t = "Misión creada para " + (destinoNombre || "el DeepAgent") + (encargo ? " · encargo #" + encargo : "") + ". Inicio: al cogerla el agente. Síguela en «Misiones a DeepAgents».";
  if (salidaRelay) return t + " " + String(salidaRelay);
  if (decision && (decision.accion === "abrir-app" || decision.accion === "abrir-cli")) {
    const que = decision.accion === "abrir-cli" ? "la CLI" : "la app de escritorio";
    return t + " Abriendo " + que + "…";
  }
  if (decision && decision.motivo) return t + " " + decision.motivo;
  return t;
}

/** Misma secuencia que arqAbrirApp en la Bandeja: registra y llama al relay (deepagentapp / deepagentcli). */
export function abrirRelayIdea(dec, agId, eqId, { fetchImpl, document: doc, meshCargar } = {}) {
  const f = fetchImpl || (typeof fetch === "function" ? fetch : null);
  const ag = agenteEnvio(agId), eq = equipoElegible(eqId);
  if (!ag || !eq || !dec) return Promise.resolve("No se abre la interfaz: destino no válido. El encargo ya está enviado.");
  const esCli = dec.accion === "abrir-cli";
  const relay = dec.relay || (esCli ? "deepagentcli" : "deepagentapp");
  const nombre = esCli ? "la CLI de " + ag.nombre + " (" + dec.app + ")" : (NOMBRE_APP[dec.app] || dec.app);
  const base = { agente: ag.id === "oraculo" ? "Oraculo" : ag.nombre, maquina: eq.etiqueta, accion: esCli ? "abrir-cli" : "abrir" };
  const registrar = (datos) => f("/api/deepagents/app", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...base, ...datos }) })
    .then((r) => r.json().catch(() => ({ ok: false, error: "HTTP " + r.status }))).catch(() => ({ ok: false, error: "sin conexión" }));
  const cargarMesh = meshCargar || ((d) => new Promise((ok, mal) => {
    const w = d.defaultView || (typeof window !== "undefined" ? window : null);
    if (w && w.AdmiraFleetMesh) { try { ok(w.AdmiraFleetMesh.create({ timeoutMs: 20000, cooldownMs: 15000 })); } catch (e) { mal(e); } return; }
    if (!d || !d.head) { mal(new Error("no carga el cliente de la flota")); return; }
    const sc = d.createElement("script");
    sc.src = "/control/fleet-mesh.js?v=20261110-control-lan-55a36066f39c";
    sc.onload = () => { try { ok((d.defaultView || window).AdmiraFleetMesh.create({ timeoutMs: 20000, cooldownMs: 15000 })); } catch (e) { mal(e); } };
    sc.onerror = () => mal(new Error("no carga el cliente de la flota"));
    d.head.appendChild(sc);
  }));
  return registrar({ fase: "pedida" }).then((d) => {
    if (!d.ok) return "No se abre " + nombre + ": " + (d.error || "sin permiso");
    return cargarMesh(doc || (typeof document !== "undefined" ? document : null)).then((m) => {
      const w = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);
      const commandId = w && w.AdmiraFleetMesh && w.AdmiraFleetMesh.commandId ? w.AdmiraFleetMesh.commandId() : String(Date.now());
      return m.json("/action", { method: "POST", headers: { "Content-Type": "application/json" }, commandId, body: JSON.stringify({ machine: eq.maquina, action: relay, arg: dec.arg }) });
    }).then((out) => {
      const r = out.response || {}, x = out.data || {};
      const desconocida = r.status === 400 && /acci[oó]n desconocida/i.test(String(x.error || ""));
      const ok = r.ok && (x.rc === 0 || x.rc == null) && !x.error;
      const texto = desconocida ? "El relay de la flota todavía no tiene la acción «" + relay + "»: hay que actualizar su FleetControl. El encargo ya está enviado."
        : r.status === 401 ? "Sin sesión en la flota: entra una vez en admira.live/control y repite. El encargo ya está enviado."
        : ok ? ((String(x.stdout || x.out || "").trim() || "Hecho.") + " (" + eq.etiqueta + ")")
        : "No se pudo abrir " + nombre + ": " + (x.error || x.stderr || ("HTTP " + r.status)) + ". El encargo ya está enviado.";
      registrar({ fase: "resultado", ok, salida: texto });
      return texto;
    }).catch((e) => {
      const msg = "No se pudo hablar con la flota para abrir " + nombre + ": " + ((e && e.message) || e) + ". El encargo ya está enviado.";
      registrar({ fase: "resultado", ok: false, salida: msg });
      return msg;
    });
  });
}

export async function seguirAperturaTrasMision({ destino, encargo, datos, abrirEntrega, fetchImpl, document: doc }) {
  const decision = planAperturaIdea({ agente: destino.agente, equipo: destino.equipo, entrega: destino.entrega, datos });
  const base = textoTrasMision({ destinoNombre: destino.nombre, encargo, decision });
  if (!(decision && (decision.accion === "abrir-app" || decision.accion === "abrir-cli"))) return { decision, texto: base };
  const abrir = abrirEntrega || ((dec, ag, eq) => abrirRelayIdea(dec, ag, eq, { fetchImpl, document: doc }));
  try {
    const salidaRelay = await Promise.resolve(abrir(decision, destino.agente, destino.equipo));
    return { decision, texto: textoTrasMision({ destinoNombre: destino.nombre, encargo, decision, salidaRelay }) };
  } catch (e) {
    return { decision, texto: base + " No se pudo hablar con la flota para abrir la interfaz: " + ((e && e.message) || e) + ". El encargo ya está enviado." };
  }
}

export function horaAutosave(ms, now = new Date(ms)) {
  try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hour12: false }).format(now); }
  catch { return ""; }
}

const CSS = `
#ideasw{display:none;flex-direction:column;box-sizing:border-box;font:11px 'MS Sans Serif',Tahoma,sans-serif;cursor:default}
#ideasw .id-bar{display:flex;flex-wrap:wrap;gap:3px;padding:3px 2px;align-items:center}
#ideasw .id-bar .btn{min-width:0;height:21px;padding:0 6px;cursor:default}
#ideasw .id-bar select{font:inherit;height:21px;max-width:130px;cursor:default}
#ideasw .id-bar select[data-ideas="agente"]{max-width:92px}
#ideasw .id-bar select[data-ideas="equipo"]{max-width:148px}
#ideasw .id-bar select[data-ideas="entrega"]{max-width:118px}
#ideasw .id-main{flex:1;display:flex;gap:3px;min-height:0;padding:0 2px}
#ideasw .id-pane{background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf,inset 2px 2px #000,inset -2px -2px #c0c0c0;padding:3px;overflow:auto;min-height:0}
#ideasw .id-fold{width:24%;min-width:90px}
#ideasw .id-list{width:30%;min-width:100px}
#ideasw .id-ed{flex:1;display:flex;flex-direction:column;gap:3px;background:#c0c0c0;box-shadow:none;padding:0}
#ideasw .id-it{padding:1px 3px;cursor:default;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ideasw .id-it.on{background:#000080;color:#fff}#ideasw .id-clip{cursor:pointer}#ideasw .id-clip:hover{outline:1px solid #808080;background:#ffffe0}
#ideasw .id-it small{opacity:.75}
#ideasw .id-it[draggable="true"]{cursor:grab}
#ideasw .id-it.id-over{outline:1px dotted #000080}
#ideasw .id-it.id-edit, #ideasw .id-it input.id-ren{cursor:text}
#ideasw input.id-t,#ideasw input.id-new,#ideasw input.id-ren{font:inherit;border:0;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf,inset 2px 2px #000,inset -2px -2px #c0c0c0;padding:3px 4px;background:#fff;color:#000;box-sizing:border-box;width:100%;cursor:text;caret-color:#000}
#ideasw .id-it input.id-ren{width:calc(100% - 4px);padding:0 2px;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff}
#ideasw .id-x{flex:1;resize:none;min-height:60px;font:inherit;border:0;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf,inset 2px 2px #000,inset -2px -2px #c0c0c0;padding:3px 4px;background:#fff;color:#000;box-sizing:border-box;width:100%;overflow:auto;cursor:text;caret-color:#000;outline:none;white-space:pre-wrap;word-wrap:break-word}
#ideasw .id-x[contenteditable="false"]{cursor:default;color:#808080}
#ideasw .id-x img{max-width:100%;max-height:120px;display:block;margin:4px 0;cursor:default}
#ideasw .id-x a{color:#000080;cursor:pointer}
#ideasw .id-adj{display:none;flex-wrap:wrap;gap:4px}
#ideasw .id-adj.on{display:flex}
#ideasw .id-adj .th{position:relative;width:64px;height:48px;background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff}
#ideasw .id-adj .th img{width:100%;height:100%;object-fit:cover;display:block}
#ideasw .id-adj .th .btn{position:absolute;top:0;right:0;min-width:0;width:16px;height:16px;padding:0;line-height:12px}
#ideasw .id-urls{font-size:10px;color:#000080}
#ideasw .id-urls a{color:#000080}
#ideasw .id-h{max-height:72px;overflow:auto;background:#fff;box-shadow:inset 1px 1px #808080,inset -1px -1px #dfdfdf;padding:2px 4px;font-size:10px;color:#000080}
#ideasw .id-st{margin:3px 2px 0;padding:1px 4px;box-shadow:inset 1px 1px #808080,inset -1px -1px #fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ideasw .id-empty{color:#808080;padding:6px}
#ideasMenu{display:none;position:fixed;z-index:9000;width:200px;padding:2px;background:#c0c0c0;box-shadow:inset -1px -1px #000,inset 1px 1px #fff,inset -2px -2px #808080,inset 2px 2px #dfdfdf;font:11px 'MS Sans Serif',Tahoma,sans-serif;cursor:default}
#ideasMenu .mi{height:20px;display:flex;align-items:center;padding:0 10px 0 18px;white-space:nowrap;cursor:default;color:#000}
#ideasMenu .mi.hl{background:#000080;color:#fff}
#ideasMenu .mi.dis{color:#808080;text-shadow:1px 1px #fff}
#ideasMenu .sep{height:7px;margin:2px 3px;border-top:1px solid #808080;border-bottom:1px solid #fff}
`;

const hora = (ms) => { try { return new Date(ms).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };

function reducirImagen(file, maxBytes = IMG_MAX_BYTES) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      let w = im.naturalWidth || 1, h = im.naturalHeight || 1, k = Math.min(1, IMG_MAX_LADO / Math.max(w, h)), q = 0.86, intento = 0;
      const c = document.createElement("canvas"), x = c.getContext("2d");
      const pase = () => {
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        c.toBlob((b) => {
          if (!b) { URL.revokeObjectURL(u); rej(new Error("canvas")); return; }
          if (b.size <= maxBytes || intento >= 6) { URL.revokeObjectURL(u); if (b.size > maxBytes) rej(new Error("grande")); else res(b); return; }
          intento += 1; q = Math.max(0.5, q - 0.1); k *= 0.8; pase();
        }, "image/jpeg", q);
      };
      pase();
    };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("formato")); };
    im.src = u;
  });
}

/** Solo hechos confirmados por Misiones a DeepAgents; nunca por ausencia del encargo. */
export function entregasPendientesIdeas(ideas, misiones) {
  if (!misiones?.ok) return [];
  const hechas = new Set((misiones.carpetas || []).flatMap((c) => c.hechas || [])
    .filter((e) => e.estado === "done").map((e) => Number(e.encargo)));
  return (ideas || []).filter((i) => i.estado === "trabajando" && hechas.has(Number(
    i.historial.slice().reverse().find((e) => e.tipo === "trabajo")?.encargo)));
}

export function puedeTrabajarIdea(idea) {
  return !!idea && ["borrador", "consejo"].includes(idea.estado);
}

export function lineaHistorialIdea(e) {
  const h = new Date(e.cuando).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" });
  const encargo = e.encargo ? " · encargo #" + e.encargo : "";
  return h + " · " + (e.tipo === "trabajo" ? "Puesto a trabajar · Elon Musk + " + e.a + encargo
    : e.tipo === "entrega" ? "Entregado" : e.tipo === "mision" ? "Misión → " + e.a + encargo
    : e.tipo === "consejero" ? "Enviada a " + e.a : e.nota);
}

/** No declara Trabajando hasta que ambos envíos y sus historiales estén confirmados.
 * Los msg_id estables permiten reintentar un envío de respuesta incierta sin duplicarlo. */
export async function arrancarTrabajoIdea({ idea, destino, carpeta = "", post, evento }) {
  if (!puedeTrabajarIdea(idea)) throw new Error("La idea no está disponible para trabajar.");
  if (!agenteEnvio(destino.agente) || !equipoElegible(destino.equipo)) throw new Error("Elige un DeepAgent y una máquina de la lista.");
  if (contieneSecretoIdea(JSON.stringify(idea))) throw new Error("La idea parece contener un secreto: quítalo antes de enviar.");
  const confirmar = async (tipo, body) => {
    const r = await evento({ tipo, ...body });
    if (!r || !r.ok) throw new Error("Envío realizado, pero no se pudo guardar el historial de " + tipo + ". No repitas el envío; revisa la Bandeja.");
  };
  const imgs = (idea.imagenes || []).map((x) => typeof x === "string" ? x : x.url);
  const id = "idea-" + idea.id + "-trabajo";
  let elon;
  try { elon = await post("/api/win95/escribir-consejero", { persona: "musk", maquina: destino.equipo,
    texto: textoParaEnviar(idea, { carpeta }), msg_id: id + "-elon", ...(imgs.length ? { imagenes: imgs } : {}) }); }
  catch { throw new Error("No se confirmó el envío a Elon; no se ha creado misión. Reintenta para comprobar la entrega."); }
  if (!elon?.ok || !(Number(elon.encargo) > 0) || elon.turno && elon.turno.entrega !== "entregado") throw new Error("Elon no ha confirmado la recepción de la idea: " + (elon?.error || "sin confirmación de entrega; revisa la Bandeja"));
  await confirmar("consejero", { a: "Elon Musk", encargo: elon.encargo || 0 });
  let mision;
  try { mision = await post("/api/win95/arquitecto", cuerpoMisionIdea({ ...destino,
    accion: textoParaEnviar(idea, { carpeta, para: "mision" }), msg_id: id + "-mision", imagenes: imgs })); }
  catch { throw new Error("Elon ha recibido la idea; no se confirmó la misión. Reintenta para comprobarla."); }
  if (!mision?.ok || !mision.encargo) throw new Error("Elon ha recibido la idea; misión no creada: " + (mision?.error || "sin número de encargo"));
  await confirmar("mision", { a: destino.nombre, encargo: mision.encargo });
  await confirmar("trabajo", { a: destino.nombre, encargo: mision.encargo });
  return mision;
}

export function crearIdeas(env) {
  const doc = env.document || document;
  const st = { carpetas: [], ideas: [], sel: CARPETA_RAIZ, idea: null, cargado: false, ocupado: false };
  let w = null, menu = null, timerAuto = 0, guardadoPendiente = false, trabajando = false;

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
  function destinoElegido() {
    if (!w) return { agente: AGENTE_DEFECTO, equipo: EQUIPO_DEFECTO, entrega: ENTREGA_DEFECTO, nombre: etiquetaDestinoIdea(AGENTE_DEFECTO, EQUIPO_DEFECTO, ENTREGA_DEFECTO) };
    const ag = w.querySelector('[data-ideas="agente"]'), eq = w.querySelector('[data-ideas="equipo"]'), en = w.querySelector('[data-ideas="entrega"]');
    const agente = (ag && ag.value) || AGENTE_DEFECTO, equipo = (eq && eq.value) || EQUIPO_DEFECTO, entrega = (en && en.value) || ENTREGA_DEFECTO;
    return { agente, equipo, entrega, nombre: etiquetaDestinoIdea(agente, equipo, entrega) };
  }

  function crearVentana() {
    if (!doc.getElementById("ideasCss")) { const s = doc.createElement("style"); s.id = "ideasCss"; s.textContent = CSS; doc.head.appendChild(s); }
    w = doc.createElement("div"); w.id = "ideasw"; w.className = "win"; w.setAttribute("aria-label", "Nuevas Ideas");
    Object.assign(w.style, { left: "50px", top: "26px", width: "640px", height: "420px" });
    w.innerHTML = '<div class="tb"><span data-ico="folder"></span><span class="t">Nuevas Ideas</span><span class="x" data-ideas="min">_</span><span class="x gap" data-ideas="close">×</span></div>' +
      '<div class="id-bar"><button class="btn" data-ideas="carpeta" title="Crear una carpeta con información">Nueva carpeta</button>' +
      '<button class="btn" data-ideas="idea" title="Crear una idea en la carpeta abierta">Nueva idea</button>' +
      '<button class="btn" data-ideas="guardar">Guardar</button><button class="btn" data-ideas="borrar">Borrar</button>' +
      '<select data-ideas="cons" title="Consejero" aria-label="Consejero">' + CONSEJEROS.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join("") + '</select>' +
      '<button class="btn" data-ideas="enviar" title="Mandar la idea al consejero para trabajarla juntos">Al consejero</button>' +
      '<button class="btn" data-ideas="trabajar" title="Poner la idea a trabajar con El Creativo">Trabajar</button></div>' +
      '<div class="id-bar"><select data-ideas="agente" title="DeepAgent" aria-label="DeepAgent">' + opcionesAgentes() + '</select>' +
      '<select data-ideas="equipo" title="Máquina donde se ejecuta la misión" aria-label="Máquina">' + opcionesEquipos() + '</select>' +
      '<select data-ideas="entrega" title="Interfaz: Desktop App (DeepAgent) o CLI (subAgente)" aria-label="Interfaz">' + opcionesEntrega() + '</select>' +
      '<button class="btn" data-ideas="mision" title="Crear un encargo real para el DeepAgent en la máquina e interfaz elegidas">Convertir en misión</button></div>' +
      '<div class="id-main"><div class="id-pane id-fold" role="tree"></div><div class="id-pane id-list" role="listbox"></div>' +
      '<div class="id-pane id-ed"><input class="id-t" maxlength="120" placeholder="Título de la idea"><div class="id-x" contenteditable="true" spellcheck="false" data-placeholder="Información, enlaces, notas… (sin contraseñas ni tokens). Pega imágenes con Ctrl+V o con el botón derecho."></div><div class="id-adj" aria-label="Imágenes de la idea"></div><div class="id-urls"></div><div class="id-h"></div></div></div>' +
      '<div class="id-st">Nuevas Ideas: el texto se guarda solo. Elige DeepAgent, máquina e interfaz para convertir en misión.</div>';
    env.desk().appendChild(w);
    w.querySelectorAll("[data-ico]").forEach((el) => { if (!el.firstChild && env.icons && env.icons[el.getAttribute("data-ico")]) el.innerHTML = env.icons[el.getAttribute("data-ico")]; });
    try { env.makeDraggable(w.querySelector(".tb"), w); } catch (_) {}
    try { env.attachResize && env.attachResize(w); } catch (_) {}
    w.addEventListener("pointerdown", () => { try { env.focusWin(w); } catch (_) {} });
    w.addEventListener("click", onClick);
    w.addEventListener("dblclick", onDblClick);
    w.addEventListener("input", onInput);
    w.addEventListener("focusout", (e) => { if (e.target && (e.target.classList.contains("id-t") || e.target.classList.contains("id-x"))) programarAuto(0); });
    const ed = w.querySelector(".id-x");
    ed.addEventListener("paste", onPaste);
    ed.addEventListener("contextmenu", onCtx);
    w.addEventListener("dragstart", onDragStart);
    w.addEventListener("dragover", onDragOver);
    w.addEventListener("dragleave", onDragLeave);
    w.addEventListener("drop", onDrop);
    return w;
  }

  function cerrarMenu() { if (menu) menu.style.display = "none"; }
  function menuIdeas() {
    if (menu) return menu;
    menu = doc.createElement("div"); menu.id = "ideasMenu"; menu.setAttribute("role", "menu");
    menu.innerHTML = '<div class="mi" data-cmd="bold">Negrita</div><div class="mi" data-cmd="italic">Cursiva</div><div class="mi" data-cmd="underline">Subrayado</div><div class="sep"></div><div class="mi" data-cmd="img">Pegar imagen</div><div class="mi" data-cmd="url">Pegar URL</div><div class="sep"></div><div class="mi" data-cmd="enviar">Enviar al consejero</div><div class="mi" data-cmd="mision">Convertir en misión</div>';
    (env.desk && env.desk() || doc.body).appendChild(menu);
    menu.addEventListener("mouseover", (e) => { const it = e.target.closest(".mi"); if (!it || it.classList.contains("dis")) return; menu.querySelectorAll(".mi").forEach((x) => x.classList.remove("hl")); it.classList.add("hl"); });
    menu.addEventListener("click", (e) => {
      const it = e.target.closest(".mi"); if (!it || it.classList.contains("dis")) return;
      const cmd = it.getAttribute("data-cmd"); cerrarMenu();
      if (cmd === "bold" || cmd === "italic" || cmd === "underline") { try { doc.execCommand(cmd); } catch (_) {} programarAuto(); return; }
      if (cmd === "img") { pegarImagenPortapapeles(); return; }
      if (cmd === "url") { pegarUrlPortapapeles(); return; }
      if (cmd === "enviar") { enviarOMision("enviar"); return; }
      if (cmd === "mision") { enviarOMision("mision"); return; }
    });
    doc.addEventListener("pointerdown", (e) => { if (menu && !menu.contains(e.target)) cerrarMenu(); }, true);
    return menu;
  }
  function onCtx(e) {
    e.preventDefault(); e.stopPropagation();
    const m = menuIdeas();
    const hay = !!ideaSel();
    m.querySelectorAll(".mi").forEach((it) => { const c = it.getAttribute("data-cmd"); it.classList.toggle("dis", !hay && (c === "enviar" || c === "mision" || c === "img" || c === "url" || c === "bold" || c === "italic" || c === "underline")); it.classList.remove("hl"); });
    m.style.display = "block";
    const x = Math.min(e.clientX, (doc.documentElement.clientWidth || 800) - 210), y = Math.min(e.clientY, (doc.documentElement.clientHeight || 600) - 180);
    m.style.left = x + "px"; m.style.top = y + "px";
  }

  function recogerCampos() {
    const i = ideaSel(); if (!i || !w) return null;
    const titulo = w.querySelector(".id-t").value;
    const html = w.querySelector(".id-x").innerHTML;
    const texto = textoPlano(html);
    return { id: i.id, titulo, texto, html: sanitizarHtml(html), imagenes: i.imagenes || [], enlaces: i.enlaces || [] };
  }
  function haCambiado(cam) {
    const i = ideaSel(); if (!i || !cam) return false;
    const htmlI = i.html || (i.texto ? esc(i.texto).replace(/\n/g, "<br>") : "");
    return cam.titulo !== i.titulo || cam.texto !== (i.texto || "") || sanitizarHtml(cam.html) !== sanitizarHtml(htmlI);
  }
  function programarAuto(ms) {
    guardadoPendiente = true;
    if (timerAuto) clearTimeout(timerAuto);
    timerAuto = setTimeout(() => { timerAuto = 0; autoguardar(); }, ms == null ? AUTOGUARDADO_MS : ms);
  }
  function autoguardar() {
    const cam = recogerCampos(); if (!cam) { guardadoPendiente = false; return Promise.resolve(null); }
    if (!haCambiado(cam)) { guardadoPendiente = false; return Promise.resolve({ ok: true }); }
    return op({ op: "editar", id: cam.id, titulo: cam.titulo, texto: cam.texto, html: cam.html, imagenes: cam.imagenes, enlaces: cam.enlaces }, () => {
      guardadoPendiente = false;
      estado("Guardado automáticamente " + horaAutosave(Date.now()) + ".");
    });
  }
  function onInput(e) {
    if (e.target && (e.target.classList.contains("id-t") || e.target.classList.contains("id-x"))) programarAuto();
  }

  function pintarAdjuntos(i) {
    const box = w.querySelector(".id-adj"), urls = w.querySelector(".id-urls");
    const imgs = (i && i.imagenes) || [], links = (i && i.enlaces) || [];
    box.innerHTML = imgs.map((im, n) => `<div class="th"><img src="${esc(im.url)}" alt="imagen ${n + 1}"><button class="btn" type="button" data-ideas="quita-img" data-n="${n}" title="Quitar imagen">×</button></div>`).join("");
    box.classList.toggle("on", imgs.length > 0);
    const iaLink=links.find(u=>/[?&]howto=/.test(u));
    const iaId=iaLink ? new URL(iaLink).searchParams.get("howto") : null;
    urls.innerHTML = (iaId ? botonesHowto(iaId)+"<br>" : "") + (links.length ? "URLs: " + links.map((u, n) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a> <button class="btn" type="button" data-ideas="quita-url" data-n="${n}" style="min-width:0;height:16px;padding:0 4px">×</button>`).join(" · ") : "");
  }

  function pintar() {
    if (!w) return;
    const n = contarPorCarpeta(st);
    const fold = w.querySelector(".id-fold");
    const editando = fold.querySelector("input.id-ren");
    if (!(editando && editando.closest("[data-carpeta]"))) {
      let h = st.carpetas.map((c) => `<div class="id-it${c.id === st.sel ? " on" : ""}" data-carpeta="${esc(c.id)}" title="${esc(c.nombre)} — doble clic para renombrar">📁 <span class="id-lab">${esc(c.nombre)}</span>${n[c.id] ? " (" + n[c.id] + ")" : ""}</div>`).join("");
      if (st.nuevaCarpeta) h += '<div style="padding:3px 0"><input class="id-new" maxlength="60" placeholder="Nombre de la carpeta"><button class="btn" data-ideas="carpeta-ok" style="min-width:0;height:19px;margin-top:2px">Crear</button> <button class="btn" data-ideas="carpeta-no" style="min-width:0;height:19px">Cancelar</button></div>';
      fold.innerHTML = h || '<div class="id-empty">Sin carpetas</div>';
    }
    const list = w.querySelector(".id-list");
    if (!(list.querySelector("input.id-ren"))) {
      const ideas = st.ideas.filter((i) => i.carpeta === st.sel).sort((a, b) => (b.editada || 0) - (a.editada || 0));
      list.innerHTML = ideas.length ? ideas.map((i) => `<div class="id-it${i.id === st.idea ? " on" : ""}" data-idea="${esc(i.id)}" draggable="true" title="${esc(i.titulo)} — arrastra a otra carpeta; doble clic para renombrar">💡 ${clipPlan(i)}<span class="id-lab">${esc(i.titulo)}</span> <small>· ${esc(ESTADOS_IDEA[i.estado] || "")}</small></div>`).join("")
        : `<div class="id-empty">${st.cargado ? "Carpeta vacía. Pulsa «Nueva idea»." : "Inicia sesión en admira.live para ver tus ideas."}</div>`;
    }
    const i = ideaSel();
    w.querySelector('[data-ideas="trabajar"]').disabled = trabajando || !puedeTrabajarIdea(i);
    const t = w.querySelector(".id-t"), x = w.querySelector(".id-x"), hh = w.querySelector(".id-h");
    t.disabled = !i || trabajando; x.setAttribute("contenteditable", i && !trabajando ? "true" : "false");
    if (!i) { t.value = ""; x.innerHTML = ""; t._para = ""; hh.textContent = "Elige o crea una idea."; pintarAdjuntos(null); }
    else {
      if (t._para !== i.id) {
        t.value = i.titulo; t._para = i.id;
        x.innerHTML = i.html || (i.texto ? esc(i.texto).replace(/\n/g, "<br>") : "");
      }
      hh.innerHTML = (i.historial.length ? i.historial.slice().reverse().map((e) => esc(lineaHistorialIdea(e))).join("<br>") : "Estado: " + esc(ESTADOS_IDEA[i.estado]) + " · sin envíos todavía.");
      pintarAdjuntos(i);
    }
    if (st.nuevaCarpeta) { const inp = fold.querySelector(".id-new"); if (inp) { inp.focus(); inp.onkeydown = (e) => { if (e.key === "Enter") crearCarpeta(); if (e.key === "Escape") { st.nuevaCarpeta = false; pintar(); } }; } }
  }

  async function actualizarEntregas() {
    if (!st.ideas.some((i) => i.estado === "trabajando")) return;
    try {
      const r = await fetch("/api/win95/misiones", { credentials: "same-origin", cache: "no-store" });
      if (!r.ok) return;
      for (const i of entregasPendientesIdeas(st.ideas, await r.json())) {
        await op({ op: "evento", id: i.id, tipo: "entrega" });
      }
    } catch (_) { /* Sin dato confirmado se conserva Trabajando. Sin sondeo periódico. */ }
  }
  function cargar() {
    estado("Cargando Nuevas Ideas…");
    return fetch("/api/win95/ideas-tag?escanear=1", {credentials:"same-origin",cache:"no-store"}).catch(() => null).then(() => req("GET")).then((j) => { if (j && j.ok) { aplicarDatos(j); estado(st.ideas.length + " ideas en " + st.carpetas.length + " carpetas."); } else estado("No cargadas: " + ((j && j.error) || "error")); pintar(); return actualizarEntregas(); })
      .catch(() => { estado("No cargadas: sin conexión."); pintar(); });
  }
  function op(body, ok) {
    if (st.ocupado) return new Promise((res) => { const t = setInterval(() => { if (!st.ocupado) { clearInterval(t); res(op(body, ok)); } }, 50); });
    st.ocupado = true;
    return req("POST", body).then((j) => { st.ocupado = false; if (j && j.ok) { aplicarDatos(j); if (ok) ok(j); } else estado("No guardado: " + ((j && j.error) || "error")); pintar(); return j; })
      .catch(() => { st.ocupado = false; estado("No guardado: sin conexión."); });
  }
  function crearCarpeta() {
    const inp = w.querySelector(".id-new"); const nombre = inp ? inp.value.trim() : "";
    if (nombre.length < 2) { estado("Pon un nombre a la carpeta."); return; }
    op({ op: "carpeta", nombre }, (j) => { st.nuevaCarpeta = false; st.sel = j.item.id; st.idea = null; estado("Carpeta «" + j.item.nombre + "» creada."); });
  }
  function guardar() { return autoguardar(); }

  function editarInline(el, valor, alOk) {
    if (!el || el.querySelector("input.id-ren")) return;
    const lab = el.querySelector(".id-lab") || el;
    const inp = doc.createElement("input"); inp.className = "id-ren"; inp.maxLength = 120; inp.value = valor;
    const fin = (ok) => { const v = inp.value; if (inp.parentNode) { if (lab !== el) { inp.replaceWith(lab); } else { inp.remove(); } } if (ok) alOk(v); else pintar(); };
    inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); fin(true); } if (e.key === "Escape") { e.preventDefault(); fin(false); } });
    inp.addEventListener("blur", () => fin(true));
    inp.addEventListener("click", (e) => e.stopPropagation());
    lab.replaceWith(inp); inp.focus(); inp.select();
  }

  function onDblClick(e) {
    const c = e.target.closest("[data-carpeta]");
    if (c) {
      const id = c.getAttribute("data-carpeta");
      const actual = carpetaNombre(id);
      editarInline(c, actual, (nombre) => {
        if (!nombre || nombre.trim().length < 2 || nombre.trim() === actual) { pintar(); return; }
        op({ op: "renombrar-carpeta", id, nombre: nombre.trim() }, () => estado("Carpeta renombrada a «" + nombre.trim() + "»."));
      });
      return;
    }
    const idel = e.target.closest("[data-idea]");
    if (idel) {
      const id = idel.getAttribute("data-idea");
      const idea = st.ideas.find((x) => x.id === id); if (!idea) return;
      editarInline(idel, idea.titulo, (titulo) => {
        op({ op: "editar", id, titulo }, () => estado("Título guardado."));
      });
    }
  }

  function onDragStart(e) {
    const it = e.target.closest("[data-idea]"); if (!it) return;
    e.dataTransfer.setData("text/idea-id", it.getAttribute("data-idea"));
    e.dataTransfer.effectAllowed = "move";
  }
  function onDragOver(e) {
    const c = e.target.closest("[data-carpeta]"); if (!c) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    w.querySelectorAll(".id-it.id-over").forEach((x) => x.classList.remove("id-over"));
    c.classList.add("id-over");
  }
  function onDragLeave(e) {
    const c = e.target.closest("[data-carpeta]"); if (c) c.classList.remove("id-over");
  }
  function onDrop(e) {
    const c = e.target.closest("[data-carpeta]"); if (!c) return;
    e.preventDefault(); c.classList.remove("id-over");
    const id = e.dataTransfer.getData("text/idea-id"); const carpeta = c.getAttribute("data-carpeta");
    const idea = st.ideas.find((x) => x.id === id); if (!idea || idea.carpeta === carpeta) return;
    Promise.resolve(autoguardar()).then(() => {
      op({ op: "editar", id, carpeta }, () => estado("Idea movida a «" + carpetaNombre(carpeta) + "»."));
    });
  }

  function añadirImagenUrl(url) {
    const i = ideaSel(); if (!i || !url) return;
    const imagenes = normalizarImagenes((i.imagenes || []).concat([{ url }]));
    const ed = w.querySelector(".id-x");
    if (ed && ed.getAttribute("contenteditable") === "true") {
      try { doc.execCommand("insertHTML", false, '<img src="' + esc(url) + '" alt="">'); } catch (_) { ed.insertAdjacentHTML("beforeend", '<img src="' + esc(url) + '" alt="">'); }
    }
    op({ op: "editar", id: i.id, titulo: w.querySelector(".id-t").value, texto: textoPlano(ed.innerHTML), html: sanitizarHtml(ed.innerHTML), imagenes, enlaces: i.enlaces }, () => estado("Imagen pegada y guardada automáticamente " + horaAutosave(Date.now()) + "."));
  }
  function añadirEnlace(url) {
    const i = ideaSel(); if (!i) return;
    const u = urlEnlaceOk(url); if (!u) { estado("Eso no parece una URL https."); return; }
    const enlaces = normalizarEnlaces((i.enlaces || []).concat([u]));
    const ed = w.querySelector(".id-x");
    if (ed && ed.getAttribute("contenteditable") === "true") {
      try { doc.execCommand("insertHTML", false, '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(u) + "</a> "); } catch (_) {}
    }
    op({ op: "editar", id: i.id, titulo: w.querySelector(".id-t").value, texto: textoPlano(ed.innerHTML), html: sanitizarHtml(ed.innerHTML), imagenes: i.imagenes, enlaces }, () => estado("URL pegada y guardada automáticamente " + horaAutosave(Date.now()) + "."));
  }
  function subirBlob(blob) {
    return fetch("/api/chat/adjunto", { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "content-type": (blob && blob.type) || "image/jpeg", accept: "application/json" }, body: blob })
      .then((r) => r.json().catch(() => ({})).then((j) => { if (r.status === 401) throw new Error("inicia sesión en admira.live"); if (!j || !j.ok || !j.url) throw new Error((j && j.error) || ("HTTP " + r.status)); return j.url; }));
  }
  function pegarArchivoImagen(file) {
    const i = ideaSel(); if (!i) { estado("Elige una idea primero."); return; }
    if ((i.imagenes || []).length >= MAX_IMAGENES) { estado("Como máximo " + MAX_IMAGENES + " imágenes por idea."); return; }
    if (!file || !/^image\//i.test(file.type || "") || /svg/i.test(file.type || "")) { estado("Solo se aceptan imágenes (JPEG, PNG, WebP o GIF)."); return; }
    estado("Preparando la imagen…");
    reducirImagen(file).then((b) => subirBlob(b)).then((url) => añadirImagenUrl(url)).catch((e) => estado("No se pudo pegar la imagen: " + (e && e.message || "error")));
  }
  function onPaste(e) {
    const cd = e.clipboardData; if (!cd) return;
    let img = null;
    if (cd.items) { for (let i = 0; i < cd.items.length; i++) { if (cd.items[i].kind === "file" && /^image\//i.test(cd.items[i].type)) { img = cd.items[i].getAsFile(); break; } } }
    if (img) { e.preventDefault(); pegarArchivoImagen(img); return; }
    const tx = (cd.getData && cd.getData("text/plain") || "").trim();
    if (urlEnlaceOk(tx)) { e.preventDefault(); añadirEnlace(tx); }
  }
  function pegarImagenPortapapeles() {
    if (navigator.clipboard && navigator.clipboard.read) {
      navigator.clipboard.read().then((items) => {
        for (const it of items) {
          const tipo = (it.types || []).find((t) => /^image\//.test(t));
          if (tipo) { it.getType(tipo).then((b) => pegarArchivoImagen(new File([b], "pegado.jpg", { type: b.type || "image/jpeg" }))); return; }
        }
        estado("No hay una imagen en el portapapeles. Cópiala y vuelve a pegar, o usa Ctrl+V sobre el texto.");
      }).catch(() => estado("No pude leer el portapapeles. Prueba Ctrl+V sobre el texto de la idea."));
    } else estado("Pega la imagen con Ctrl+V sobre el texto de la idea.");
  }
  function pegarUrlPortapapeles() {
    const leer = navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject();
    leer.then((tx) => añadirEnlace(tx)).catch(() => estado("No pude leer el portapapeles. Pega la URL con Ctrl+V sobre el texto."));
  }

  function urlsDeIdea(idea) { return normalizarImagenes(idea && idea.imagenes).map((x) => x.url); }

  async function trabajarIdea() {
    if (trabajando || !puedeTrabajarIdea(ideaSel())) return;
    trabajando = true; pintar();
    try {
      const guardado = await autoguardar();
      if (!guardado || !guardado.ok) throw new Error("No se pudo autoguardar; no se ha enviado la idea.");
      const idea = ideaSel(), destino = destinoElegido();
      estado("Poniendo la idea a trabajar con Elon Musk + " + destino.nombre + "…");
      const resultado = await arrancarTrabajoIdea({ idea, destino, carpeta: carpetaNombre(idea.carpeta), post: postJson,
        evento: (body) => op({ op: "evento", id: idea.id, ...body }) });
      estado("Trabajando · Elon Musk + " + destino.nombre + " · encargo #" + resultado.encargo);
      try { env.onMision && env.onMision(); } catch (_) {}
      let datos = null;
      try { datos = typeof env.equiposDatos === "function" ? env.equiposDatos() : env.equiposDatos; } catch (_) {}
      const dec = planAperturaIdea({ ...destino, datos });
      if (dec && ["abrir-app", "abrir-cli"].includes(dec.accion)) {
        const abrir = env.abrirEntrega || ((decision, ag, eq) => abrirRelayIdea(decision, ag, eq, { document: doc }));
        try { await abrir(dec, destino.agente, destino.equipo); }
        catch (_) { estado("Trabajando · encargo #" + resultado.encargo + ". No se pudo abrir la interfaz del DeepAgent; el encargo ya está enviado."); }
      }
    } catch (e) { estado("No se pudo completar Trabajar: " + e.message); }
    finally { trabajando = false; pintar(); }
  }

  function enviarOMision(act) {
    const i = ideaSel(); if (!i) { estado("Elige una idea primero."); return; }
    Promise.resolve(autoguardar()).then(() => {
      const idea = ideaSel(); if (!idea) return;
      if (act === "enviar") {
        const sel = w.querySelector('[data-ideas="cons"]'), persona = sel.value, nombre = sel.options[sel.selectedIndex].text;
        estado("Enviando a " + nombre + "…");
        const body = { persona, maquina: "macstudio", texto: textoParaEnviar(idea, { carpeta: carpetaNombre(idea.carpeta) }), msg_id: "idea-" + idea.id + "-" + Date.now() };
        const imgs = urlsDeIdea(idea); if (imgs.length) body.imagenes = imgs;
        postJson("/api/win95/escribir-consejero", body)
          .then((j) => { if (j && j.ok) op({ op: "evento", id: idea.id, tipo: "consejero", a: nombre }, () => estado("Enviada a " + nombre + ". La respuesta llega a la Bandeja.")); else estado("No enviada: " + ((j && j.error) || "error")); })
          .catch(() => estado("No enviada: sin conexión."));
      } else {
        const d = destinoElegido();
        if (!agenteEnvio(d.agente) || !equipoElegible(d.equipo)) { estado("Elige un DeepAgent y una máquina de la lista."); return; }
        estado("Creando misión para " + d.nombre + "…");
        postJson("/api/win95/arquitecto", cuerpoMisionIdea({ agente: d.agente, equipo: d.equipo, entrega: d.entrega, accion: textoParaEnviar(idea, { carpeta: carpetaNombre(idea.carpeta), para: "mision" }), msg_id: ("idea" + Date.now()).slice(0, 60), imagenes: urlsDeIdea(idea) }))
          .then((j) => {
            if (!(j && j.ok)) { estado("Misión no creada: " + ((j && j.error) || "error")); return; }
            let datos = null;
            try { datos = typeof env.equiposDatos === "function" ? env.equiposDatos() : env.equiposDatos; } catch (_) {}
            const dec = planAperturaIdea({ agente: d.agente, equipo: d.equipo, entrega: d.entrega, datos });
            const base = textoTrasMision({ destinoNombre: d.nombre, encargo: j.encargo, decision: dec });
            op({ op: "evento", id: idea.id, tipo: "mision", a: d.nombre, encargo: j.encargo || 0 });
            estado(base);
            try { env.onMision && env.onMision(); } catch (_) {}
            if (dec && (dec.accion === "abrir-app" || dec.accion === "abrir-cli")) {
              const abrir = env.abrirEntrega || ((decision, ag, eq) => abrirRelayIdea(decision, ag, eq, { document }));
              Promise.resolve(abrir(dec, d.agente, d.equipo)).then((t) => {
                estado(textoTrasMision({ destinoNombre: d.nombre, encargo: j.encargo, decision: dec, salidaRelay: t }));
              }).catch((e) => {
                estado(base + " No se pudo hablar con la flota para abrir la interfaz: " + ((e && e.message) || e) + ". El encargo ya está enviado.");
              });
            }
          })
          .catch(() => estado("Misión no creada: sin conexión."));
      }
    });
  }

  function onClick(e) {
    if (trabajando) return;
    const a = e.target.closest("[data-ideas]"), act = a && a.getAttribute("data-ideas");
    if (act === "adjuntos") { try { env.abrirAdjuntos && env.abrirAdjuntos(a.getAttribute("data-stock")); } catch (_) {} return; }
    if (act === "quita-img") {
      const i = ideaSel(); if (!i) return;
      const imagenes = (i.imagenes || []).filter((_, n) => n !== Number(a.getAttribute("data-n")));
      op({ op: "editar", id: i.id, imagenes }, () => estado("Imagen quitada."));
      return;
    }
    if (act === "quita-url") {
      const i = ideaSel(); if (!i) return;
      const enlaces = (i.enlaces || []).filter((_, n) => n !== Number(a.getAttribute("data-n")));
      op({ op: "editar", id: i.id, enlaces }, () => estado("URL quitada."));
      return;
    }
    const c = e.target.closest("[data-carpeta]"), id = e.target.closest("[data-idea]");
    if (c && !e.target.closest("input.id-ren")) { Promise.resolve(autoguardar()).then(() => { st.sel = c.getAttribute("data-carpeta"); st.idea = null; pintar(); }); return; }
    if (id && !e.target.closest("input.id-ren")) { Promise.resolve(autoguardar()).then(() => { st.idea = id.getAttribute("data-idea"); pintar(); }); return; }
    if (!act) return;
    if (act === "close") { cerrar(); return; }
    if (act === "min") { try { env.minimize("ideasw"); } catch (_) {} return; }
    if (act === "carpeta") { st.nuevaCarpeta = true; pintar(); return; }
    if (act === "carpeta-ok") { crearCarpeta(); return; }
    if (act === "carpeta-no") { st.nuevaCarpeta = false; pintar(); return; }
    if (act === "idea") { Promise.resolve(autoguardar()).then(() => { op({ op: "idea", carpeta: st.sel, titulo: "", texto: "" }, (j) => { st.idea = j.item.id; estado("Idea creada: se guardará sola al escribir. El título puede salir de las primeras palabras."); setTimeout(() => { const t = w.querySelector(".id-t"); if (t) t.focus(); }, 0); }); }); return; }
    if (act === "guardar") { guardar(); return; }
    if (act === "borrar") {
      const i = ideaSel();
      if (i) { op({ op: "borrar", id: i.id }, () => { st.idea = null; estado("Idea borrada."); }); return; }
      if (st.sel !== CARPETA_RAIZ) op({ op: "borrar-carpeta", id: st.sel }, () => { st.sel = CARPETA_RAIZ; estado("Carpeta borrada."); });
      return;
    }
    if (act === "trabajar") { trabajarIdea(); return; }
    if (act === "enviar" || act === "mision") enviarOMision(act);
  }

  function abrir() {
    if (!w) crearVentana();
    w.style.display = "flex"; w.setAttribute("data-display", "flex");
    try { env.addTask("ideasw", "Nuevas Ideas", "folder", [w]); } catch (_) {}
    try { env.focusWin(w); } catch (_) {}
    pintar(); cargar();
    return w;
  }
  function cerrar() {
    Promise.resolve(autoguardar()).finally(() => { if (w) w.style.display = "none"; cerrarMenu(); try { env.removeTask("ideasw"); } catch (_) {} });
  }
  return { abrir, cerrar, estado: st, cargar };
}
