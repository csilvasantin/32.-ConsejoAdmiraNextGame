/** Ventana «Calendario» de Win95 (Carlos pt1586u, 13-dic-2026).
 *  Doble clic en la hora de la barra de tareas, Inicio → Programas → Calendario, o /windows95/?abrir=calendario[&dia=AAAA-MM-DD].
 *  Mes a la izquierda (los días con parte llevan marca); al elegir un día, su parte con indicadores visuales.
 *  Las mejoras a, b y c se pueden pulsar: con tu confirmación quedan elegidas en tu panel «Día a día».
 *  Elegir solo marca: no lanza agentes ni encargos. Se puede deshacer.
 */
import { rejillaMes, mesVecino, tituloMes, fechaLarga, fechaCorta, hoyMadrid, horaMadrid, fechaValida, mesValido, DIAS_SEMANA, LETRAS, misionesDelParte } from "./win95-calendario-lib.mjs";

export const URL_API = "/api/win95/calendario";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (n) => (n == null ? "sin dato" : Number(n).toLocaleString("es-ES"));
const sf = (n) => (n == null ? "sin dato" : Number(n).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " s");
const pct = (v, max) => (max > 0 && v > 0 ? Math.max(2, Math.round((v / max) * 100)) : 0);

export const CSS = [
  "#calw{display:none;flex-direction:column;min-width:420px;min-height:300px}",
  "#calw .cal-bar{display:flex;gap:4px;align-items:center;padding:3px 4px}",
  "#calw .cal-bar .cal-mes{flex:1;text-align:center;font-weight:bold}",
  "#calw .cal-main{flex:1;display:flex;gap:4px;padding:0 4px;min-height:0}",
  "#calw .cal-izq{width:176px;flex:none;display:flex;flex-direction:column;gap:4px;min-width:0;overflow:hidden}",
  /* Separador entre las dos columnas (Carlos pt1587u): se arrastra con ratón o dedo; doble clic vuelve al ancho normal. */
  "#calw .cal-sep{flex:none;width:7px;cursor:col-resize;touch-action:none;position:relative;background:#c0c0c0;border-left:1px solid #fff;border-right:1px solid #808080;box-shadow:inset -1px 0 #404040,inset 1px 0 #dfdfdf}",
  "#calw .cal-sep::after{content:'';position:absolute;left:1px;top:50%;width:2px;height:36px;margin-top:-18px;border-left:1px solid #fff;border-right:1px solid #808080;box-shadow:2px 0 0 #fff,3px 0 0 #808080}",
  "#calw .cal-sep:hover,#calw .cal-sep.activo{background:#d4d4d4}",
  "#calw.cal-arrastrando,#calw.cal-arrastrando *{cursor:col-resize!important;user-select:none!important}",
  "#calw .cal-mis{flex:1;min-height:0;display:flex;flex-direction:column;margin-top:2px}",
  "#calw .cal-mis-t{font-size:11px;font-weight:bold;background:#000080;color:#fff;padding:2px 4px}",
  "#calw .cal-mis-l{flex:1;min-height:40px;overflow:auto;background:#fff;border:2px inset #dfdfdf}",
  "#calw .cal-mi{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #e0e0e0;background:#fff;padding:3px 4px;font:inherit;font-size:11px;line-height:1.3;cursor:pointer;overflow-wrap:anywhere}",
  "#calw .cal-mi:hover{background:#e8e8ff}",
  "#calw .cal-mi.sel{background:#000080;color:#fff}",
  "#calw .cal-mi b{margin-right:3px}",
  "#calw .cal-mi .q{display:block;font-size:10px;color:#444}",
  "#calw .cal-mi.sel .q{color:#dfe3ff}",
  "#calw .cal-mis-v{padding:6px 4px;font-size:11px;color:#555}",
  "#calw .cal-resaltado{outline:2px solid #c00000;outline-offset:1px;background:#fff6c0!important}",
  "#calw .cal-tabla th{position:relative}",
  "#calw .cal-cg{position:absolute;top:0;right:-3px;width:7px;height:100%;cursor:col-resize;touch-action:none;z-index:2}",
  "#calw .cal-cg:hover{background:rgba(0,0,128,.25)}",
  "#calw .cal-tabla.cal-fija{table-layout:fixed}",
  "#calw .cal-tabla.cal-fija td,#calw .cal-tabla.cal-fija th{overflow-wrap:break-word}",
  "#calw .cal-tabla td,#calw .cal-tabla th,#calw p,#calw li{overflow-wrap:break-word}",
  "#calw .cal-det{min-width:0}","#calw .cal-tabla{min-width:100%}",
  "#calw .cal-grid{background:#fff;border:2px inset #dfdfdf;padding:3px}",
  "#calw .cal-grid table{border-collapse:collapse;width:100%;table-layout:fixed}",
  "#calw .cal-grid th{font-size:11px;color:#000080;padding:2px 0;border-bottom:1px solid #808080}",
  "#calw .cal-grid td{height:24px;text-align:center;font-size:12px;cursor:default;position:relative;border:1px solid transparent;color:#808080}",
  "#calw .cal-grid td.con{color:#000;font-weight:bold;cursor:pointer}",
  "#calw .cal-grid td.con:hover{border:1px dotted #000}",
  "#calw .cal-grid td.con::after{content:'';position:absolute;left:50%;bottom:2px;width:6px;height:3px;margin-left:-3px;background:#000080}",
  "#calw .cal-grid td.hoy{border:1px solid #c00000}",
  "#calw .cal-grid td.sel{background:#000080;color:#fff}",
  "#calw .cal-grid td.sel::after{background:#fff}",
  "#calw .cal-grid td .cal-l{position:absolute;right:0;top:-1px;font-size:8px;line-height:9px;background:#008000;color:#fff;padding:0 2px}",
  "#calw .cal-ley{font-size:11px;line-height:1.35;padding:2px}",
  "#calw .cal-ley i{display:inline-block;width:10px;height:4px;background:#000080;vertical-align:middle;margin-right:4px}",
  "#calw .cal-ley b{display:inline-block;font-size:9px;background:#008000;color:#fff;padding:0 2px;margin-right:4px}",
  "#calw .cal-det{flex:1;overflow:auto;background:#fff;border:2px inset #dfdfdf;padding:8px 10px;font-size:12px;line-height:1.4}",
  "#calw .cal-st{padding:2px 6px;margin:3px 4px;border:1px inset #dfdfdf;font-size:11px;min-height:15px}",
  "#calw h2{font-size:15px;margin:0 0 2px;color:#000080}",
  "#calw h3{font-size:12px;margin:12px 0 4px;padding:2px 4px;background:#000080;color:#fff}",
  "#calw .cal-fecha{color:#555;margin:0 0 6px;font-size:11px}",
  "#calw .cal-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(92px,100%),1fr));gap:5px;margin:6px 0}",
  "#calw .cal-kpi{border:2px outset #dfdfdf;background:#c0c0c0;padding:4px 6px}",
  "#calw .cal-kpi .v{display:block;font:bold 18px/1.1 'Courier New',monospace;background:#000;color:#0f0;white-space:normal;overflow-wrap:anywhere;padding:2px 4px;border:1px inset #808080;text-align:right}",
  "#calw .cal-kpi .e{display:block;font-weight:bold;margin-top:3px}",
  "#calw .cal-kpi .d{display:block;font-size:10px;color:#333}",
  "#calw .cal-barras{width:100%;border-collapse:collapse}",
  "#calw .cal-barras td{padding:2px 4px;vertical-align:middle;font-size:11px}",
  "#calw .cal-barras td.n{width:112px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  "#calw .cal-barras td.v{width:92px;text-align:right;white-space:normal}",
  "#calw .cal-pista{height:12px;background:#fff;border:1px inset #808080;display:flex}",
  "#calw .cal-pista span{display:block;height:100%}",
  "#calw .cb-azul{background:#000080}#calw .cb-rojo{background:#c00000}#calw .cb-gris{background:#808080}#calw .cb-ambar{background:#c08000}#calw .cb-verde{background:#008000}",
  "#calw .cal-tabla{width:100%;border-collapse:collapse;margin-top:4px}",
  "#calw .cal-tabla th,#calw .cal-tabla td{border:1px solid #c0c0c0;padding:2px 4px;font-size:11px;text-align:left;vertical-align:top}",
  "#calw .cal-tabla th{background:#c0c0c0}",
  "#calw .cal-tabla td.r{text-align:right;white-space:nowrap}",
  "#calw .cal-chip{display:inline-block;padding:0 4px;font-size:10px;font-weight:bold;border:1px solid #000;white-space:nowrap}",
  "#calw .t-bien{background:#c8f0c8}#calw .t-aviso{background:#fff0a0}#calw .t-mal{background:#ffc0c0}#calw .t-normal{background:#e0e0e0}",
  "#calw .cal-punto{display:inline-block;width:8px;height:8px;border:1px solid #000;margin-right:4px;vertical-align:middle}",
  "#calw .cal-mejoras{display:flex;flex-direction:column;gap:6px}",
  "#calw .cal-mejora{display:flex;gap:8px;align-items:flex-start;text-align:left;border:2px outset #dfdfdf;background:#c0c0c0;padding:6px;cursor:pointer;font:inherit;width:100%}",
  "#calw .cal-mejora:active{border-style:inset}",
  "#calw .cal-mejora .l{flex:none;width:22px;height:22px;line-height:22px;text-align:center;font-weight:bold;background:#000080;color:#fff}",
  "#calw .cal-mejora .c{flex:1}",
  "#calw .cal-mejora .c b{display:block}",
  "#calw .cal-mejora .q{display:block;font-size:10px;color:#333;margin-top:2px}",
  "#calw .cal-mejora.elegida{background:#c8f0c8;border-color:#008000}",
  "#calw .cal-mejora.elegida .l{background:#008000}",
  "#calw .cal-mejora.otra{opacity:.7}",
  "#calw .cal-marca{display:block;color:#006000;font-weight:bold;margin-top:3px}",
  "#calw .cal-conf{border:2px solid #000080;background:#ffffe1;padding:6px 8px;margin:6px 0}",
  "#calw .cal-conf .btns{margin-top:5px;display:flex;gap:6px}",
  "#calw .cal-ok{border:1px solid #008000;background:#e8ffe8;padding:5px 8px;margin:6px 0}",
  "#calw .cal-vacio{color:#555;padding:20px 6px;text-align:center}",
  "#calw ul.cal-lista{margin:2px 0;padding-left:18px}",
].join("\n");

