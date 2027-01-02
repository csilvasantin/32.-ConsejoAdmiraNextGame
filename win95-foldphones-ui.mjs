/** Fichas, instrucciones y demo de FoldPhones. */
import { FP_DISPOSITIVOS, fpDispositivo, fpResolucion } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";
import { fpEsteNavegador, fpAsociarNavegador } from "./win95-foldphones-navegador.mjs?v=20270102-fp-remoto1";
import { abrirRemotarFoldPhones } from "./win95-foldphones-remoto-ui.mjs?v=20270102-fp-remoto1";
export { abrirRemotarFoldPhones };

export function datosNavegadorFoldPhones(e) {
  const p = fpDispositivo(e), d = p && ultimoEstado?.dispositivos?.[p.gemelo];
  if (!d) return null;
  const propio = fpEsteNavegador() === p.gemelo;
  return d.canal === "win95" || propio ? { ...d, propio, texto: (propio ? t("Este navegador", "This browser") + " · " : "") + estadoConexion(d),
    senal: d.ultimaSenal ? t("Última señal: ", "Last signal: ") + hora(d.ultimaSenal) + " (Madrid)" : "" } : null;
}
export async function asociarFoldPhones(e) {
  const p = fpDispositivo(e);
  if (!p) return;
  const ok = await fpAsociarNavegador(p.gemelo);
  try { await pedir(fetch); } catch {}
  window.dispatchEvent(new Event("foldphones-cambio"));
  if (!ok) window.alert(t("No se pudo enviar la señal. Revisa tu sesión y vuelve a intentarlo.", "Could not send the signal. Check your session and try again."));
}