/* ---------- HTML puro (se prueba en Node) ---------- */
export function mesHtml(mes, dias, { sel = "", hoy = "" } = {}) {
  const porDia = new Map((dias || []).map((d) => [d.fecha, d]));
  const filas = rejillaMes(mes).map((sem) => "<tr>" + sem.map((f) => {
    if (!f) return "<td></td>";
    const d = porDia.get(f);
    const cls = [d ? "con" : "", f === hoy ? "hoy" : "", f === sel ? "sel" : ""].filter(Boolean).join(" ");
    const tit = d ? (d.titulo || "Parte") + (d.eleccion ? " · elegida la " + d.eleccion : "") : "Sin parte ese día";
    return '<td' + (cls ? ' class="' + cls + '"' : "") + ' data-dia="' + f + '" title="' + esc(tit) + '"' + (d ? ' role="button" tabindex="0"' : "") + ">" + (+f.slice(8, 10)) +
      (d && d.eleccion ? '<span class="cal-l">' + esc(d.eleccion) + "</span>" : "") + "</td>";
  }).join("") + "</tr>").join("");
  return '<table><thead><tr>' + DIAS_SEMANA.map((x) => "<th>" + x + "</th>").join("") + "</tr></thead><tbody>" + filas + "</tbody></table>";
}

function barras(items) {
  const max = Math.max(0, ...items.map((i) => i.valor || 0));
  return '<table class="cal-barras">' + items.map((i) => '<tr><td class="n" title="' + esc(i.nombre) + '">' + esc(i.nombre) + '</td><td><div class="cal-pista"><span class="' + (i.cls || "cb-azul") + '" style="width:' + pct(i.valor, max) + '%"></span></div></td><td class="v">' + esc(i.texto) + "</td></tr>").join("") + "</table>";
}

export function mejorasHtml(parte, { confirmar = "", ultimoMsg = "" } = {}) {
  const mj = (parte && parte.mejoras) || {};
  const el = parte && parte.eleccion && parte.eleccion.letra ? parte.eleccion : null;
  const hay = LETRAS.filter((l) => mj[l]);
  if (!hay.length) return '<p class="cal-vacio">Este parte no trae mejoras propuestas.</p>';
  let h = '<p class="cal-fecha">Pulsa una para elegirla. Solo queda marcada en tu panel «Día a día»: no se lanza ningún agente ni encargo.</p><div class="cal-mejoras">';
  for (const l of hay) {
    const m = mj[l];
    const es = el && el.letra === l;
    h += '<button type="button" class="cal-mejora' + (es ? " elegida" : el ? " otra" : "") + '" data-cal-mejora="' + l + '" aria-pressed="' + (es ? "true" : "false") + '">' +
      '<span class="l">' + l + '</span><span class="c"><b>' + esc(m.titulo) + "</b>" + (m.detalle ? esc(m.detalle) : "") +
      (m.quien ? '<span class="q">Lo llevaría: ' + esc(m.quien) + "</span>" : "") +
      (es ? '<span class="cal-marca">✓ Elegida por ' + esc(el.por || "Carlos") + (el.actualizado ? " · " + esc(horaMadrid(el.actualizado)) : "") + "</span>" : "") +
      "</span></button>";
    if (confirmar === l) {
      h += '<div class="cal-conf" role="alertdialog"><b>¿Eliges la mejora ' + l + "?</b> «" + esc(m.titulo) + "»<br>Quedará marcada en tu panel «Día a día»" + (el ? " en lugar de la " + esc(el.letra) : "") + ". No se lanza ningún agente ni encargo." +
        '<div class="btns"><button type="button" class="btn" data-cal="si">Sí, elegirla</button><button type="button" class="btn" data-cal="no">No</button></div></div>';
    }
  }
  h += "</div>";
  if (el) h += '<div class="cal-ok">Elegida: <b>' + esc(el.letra) + ") " + esc(el.titulo || "") + "</b>." + (ultimoMsg ? " " + esc(ultimoMsg) : "") +
    ' <button type="button" class="btn" data-cal="deshacer" title="Quitar la elección">Deshacer</button></div>';
  return h;
}