const en = () => /^en\b/i.test(globalThis.document?.documentElement?.getAttribute?.("lang") || "");
export const t = (es, inglés) => {
  const api = globalThis.AdmiraIdioma;
  if (api && typeof api.t === "function") {
    try { return api.t(es, inglés); } catch {}
  }
  return en() ? inglés : es;
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
let ultimoEstado = null;
export function estadoTextoFoldPhones(e) {
  const p = fpDispositivo(e);
  return p && ultimoEstado?.dispositivos?.[p.gemelo] ? estadoConexion(ultimoEstado.dispositivos[p.gemelo]) : "";
}
const API = "/api/win95/foldphones";
const dic = {
  "El player de este móvil no admite texto libre. La instrucción queda guardada sin enviar.": "This phone's player does not support free text. The instruction is saved but not sent.",
  "El player de este móvil no admite esta acción con el valor indicado. La instrucción queda guardada sin enviar.": "This phone's player does not support this action with the given value. The instruction is saved but not sent.",
  "La app Android del Fold no admite esta acción. La instrucción queda guardada sin enviar.": "The Fold Android app does not support this action. The instruction is saved but not sent.",
  "Este contenido no tiene una etiqueta exclusiva que pueda reproducir la app Android del Fold.": "This content has no unique tag that the Fold Android app can play.",
  "El canal está ocupado; se volverá a intentar.": "The channel is busy; it will be retried.",
  "El canal rechazó la instrucción.": "The channel rejected the instruction.",
  "No se pudo confirmar si el canal recibió la instrucción. No se reenvía automáticamente para evitar duplicados.": "Could not confirm whether the channel received the instruction. It is not resent automatically to avoid duplicates.",
  "El canal no confirmó la recepción.": "The channel did not confirm receipt.",
  "En la cola del canal real; esperando confirmación del móvil.": "In the actual channel queue; waiting for confirmation from the phone.",
  "Confirmado por el móvil.": "Confirmed by the phone.",
  "El móvil indica que la instrucción falló.": "The phone reports that the instruction failed.",
  "Cancelada en Win95.": "Cancelled in Win95.",
  "En espera de que Win95 del móvil recoja la instrucción.": "Waiting for the phone's Win95 to collect the instruction.",
  "Recogida por Win95 del móvil; esperando confirmación.": "Collected by the phone's Win95; waiting for confirmation.",
  "Entregada a Win95 del móvil.": "Delivered to the phone's Win95.",
  "Aviso mostrado en Win95 del móvil.": "Notice shown in the phone's Win95.",
  "Captura de la vista de Win95; el navegador no permite capturar automáticamente la pantalla real.": "Capture of the Win95 view; the browser cannot automatically capture the actual screen.",
  "Captura de la pantalla real del móvil.": "Capture of the phone's actual screen.",
  "Confirmado por Win95 del móvil.": "Confirmed by the phone's Win95.",
  "Entregada a Win95; el móvil espera que pulses para reproducir el contenido.": "Delivered to Win95; the phone is waiting for you to press play.",
  "Enlace entregado a Win95 del móvil; puedes abrirlo desde el aviso.": "Link delivered to the phone's Win95; you can open it from the notice.",
  "Página abierta en una ventana de Win95 del móvil.": "Page opened in a Win95 window on the phone.",
  "El móvil no pudo ejecutar la instrucción en Win95.": "The phone could not execute the instruction in Win95.",
  "Ventana abierta en Win95 del móvil.": "Window opened in the phone's Win95.",
  "Demo abierta en Win95 del móvil.": "Demo opened in the phone's Win95.",
  "Móvil sin conexión. Se enviará cuando vuelva a estar conectado y Win95 consulte la cola.": "Phone offline. It will be sent when the phone reconnects and Win95 checks the queue.",
};
function traducir(s) {
  if (!s) return "";
  if (dic[s]) return t(s, dic[s]);
  if (s.includes(" · ")) return s.split(" · ").map((x) => dic[x] ? t(x, dic[x]) : x).join(" · ");
  return s;
}
function transTexto(s) {
  const v = String(s || "");
  const fixed = { "Silenciar": "Mute", "Activar sonido": "Unmute", "Captura": "Screenshot" };
  if (fixed[v]) return t(v, fixed[v]);
  for (const [a, b] of [["Girar ", "Rotate "], ["Abrir URL: ", "Open URL: "], ["Reproducir etiqueta: ", "Play tag: "], ["Reproducir: ", "Play: "]])
    if (v.startsWith(a)) return t(a, b) + v.slice(a.length);
  return v;
}
const estadoOrden = (s) => ({
  en_cola: t("En cola", "Queued"), enviando: t("En cola", "Queued"), entregada: t("Entregada", "Delivered"),
  ejecutada: t("Ejecutada", "Executed"), fallida: t("Fallida", "Failed"), cancelada: t("Cancelada", "Cancelled"),
  incierta: t("Sin confirmar", "Unconfirmed"),
})[s] || t("Sin confirmar", "Unconfirmed");
function textoEstado(o) { return o.soportada === false && o.estado === "en_cola" ? t("No enviada", "Not sent") : estadoOrden(o.estado); }
const orient = (s) => s === "vertical" ? t("vertical", "portrait") : s === "horizontal" ? t("horizontal", "landscape") : t("por confirmar", "to be confirmed");
const panelTexto = (r) => fpResolucion(r) === "por confirmar" ? t("por confirmar", "to be confirmed") :
  fpResolucion(r) + " px · " + orient(r?.orientacion);

function estilos() {
  if (document.getElementById("fp-estilos")) return;
  const s = document.createElement("style");
  s.id = "fp-estilos";
  s.textContent = 
    '.fp-barra{display:flex;flex-wrap:wrap;gap:3px;align-items:center;flex:none;font:11px/13px Tahoma,Arial,sans-serif}#xpw .fp-barra .btn{font:11px/13px Tahoma,Arial,sans-serif;padding:1px 4px;min-height:0}#xpw .fp-barra{justify-content:flex-start}#xpw .body:has(.fp-barra) .xo-lista:not(.xo-altura){min-height:104px}#xpw .body:has(.fp-barra) .xo-hoja td{padding-top:1px;padding-bottom:1px}#xpw .body:has(.fp-barra) .xo-nota{display:none}' +
    '.fp-dlg{position:absolute;z-index:6950;display:flex;flex-direction:column;background:#c0c0c0;color:#000;border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:2px 2px 6px #0006;font:12px/16px Tahoma,Arial,sans-serif;box-sizing:border-box;max-width:calc(100% - 8px);max-height:calc(100% - 8px)}' +
    '.fp-dlg>.fp-cuerpo{padding:8px;overflow:auto;flex:1;min-height:0}' +
    '.fp-tabla-caja{overflow:auto;background:#fff;border:2px solid;border-color:#808080 #fff #fff #808080;margin:6px 0}' +
    '.fp-tabla{border-collapse:collapse;table-layout:fixed;background:#fff;color:#000;font:11px/14px Tahoma,Arial,sans-serif}' +
    '.fp-tabla th{position:relative;background:#c0c0c0;border:1px solid;border-color:#fff #808080 #808080 #fff;padding:0;text-align:left}' +
    '.fp-tabla th button.fp-orden{display:block;width:100%;background:transparent;border:0;padding:4px 9px 4px 5px;text-align:left;font:inherit;cursor:pointer;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '.fp-tabla td{padding:5px;border-bottom:1px solid #ddd;border-right:1px solid #eee;vertical-align:top;overflow-wrap:anywhere}' +
    '.fp-tabla tr[data-fp-equipo]{cursor:pointer}.fp-tabla tr.sel td{background:#dce6f7}' +
    '.fp-redim{position:absolute;right:0;top:0;bottom:0;width:7px;cursor:col-resize;touch-action:none;user-select:none}' +
    '.fp-form label{display:block;margin:6px 0 4px}.fp-form textarea,.fp-form input,.fp-form select{box-sizing:border-box;width:100%;font:inherit;padding:4px}' +
    '.fp-form textarea{height:90px;resize:vertical}.fp-acciones{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;align-items:center}' +
    '.fp-moviles{display:flex;justify-content:space-around;align-items:center;gap:12px;background:#008080;padding:16px;min-height:230px;border:2px solid;border-color:#808080 #fff #fff #808080}' +
    '.fp-movil{border:7px solid #333;background:#111;color:#fff;padding:8px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;cursor:pointer;font:12px Tahoma,Arial,sans-serif;border-radius:10px;outline:none;flex-shrink:0}' +
    '.fp-movil[aria-pressed=true]{border-color:#000080;box-shadow:0 0 0 2px #ffff80}.fp-movil .fp-luz{display:block;margin-top:6px}' +
    '#xpw .xo-el.fp-lienzo-navegador .xo-tv{font-size:7px;line-height:9px;gap:1px;flex-wrap:nowrap;justify-content:center;max-width:100%;overflow:hidden}#xpw .xo-el.fp-lienzo-navegador .xo-tv::before{width:4px;height:4px}' +
    '.fp-movil-barra{display:flex;flex-wrap:wrap;align-items:center;gap:3px;padding:2px 0}#xpw.fp-estrecho .fp-movil-barra{flex-direction:column;align-items:stretch}' +
    '.fp-card{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:3px 5px;padding:2px 5px;background:#dfdfdf;border:1px solid;border-color:#fff #808080 #808080 #fff;font:11px/13px Tahoma,Arial,sans-serif;flex:1 1 240px}' +
    '.fp-card-info{display:flex;align-items:center;gap:5px;min-width:0;flex:1 1 160px}' +
    '.fp-dot{width:8px;height:8px;border-radius:50%;border:1px solid #222;flex:none;background:#f77}.fp-dot.on{background:#3cff3c}' +
    '.fp-card-est{color:#111;font-weight:bold}.fp-card-hora{color:#444;font-size:10px}' +
    '.fp-card-btns{display:flex;gap:3px;flex-wrap:wrap}' +
    '#xpw.fp-estrecho .fp-sec-oculto{display:none!important}' +
    '#xpw.fp-estrecho .xo-lista{overflow-x:auto;-webkit-overflow-scrolling:touch}' +
    '#xpw.fp-estrecho .xo-hoja{min-width:440px}' +
    '#xpw.fp-estrecho .xo-hoja th:nth-child(1),#xpw.fp-estrecho .xo-hoja td:nth-child(1){display:none}' +
    '#xpw.fp-estrecho .xo-hoja th:nth-child(4),#xpw.fp-estrecho .xo-hoja td:nth-child(4){display:none}' +
    '#xpw.fp-estrecho .xo-hoja td:nth-child(3){min-width:130px}' +
    '#xpw .fp-fila-navegador [data-monitor],#xpw .fp-fila-navegador td.fp-estado-navegador{white-space:normal;overflow-wrap:anywhere;line-height:12px}' +
    '.fp-dlg .tb{flex:none}.fp-dlg .tb .t{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fp-dlg .tb .fp-cerrar:not(:first-child){display:inline-flex;align-items:center;justify-content:center}.fp-nota{margin:6px 0;color:#333}.fp-captura{max-width:100%;max-height:300px;display:block;margin:8px auto}';
  document.head.append(s);
}

/** Tabla con ordenación y ajuste de ancho para todas sus columnas. */
export function tabla(caja, columnas, filas, opciones = {}) {
  const estado = caja._fpOrden || (caja._fpOrden = { col: -1, dir: 1, anchos: columnas.map((c) => c.ancho || 130) });
  caja.classList.add("fp-tabla-caja");
  const construir = () => {
    const tb = document.createElement("table");
    tb.className = "fp-tabla";
    if (opciones.nombre) tb.setAttribute("aria-label", opciones.nombre);
    const cg = document.createElement("colgroup");
    columnas.forEach((_, i) => { const c = document.createElement("col"); c.style.width = estado.anchos[i] + "px"; cg.append(c); });
    tb.append(cg);
    const ajustar = () => { tb.style.width = estado.anchos.reduce((a, b) => a + b, 0) + "px"; };
    ajustar();
    const head = tb.createTHead().insertRow();
    columnas.forEach((c, i) => {
      const th = document.createElement("th");
      th.scope = "col";
      th.setAttribute("aria-sort", estado.col === i ? (estado.dir > 0 ? "ascending" : "descending") : "none");
      const b = document.createElement("button");
      b.type = "button"; b.className = "fp-orden"; b.textContent = c.titulo;
      b.title = c.titulo;
      b.onclick = () => { estado.dir = estado.col === i ? -estado.dir : 1; estado.col = i; construir(); };
      const h = document.createElement("span");
      h.className = "fp-redim"; h.setAttribute("role", "separator"); h.setAttribute("aria-orientation", "vertical");
      h.setAttribute("aria-label", t("Ancho de ", "Width of ") + c.titulo); h.tabIndex = 0;
      const poner = (w) => { estado.anchos[i] = Math.max(35, Math.min(1200, Math.round(w))); cg.children[i].style.width = estado.anchos[i] + "px"; ajustar(); };
      h.addEventListener("pointerdown", (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        const x = ev.clientX, inicial = estado.anchos[i];
        const rect = tb.getBoundingClientRect(), escala = tb.offsetWidth ? rect.width / tb.offsetWidth || 1 : 1;
        h.setPointerCapture?.(ev.pointerId);
        const mover = (e) => poner(inicial + (e.clientX - x) / escala);
        const fin = () => { h.removeEventListener("pointermove", mover); h.removeEventListener("pointerup", fin); h.removeEventListener("pointercancel", fin); };
        h.addEventListener("pointermove", mover); h.addEventListener("pointerup", fin); h.addEventListener("pointercancel", fin);
      });
      h.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); poner(estado.anchos[i] + (ev.key === "ArrowRight" ? 15 : -15)); }
      });
      th.append(b, h); head.append(th);
    });
    const datos = (caja._fpFilas || []).slice();
    if (estado.col >= 0) {
      const valor = (f) => { const v = f.celdas[estado.col]; return v && typeof v === "object" ? (v.orden ?? v.texto ?? "") : v; };
      datos.sort((a, b) => String(valor(a) ?? "").localeCompare(String(valor(b) ?? ""), "es", { numeric: true, sensitivity: "base" }) * estado.dir);
    }
    const body = tb.createTBody();
    for (const f of datos) {
      const tr = body.insertRow();
      for (const v of f.celdas) {
        const td = tr.insertCell();
        if (v && typeof v === "object") {
          if (v.nodo) td.append(v.nodo);
          else if (v.url) {
            const a = document.createElement("a"); a.href = v.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = v.texto; td.append(a);
          } else td.textContent = v.texto ?? "";
        } else td.textContent = v ?? "";
      }
      if (opciones.fila) opciones.fila(tr, f);
    }
    caja.replaceChildren(tb);
  };
  caja._fpFilas = filas;
  construir();
}