export function parteHtml(parte, opciones = {}) {
  if (!parte) return '<p class="cal-vacio">No hay parte guardado ese día.</p>';
  const p = parte;
  let h = "<h2>" + esc(p.titulo || "Parte del " + fechaCorta(p.fecha)) + "</h2>";
  h += '<p class="cal-fecha">Lo que hizo el equipo de Silicio de AdmiraNeXT el ' + esc(fechaLarga(p.fecha)) + " (de 00:00 a 24:00, hora de Madrid).</p>";
  if (p.resumen) h += "<p>" + esc(p.resumen) + "</p>";
  if (p.kpis && p.kpis.length) {
    h += '<div class="cal-kpis">' + p.kpis.map((k) => '<div class="cal-kpi"><span class="v">' + esc(k.valor) + '</span><span class="e">' + esc(k.etiqueta) + "</span>" + (k.detalle ? '<span class="d">' + esc(k.detalle) + "</span>" : "") + "</div>").join("") + "</div>";
  }
  if (p.encargos && p.encargos.length) {
    const max = Math.max(1, ...p.encargos.map((e) => e.abiertos || 0));
    h += "<h3>Encargos abiertos por agente</h3><p class=\"cal-fecha\"><span class=\"cal-punto cb-gris\"></span>abiertos sin bloquear · <span class=\"cal-punto cb-rojo\"></span>bloqueados</p>";
    h += '<table class="cal-barras">' + p.encargos.map((e) => {
      const ab = e.abiertos || 0, bl = Math.min(ab, e.bloqueados || 0);
      return '<tr><td class="n" title="' + esc(e.agente + (e.maquina ? " · " + e.maquina : "")) + '">' + esc(e.agente) + '</td><td><div class="cal-pista" title="' + esc(e.detalle || "") + '"><span class="cb-gris" style="width:' + Math.round(((ab - bl) / max) * 100) + '%"></span><span class="cb-rojo" style="width:' + Math.round((bl / max) * 100) + '%"></span></div></td><td class="v">' + nf(e.abiertos) + " abiertos · " + (e.bloqueados == null ? "sin dato" : nf(e.bloqueados)) + " bloq.</td></tr>";
    }).join("") + "</table>";
  }
  if (p.agentes && p.agentes.length) {
    h += '<h3>Qué hizo cada agente</h3><table class="cal-tabla" data-cal-tabla="agentes"><tr><th>Agente</th><th>Estado</th><th>Qué hizo</th></tr>' + p.agentes.map((a) => "<tr><td><b>" + esc(a.agente) + "</b></td><td>" + (a.estado ? '<span class="cal-chip t-' + a.tono + '">' + esc(a.estado) + "</span>" : "") + "</td><td>" + esc(a.texto) + "</td></tr>").join("") + "</table>";
  }
  if (p.parado && p.parado.length) {
    h += '<h3>Lo que está parado</h3><table class="cal-tabla" data-cal-tabla="parado">' + p.parado.map((x) => "<tr><td><b>" + esc(x.ref) + "</b></td><td><b>" + esc(x.titulo) + "</b><br>" + esc(x.detalle) + "</td><td>" + (x.estado ? '<span class="cal-chip t-' + x.tono + '">' + esc(x.estado) + "</span>" : "") + "</td></tr>").join("") + "</table>";
  }
  if (p.webs && p.webs.length) {
    const ws = p.webs;
    h += "<h3>Webs del día: visitas, páginas vistas y tiempo de carga</h3>";
    h += barras(ws.filter((w) => w.visitas != null).sort((a, b) => b.visitas - a.visitas).map((w) => ({ nombre: w.web, valor: w.visitas, texto: nf(w.visitas) + (w.visitas === 1 ? " visita" : " visitas") })));
    const conCarga = ws.filter((w) => w.carga != null).sort((a, b) => b.carga - a.carga);
    if (conCarga.length) {
      h += '<p class="cal-fecha" style="margin-top:6px">Tiempo de carga (en ámbar, más de 2 segundos)</p>';
      h += barras(conCarga.map((w) => ({ nombre: w.web, valor: w.carga, texto: sf(w.carga), cls: w.carga > 2 ? "cb-ambar" : "cb-verde" })));
    }
    h += '<table class="cal-tabla" data-cal-tabla="webs"><tr><th>Web</th><th>Visitas</th><th>Páginas vistas</th><th>Tiempo de carga</th><th>Nota</th></tr>' + ws.map((w) => "<tr><td>" + esc(w.web) + '</td><td class="r">' + nf(w.visitas) + '</td><td class="r">' + nf(w.paginas) + '</td><td class="r">' + sf(w.carga) + "</td><td>" + esc(w.nota) + "</td></tr>").join("") + "</table>";
  }
  if (p.maquinas && p.maquinas.length) {
    const tc = { bien: "cb-verde", aviso: "cb-ambar", mal: "cb-rojo", normal: "cb-gris" };
    const n = (t) => p.maquinas.filter((m) => m.tono === t).length;
    h += "<h3>Máquinas</h3><p class=\"cal-fecha\"><span class=\"cal-punto cb-verde\"></span>" + n("bien") + " bien · <span class=\"cal-punto cb-ambar\"></span>" + n("aviso") + " con aviso · <span class=\"cal-punto cb-rojo\"></span>" + n("mal") + " sin respuesta o apagadas</p>";
    h += '<table class="cal-tabla" data-cal-tabla="maquinas">' + p.maquinas.map((m) => '<tr><td><span class="cal-punto ' + (tc[m.tono] || "cb-gris") + '"></span>' + esc(m.nombre) + "</td><td>" + esc(m.estado) + "</td><td>" + esc(m.nota) + "</td></tr>").join("") + "</table>";
  }
  if (p.entregado && p.entregado.length) h += '<h3>Entregado por Jobs</h3><ul class="cal-lista">' + p.entregado.map((e) => "<li>" + esc(e) + "</li>").join("") + "</ul>";
  const para = p.mejoras && p.mejoras.para ? fechaCorta(p.mejoras.para) : "";
  h += "<h3>Mejoras propuestas" + (para ? " para el " + esc(para) : "") + '</h3><div data-cal-zona="mejoras">' + mejorasHtml(p, opciones) + "</div>";
  return h;
}

/** Sección «Misiones del día» de la columna izquierda (Carlos pt1587u). */
export function misionesHtml(parte, sel) {
  if (!parte) return '<p class="cal-mis-v">Elige un día con parte.</p>';
  const ms = misionesDelParte(parte);
  if (!ms.length) return '<p class="cal-mis-v">Sin misiones registradas ese día</p>';
  return ms.map((m, i) => '<button type="button" class="cal-mi' + (sel === i ? " sel" : "") + '" data-cal-mision="' + i + '" title="Ver en el parte de la derecha">' +
    (m.numero ? "<b>" + esc(m.numero) + "</b>" : "") + esc(m.titulo) +
    ((m.quien || m.hora) ? '<span class="q">' + esc([m.quien, m.hora].filter(Boolean).join(" · ")) + "</span>" : "") + "</button>").join("");
}

const escaparRe = (k) => k.replace(/[.*+?^()|[\]\\]/g, "\\$&").replace(/[{}]/g, "\\$&");
/** Busca en el parte de la derecha dónde aparece una misión (su número o, si no tiene, su título). */
export function buscarMision(raiz, m) {
  if (!raiz || !m) return null;
  const claves = String(m.numero || "").split(/\s+(?:y|a)\s+/).map((x) => x.trim()).filter(Boolean);
  const nodos = [...raiz.querySelectorAll("tr, li, p, h3")];
  for (const k of claves) {
    const re = new RegExp("(^|[^\\w#])" + escaparRe(k) + "(?!\\d)", "i");
    const n = nodos.find((x) => re.test(x.textContent));
    if (n) return n;
  }
  const t = String(m.titulo || "").trim();
  if (t.length >= 6) { const n = nodos.find((x) => x.textContent.toLowerCase().includes(t.toLowerCase().slice(0, 40))); if (n) return n; }
  return null;
}

export const ANCHO_IZQ_DEFECTO = 176;
export const ANCHO_IZQ_MIN = 130;
export const CLAVE_ANCHO = "win95-calendario-ancho-izq";
export const CLAVE_COLUMNAS = "win95-calendario-columnas";

export const ICONO = '<svg viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect x="4" y="5" width="24" height="23" fill="#fff" stroke="#000"/><rect x="4.5" y="5.5" width="23" height="6" fill="#c00000"/><rect x="9" y="3" width="2" height="5" fill="#000"/><rect x="21" y="3" width="2" height="5" fill="#000"/><g fill="#000080"><rect x="7" y="14" width="3" height="3"/><rect x="12" y="14" width="3" height="3"/><rect x="17" y="14" width="3" height="3"/><rect x="22" y="14" width="3" height="3"/><rect x="7" y="19" width="3" height="3"/><rect x="12" y="19" width="3" height="3"/><rect x="22" y="19" width="3" height="3"/><rect x="7" y="24" width="3" height="2"/><rect x="12" y="24" width="3" height="2"/></g><rect x="17" y="19" width="3" height="3" fill="#c00000"/></svg>';