async function pedir(f, query = "", body) {
  const op = { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(20000) };
  if (body) Object.assign(op, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const r = await (f || fetch)(API + query, op);
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.ok) throw new Error(
    r.status === 401 || r.status === 403 ? t("Revisa tu sesión y permisos.", "Check your session and permissions.") :
    traducir(d?.error) || t("Sin respuesta válida del servicio.", "No valid response from the service."));
  if (d.dispositivos) ultimoEstado = { dispositivos: d.dispositivos };
  return d;
}
function enlace(url, texto) { return { url, texto }; }
function hora(ms) {
  return ms ? new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(ms) : "—";
}

let dialogo = null;
export function cerrarDialogoFoldPhones() {
  if (!dialogo) return;
  const d = dialogo; dialogo = null;
  clearInterval(d.timer);
  if (d.imagen) URL.revokeObjectURL(d.imagen);
  d.el.remove();
}
export function estilosFoldPhones() { estilos(); }
function abrirDialogo(cuerpo, titulo, ancho = 900, alto = 520) {
  estilos();
  cerrarDialogoFoldPhones();
  const host = cuerpo?.closest?.("#desk") || document.getElementById("desk") || document.getElementById("stage") || document.body;
  const el = document.createElement("div");
  el.className = "win fp-dlg";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", titulo);
  const W = host.clientWidth || window.innerWidth, H = host.clientHeight || window.innerHeight;
  const w = Math.min(ancho, W - 12), h = Math.min(alto, H - 40);
  Object.assign(el.style, { width: w + "px", height: h + "px", left: Math.max(4, Math.round((W - w) / 2)) + "px", top: Math.max(4, Math.round((H - h) / 2)) + "px", display: "flex" });
  el.innerHTML = '<div class="tb"><span class="t"></span><span class="x gap fp-cerrar" role="button" tabindex="0" data-close="" aria-label="' + esc(t("Cerrar", "Close")) + '">×</span></div><div class="fp-cuerpo"></div>';
  el.querySelector(".t").textContent = titulo;
  const cerrar = () => { if (dialogo?.el === el) cerrarDialogoFoldPhones(); };
  el.querySelector(".fp-cerrar").onclick = cerrar;
  el.querySelector(".fp-cerrar").onkeydown = (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); cerrar(); } };
  el.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cerrar(); }
    else if (!ev.ctrlKey && !ev.metaKey) ev.stopPropagation();
  });
  el.addEventListener("contextmenu", (ev) => ev.stopPropagation());
  for (const tipo of ["pointerdown", "dblclick"]) el.addEventListener(tipo, (ev) => ev.stopPropagation());
  host.append(el);
  dialogo = { el, timer: null, imagen: null };
  return { el, body: el.querySelector(".fp-cuerpo"), d: dialogo, cerrar };
}

function estadoConexion(d) {
  if (!d) return t("Sin datos", "No data");
  return d.conectado ? (d.canal === "win95" ? "Online" : t("Conectado", "Connected")) : d.estado === "desconectado" ? t("Sin conexión", "Offline") : t("Sin datos", "No data");
}
function filasFichas(datos, demo = false) {
  return FP_DISPOSITIVOS.map((p) => ({
    equipo: p.gemelo,
    celdas: [
      p.nombre,
      demo ? t("Simulación", "Simulation") : estadoConexion(datos?.dispositivos?.[p.gemelo]) +
        (typeof window !== "undefined" && fpEsteNavegador() === p.gemelo ? " · " + t("Este navegador", "This browser") : ""),
      demo ? "—" : datos?.dispositivos?.[p.gemelo]?.ultimaSenal ? hora(datos.dispositivos[p.gemelo].ultimaSenal) : "—",
      panelTexto(p.plegada), panelTexto(p.desplegada),
      t("Móvil plegable", "Foldable phone"),
      demo ? p.canal : enlace(p.player, p.canal),
      p.encargo ? "#" + p.encargo : "—",
      demo ? t("Fuente oficial", "Official source") : enlace(p.fuente, t("Fuente oficial", "Official source")),
    ],
  }));
}
const columnasFichas = () => [
  { titulo: t("Equipo", "Device"), ancho: 190 }, { titulo: t("Estado", "Status"), ancho: 150 },
  { titulo: t("Última señal (Madrid)", "Last signal (Madrid)"), ancho: 155 },
  { titulo: t("Pantalla plegada", "Folded screen"), ancho: 150 }, { titulo: t("Pantalla desplegada", "Unfolded screen"), ancho: 160 },
  { titulo: t("Tipo", "Type"), ancho: 105 }, { titulo: t("Player de admira.tv", "admira.tv player"), ancho: 190 },
  { titulo: t("Encargo", "Task"), ancho: 70 }, { titulo: t("Datos", "Data"), ancho: 105 },
];
function pintarOrdenes(caja, ordenes, opciones = {}) {
  const cols = [
    { titulo: t("Equipo", "Device"), ancho: 160 }, { titulo: t("Instrucción", "Instruction"), ancho: 160 },
    { titulo: t("Estado", "Status"), ancho: 85 }, { titulo: t("Detalle", "Details"), ancho: 260 },
    { titulo: t("Acción", "Action"), ancho: 80 }, { titulo: t("Hora (Madrid)", "Time (Madrid)"), ancho: 120 },
  ];
  tabla(caja, cols, ordenes.map((o) => {
    let action = "";
    if (!o.transferida && ["en_cola", "incierta"].includes(o.estado) && opciones.cancelar) {
      const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = t("Cancelar", "Cancel");
      b.onclick = () => opciones.cancelar(o);
      action = { nodo: b, texto: b.textContent, orden: b.textContent };
    }
    if (o.navegador && o.accionNavegador === "captura" && o.estado === "ejecutada") {
      action = enlace(API + "?captura=" + encodeURIComponent(o.equipo) + "&navegador=1&id=" + encodeURIComponent(o.id), t("Ver captura", "View capture"));
    }
    return { equipo: o.equipo, celdas: [
      fpDispositivo(o.equipo)?.nombre || o.equipo, transTexto(o.texto), textoEstado(o), traducir(o.motivo), action,
      { texto: hora(o.creado), orden: String(o.creado || 0).padStart(15, "0") },
    ] };
  }), { nombre: t("Instrucciones enviadas", "Sent instructions") });
}
function boton(texto, fn, clase = "btn") {
  const b = document.createElement("button"); b.type = "button"; b.className = clase; b.textContent = texto; b.onclick = fn; return b;
}

export async function abrirFichaFoldPhones(cuerpo, ctx = {}, id = null) {
  const elegido = id ? fpDispositivo(id) : null;
  const x = abrirDialogo(cuerpo, elegido ? "FoldPhones · " + elegido.nombre : "FoldPhones · " + t("Fichas e instrucciones", "Details and instructions"), 1000, 570);
  const msg = document.createElement("p"); msg.className = "fp-nota"; msg.setAttribute("role", "status");
  const fichas = document.createElement("div"), ordenes = document.createElement("div");
  const h = document.createElement("h3"); h.textContent = t("Instrucciones enviadas", "Sent instructions"); h.style.margin = "10px 0 4px";
  const acciones = document.createElement("div"); acciones.className = "fp-acciones";
  for (const p of FP_DISPOSITIVOS) {
    if (elegido && p.gemelo !== elegido.gemelo) continue;
    acciones.append(boton(t("Enviar instrucción…", "Send instruction…") + " " + p.nombre, () => abrirInstruccionFoldPhones(cuerpo, ctx, p.id, "instruccion")));
  }
  x.body.append(fichas, acciones, h, ordenes, msg);
  tabla(fichas, columnasFichas(), filasFichas(null).filter((f) => !elegido || f.equipo === elegido.gemelo));
  const f = ctx.fetch || fetch;
  let ultimo = "", ocupado = false;
  const actualizar = async () => {
    if (dialogo !== x.d) return;
    if (ocupado) return;
    ocupado = true;
    try {
      const d = await pedir(f);
      if (dialogo !== x.d) return;
      const filtro = (o) => !elegido || o.equipo === elegido.gemelo;
      const firma = JSON.stringify(d);
      if (firma !== ultimo) {
        ultimo = firma;
        tabla(fichas, columnasFichas(), filasFichas(d).filter(filtro), filtrosFila());
        pintarOrdenes(ordenes, d.ordenes.filter(filtro), { cancelar: async (o) => {
          try { await pedir(f, "", { cancelar: o.id }); ultimo = ""; await actualizar(); } catch (e) { msg.textContent = e.message; }
        } });
      }
      msg.textContent = d.ordenes.filter(filtro).length ? "" : t("No hay instrucciones guardadas.", "No saved instructions.");
    } catch (e) { if (dialogo === x.d) msg.textContent = e.message; }
    finally { ocupado = false; }
  };
  function filtrosFila() {
    return { nombre: t("Fichas de FoldPhones", "FoldPhones details"), fila: (tr, fila) => {
      tr.dataset.fpEquipo = fila.equipo;
      tr.addEventListener("contextmenu", (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        ctx.abrirMenu?.((FP_DISPOSITIVOS.find((p) => p.gemelo === fila.equipo) || {}).id, ev);
      });
    } };
  }
  await actualizar();
  if (dialogo === x.d) x.d.timer = setInterval(() => { if (!document.hidden) actualizar(); }, 5000);
}