/* ---------- Ventana ---------- */
export function crearCalendario(env) {
  const doc = env.document || document;
  const fetchImpl = env.fetch || ((...a) => fetch(...a));
  const ahora = env.ahora || (() => Date.now());
  const st = { mes: hoyMadrid(ahora()).slice(0, 7), dias: [], sel: "", parte: null, confirmar: "", msg: "", enviando: false, ultimo: null, mision: -1 };
  let w = null;
  const estado = (t) => { const s = w && w.querySelector(".cal-st"); if (s) s.textContent = t; };
  const getJson = (url) => fetchImpl(url, { cache: "no-store", credentials: "same-origin", headers: { accept: "application/json" } })
    .then((r) => r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })).then((j) => (r.status === 401 ? { ok: false, error: "inicia sesión en admira.live" } : j)));

  function pintarMes() {
    if (!w) return;
    w.querySelector(".cal-mes").textContent = tituloMes(st.mes);
    w.querySelector(".cal-grid").innerHTML = mesHtml(st.mes, st.dias, { sel: st.sel, hoy: hoyMadrid(ahora()) });
  }
  const almacen = (() => { try { return env.localStorage || localStorage; } catch (_) { return null; } })();
  const leerLS = (k) => { try { return almacen ? almacen.getItem(k) : null; } catch (_) { return null; } };
  const guardarLS = (k, v) => { try { if (!almacen) return; if (v == null) almacen.removeItem(k); else almacen.setItem(k, String(v)); } catch (_) {} };

  /* El escritorio de Win95 va escalado dentro del monitor: los píxeles de pantalla se pasan a píxeles de la ventana. */
  const escala = () => { const r = w.getBoundingClientRect(); return w.offsetWidth && r.width ? r.width / w.offsetWidth : 1; };

  /* ---------- Separador de las dos columnas ---------- */
  function limitesIzq() {
    const main = w.querySelector(".cal-main");
    const total = main ? main.clientWidth : 600; // clientWidth ya va sin escalar
    return { min: ANCHO_IZQ_MIN, max: Math.max(ANCHO_IZQ_MIN, Math.min(520, total - 7 - 220)) };
  }
  function ponerAnchoIzq(px) {
    const { min, max } = limitesIzq();
    const v = Math.round(Math.max(min, Math.min(max, px)));
    w.querySelector(".cal-izq").style.width = v + "px";
    return v;
  }
  function restaurarAnchoIzq() {
    const v = Number(leerLS(CLAVE_ANCHO));
    if (Number.isFinite(v) && v > 0) ponerAnchoIzq(v); else w.querySelector(".cal-izq").style.width = ANCHO_IZQ_DEFECTO + "px";
  }
  function activarSeparador() {
    const sep = w.querySelector(".cal-sep");
    let arr = null;
    sep.addEventListener("pointerdown", (e) => {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      arr = { x: e.clientX, w: w.querySelector(".cal-izq").offsetWidth };
      try { sep.setPointerCapture(e.pointerId); } catch (_) {}
      sep.classList.add("activo"); w.classList.add("cal-arrastrando");
    });
    sep.addEventListener("pointermove", (e) => {
      if (!arr) return;
      e.preventDefault();
      ponerAnchoIzq(arr.w + (e.clientX - arr.x) / escala());
    });
    const fin = (e) => {
      if (!arr) return;
      arr = null; sep.classList.remove("activo"); w.classList.remove("cal-arrastrando");
      try { sep.releasePointerCapture(e.pointerId); } catch (_) {}
      guardarLS(CLAVE_ANCHO, w.querySelector(".cal-izq").offsetWidth);
    };
    sep.addEventListener("pointerup", fin);
    sep.addEventListener("pointercancel", fin);
    sep.addEventListener("dblclick", (e) => {
      e.preventDefault(); e.stopPropagation();
      w.querySelector(".cal-izq").style.width = ANCHO_IZQ_DEFECTO + "px";
      guardarLS(CLAVE_ANCHO, null);
      estado("Columnas con el ancho normal.");
    });
    sep.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const v = ponerAnchoIzq(w.querySelector(".cal-izq").offsetWidth + (e.key === "ArrowLeft" ? -12 : 12));
      guardarLS(CLAVE_ANCHO, v);
    });
  }

  /* ---------- Columnas internas de las tablas ---------- */
  const leerColumnas = () => { try { return JSON.parse(leerLS(CLAVE_COLUMNAS) || "{}") || {}; } catch (_) { return {}; } };
  function celdasCabecera(t) {
    const fila = t.querySelector("tr");
    return fila ? [...fila.children] : [];
  }
  function fijarAnchos(t, anchos) {
    const celdas = celdasCabecera(t);
    if (!anchos || anchos.length !== celdas.length) return;
    let cg = t.querySelector("colgroup");
    if (!cg) { cg = doc.createElement("colgroup"); t.insertBefore(cg, t.firstChild); }
    cg.innerHTML = anchos.map((a) => '<col style="width:' + Math.round(a) + 'px">').join("");
    t.classList.add("cal-fija");
    // La tabla ocupa siempre el ancho del parte: las columnas se reparten y el texto se ajusta, sin cortes.
    t.style.width = "100%";
    t.style.minWidth = "";
  }
  function prepararTablas() {
    const guardadas = leerColumnas();
    w.querySelectorAll(".cal-det table.cal-tabla").forEach((t, idx) => {
      const id = t.getAttribute("data-cal-tabla") || ("t" + idx);
      t.setAttribute("data-cal-tabla", id);
      const celdas = celdasCabecera(t);
      if (celdas.length < 2) return;
      celdas.forEach((c, i) => {
        if (i === celdas.length - 1) return;
        c.style.position = "relative";
        const g = doc.createElement("span"); g.className = "cal-cg"; g.setAttribute("data-col", String(i));
        g.title = "Arrastra para cambiar el ancho de la columna";
        c.appendChild(g);
      });
      if (guardadas[id]) fijarAnchos(t, guardadas[id]);
    });
  }
  function activarColumnas() {
    const det = w.querySelector(".cal-det");
    let arr = null;
    det.addEventListener("pointerdown", (e) => {
      const g = e.target.closest && e.target.closest(".cal-cg");
      if (!g) return;
      const t = g.closest("table");
      const celdas = celdasCabecera(t);
      e.preventDefault(); e.stopPropagation();
      const anchos = celdas.map((c) => c.offsetWidth);
      fijarAnchos(t, anchos);
      arr = { t, i: +g.getAttribute("data-col"), x: e.clientX, anchos, id: t.getAttribute("data-cal-tabla") };
      try { g.setPointerCapture(e.pointerId); } catch (_) {}
      w.classList.add("cal-arrastrando");
    });
    det.addEventListener("pointermove", (e) => {
      if (!arr) return;
      const d = (e.clientX - arr.x) / escala();
      const nuevos = arr.anchos.slice();
      const j = arr.i + 1;
      const dd = Math.max(36 - arr.anchos[arr.i], Math.min(d, arr.anchos[j] - 36));
      nuevos[arr.i] = arr.anchos[arr.i] + dd;
      nuevos[j] = arr.anchos[j] - dd;
      fijarAnchos(arr.t, nuevos);
    });
    const fin = () => {
      if (!arr) return;
      const cols = arr.t.querySelectorAll("colgroup col");
      const anchos = [...cols].map((c) => parseFloat(c.style.width) || 0);
      const g = leerColumnas(); g[arr.id] = anchos; guardarLS(CLAVE_COLUMNAS, JSON.stringify(g));
      arr = null; w.classList.remove("cal-arrastrando");
    };
    det.addEventListener("pointerup", fin);
    det.addEventListener("pointercancel", fin);
    det.addEventListener("dblclick", (e) => {
      const g = e.target.closest && e.target.closest(".cal-cg");
      if (!g) return;
      const t = g.closest("table");
      const datos = leerColumnas(); delete datos[t.getAttribute("data-cal-tabla")]; guardarLS(CLAVE_COLUMNAS, JSON.stringify(datos));
      const cg = t.querySelector("colgroup"); if (cg) cg.remove();
      t.classList.remove("cal-fija"); t.style.width = ""; t.style.minWidth = "";
    });
  }

  /* ---------- Misiones del día ---------- */
  function pintarMisiones() {
    const l = w && w.querySelector(".cal-mis-l"); if (!l) return;
    l.innerHTML = misionesHtml(st.sel ? st.parte : null, st.mision);
    const c = w.querySelector(".cal-mis-t");
    if (c) c.textContent = "Misiones del día" + (st.sel ? " · " + (+st.sel.slice(8, 10)) : "");
  }
  function irAMision(i) {
    const ms = st.parte ? misionesDelParte(st.parte) : [];
    const m = ms[i]; if (!m) return;
    st.mision = i; pintarMisiones();
    const det = w.querySelector(".cal-det");
    det.querySelectorAll(".cal-resaltado").forEach((n) => n.classList.remove("cal-resaltado"));
    const n = buscarMision(det, m);
    if (!n) { estado((m.numero || m.titulo) + " no aparece en el parte de la derecha."); return; }
    n.classList.add("cal-resaltado");
    const arriba = (n.getBoundingClientRect().top - det.getBoundingClientRect().top) / escala() + det.scrollTop - 8;
    det.scrollTop = Math.max(0, arriba);
    estado((m.numero ? m.numero + " · " : "") + m.titulo + (m.quien ? " · " + m.quien : ""));
  }

  function pintarParte() {
    if (!w) return;
    const d = w.querySelector(".cal-det");
    st.mision = -1;
    if (!st.sel) { d.innerHTML = '<p class="cal-vacio">Elige un día marcado para ver su parte.</p>'; pintarMisiones(); return; }
    d.innerHTML = parteHtml(st.parte, { confirmar: st.confirmar, ultimoMsg: st.msg });
    prepararTablas();
    pintarMisiones();
  }
  function pintarMejoras() {
    const z = w && w.querySelector('[data-cal-zona="mejoras"]');
    if (z && st.parte) z.innerHTML = mejorasHtml(st.parte, { confirmar: st.confirmar, ultimoMsg: st.msg }); else pintarParte();
  }
  async function cargarMes(mes) {
    st.mes = mesValido(mes) || st.mes;
    pintarMes();
    estado("Buscando los partes de " + tituloMes(st.mes) + "…");
    const j = await getJson(URL_API + "?mes=" + st.mes).catch(() => ({ ok: false, error: "sin conexión" }));
    if (!j || !j.ok) { st.dias = []; pintarMes(); estado("No se pudo cargar: " + ((j && j.error) || "error")); return j; }
    st.dias = j.dias || []; st.ultimo = j.ultimo || null;
    pintarMes();
    estado(st.dias.length ? st.dias.length + (st.dias.length === 1 ? " día con parte" : " días con parte") + " en " + tituloMes(st.mes) + ". Elige uno." : "No hay partes guardados en " + tituloMes(st.mes) + "." + (st.ultimo ? " El último es del " + fechaCorta(st.ultimo) + "." : ""));
    return j;
  }
  async function verDia(fecha) {
    const f = fechaValida(fecha); if (!f) return;
    st.sel = f; st.confirmar = ""; st.msg = "";
    if (f.slice(0, 7) !== st.mes) await cargarMes(f.slice(0, 7)); else pintarMes();
    w.querySelector(".cal-det").innerHTML = '<p class="cal-vacio">Abriendo el parte del ' + esc(fechaCorta(f)) + "…</p>";
    const j = await getJson(URL_API + "?dia=" + f).catch(() => ({ ok: false, error: "sin conexión" }));
    if (st.sel !== f) return;
    if (!j || !j.ok) { st.parte = null; pintarParte(); estado("No se pudo abrir el parte: " + ((j && j.error) || "error")); return; }
    st.parte = j.parte || null;
    pintarParte();
    estado(st.parte ? "Parte del " + fechaCorta(f) + "." + (st.parte.eleccion ? " Elegiste la " + st.parte.eleccion.letra + "." : " Ninguna mejora elegida todavía.") : "No hay parte guardado el " + fechaCorta(f) + ".");
  }
  async function enviar(accion, letra) {
    if (!st.parte || st.enviando) return;
    st.enviando = true;
    estado(accion === "elegir" ? "Guardando tu elección…" : "Quitando la elección…");
    try {
      const r = await fetchImpl(URL_API, { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ accion, fecha: st.parte.fecha, letra }) });
      const j = await r.json().catch(() => ({ ok: false, error: "HTTP " + r.status }));
      if (!j || !j.ok) { estado("No se pudo guardar: " + (r.status === 401 ? "inicia sesión en admira.live" : (j && j.error) || "error")); return; }
      st.parte = { ...st.parte, eleccion: j.eleccion || null };
      st.confirmar = "";
      const panel = j.panel && j.panel.reflejado ? "Marcada también en tu panel «Día a día»." : "Guardada en este parte; tu panel «Día a día» ya muestra las mejoras de otro día.";
      st.msg = j.eleccion ? panel : "";
      st.dias = st.dias.map((d) => (d.fecha === st.parte.fecha ? { ...d, eleccion: j.eleccion ? j.eleccion.letra : null } : d));
      pintarMes(); pintarMejoras();
      estado(j.eleccion ? "Elegida la mejora " + j.eleccion.letra + ". " + panel + " No se ha lanzado nada." : "Elección quitada." + (j.panel && j.panel.reflejado ? " También del panel «Día a día»." : ""));
    } catch (e) { estado("No se pudo guardar: sin conexión."); }
    finally { st.enviando = false; }
  }
  function onClick(e) {
    const mi = e.target.closest("[data-cal-mision]");
    if (mi) { irAMision(+mi.getAttribute("data-cal-mision")); return; }
    const td = e.target.closest("td[data-dia]");
    if (td) { if (td.classList.contains("con")) verDia(td.getAttribute("data-dia")); else estado("El " + fechaCorta(td.getAttribute("data-dia")) + " no tiene parte guardado."); return; }
    const mj = e.target.closest("[data-cal-mejora]");
    if (mj) {
      const l = mj.getAttribute("data-cal-mejora");
      if (st.parte && st.parte.eleccion && st.parte.eleccion.letra === l) { estado("La " + l + " ya está elegida. Usa «Deshacer» para quitarla."); return; }
      st.confirmar = l; pintarMejoras(); estado("Confirma la mejora " + l + ".");
      return;
    }
    const b = e.target.closest("[data-cal]"); if (!b) return;
    const act = b.getAttribute("data-cal");
    if (act === "close") return cerrar();
    if (act === "min") { try { env.minimize("calw"); } catch (_) {} return; }
    if (act === "prev") return void cargarMes(mesVecino(st.mes, -1));
    if (act === "next") return void cargarMes(mesVecino(st.mes, 1));
    if (act === "hoy") return void cargarMes(hoyMadrid(ahora()).slice(0, 7));
    if (act === "ultimo") { if (st.ultimo) verDia(st.ultimo); else estado("Todavía no hay ningún parte guardado."); return; }
    if (act === "si") return void enviar("elegir", st.confirmar);
    if (act === "no") { st.confirmar = ""; pintarMejoras(); estado("No se ha elegido nada."); return; }
    if (act === "deshacer") return void enviar("deshacer");
  }
  function onKey(e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("td.con[data-dia]")) { e.preventDefault(); verDia(e.target.getAttribute("data-dia")); }
  }
  function crearVentana() {
    if (!doc.getElementById("calendarioCss")) { const s = doc.createElement("style"); s.id = "calendarioCss"; s.textContent = CSS; doc.head.appendChild(s); }
    w = doc.createElement("div"); w.id = "calw"; w.className = "win"; w.setAttribute("aria-label", "Calendario");
    // Cabe en el escritorio (640 de ancho con el marco del monitor; más con el escritorio extendido).
    const dk = env.desk();
    const dw = (dk && dk.clientWidth) || 800, dh = (dk && dk.clientHeight) || 600;
    const ancho = Math.max(420, Math.min(760, dw - 16)), alto = Math.max(300, Math.min(600, dh - 40));
    Object.assign(w.style, { left: Math.max(4, Math.round((dw - ancho) / 2)) + "px", top: "4px", width: ancho + "px", height: alto + "px" });
    w.innerHTML = '<div class="tb"><span data-ico="calendario"></span><span class="t">Calendario · partes del equipo de Silicio</span><span class="x" data-cal="min">_</span><span class="x gap" data-cal="close">×</span></div>' +
      '<div class="cal-bar"><button class="btn" data-cal="prev" title="Mes anterior">◀</button><span class="cal-mes"></span><button class="btn" data-cal="next" title="Mes siguiente">▶</button>' +
      '<button class="btn" data-cal="hoy" title="Volver al mes de hoy">Hoy</button><button class="btn" data-cal="ultimo" title="Abrir el último parte guardado">Último parte</button></div>' +
      '<div class="cal-main"><div class="cal-izq"><div class="cal-grid"></div><div class="cal-ley"><i></i>día con parte<br><b>b</b>mejora que elegiste<br><span style="border:1px solid #c00000;padding:0 3px">13</span> hoy</div><div class="cal-mis"><div class="cal-mis-t">Misiones del día</div><div class="cal-mis-l"></div></div></div><div class="cal-sep" role="separator" aria-orientation="vertical" tabindex="0" title="Arrastra para hacer más estrecha o más ancha la columna; doble clic para el ancho normal"></div><div class="cal-det"></div></div>' +
      '<div class="cal-st">Calendario: elige un día marcado para ver su parte.</div>';
    env.desk().appendChild(w);
    w.querySelectorAll("[data-ico]").forEach((el) => { if (!el.firstChild) el.innerHTML = (env.icons && env.icons[el.getAttribute("data-ico")]) || ICONO; });
    try { env.makeDraggable(w.querySelector(".tb"), w); } catch (_) {}
    try { env.attachResize && env.attachResize(w); } catch (_) {}
    w.addEventListener("pointerdown", () => { try { env.focusWin(w); } catch (_) {} });
    w.addEventListener("click", onClick);
    w.addEventListener("keydown", onKey);
    activarSeparador(); activarColumnas();
    return w;
  }
  async function abrir(opts = {}) {
    if (!w) crearVentana();
    w.style.display = "flex"; w.setAttribute("data-display", "flex");
    try { env.addTask("calw", "Calendario", "calendario", [w]); } catch (_) {}
    try { env.focusWin(w); } catch (_) {}
    restaurarAnchoIzq();
    pintarMes(); pintarParte();
    const dia = fechaValida(opts.dia);
    const j = await cargarMes(dia ? dia.slice(0, 7) : st.mes);
    const objetivo = dia || st.sel || (st.dias.length ? st.dias[st.dias.length - 1].fecha : (j && j.ultimo) || "");
    if (objetivo) await verDia(objetivo);
    return w;
  }
  function cerrar() { if (w) w.style.display = "none"; try { env.removeTask("calw"); } catch (_) {} }
  return { abrir, cerrar, verDia, cargarMes, estado: st, elegir: (l) => enviar("elegir", l), deshacer: () => enviar("deshacer") };
}