const titulos = {
  instruccion: () => t("Enviar instrucción…", "Send instruction…"),
  url: () => t("Abrir URL", "Open URL"),
  contenido: () => t("Reproducir contenido", "Play content"),
  mute: () => t("Silenciar", "Mute"),
  unmute: () => t("Activar sonido", "Unmute"),
  captura: () => t("Captura", "Screenshot"),
  girar: () => t("Girar", "Rotate"),
};
export async function abrirInstruccionFoldPhones(cuerpo, ctx, id, accion = "instruccion", demo = null) {
  const p = typeof id === "object" ? fpDispositivo(id) : fpDispositivo(id);
  if (!p || !titulos[accion]) return;
  const x = abrirDialogo(cuerpo, titulos[accion]() + " · " + p.nombre, 520, accion === "captura" ? 440 : 350);
  const form = document.createElement("form"); form.className = "fp-form";
  const label = document.createElement("label");
  const nota = document.createElement("p"); nota.className = "fp-nota";
  const estado = document.createElement("p"); estado.setAttribute("role", "status"); estado.className = "fp-estado";
  let campo = null;
  let items = [];
  if (accion === "instruccion") {
    label.textContent = t("Instrucción para el móvil", "Instruction for the phone");
    campo = document.createElement("textarea"); campo.maxLength = 1000; campo.required = true;
    nota.textContent = t("Por ejemplo: abre Winamp, abre la demo Matrix, silenciar, captura, girar 90° o cualquier mensaje. Con Win95 abierto en el móvil, la IA traduce el texto libre en acciones reales o lo muestra como aviso. Con «Remotar» controlas la pantalla de Win95 en el navegador del móvil (no el sistema operativo).",
      "For example: open Winamp, open the Matrix demo, mute, screenshot, rotate 90°, or any message. With Win95 open on the phone, AI turns free text into real actions or displays it as a notice. With «Remote control» you control Win95 inside the phone's browser (not the OS).");
  } else if (accion === "url") {
    label.textContent = t("Dirección HTTPS", "HTTPS address");
    campo = document.createElement("input"); campo.type = "url"; campo.required = true; campo.maxLength = 1000; campo.placeholder = "https://";
    nota.textContent = t("La página se abre en Win95 si el móvil está conectado por el navegador. El player web del Fold admite direcciones de hasta 73 caracteres.",
      "The page opens in Win95 if the phone is connected through the browser. The Fold web player supports addresses up to 73 characters.");
  } else if (accion === "girar") {
    label.textContent = t("Giro de la pantalla", "Screen rotation");
    campo = document.createElement("select");
    for (const a of ["0", "90", "180", "270"]) { const o = document.createElement("option"); o.value = a; o.textContent = a + "°"; campo.append(o); }
    campo.value = "90";
    nota.textContent = t("Gira la vista de Win95 en el navegador del móvil o la pantalla del player web del Fold.", "Rotates the Win95 view in the phone's browser or the screen of the Fold web player.");
  } else if (accion === "contenido") {
    label.textContent = t("Contenido de la playlist", "Playlist content");
    campo = document.createElement("select"); campo.required = true;
    const o = document.createElement("option"); o.value = ""; o.textContent = t("Cargando…", "Loading…"); campo.append(o);
  }
  if (campo) { campo.id = "fp-campo-" + Date.now(); label.htmlFor = campo.id; form.append(label, campo); }
  form.append(nota);
  const acciones = document.createElement("div"); acciones.className = "fp-acciones";
  const enviar = document.createElement("button"); enviar.type = "submit"; enviar.className = "btn";
  enviar.textContent = demo ? t("Simular envío", "Simulate sending") : t("Enviar", "Send");
  if (accion === "instruccion") {
    const btnRem = boton("📱 " + t("Remotar", "Remote control"), () => { x.cerrar(); abrirRemotarFoldPhones(cuerpo, ctx, p.id, demo); });
    btnRem.dataset.fpRemotar = p.id;
    acciones.append(enviar, btnRem, boton(t("Cerrar", "Close"), x.cerrar));
  } else {
    acciones.append(enviar, boton(t("Cerrar", "Close"), x.cerrar));
  }
  form.append(acciones, estado);
  x.body.append(form);
  const f = ctx.fetch || fetch;
  if (demo) {
    nota.textContent = t("Demo: ninguna instrucción llega a los móviles.", "Demo: no instruction reaches the phones.");
  }
  if (accion === "contenido") {
    enviar.disabled = true;
    try {
      if (demo) items = [
        { indice: 0, id: "demo-1", titulo: t("Contenido de ejemplo 1", "Sample content 1"), elegible: true, valor: p.gemelo === "samsung-fold" ? "0" : "1" },
        { indice: 1, id: "demo-2", titulo: t("Contenido de ejemplo 2", "Sample content 2"), elegible: true, valor: p.gemelo === "samsung-fold" ? "1" : "2" },
      ];
      else items = (await pedir(f, "?contenido=" + encodeURIComponent(p.gemelo))).items;
      if (dialogo !== x.d) return;
      campo.replaceChildren();
      for (const it of items) {
        const o = document.createElement("option"); o.value = String(it.indice); o.textContent = (it.indice + 1) + ". " + it.titulo; o.disabled = !it.elegible; campo.append(o);
      }
      const primero = items.find((it) => it.elegible);
      if (primero) { campo.value = String(primero.indice); enviar.disabled = false; }
      else estado.textContent = t("No hay contenido disponible en la playlist.", "No content is available in the playlist.");
    } catch (e) { if (dialogo === x.d) estado.textContent = e.message; }
  }
  campo?.focus({ preventScroll: true });
  const idEnvio = crypto.randomUUID();
  let enviado = false;
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (enviado || enviar.disabled) return;
    const valor = campo ? campo.value.trim() : "";
    if (campo && !valor) { estado.textContent = t("Escribe una instrucción o elige un valor.", "Write an instruction or choose a value."); return; }
    const body = { id: idEnvio, equipo: p.gemelo, accion, valor };
    if (accion === "contenido") {
      const it = items.find((i) => String(i.indice) === valor);
      if (!it) return;
      Object.assign(body, { valor: it.valor, indice: it.indice, idContenido: it.id });
    }
    if (demo) {
      enviado = true; enviar.disabled = true;
      demo(p, accion, accion === "contenido" ? items[Number(valor)]?.titulo || valor : valor || titulos[accion]());
      estado.textContent = t("Simulación: en cola. No se ha enviado nada al móvil.", "Simulation: queued. Nothing has been sent to the phone.");
      return;
    }
    enviar.disabled = true;
    estado.textContent = t("Guardando…", "Saving…");
    try {
      const d = await pedir(f, "", body);
      enviado = true;
      window.dispatchEvent(new Event("foldphones-orden"));
      if (dialogo !== x.d) return;
      let ultimo = "";
      const mostrar = (o) => {
        estado.textContent = t("Estado: ", "Status: ") + textoEstado(o) + (o.motivo ? " · " + traducir(o.motivo) : "");
      };
      mostrar(d.orden);
      acciones.prepend(boton(t("Ver cola", "View queue"), () => abrirFichaFoldPhones(cuerpo, ctx, p.id)));
      const actualizar = async () => {
        if (dialogo !== x.d) return;
        try {
          const q = await pedir(f);
          const o = q.ordenes.find((z) => z.id === d.orden.id);
          if (!o || dialogo !== x.d) return;
          mostrar(o);
          if (accion === "captura" && o.estado === "ejecutada" && ultimo !== o.estado) {
            ultimo = o.estado;
            const r = await f(API + "?captura=" + encodeURIComponent(p.gemelo) + (o.navegador ? "&navegador=1&id=" + encodeURIComponent(o.id) : o.pantalla === "samsung-fold" ? "&web=1" : "&player=1"), { credentials: "same-origin", cache: "no-store" });
            if (r.ok && dialogo === x.d) {
              x.d.imagen = URL.createObjectURL(await r.blob());
              const img = document.createElement("img"); img.className = "fp-captura"; img.src = x.d.imagen; img.alt = t("Captura del móvil", "Phone screenshot");
              form.append(img);
            }
          }
        } catch {}
      };
      x.d.timer = setInterval(() => { if (!document.hidden) actualizar(); }, 4000);
    } catch (e) {
      if (dialogo === x.d) { estado.textContent = e.message; enviar.disabled = false; }
    }
  });
}

/** Opciones adicionales del menú contextual existente. */
export function opcionesFoldPhones(disp, e) {
  if (disp?.xpace !== "foldphones") return [];
  const p = fpDispositivo(e);
  if (!p) return [];
  const out = [
    { accion: "fp-lanzar-sincro", fp: "lanzar_sincro", etiqueta: t("Lanzar admira.tv — Sincro", "Launch admira.tv — Sync"), separadorAntes: true },
    { accion: "fp-lanzar-extendido", fp: "lanzar_extendido", etiqueta: t("Lanzar admira.tv — Extendido", "Launch admira.tv — Extended") },
    { accion: "fp-lanzar-random", fp: "lanzar_random", etiqueta: t("Lanzar admira.tv — Random", "Launch admira.tv — Random") },
    { accion: "fp-matar-tv", fp: "matar_tv", etiqueta: t("Matar admira.tv", "Stop admira.tv") },
    { accion: "fp-instruccion", fp: "instruccion", etiqueta: t("Enviar instrucción…", "Send instruction…"), separadorAntes: true },
    { accion: "fp-remotar", fp: "remotar", etiqueta: t("Remotar…", "Remote control…") },
    { accion: "fp-asociar", fp: "asociar", etiqueta: t("Este navegador es este móvil", "This browser is this phone") },
    { accion: "fp-contenido", fp: "contenido", etiqueta: t("Reproducir contenido…", "Play content…") },
    { accion: "fp-mute", fp: "mute", etiqueta: t("Silenciar", "Mute") },
    { accion: "fp-unmute", fp: "unmute", etiqueta: t("Activar sonido", "Unmute") },
    { accion: "fp-captura", fp: "captura", etiqueta: t("Captura", "Screenshot") },
    { accion: "fp-url", fp: "url", etiqueta: t("Abrir URL…", "Open URL…") },
    { accion: "fp-girar", fp: "girar", etiqueta: t("Girar en el móvil…", "Rotate on phone…") },
    { accion: "fp-ficha", fp: "ficha", etiqueta: t("Ver ficha e instrucciones", "View details and instructions") },
  ];
  return out;
}

/** Barra compacta para conservar el lienzo y la tabla de XpaceOS. */
export function montarFoldPhones(cuerpo, ctx, ops = {}) {
  estilos();
  if (ctx.activo.id !== "foldphones") return;
  const v = ops.vista;
  const win = cuerpo.closest("#xpw");
  const estrecho = () => Math.min(win?.getBoundingClientRect?.().width || window.innerWidth, window.innerWidth) <= 620;
  const barraTop = cuerpo.querySelector(".xo-bar");
  let verMas = win?.dataset.fpMas === "1";
  const aplicarEstrecho = () => {
    if (!win) return;
    const e = estrecho();
    win.classList.toggle("fp-estrecho", e);
    const secundarios = [
      ...(barraTop ? [...barraTop.children].filter((n) => !n.matches('.xo-lab,[data-xo="xpace"],[data-fp-mas]')) : []),
      cuerpo.querySelector(".xo-mando"),
      cuerpo.querySelector(".xo-tv-resumen"),
      cuerpo.querySelector(".xo-seleccion"),
    ].filter(Boolean);
    for (const n of secundarios) n.classList.toggle("fp-sec-oculto", e && !verMas);
    const btnMas = barraTop?.querySelector("[data-fp-mas]");
    if (btnMas) {
      btnMas.hidden = !e;
      btnMas.textContent = verMas ? t("Menos ▴", "Less ▴") : t("Herramientas ▾", "Tools ▾");
    }
  };
  if (barraTop && !barraTop.querySelector("[data-fp-mas]")) {
    const btnMas = boton(t("Herramientas ▾", "Tools ▾"), () => {
      verMas = !verMas;
      if (win) win.dataset.fpMas = verMas ? "1" : "0";
      aplicarEstrecho();
    });
    btnMas.dataset.fpMas = "1";
    btnMas.hidden = !estrecho();
    barraTop.querySelector('[data-xo="xpace"]')?.after(btnMas);
  }
  const contexto = { ...ctx, abrirMenu: ops.menu };
  const barra = document.createElement("div");
  barra.className = "fp-barra fp-movil-barra";
  barra.setAttribute("aria-label", "FoldPhones");
  const pintarTarjetas = () => {
    barra.replaceChildren();
    for (const p of FP_DISPOSITIVOS) {
      const actual = ops.disp?.elementos.find((e) => e.id === p.id);
      const d = ultimoEstado?.dispositivos?.[p.gemelo];
      const propio = fpEsteNavegador() === p.gemelo;
      const card = document.createElement("div");
      card.className = "fp-card";
      card.dataset.fpCard = p.id;
      const info = document.createElement("div");
      info.className = "fp-card-info";
      const dot = document.createElement("span");
      dot.className = "fp-dot" + (d?.conectado ? " on" : "");
      const txt = document.createElement("span");
      const estTxt = (propio ? t("Este navegador", "This browser") + " · " : "") + estadoConexion(d);
      const horaTxt = d?.ultimaSenal ? hora(d.ultimaSenal) : "";
      txt.innerHTML = "<b>" + esc(p.nombre) + '</b> <span class="fp-card-est">' + esc(estTxt) + "</span>" +
        (horaTxt ? ' <span class="fp-card-hora">' + esc(horaTxt) + "</span>" : "");
      info.append(dot, txt);
      const btns = document.createElement("div");
      btns.className = "fp-card-btns";
      const nombre = boton(t("Ficha", "Details"), () => abrirFichaFoldPhones(cuerpo, contexto, p.id));
      nombre.dataset.fpFicha = p.id;
      const inst = boton(t("Instrucción…", "Instruct…"), () => abrirInstruccionFoldPhones(cuerpo, contexto, p.id, "instruccion"));
      const rem = boton(t("Remotar", "Remote"), () => abrirRemotarFoldPhones(cuerpo, contexto, p.id));
      rem.dataset.fpCardRemotar = p.id;
      const menuBtn = boton(t("Menú ▾", "Menu ▾"), (ev) => {
        ev.stopPropagation();
        const r = menuBtn.getBoundingClientRect();
        ops.menu?.(p.id, { clientX: r.left, clientY: r.bottom + 2 });
      });
      menuBtn.dataset.fpMenuBtn = p.id;
      const abierto = actual?.estadoFold !== "cerrado";
      const panel = abierto ? "cerrado" : "abierto";
      const bt = boton(abierto ? t("Desplegado", "Unfolded") : t("Plegado", "Folded"), () => ops.panel?.(p.id, panel));
      bt.dataset.fpPanel = p.id + ":" + panel;
      bt.title = t("Clic para cambiar entre plegado y desplegado. Solo cambia la vista del lienzo, no el móvil físico.",
        "Click to switch between folded and unfolded. Only the canvas view changes, not the physical phone.");
      btns.append(inst, rem, menuBtn, bt, nombre);
      card.append(info, btns);
      card.addEventListener("contextmenu", (ev) => { ev.preventDefault(); ev.stopPropagation(); ops.menu?.(p.id, ev); });
      barra.append(card);
    }
    const pie = document.createElement("div");
    pie.style.cssText = "display:flex;gap:4px;align-items:center";
    const cola = boton(t("Instrucciones y cola…", "Instructions & queue…"), () => abrirFichaFoldPhones(cuerpo, contexto));
    cola.dataset.fpCola = "1";
    pie.append(cola);
    barra.append(pie);
  };
  pintarTarjetas();
  const area = cuerpo.querySelector(".xo-area");
  if (area) area.before(barra); else cuerpo.append(barra);
  aplicarEstrecho();
  if (win && typeof ResizeObserver !== "undefined" && !v?.fpResize) {
    const ro = new ResizeObserver(() => {
      if (!barra.isConnected) { ro.disconnect(); return; }
      aplicarEstrecho();
    });
    ro.observe(win);
    if (v) v.fpResize = ro;
  }
  const refrescar = () => {
    if (!cuerpo.isConnected || v?.fpCerrado || !document.querySelector(".fp-barra")?.isConnected || !barra.isConnected) {
      window.removeEventListener("foldphones-cambio", refrescar); return;
    }
    pedir(ctx.fetch || fetch).then(() => { pintarTarjetas(); ops.actualizar?.(); }).catch(() => { pintarTarjetas(); });
  };
  window.addEventListener("foldphones-cambio", refrescar);
  if (v && !v.fpTimer) {
    const tick = async () => {
      if (!cuerpo.isConnected || v.fpCerrado) { clearInterval(v.fpTimer); v.fpTimer = null; return; }
      if (document.hidden || dialogo) return;
      try { await pedir(v.ctx.fetch || fetch); if (!v.fpCerrado) { pintarTarjetas(); ops.actualizar?.(); } } catch {}
    };
    v.fpTimer = setInterval(tick, 15000);
    v.fpTimer.unref?.();
    tick();
  }
}
export function pararFoldPhones(v) {
  if (v?.fpTimer) { clearInterval(v.fpTimer); v.fpTimer = null; }
  if (v?.fpResize) { v.fpResize.disconnect(); v.fpResize = null; }
  document.getElementById("xpw")?.classList.remove("fp-estrecho");
  if (v) v.fpCerrado = true;
  if (v?.ctx?.activo?.id === "foldphones") cerrarDialogoFoldPhones();
}

/** Demo interactiva y aislada: no realiza ninguna petición ni envía órdenes. */
export function abrirDemoFoldPhones(abrirReal) {
  const x = abrirDialogo(document.body, "Xpacio FoldPhones", 1000, 680);
  const intro = document.createElement("p"); intro.className = "fp-nota";
  intro.textContent = t("Demo de FoldPhones. Haz clic en un móvil o clic derecho para ver sus acciones. Las instrucciones de esta demo son simuladas.",
    "FoldPhones demo. Click a phone, or right-click to see its actions. Instructions in this demo are simulated.");
  const estado = { panel: Object.fromEntries(FP_DISPOSITIVOS.map((p) => [p.id, "abierto"])), sel: FP_DISPOSITIVOS[0].id };
  const datos = window.__fpDemo || (window.__fpDemo = { ordenes: [] });
  const barra = document.createElement("div"); barra.className = "fp-acciones";
  const label = document.createElement("label"); label.textContent = "XpaceOS: ";
  const select = document.createElement("select"); select.setAttribute("aria-label", t("XpaceOS activo", "Active XpaceOS"));
  for (const [v, n] of [["foldphones", "FoldPhones"], ["planeta", "Planeta"]]) { const o = document.createElement("option"); o.value = v; o.textContent = n; select.append(o); }
  select.onchange = () => { if (select.value === "planeta" && abrirReal) { x.cerrar(); abrirReal("planeta"); } else statusDemo(); };
  function statusDemo() { select.value = "foldphones"; }
  label.append(select); barra.append(label);
  const lienzo = document.createElement("div"); lienzo.className = "fp-moviles"; lienzo.style.marginTop = "8px";
  const controles = document.createElement("div"); controles.className = "fp-acciones";
  const fichas = document.createElement("div");
  const cola = document.createElement("div");
  const aviso = document.createElement("p"); aviso.className = "fp-nota"; aviso.setAttribute("role", "status");

  // Mantener la demo abierta mientras se usa el diálogo de instrucción.
  const registrar = (p, accion, valor) => {
    datos.ordenes.unshift({ id: crypto.randomUUID(), equipo: p.gemelo, texto: valor, estado: "en_cola", creado: Date.now(),
      motivo: "", transferida: false, demo: true });
  };
  let menu = null;
  const cerrarMenu = () => { menu?.remove(); menu = null; };
  function instrucciones(p, accion) {
    // La demo se reconstruye al volver desde el cuadro de diálogo.
    const x2 = document.createElement("div");
    x2.className = "fp-tabla-caja";
    x2.style.cssText += ";padding:8px;background:#c0c0c0";
    x2.dataset.fpDemoForm = "1";
    x.body.querySelector("[data-fp-demo-form]")?.remove();
    const titulo = document.createElement("b"); titulo.textContent = titulos[accion]() + " · " + p.nombre;
    const form = document.createElement("form"); form.className = "fp-form"; form.append(titulo);
    let campo;
    if (accion === "contenido" || accion === "girar") {
      campo = document.createElement("select");
      const vals = accion === "girar" ? [["0","0°"],["90","90°"],["180","180°"],["270","270°"]] :
        [[t("Contenido de ejemplo 1","Sample content 1"),t("Contenido de ejemplo 1","Sample content 1")],[t("Contenido de ejemplo 2","Sample content 2"),t("Contenido de ejemplo 2","Sample content 2")]];
      for (const [v, n] of vals) { const o = document.createElement("option"); o.value = v; o.textContent = n; campo.append(o); }
    } else if (["instruccion", "url"].includes(accion)) {
      campo = document.createElement(accion === "url" ? "input" : "textarea");
      if (accion === "url") { campo.type = "url"; campo.placeholder = "https://"; }
      campo.maxLength = 1000; campo.required = true;
      campo.style.height = accion === "url" ? "" : "48px";
    }
    if (campo) { campo.setAttribute("aria-label", titulos[accion]()); form.append(campo); }
    const acciones = document.createElement("div"); acciones.className = "fp-acciones";
    const send = document.createElement("button"); send.type = "submit"; send.className = "btn"; send.textContent = t("Simular envío", "Simulate sending");
    acciones.append(send, boton(t("Cancelar", "Cancel"), () => x2.remove()));
    form.append(acciones);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const valor = campo ? campo.value.trim() + (accion === "girar" ? "°" : "") : titulos[accion]();
      if (!valor) return;
      registrar(p, accion, accion === "girar" ? t("Girar ", "Rotate ") + valor : valor);
      x2.remove(); pintarCola();
      aviso.textContent = t("Simulación: en cola. No se ha enviado nada al móvil.", "Simulation: queued. Nothing has been sent to the phone.");
    };
    x2.append(form); lienzo.after(x2); campo?.focus({ preventScroll: true });
  }
  function menuDemo(p, ev) {
    ev.preventDefault(); ev.stopPropagation(); cerrarMenu();
    estado.sel = p.id; pintarLienzo();
    const host = x.el.parentElement;
    menu = document.createElement("div"); menu.className = "win cmenu xo-cmenu"; menu.style.display = "block"; menu.style.zIndex = "6960";
    menu.setAttribute("role", "menu"); menu.setAttribute("aria-label", t("Acciones de ", "Actions for ") + p.nombre);
    for (const it of opcionesFoldPhones({ xpace: "foldphones" }, { id: p.id, gemelo: p.gemelo })) {
      const b = boton(it.etiqueta, (e) => {
        e.stopPropagation(); cerrarMenu();
        if (it.fp === "ficha") { fichas.scrollIntoView({ block: "nearest" }); return; }
        if (it.fp === "asociar") {
          aviso.textContent = t("Simulación: este navegador es ", "Simulation: this browser is ") + p.nombre + ".";
          return;
        }
        instrucciones(p, it.fp);
      }, "mi2");
      b.setAttribute("role", "menuitem"); b.dataset.xoMenu = it.accion; menu.append(b);
    }
    host.append(menu);
    const hr = host.getBoundingClientRect(), sc = host.clientWidth ? hr.width / host.clientWidth || 1 : 1;
    menu.style.left = Math.max(2, Math.min((ev.clientX - hr.left) / sc, (host.clientWidth || 1000) - menu.offsetWidth - 4)) + "px";
    menu.style.top = Math.max(2, Math.min((ev.clientY - hr.top) / sc, (host.clientHeight || 700) - menu.offsetHeight - 4)) + "px";
  }
  document.addEventListener("pointerdown", function fuera(ev) {
    if (!x.el.isConnected) { cerrarMenu(); document.removeEventListener("pointerdown", fuera, true); return; }
    if (menu && !menu.contains(ev.target)) cerrarMenu();
  }, true);
  const teclado = (p, ev) => { if (ev.key === "ContextMenu" || (ev.key === "F10" && ev.shiftKey)) {
    const r = ev.currentTarget.getBoundingClientRect();
    menuDemo(p, { preventDefault() { ev.preventDefault(); }, stopPropagation() { ev.stopPropagation(); }, clientX: r.left + 20, clientY: r.top + 20 });
  } };
  function pintarLienzo() {
    lienzo.replaceChildren();
    for (const p of FP_DISPOSITIVOS) {
      const r = estado.panel[p.id] === "abierto" ? p.desplegada : p.plegada;
      const k = Math.min(260 / r.ancho, 190 / r.alto);
      const b = document.createElement("button"); b.type = "button"; b.className = "fp-movil"; b.dataset.fpDemo = p.id;
      b.style.width = Math.round(r.ancho * k) + "px"; b.style.height = Math.round(r.alto * k) + "px";
      b.setAttribute("aria-pressed", String(estado.sel === p.id));
      const n = document.createElement("b"); n.textContent = p.nombre;
      const s = document.createElement("span"); s.className = "fp-luz"; s.textContent = panelTexto(r);
      b.append(n, s);
      b.onclick = () => { estado.sel = p.id; pintar(); };
      b.oncontextmenu = (ev) => menuDemo(p, ev);
      b.onkeydown = (ev) => teclado(p, ev);
      lienzo.append(b);
    }
  }
  function pintarCola() {
    pintarOrdenes(cola, datos.ordenes, { cancelar: (o) => { o.estado = "cancelada"; pintarCola(); } });
  }
  function pintar() {
    pintarLienzo();
    tabla(fichas, columnasFichas(), filasFichas(null, true), { nombre: t("Fichas de FoldPhones", "FoldPhones details"), fila: (tr, f) => {
      const p = fpDispositivo(f.equipo);
      tr.dataset.fpEquipo = f.equipo; tr.tabIndex = 0;
      if (p.id === estado.sel) tr.classList.add("sel");
      tr.onclick = () => { estado.sel = p.id; pintar(); };
      tr.oncontextmenu = (ev) => menuDemo(p, ev);
      tr.onkeydown = (ev) => teclado(p, ev);
    } });
  }
  const plegar = (estadoPanel) => { for (const p of FP_DISPOSITIVOS) estado.panel[p.id] = estadoPanel; pintar(); };
  controles.append(
    boton(t("Ver plegados", "Show folded"), () => plegar("cerrado")),
    boton(t("Ver desplegados", "Show unfolded"), () => plegar("abierto")),
    boton(t("Enviar instrucción…", "Send instruction…"), () => instrucciones(fpDispositivo(estado.sel), "instruccion")),
    boton(t("Abrir FoldPhones en XpaceOS", "Open FoldPhones in XpaceOS"), () => { x.cerrar(); cerrarMenu(); abrirReal?.("foldphones"); }),
  );
  const h = document.createElement("b"); h.textContent = t("Instrucciones simuladas", "Simulated instructions");
  x.body.append(intro, barra, lienzo, controles, fichas, h, cola, aviso);
  pintar(); pintarCola();
}

export async function enviarOrdenFoldPhones(e, accion, f = fetch) {
  const p = fpDispositivo(e);
  if (!p || !["lanzar_sincro", "lanzar_extendido", "lanzar_random", "matar_tv"].includes(accion)) return null;
  const d = await pedir(f, "", { id: crypto.randomUUID(), equipo: p.gemelo, accion, valor: "" });
  window.dispatchEvent(new Event("foldphones-orden"));
  return d;
}
