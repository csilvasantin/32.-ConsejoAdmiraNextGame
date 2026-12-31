/** Ventana «Calendario» de Win95 (Carlos pt1586u, 13-dic-2026).
 *  Doble clic en la hora de la barra de tareas, Inicio → Programas → Calendario, o /windows95/?abrir=calendario[&dia=AAAA-MM-DD].
 *  Mes a la izquierda (los días con parte llevan marca); al elegir un día, su parte con indicadores visuales.
 *  Las mejoras a, b y c se pueden pulsar: con tu confirmación quedan elegidas en tu panel «Día a día».
 *  Elegir solo marca: no lanza agentes ni encargos. Se puede deshacer.
 */
import { resumirDiario, contarProyectos } from "./win95-calendario-diario-lib.mjs";
import { instanteCreacion, textoCreacion, partesMadrid } from "./win95-creacion-tiempo.mjs";
import { tiempoVisible, vistaTiempoDesarrollo, instanteDesarrollo } from "./ideas-desarrollo-tiempo.mjs";

import { rejillaMes, mesVecino, tituloMes, fechaLarga, fechaCorta, hoyMadrid, horaMadrid, fechaValida, mesValido, DIAS_SEMANA, LETRAS, misionesDelParte, semanaIso, rangoResumen, sumarDias, mesVecino as mesVecinoLib, MESES_CORTOS } from "./win95-calendario-lib.mjs";

export const URL_API = "/api/win95/calendario";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (n) => (n == null ? "sin dato" : Number(n).toLocaleString("es-ES"));
const sf = (n) => (n == null ? "sin dato" : Number(n).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " s");
/* #8270 (Carlos, 15-dic-2026): consumo de tokens en el «Diario del día» (misma fuente que admira.live/consumos, solo con
 * sesión: /api/consumos/dia). Idioma de la página de Win95 (asIdiomaPagina), como el resto de textos traducibles. */
export const URL_CONSUMO = "/api/consumos/dia";
export function idiomaCal() {
  try { if (typeof globalThis.asIdiomaPagina === "function") return globalThis.asIdiomaPagina() === "en" ? "en" : "es"; } catch (_) {}
  try { return /^en/i.test(globalThis.document.documentElement.getAttribute("lang") || "") ? "en" : "es"; } catch (_) { return "es"; }
}
const tx = (es, en) => (idiomaCal() === "en" ? en : es);
/** 1917 → «1.917» (es) / «1,917» (en): siempre con separador de miles (es-ES no agrupa los de 4 cifras). */
export function tokTxt(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, idiomaCal() === "en" ? "," : "."); }
const parcialTxt = (lista) => "⚠ " + tx("parcial: sin dato de ", "partial: no data from ") + lista.join("; ");
/** Cabecera: « · Consumo 1.917 tok» (+ aviso de medición parcial). Sin dato: lo dice, nunca un número inventado. */
export function consumoCabecera(c) {
  if (!c || !c.ok) return "";
  const base = " · " + tx("Consumo ", "Usage ") + (c.tok == null ? tx("sin dato", "no data") : tokTxt(c.tok) + " tok");
  return base + (c.sinDato && c.sinDato.length ? " " + parcialTxt(c.sinDato) : "");
}
/** Fila de una hora: « · 12.345 tokens» (+ ⚠ si algún equipo no mandó pulso en esa hora). Sin desglose guardado: "". */
export function consumoHora(c, h) {
  if (!c || !c.ok || !Array.isArray(c.horas)) return "";
  const n = c.horas[+h], sd = (c.sinDatoHoras && c.sinDatoHoras[h]) || [];
  if (n == null) return " · " + tx("tokens sin dato", "tokens: no data");
  return " · " + tokTxt(n) + " " + tx("tokens", "tokens") + (sd.length ? ' <span class="cal-parcial" title="' + esc(parcialTxt(sd)) + '">⚠</span>' : "");
}
/** «Todo el día»: « · 1.917 tokens» (+ ⚠). */
export function consumoDia(c) {
  if (!c || !c.ok) return "";
  if (c.tok == null) return " · " + tx("tokens sin dato", "tokens: no data");
  return " · " + tokTxt(c.tok) + " tokens" + (c.sinDato && c.sinDato.length ? ' <span class="cal-parcial" title="' + esc(parcialTxt(c.sinDato)) + '">⚠</span>' : "");
}
/** Horas con consumo (aunque no tengan entradas). */
export function horasConConsumo(c) {
  return c && c.ok && Array.isArray(c.horas) ? c.horas.map((n, i) => (n > 0 ? String(i).padStart(2, "0") : "")).filter(Boolean) : [];
}
const pct = (v, max) => (max > 0 && v > 0 ? Math.max(2, Math.round((v / max) * 100)) : 0);

export const CSS = [
  "#calw{display:none;flex-direction:column;min-width:420px;min-height:300px}",
  /* Una sola fila de navegación (Carlos pt1589u): ◀ pegado a la izquierda, modos, título, Hoy, ▶ pegado a la derecha. */
  "#calw .cal-bar{display:flex;gap:3px;align-items:center;padding:3px 2px}",
  "#calw .cal-bar .cal-flecha{flex:none;min-width:0;width:22px;padding:2px 0;text-align:center}",
  "#calw .cal-modos{display:flex;gap:2px;flex:none}",
  "#calw .cal-vista{border:2px outset #dfdfdf;background:#c0c0c0;padding:2px 7px;font:inherit;font-size:11px;cursor:pointer}",
  "#calw .cal-vista.activa{border-style:inset;background:#e0e0e0;font-weight:bold;box-shadow:inset 1px 1px 0 #808080}",
  "#calw .cal-bar .btn.cal-hoy{flex:none}",
  "#calw .cal-bar .cal-mes{flex:1;min-width:0;text-align:center;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}",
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
  "#calw table.cal-redimensionable .cal-cg{right:0;width:6px;border-right:2px solid #808080;box-sizing:border-box}",
  "#calw table.cal-redimensionable.cal-fija{table-layout:fixed;max-width:none;min-width:0}",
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
  "#calw .cal-grid td.dd{color:#000;cursor:pointer}",
  "#calw .cal-grid td.dd:hover{border:1px dotted #000}",
  "#calw .cal-grid td.dd::after{content:'';position:absolute;left:50%;bottom:2px;width:12px;height:0;margin-left:-6px;border-bottom:3px dotted #008080}",
  "#calw .cal-grid td.sel.dd::after{border-bottom-color:#fff}",
  "#calw .cal-grid td.hoy{border:1px solid #c00000}",
  "#calw .cal-grid td.sel{background:#000080;color:#fff}",
  "#calw .cal-grid td.sel::after{background:#fff}",
  "#calw .cal-grid td .cal-l{position:absolute;right:0;top:-1px;font-size:8px;line-height:9px;background:#008000;color:#fff;padding:0 2px}",
  "#calw .cal-ley{font-size:11px;line-height:1.35;padding:2px}",
  "#calw .cal-ley i{display:inline-block;width:10px;height:4px;background:#000080;vertical-align:middle;margin-right:4px}",
  "#calw .cal-ley i.d{width:12px;height:0;background:none;border-bottom:3px dotted #008080}",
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
  "#calw [data-cal-ideas-caja]{flex:none;max-height:62%;overflow:auto;background:#fff;border:2px inset #dfdfdf;margin-top:3px}","#calw [data-cal-ideas-caja]:empty{display:none}","#calw .cal-ideas-dia{margin:0;border-top:1px solid #808080;padding-top:2px}",
  "#calw .cal-ideas-dia summary{cursor:pointer;font-weight:700;padding:2px 2px}",
  "#calw .cal-ideas-orden{display:flex;gap:2px;align-items:center;font-size:9px;padding:1px 2px;background:#e8e8e8}","#calw .cal-idea-ord{font-size:9px;padding:0 2px}","#calw .cal-idea-ord.activa{font-weight:700}","#calw .cal-idea-fila{border-top:1px solid #d0d0d0;padding:1px 3px;font-size:10px}","#calw .cal-idea-l1{display:flex;gap:3px;align-items:center;white-space:nowrap;flex-wrap:wrap}","#calw .cal-idea-l1 .cal-idea-est{white-space:normal;overflow-wrap:anywhere;max-width:100%}","#calw .cal-idea-l1 .cal-idea-est{margin-left:auto}","#calw .cal-idea-l2{display:flex;gap:3px;align-items:center}","#calw .cal-idea-tit{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}","#calw .cal-idea-fila button{flex:none}",
  "#calw .cal-ideas-t td,#calw .cal-ideas-t th{padding:1px 2px;white-space:nowrap;font-size:10px}",
  "#calw .cal-ideas-t td:nth-child(3){white-space:normal;max-width:120px}",
  "#calw .cal-idea-av{display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:50%;background:#000080;color:#fff;font-size:8px;font-weight:700;vertical-align:middle}",
  "#calw .cal-idea-est.e-dev{color:#804000}",
  "#calw .cal-idea-fila.descartada{opacity:.7}","#calw .cal-idea-est.e-desc{color:#800000;font-style:italic}","#calw .cal-idea-est.e-demo{color:#006000;font-weight:700}",
  "#calw .cal-ideas-t button{font-size:10px;padding:0 4px}",
  "#calw .t-idea{background:#d8ccff;border:1px solid #6a4fd0}",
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
  /* Vistas Día, Semana, Mes y Trimestre (Carlos pt1588u) */
  "#calw .cal-mes[data-cal=mes-resumen]{cursor:pointer;text-decoration:underline dotted}",
  "#calw .cal-grid td.cal-sem{color:#000080;font-weight:bold;font-size:10px;cursor:pointer;background:#e8e8e8;border-right:1px solid #808080}",
  "#calw .cal-grid td.cal-sem:hover{text-decoration:underline}",
  "#calw .cal-grid td.cal-sem.sel{background:#000080;color:#fff}",
  "#calw .cal-grid.semana td[data-dia]{cursor:pointer}",
  "#calw .cal-qs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:2px}",
  "#calw .cal-q{border:2px outset #dfdfdf;background:#c0c0c0;padding:6px 2px;font:inherit;font-size:11px;cursor:pointer;text-align:center}",
  "#calw .cal-q.sel{border-style:inset;background:#000080;color:#fff;font-weight:bold}",
  "#calw .cal-q small{display:block;font-size:9px}",
  "#calw .cal-per{display:flex;flex-direction:column;gap:4px}",
  "#calw .cal-fuente{font-size:10px;color:#555;margin:2px 0 6px}",
  "#calw .cal-grupo{font-weight:bold;margin:6px 0 2px;color:#000080}",
  "#calw details.cal-ag summary{cursor:pointer;font-weight:bold}",
  "#calw .cal-hist{font-size:11px}",
  "#calw .cal-hist td.f{white-space:nowrap}",
  "#calw .cal-kpi .v.corta{white-space:nowrap}",
  "#calw .cal-kpis-d{grid-template-columns:repeat(auto-fill,minmax(min(70px,100%),1fr));gap:4px}",
  "#calw .cal-kpis-d .cal-kpi{padding:3px 4px}",
  "#calw .cal-kpis-d .cal-kpi .v{font-size:15px}",
  "#calw .cal-kpis-d .cal-kpi .e{font-size:11px;margin-top:2px}",
  "#calw .cal-kpis-d .cal-kpi .d{font-size:9px}",
  "#calw .cal-ov{font-size:11px;line-height:1.3}",
  "#calw .cal-ov-k{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(74px,100%),1fr));gap:1px 6px;margin:3px;border:2px outset #dfdfdf;background:#c0c0c0;padding:2px 4px;font-size:10px;line-height:1.35}",
  "#calw .cal-parcial{color:#800000;font-weight:bold}",
  "#calw .cal-parcial-dia{margin:2px 3px;padding:2px 4px;border:1px solid #800000;background:#ffffe1;font-size:11px;line-height:1.3}",
  "#calw .cal-ov-k span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}",
  "#calw .cal-ov-k .cal-horario{grid-column:span 2;overflow:visible}",
  "#calw .cal-ov-k b{font:bold 11px 'Courier New',monospace;background:#000;color:#0f0;padding:0 3px;margin-right:2px}",
  "#calw .cal-ov .cal-horas{height:38px;margin:2px 3px 3px;padding:2px 2px 1px;gap:1px}",
  "#calw .cal-ov .cal-hb i{font-size:8px}",
  "#calw .cal-ov .cal-hb.sel{outline:2px solid #000080;outline-offset:-1px}",
  "#calw .cal-oh{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #e0e0e0;background:#fff;padding:3px 4px;font:inherit;font-size:11px;line-height:1.3;cursor:pointer;overflow-wrap:break-word}",
  "#calw .cal-oh:hover{background:#e8e8ff}",
  "#calw .cal-oh.sel{background:#000080;color:#fff}",
  "#calw .cal-oh .q{display:block;font-size:10px;color:#444;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  "#calw .cal-oh.sel .q{color:#dfe3ff}",
  "#calw .cal-oh.todo{font-weight:bold;border-bottom:2px solid #808080}",
  "#calw .cal-dh{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px}",
  "#calw .cal-dh h2{margin:0}",
  "#calw .cal-todo{font:inherit;font-size:11px;border:2px outset #dfdfdf;background:#c0c0c0;padding:1px 8px;cursor:pointer}",
  "#calw .cal-todo.activa{border-style:inset;background:#e0e0e0;font-weight:bold}",
  "#calw .cal-nav{display:flex;gap:4px;align-items:center;margin:6px 0 2px}",
  "#calw .cal-nav button{font:inherit;font-size:11px;border:2px outset #dfdfdf;background:#c0c0c0;padding:0 6px;cursor:pointer}",
  "#calw .cal-nav button[disabled]{color:#808080}",
  "#calw .cal-nav .t{flex:1;text-align:center;font-weight:bold}",
  "#calw .cal-mis-t{display:flex;align-items:center;justify-content:space-between;gap:4px}",
  "#calw .cal-filtro{font:11px 'MS Sans Serif',Tahoma,sans-serif;height:17px;max-width:78px;padding:0;border:1px solid #808080;background:#fff;color:#000}",
  "#calw .cal-clase{display:inline-block;font:bold 9px/11px Arial,sans-serif;border:1px solid #000;padding:0 2px;margin-right:3px;vertical-align:middle}",
  "#calw .cal-clase.silicio{background:#d8e4ff;color:#000080}",
  "#calw .cal-clase.carbono{background:#ffe0b8;color:#7a3b00}",
  "#calw .cal-oh .cal-clase{margin-right:2px}",
  "#calw .cal-proy{display:inline-block;font:9px/11px 'MS Sans Serif',Tahoma,sans-serif;border:1px solid #808080;background:#fffff0;color:#000;padding:0 2px;margin:1px 2px 0 0;white-space:nowrap}",
  "#calw .cal-tabla .cal-proy{margin-left:3px}",
  "#calw .cal-proy{cursor:pointer}",
  "#calw .cal-pdia{display:inline-flex;flex-wrap:wrap;align-items:center;gap:1px 0;flex:1 1 auto;min-width:0}",
  "#calw .cal-pdia .cal-proy small{font-size:8px;margin-left:2px;opacity:.8}",
  "#calw .cal-proy-nav .cal-pdia{flex:1 1 120px}",
  "#calw .cal-proy:hover{border-color:#000080;background:#e8eeff}",
  "#calw .cal-proy.activo{background:#000080;color:#fff;border-color:#000080;font-weight:bold}",
  "#calw .cal-oh.sel .cal-proy.activo{outline:1px solid #fff}",
  "#calw .cal-proy-nav .t{white-space:nowrap}",
  "#calw .cal-ley{display:flex;flex-wrap:wrap;gap:1px 7px;font-size:10px;line-height:1.3;padding:1px 2px}",
  "#calw .cal-ley span{white-space:nowrap}",
  "#calw .cal-ov-k.denso{display:flex;flex-wrap:wrap;gap:1px 5px;align-items:center;font-size:9px}",
  "#calw .cal-ov-k.denso b{font-size:10px;padding:0 2px;margin-right:1px}",
  "#calw .cal-ov-k.denso .cal-horario{grid-column:auto}",
  "#calw .cal-nav .t{white-space:nowrap;flex:none}",
  "#calw .cal-nav{flex-wrap:wrap}",
  "#calw .cal-oh .cal-pq{display:block;white-space:normal}",
  "#calw .cal-vivo{display:inline-block;font:bold 11px/1.2 Arial,sans-serif;color:#c00000;border:1px solid #c00000;padding:0 4px;vertical-align:middle;margin-left:4px}",
  "#calw .cal-pest{display:flex;gap:2px;margin:0 0 8px;border-bottom:2px solid #808080}",
  "#calw .cal-pest button{font:inherit;font-size:11px;border:2px outset #dfdfdf;border-bottom:0;background:#c0c0c0;padding:2px 10px;cursor:pointer}",
  "#calw .cal-pest button.activa{background:#fff;font-weight:bold;border-style:solid;border-color:#808080;margin-bottom:-2px;padding-bottom:4px}",
  "#calw .cal-horas{display:flex;gap:2px;height:84px;border:2px inset #dfdfdf;background:#fff;padding:4px 4px 2px;margin:4px 0}",
  "#calw .cal-hb{flex:1 1 0;min-width:0;display:flex;flex-direction:column;background:none;border:0;padding:0;cursor:pointer;font:inherit}",
  "#calw .cal-hb .b{flex:1;display:flex;align-items:flex-end;min-height:0}",
  "#calw .cal-hb .b span{display:block;width:100%;background:#000080;min-height:1px}",
  "#calw .cal-hb.cero .b span{background:#c0c0c0}",
  "#calw .cal-hb.ahora .b span{background:#c00000}",
  "#calw .cal-hb.futuro .b span{background:#e8e8e8}",
  "#calw .cal-hb:hover{outline:1px dotted #000}",
  "#calw .cal-hb i{display:block;height:11px;font:normal 9px/11px Arial,sans-serif;color:#444;text-align:center;white-space:nowrap;overflow:visible}",
  "#calw .cal-hh{margin:10px 0 2px;font-size:13px}",
  "#calw .cal-hh .n{font-weight:normal;font-size:11px;color:#555}",
  "#calw .cal-diario td.h{white-space:nowrap;font:bold 11px 'Courier New',monospace;width:40px}",
  "#calw .cal-diario .d{display:block;font-size:10px;color:#444}",
  "#calw .cal-diario .cal-sig{color:#7a3b00;font-weight:bold}#calw .cal-diario .cal-sig.hecho{color:#2a6a2a;font-weight:normal}#calw .cal-diario .cal-rb{color:#555;font-style:italic}#calw .cal-diario .cal-enl a{color:#000080}",
  "#calw .cal-est{display:inline-block;font-size:9px;padding:0 4px;border:1px solid #808080;background:#e0e0e0}#calw .cal-est.e-en-curso{background:#fff0a0}#calw .cal-est.e-pendiente{background:#ffd9a0}#calw .cal-est.e-bloqueado{background:#ffc0c0}#calw .cal-est.e-hecho{background:#c8f0c8}",
  "#calw .cal-est.e-sin-senal{background:#d8d8d8;color:#404040}#calw .cal-curso{margin-top:8px;border-top:1px solid #808080;padding-top:4px}#calw .cal-curso th{text-align:left;font-size:10px}#calw tr.cal-curso-sin td{color:#505050}",
  "#calw .t-azul{background:#c8d8ff}",
  "#calw .cal-diario a{color:#000080}",
  "#calw .cal-diario tr.cal-resaltado td{background:#fff6c0}",
  "#calw ul.cal-lista{margin:2px 0;padding-left:18px}",
  "#calw .cal-cr{padding:3px}",
  "#calw .cal-cr-resumen{margin:0 0 3px;font-size:10px;color:#444}",
  "#calw .cal-cr-tabla{width:100%;border-collapse:collapse;table-layout:fixed}",
  "#calw .cal-cr-tabla th{position:sticky;top:0;z-index:1;background:#c0c0c0;border:1px solid;border-color:#fff #808080 #808080 #fff;padding:2px 3px;text-align:left;font-size:10px;cursor:pointer;user-select:none;overflow-wrap:anywhere}",
  "#calw .cal-cr-tabla th:focus,#calw .cal-cr-fila:focus{outline:1px dotted #000080;outline-offset:-1px}",
  "#calw .cal-cr-tabla td{border:1px solid #ddd;padding:4px 3px;font-size:11px;line-height:1.2;vertical-align:top;overflow-wrap:anywhere}",
  "#calw .cal-cr-tabla td.cal-cr-hora{font-variant-numeric:tabular-nums;color:#000080;font-weight:bold}",
  "#calw .cal-cr-tabla small{display:block;font-size:10px;font-weight:normal;color:#444}",
  "#calw .cal-cr-enlace{display:block}#calw .cal-cr-enlace+#calw .cal-cr-enlace{margin-top:3px}",
  "#calw .cal-cr-fila{cursor:pointer}",
  "#calw .cal-cr-fila:hover td{background:#000080;color:#fff}",
  "#calw .cal-cr-fila:hover td small,#calw .cal-cr-fila:hover td span{color:#fff}",
  "#calw .cal-cr-fila.descartada{opacity:.65;cursor:default}",
  "#calw .cal-cr-est.e-demo{color:#006000;font-weight:bold}",
  "#calw .cal-cr-est.e-en-desarrollo{color:#804000}",
  "#calw .cal-cr-tabla .cal-cr-fila td.cal-cr-estado[data-color]{color:#000;font-weight:bold}",
  "#calw .cal-cr-tabla .cal-cr-fila td.cal-cr-estado[data-color=amarillo]{background:#ffe980}",
  "#calw .cal-cr-tabla .cal-cr-fila td.cal-cr-estado[data-color=verde]{background:#b5e5b5}",
  "#calw .cal-cr-tabla .cal-cr-fila td.cal-cr-estado[data-color=rojo]{background:#ffb8b8}",
  "#calw .cal-cr-tabla .cal-cr-fila td.cal-cr-estado[data-color=gris]{background:#d8d8d8}",
  "#calw .cal-cr-tabla .cal-cr-fila td.cal-cr-estado .cal-cr-est{color:#000}",
  "#calw .cal-cr-tabla .cal-cr-fila:is(:hover,.sel,.seleccionada,[aria-selected=true]) td.cal-cr-estado[data-color]{background:#000080;color:#fff}",
  "#calw .cal-cr-tabla .cal-cr-fila:is(:hover,.sel,.seleccionada,[aria-selected=true]) td.cal-cr-estado .cal-cr-est{color:#fff}",
  "#calw .cal-cr-tabla .cal-cr-fila:is(.sel,.seleccionada,[aria-selected=true]) td{background:#000080;color:#fff}",
  "#calw .cal-cr-tabla .cal-cr-fila:is(.sel,.seleccionada,[aria-selected=true]) td :is(small,span){color:#fff}",
  "#calw .cal-cr-tabla td.cal-cr-num{vertical-align:middle}",
  "#calw .cal-cr-numcaja{display:flex;align-items:center;gap:4px;flex-wrap:wrap}",
  "#calw .cal-cr-numcaja>span{white-space:nowrap}",
  "#calw .cal-cr-mini{display:block;flex:0 0 24px;width:24px;height:36px;box-sizing:border-box;object-fit:cover;object-position:center;border:1px solid;border-color:#808080 #fff #fff #808080;border-radius:0;opacity:0;cursor:pointer}",
  "#calw .cal-cr-mini.cargada{opacity:1}",
  "#calw .cal-cr-nada{color:#777}",
  "#calw .cal-cr-titulo{display:flex;align-items:center;gap:6px;min-width:0;margin-right:auto}",
  "#calw .cal-cr-todas{font:bold 11px Tahoma,Arial,sans-serif;color:#000;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;padding:0 7px;line-height:16px;cursor:pointer}",
  "#calw .cal-cr-todas[aria-pressed=true]{background:#ffff80;color:#000080;border-color:#404040 #fff #fff #404040;box-shadow:inset 1px 1px #808080;padding:0 7px 0 7px}",
  "#calw .cal-cr-todas:focus-visible{outline:1px dotted #000;outline-offset:-1px}",
].join("\n");

/* ---------- HTML puro (se prueba en Node) ---------- */
export function mesHtml(mes, dias, { sel = "", hoy = "", semanas = false, selSemana = "", actividad = null } = {}) {
  const porDia = new Map((dias || []).map((d) => [d.fecha, d]));
  const filas = rejillaMes(mes).map((sem) => {
    let cab = "";
    if (semanas) {
      const ref = sem.find(Boolean) || "";
      const si = ref ? semanaIso(ref) : null;
      cab = si ? '<td class="cal-sem' + (selSemana === si.anio + "-W" + String(si.semana).padStart(2, "0") ? " sel" : "") + '" data-cal-semana="' + ref + '" title="Resumen de la semana ' + si.semana + '">' + si.semana + "</td>" : "<td></td>";
    }
    return "<tr>" + cab + sem.map((f) => {
    if (!f) return "<td></td>";
    const d = porDia.get(f);
    const dd = !d && !!(actividad && actividad[f]); // día con diario pero sin parte (pt1592u)
    const cls = [d ? "con" : "", dd ? "dd" : "", f === hoy ? "hoy" : "", f === sel ? "sel" : ""].filter(Boolean).join(" ");
    const tit = d ? (d.titulo || "Parte") + (d.eleccion ? " · elegida la " + d.eleccion : "") : dd ? "Diario por horas" : "Sin parte ese día";
    return '<td' + (cls ? ' class="' + cls + '"' : "") + ' data-dia="' + f + '" title="' + esc(tit) + '"' + (d || dd ? ' role="button" tabindex="0"' : "") + ">" + (+f.slice(8, 10)) +
      (d && d.eleccion ? '<span class="cal-l">' + esc(d.eleccion) + "</span>" : "") + "</td>";
  }).join("") + "</tr>";
  }).join("");
  return '<table><thead><tr>' + (semanas ? '<th title="Número de semana">s</th>' : "") + DIAS_SEMANA.map((x) => "<th>" + x + "</th>").join("") + "</tr></thead><tbody>" + filas + "</tbody></table>";
}

const nf2 = (n) => (n == null ? "sin dato" : Number(n).toLocaleString("es-ES"));
const dmCorto = (f) => (+f.slice(8, 10)) + "-" + MESES_CORTOS[+f.slice(5, 7) - 1];
const NOMBRE_VISTA = { dia: "día", semana: "semana", mes: "mes", trimestre: "trimestre" };

/** Resumen de una semana, un mes o un trimestre (respuesta de /api/win95/calendario/resumen). */
export function resumenHtml(r) {
  if (!r || !r.ok) return '<p class="cal-vacio">No se pudo abrir el resumen' + (r && r.error ? ": " + esc(r.error) : "") + ".</p>";
  const kpi = (v, e, d) => '<div class="cal-kpi"><span class="v">' + esc(v) + '</span><span class="e">' + esc(e) + "</span>" + (d ? '<span class="d">' + esc(d) + "</span>" : "") + "</div>";
  let h = "<h2>" + esc(r.titulo) + "</h2>";
  h += '<p class="cal-fecha">' + "Resumen " + (r.tipo === "semana" ? "de la semana" : r.tipo === "mes" ? "del mes" : "del trimestre") + ": lo que hizo el equipo de Silicio de AdmiraNeXT del " + esc(dmCorto(r.desde)) + " al " + esc(dmCorto(r.hasta)) + " de " + esc(r.hasta.slice(0, 4)) + ", sumando los partes diarios guardados.</p>";
  const sinPartes = !r.diasConParte;
  const kpiDias = '<div class="cal-kpi"><span class="v corta">' + r.diasConParte + " de " + r.diasPeriodo + '</span><span class="e">días con parte</span><span class="d">de los días del periodo</span></div>';
  if (sinPartes) h += '<p class="cal-vacio" style="padding:8px 6px"><b>Sin partes guardados en este periodo.</b>' + (r.primerParte ? " Los partes diarios empiezan el " + esc(dmCorto(r.primerParte)) + "-" + esc(r.primerParte.slice(0, 4)) + "." : "") + "</p>";
  const enc = r.encargos || {};
  h += '<div class="cal-kpis">' +
    kpiDias +
    kpi(nf2(enc.nuevos), "encargos nuevos", enc.nuevos == null ? "" : "suma de " + enc.partesConNuevos + (enc.partesConNuevos === 1 ? " parte" : " partes")) +
    kpi(nf2(enc.cerrados), "encargos cerrados", enc.cerrados == null ? "" : "suma de " + enc.partesConCerrados + (enc.partesConCerrados === 1 ? " parte" : " partes")) +
    kpi(String((r.misiones || []).length), "misiones del periodo", "cerradas o entregadas") +
    "</div>";
  const tramos = r.tramos || [];
  if (!sinPartes && tramos.length) {
    const nombre = r.tipo === "semana" ? "día" : r.tipo === "mes" ? "semana" : "mes";
    h += "<h3>Misiones por " + nombre + "</h3>";
    h += barras(tramos.map((t) => ({ nombre: t.etiqueta, valor: t.misiones, texto: t.misiones + (t.misiones === 1 ? " misión" : " misiones") + " · " + t.conParte + "/" + t.dias + " días con parte" })));
  }
  if (!sinPartes && (r.agentes || []).length) {
    h += "<h3>Qué hizo cada agente</h3>";
    h += barras(r.agentes.map((a) => ({ nombre: a.quien, valor: a.total, texto: a.total + (a.total === 1 ? " misión" : " misiones"), cls: "cb-verde" })));
    h += r.agentes.map((a) => '<details class="cal-ag"><summary>' + esc(a.quien) + " · " + a.total + (a.total === 1 ? " misión" : " misiones") + '</summary><ul class="cal-lista">' +
      a.misiones.map((m) => "<li>" + esc(dmCorto(m.fecha)) + " · " + (m.numero ? "<b>" + esc(m.numero) + "</b> " : "") + esc(m.titulo) + (m.hora ? " · " + esc(m.hora) : "") + "</li>").join("") + "</ul></details>").join("");
  }
  if ((r.misiones || []).length) {
    h += "<h3>Todas las misiones del periodo</h3>";
    const porSemana = r.tipo !== "semana";
    let grupo = "";
    h += '<table class="cal-tabla cal-hist" data-cal-tabla="resumen-misiones"><tr><th>Día</th><th>Número</th><th>Misión</th><th>Quién</th></tr>';
    for (const m of r.misiones) {
      const s = semanaIso(m.fecha);
      const g = porSemana ? (r.tipo === "trimestre" ? m.fecha.slice(0, 7) : s.anio + "-W" + s.semana) : m.fecha;
      if (g !== grupo) {
        grupo = g;
        const txt = !porSemana ? "Día " + dmCorto(m.fecha) : r.tipo === "trimestre" ? "Semana " + s.semana : "Semana " + s.semana;
        h += '<tr><td colspan="4" style="background:#e8e8e8"><b>' + esc(txt) + "</b></td></tr>";
      }
      h += '<tr><td class="f">' + esc(dmCorto(m.fecha)) + "</td><td><b>" + esc(m.numero) + "</b></td><td>" + esc(m.titulo) + (m.hora ? " · " + esc(m.hora) : "") + "</td><td>" + esc(m.quien) + "</td></tr>";
    }
    h += "</table>";
  }
  if ((r.mejoras || []).length) {
    h += "<h3>Mejoras propuestas y cuáles elegiste</h3>";
    h += '<table class="cal-tabla" data-cal-tabla="resumen-mejoras"><tr><th>Parte</th><th>Mejoras a, b y c</th><th>Elegida</th></tr>' + r.mejoras.map((m) =>
      '<tr><td class="f">' + esc(dmCorto(m.fecha)) + "</td><td>" + m.opciones.map((o) => "<b>" + esc(o.letra) + ")</b> " + esc(o.titulo)).join("<br>") + "</td><td>" +
      (m.elegida ? '<span class="cal-chip t-bien">✓ ' + esc(m.elegida.letra) + "</span> " + esc(m.elegida.titulo) : "Ninguna") + "</td></tr>").join("") + "</table>";
  }
  if ((r.webs || []).length) {
    h += "<h3>Webs: visitas sumadas y media por día con dato</h3>";
    h += barras(r.webs.filter((x) => x.suma != null).map((x) => ({ nombre: x.web, valor: x.suma, texto: nf2(x.suma) + " visitas" })));
    h += '<table class="cal-tabla" data-cal-tabla="resumen-webs"><tr><th>Web</th><th>Visitas sumadas</th><th>Media por día</th><th>Días con dato</th></tr>' + r.webs.map((x) =>
      "<tr><td>" + esc(x.web) + '</td><td class="r">' + nf2(x.suma) + '</td><td class="r">' + (x.media == null ? "sin dato" : Number(x.media).toLocaleString("es-ES")) + '</td><td class="r">' + x.diasConDato + (x.diasSinDato ? " (" + x.diasSinDato + " sin dato)" : "") + "</td></tr>").join("") + "</table>";
  }
  if (!sinPartes) {
    h += "<h3>Lo que seguía parado al final del periodo" + (r.paradoFecha ? " (parte del " + esc(dmCorto(r.paradoFecha)) + ")" : "") + "</h3>";
    h += (r.parado || []).length ? '<table class="cal-tabla" data-cal-tabla="resumen-parado">' + r.parado.map((x) => "<tr><td><b>" + esc(x.ref) + "</b></td><td>" + esc(x.titulo) + "</td><td>" + (x.estado ? '<span class="cal-chip t-' + esc(x.tono || "normal") + '">' + esc(x.estado) + "</span>" : "") + "</td></tr>").join("") + "</table>" : '<p class="cal-fecha">Nada apuntado como parado.</p>';
  }
  const hi = r.historial || {};
  if (hi.publicaciones || hi.cambios) {
    h += "<h3>Historial de versiones y encargos del periodo</h3>";
    h += '<p class="cal-fuente">Datos reales sacados de: ' + esc((hi.fuentes || []).join("; ")) + "" + (sinPartes ? " No hay partes diarios de este periodo; esto es lo que quedó registrado." : "") + "</p>";
    h += '<div class="cal-kpis">' + kpi(String(hi.publicaciones || 0), "versiones publicadas", "en admira.live") + kpi(String(hi.cambios || 0), (hi.cambios === 1 ? "cambio guardado" : "cambios guardados"), "en el repositorio") + "</div>";
    const pd = hi.porDia || [];
    if (pd.length) {
      // Por semana si el periodo es largo
      let items;
      if (r.tipo === "semana") items = pd.map((x) => ({ nombre: dmCorto(x.fecha), valor: x.cambios + x.publicaciones, texto: x.publicaciones + " vers. · " + x.cambios + (x.cambios === 1 ? " cambio" : " cambios") }));
      else {
        const m = new Map();
        for (const x of pd) {
          const k = r.tipo === "mes" ? "Semana " + semanaIso(x.fecha).semana : MESES_CORTOS[+x.fecha.slice(5, 7) - 1];
          const o = m.get(k) || { publicaciones: 0, cambios: 0 }; o.publicaciones += x.publicaciones; o.cambios += x.cambios; m.set(k, o);
        }
        items = [...m.entries()].map(([k, o]) => ({ nombre: k, valor: o.cambios + o.publicaciones, texto: o.publicaciones + " vers. · " + o.cambios + (o.cambios === 1 ? " cambio" : " cambios") }));
      }
      h += barras(items.map((x) => ({ ...x, cls: "cb-gris" })));
    }
    if ((hi.listaPublicaciones || []).length) {
      h += '<p class="cal-grupo">Versiones publicadas' + (hi.publicaciones > hi.listaPublicaciones.length ? " (las " + hi.listaPublicaciones.length + " más recientes de " + hi.publicaciones + ")" : "") + "</p>";
      h += '<table class="cal-tabla cal-hist" data-cal-tabla="resumen-versiones">' + hi.listaPublicaciones.map((x) => '<tr><td class="f">' + esc(dmCorto(x.fecha)) + (x.hora ? " " + esc(x.hora) : "") + "</td><td>" + esc(x.version) + "</td><td>" + esc(x.texto) + "</td></tr>").join("") + "</table>";
    }
    if ((hi.listaCambios || []).length) {
      h += '<details class="cal-ag"><summary>Cambios guardados en el repositorio' + (hi.cambios > hi.listaCambios.length ? " (los " + hi.listaCambios.length + " más recientes de " + hi.cambios + ")" : "") + '</summary><table class="cal-tabla cal-hist" data-cal-tabla="resumen-cambios">' +
        hi.listaCambios.map((x) => '<tr><td class="f">' + esc(dmCorto(x.fecha)) + "</td><td>" + esc(x.texto) + "</td><td>" + esc(x.quien) + "</td></tr>").join("") + "</table></details>";
    }
  } else if (sinPartes) {
    h += '<p class="cal-fecha">Tampoco hay historial de versiones ni de cambios registrado en este periodo.</p>';
  }
  return h;
}

const MESES_Q = [["enero – marzo"], ["abril – junio"], ["julio – septiembre"], ["octubre – diciembre"]];
export function trimestresHtml(anio, q) {
  return '<div class="cal-per"><div class="cal-bar" style="padding:0"><button class="btn" data-cal="anio-prev" title="Año anterior">◀</button><span class="cal-mes">' + anio + '</span><button class="btn" data-cal="anio-next" title="Año siguiente">▶</button></div><div class="cal-qs">' +
    [1, 2, 3, 4].map((n) => '<button type="button" class="cal-q' + (q === n ? " sel" : "") + '" data-cal-q="' + n + '">Trimestre Q' + n + "<small>" + MESES_Q[n - 1][0] + "</small></button>").join("") + "</div></div>";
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

const TIPOS_DIARIO = { curso: ["En curso", "t-azul"], version: ["Cambio", "t-normal"], cambio: ["Cambio", "t-normal"], encargo: ["Encargo", "t-aviso"], eleccion: ["Decisión", "t-azul"], mision: ["Misión", "t-azul"], nota: ["Nota", "t-bien"], idea: ["Idea", "t-idea"] };
const FILTROS = [["ambos", "Ambos"], ["silicio", "Silicio"], ["carbono", "Carbono"], ["ideas", "Ideas"], ["demos", "Demos"]];
const claseDe = (e) => (e && e.clase === "carbono" ? "carbono" : "silicio");
const marcaClase = (e) => { const c = claseDe(e); return '<span class="cal-clase ' + c + '" title="' + (c === "carbono" ? "Carbono: lo hizo una persona (Carlos)" : "Silicio: lo hizo un agente o bot") + '">' + (c === "carbono" ? "C" : "S") + "</span>"; };
const proyectosDeLista = (lista) => contarProyectos(lista.map(([e]) => e));
let PROY_ACTIVO = null;
const etiquetasProy = (ps) => (ps || []).map((p) => '<span class="cal-proy' + (PROY_ACTIVO === p ? " activo" : "") + '" role="button" tabindex="0" data-cal-proy="' + esc(p) + '" title="Ver todo lo hecho ese día en el proyecto ' + esc(p) + '">' + esc(p) + "</span>").join("");
/** Etiquetas pulsables de todos los proyectos trabajados ese día, junto a «Todo el día» (pt1597u). */
const proyectosDiaHtml = (es) => { const ps = contarProyectos(es); return ps.length ? '<span class="cal-pdia" data-cal-proyectos-dia title="Proyectos trabajados ese día: pulsa uno para ver todo lo hecho en él">' + ps.map((p) => etiquetasProy([p.nombre]).replace("</span>", ' <small>' + p.n + "</small></span>")).join("") + "</span>" : ""; };
const textoProy = (n) => n + (n === 1 ? " proyecto" : " proyectos");
const quienVisible = (e) => (e && e.quienEtiqueta) || (e && e.quien) || "";
/** Vista del diario filtrada por Silicio / Carbono: recalcula contadores, barras y horas con las mismas reglas. */
export function filtrarDiario(d, filtro) {
  if (!d || !d.ok || !filtro || filtro === "ambos") return d;
  const entradas = (d.entradas || []).filter((e) => claseDe(e) === filtro);
  const r = resumirDiario(entradas, d.fecha, d.generado || Date.now());
  return { ...d, entradas, horas: r.horas, contadores: r.contadores, primera: r.primera, ultima: r.ultima, filtro };
}
const enlaceSeguro = (u) => (/^https:\/\/github\.com\//.test(String(u || "")) ? u : "");
/** Enlaces de la bitácora: https y solo dominios de Admira o GitHub (la API ya los filtra; aquí se repite por si acaso). */
const enlaceBitacora = (u) => (/^https:\/\/(?:[a-z0-9-]+\.)*(?:github\.com|admira\.live|admiranext\.com|ainimation\.studio|admira\.studio|admira\.store|admira\.tv|admira\.app|admira\.biz|yokup\.com|pages\.dev|cursor\.com)(?:[/?#]|$)/i.test(String(u || "")) ? u : "");
/** Lo que aporta la bitácora a una entrada: resumen, estado, máquina, siguiente paso, vuelta atrás y todos sus enlaces. */
function bloqueBitacora(e) {
  if (!e || !e.bitacoraId) return "";
  let h = "";
  if (e.resumen && e.resumen !== e.detalle) h += '<span class="d" data-cal-resumen>' + esc(e.resumen) + "</span>";
  if (e.siguiente) h += '<span class="d cal-sig' + (e.pasoHecho ? " hecho" : "") + '" data-cal-siguiente>' + (e.pasoHecho ? "Siguiente paso (hecho): " : "Siguiente paso: ") + esc(e.siguiente) + "</span>";
  if (e.rollback) h += '<span class="d cal-rb" data-cal-rollback>Vuelta atrás: ' + esc(e.rollback) + "</span>";
  const en = (e.enlaces || []).map((x) => [enlaceBitacora(x.url), x.etiqueta]).filter((x) => x[0]);
  if (en.length) h += '<span class="d cal-enl" data-cal-enlaces>' + en.map(([u, t]) => '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(t || u) + "</a>").join(" · ") + "</span>";
  return h;
}
const estadoChip = (e) => (e && e.estado && (e.bitacoraId || e.curso) ? ' <span class="cal-est e-' + esc(String(e.estado).replace(/\s+/g, "-")) + '" title="Estado anotado en la bitácora">' + esc(e.estado) + "</span>" : "");

/** Horas (HH) con actividad, en orden. */
export function horasConActividad(d) {
  const set = new Set();
  for (const e of (d && d.entradas) || []) set.add(String(e.hora).slice(0, 2));
  return [...set].sort();
}
/** Hora que se enseña por defecto: la actual si tiene actividad (hoy), si no la más reciente con actividad; "" si no hay nada. */
export function horaPorDefecto(d) {
  const hs = horasConActividad(d);
  if (!hs.length) return "";
  if (d.hoy) { const ha = String(d.generadoHora || d.horaActual || "").slice(0, 2); if (hs.includes(ha)) return ha; }
  return hs[hs.length - 1];
}
/** Hora efectiva: la elegida por el usuario ("todo" o "HH") o la de por defecto. */
export function horaEfectiva(d, elegida) {
  if (elegida === "todo") return "todo";
  const hs = horasConActividad(d);
  if (elegida && hs.includes(elegida)) return elegida;
  return horaPorDefecto(d);
}
const rango = (hh) => hh + ":00–" + hh + ":59";
const entradasDe = (d, hh) => ((d && d.entradas) || []).map((e, i) => [e, i]).filter(([e]) => String(e.hora).slice(0, 2) === hh);

function enlaceIdeaSeguro(u) { const s = String(u || ""); return /^\/(?!\/)[\w./?=&%\-]*$/.test(s) || /^https:\/\/www\.admira\.studio\/stock\.html\?highlight=[A-Za-z0-9_-]+$/.test(s) ? s : ""; }
function enlacesIdea(e) {
  if (!e || e.tipo !== "idea" || !Array.isArray(e.enlaces)) return "";
  const a = e.enlaces.map((l) => { const u = enlaceIdeaSeguro(l && l.url); return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(l.texto) + "</a>" : ""; }).filter(Boolean);
  return a.length ? '<span class="d cal-idea-enlaces">' + a.join(" · ") + "</span>" : "";
}
function tablaEntradas(lista) {
  return '<table class="cal-tabla cal-diario">' + lista.map(([e, i]) => {
    const t = TIPOS_DIARIO[e.tipo] || ["Cambio", "t-normal"];
    const url = enlaceSeguro(e.url);
    const ref = (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(e.ref || "ver") + "</a>" : esc(e.ref || "")) + (e.version ? (e.ref ? " · " : "") + esc(e.version) : "");
    return '<tr data-cal-ent="' + i + '"' + (e.tipo === "idea" && Number(e.pieza) > 0 ? ' data-idea-pieza="' + Number(e.pieza) + '" data-idea-titulo="' + esc(String(e.titulo || "").replace(/^Mac 1984 · Idea #\d+ · [^·]* · /, "")) + '" data-idea-quien="' + esc(e.quien || "") + '" title="Doble clic: ¿implementamos esta idea?"' : "") + '"><td class="h">' + esc(e.hora) + "</td><td>" + marcaClase(e) + '<span class="cal-chip ' + t[1] + '">' + t[0] + "</span> " + esc(e.titulo) + etiquetasProy(e.proyectos && e.proyectos.length ? e.proyectos : ["Otros"]) + estadoChip(e) + (e.detalle ? '<span class="d">' + esc(e.detalle) + "</span>" : "") + enlacesIdea(e) + bloqueBitacora(e) + "</td><td>" + esc(quienVisible(e)) + (e.maquina ? '<span class="d">' + esc(e.maquina) + "</span>" : "") + "</td><td>" + ref + "</td></tr>";
  }).join("") + "</table>";
}

/**
 * «Trabajo en curso» (Carlos t517u, 14-dic-2026): qué está haciendo ahora cada consejero, en qué equipo y con qué interfaz,
 * desde qué hora, o «sin señal» si no ha declarado nada. Solo datos reales.
 */
export function cursoHtml(curso) {
  if (!curso || !curso.hoy || !Array.isArray(curso.filas)) return "";
  const filas = curso.filas.map((f) => {
    if (f.estado === "en curso") {
      const donde = [f.maquina, f.interfaz].filter(Boolean).join(" · ") || "equipo no declarado";
      return '<tr data-cal-curso="' + esc(f.consejero) + '"><td><b>' + esc(f.nombre) + '</b></td><td>' + esc(f.tema || "(sin tema declarado)") + '</td><td>' + esc(donde) + '</td><td class="h">' + esc(f.inicioHora ? "desde las " + f.inicioHora + (f.inicioFecha && f.inicioFecha !== curso.fecha ? " del " + f.inicioFecha.slice(8, 10) + "-" + f.inicioFecha.slice(5, 7) : "") : "inicio no declarado") + '</td><td><span class="cal-est e-en-curso">en curso</span><span class="d">' + esc(f.fuente) + "</span></td></tr>";
    }
    return '<tr data-cal-curso="' + esc(f.consejero) + '" class="cal-curso-sin"><td><b>' + esc(f.nombre) + '</b></td><td colspan="3"><span class="d" style="display:inline">' + esc(f.ultima || "") + '</span></td><td><span class="cal-est e-sin-senal">sin señal</span></td></tr>';
  }).join("");
  return '<div class="cal-curso" data-cal-diario="curso"><h3 class="cal-hh">Trabajo en curso ahora <span class="n">· ' + curso.enCurso + (curso.enCurso === 1 ? " consejero en curso" : " consejeros en curso") + " · " + curso.sinSenal + ' sin señal</span></h3>' +
    '<table class="cal-tabla cal-diario"><tr><th>Consejero</th><th>Tema</th><th>Equipo · interfaz</th><th>Inicio</th><th>Estado</th></tr>' + filas + "</table>" +
    '<p class="cal-fuente">Sale de lo que declara cada consejero: su «parte en curso» (/api/win95/calendario/curso), su latido de consejero (consejero_latido) o una entrada de la bitácora «en curso». Si no declara nada, sale «sin señal».</p></div>';
}

/**
 * Derecha: el detalle del «Diario por horas» (Carlos pt1593u): la tabla de la hora elegida, o todas las horas seguidas con «Todo el día».
 * Los contadores y la gráfica están en la columna izquierda. hora: "todo" o "HH".
 */
export function diarioHtml(d, { sinParte = false, hora = null, proyecto = null } = {}) {
  PROY_ACTIVO = proyecto;
  if (!d) return '<p class="cal-vacio">Abriendo el diario…</p>';
  if (!d.ok) return '<p class="cal-vacio">No se pudo abrir el diario' + (d.error ? ": " + esc(d.error) : "") + ".</p>";
  const es = d.entradas || [], vivo = !!d.hoy;
  const h0 = horaEfectiva(d, hora);
  const hs = horasConActividad(d);
  let h = '<div class="cal-dh"><h2>Diario por horas' + (es.length && h0 && h0 !== "todo" ? " · " + rango(h0) : "") + (es.length && h0 === "todo" ? " · todo el día" : "") +
    (vivo ? ' <span class="cal-vivo" title="Se actualiza solo cada pocos minutos">● en vivo</span>' : "") + '</h2>' +
    (es.length ? '<button type="button" class="cal-todo' + (h0 === "todo" ? " activa" : "") + '" data-cal-todo title="Ver todas las horas seguidas">Todo el día</button>' : "") + proyectosDiaHtml(es) + "</div>";
  const bloqueCurso = cursoHtml(d.curso);
  h += '<p class="cal-fecha">' + (vivo ? "Hasta las " + esc(d.generadoHora || "") + " (hora de Madrid) · se actualiza sola cada 3 minutos." : "De 00:00 a 23:59 (hora de Madrid), hora a hora.") +
    (sinParte ? (vivo ? " El parte de hoy se guarda por la noche." : " Ese día no hay parte guardado: esto es lo que consta.") : "") + "</p>";
  if (es.length && proyecto) {
    const lista = es.map((e, i) => [e, i]).filter(([e]) => (e.proyectos && e.proyectos.length ? e.proyectos : ["Otros"]).includes(proyecto)).sort((a, b) => a[0].ts - b[0].ts);
    const volver = h0 && h0 !== "todo" ? h0 : null;
    h = '<div class="cal-dh" data-cal-vista-proyecto="' + esc(proyecto) + '"><h2>Proyecto ' + esc(proyecto) +
      (vivo ? ' <span class="cal-vivo" title="Se actualiza solo cada pocos minutos">● en vivo</span>' : "") + '</h2></div>';
    h += '<div class="cal-nav cal-proy-nav"><button type="button" data-cal-volver title="' + (volver ? "Volver al detalle de las " + volver + ":00" : "Volver al detalle del día") + '">◀ Volver' + (volver ? " a las " + volver + ":00" : "") + '</button>' +
      '<span class="t">' + lista.length + (lista.length === 1 ? " entrada" : " entradas") + ' de todo el día</span>' +
      '<button type="button" data-cal-todo title="Ver todas las horas seguidas">Todo el día</button>' + proyectosDiaHtml(es) + "</div>";
    h += '<p class="cal-fecha">Todo lo que se hizo ese día en ' + esc(proyecto) + ', de todas las horas, en orden.' + (d.filtro && d.filtro !== "ambos" ? " Filtro: solo " + (d.filtro === "silicio" ? "Silicio (agentes)" : "Carbono (personas)") + "." : "") + "</p>";
    h += lista.length ? tablaEntradas(lista) : '<p class="cal-vacio" style="padding:10px 6px">Con este filtro no hay entradas de ' + esc(proyecto) + ' ese día.</p>';
    const okp = (d.fuentes || []).filter((f) => f.ok).map((f) => f.nombre + " (" + f.n + ")");
    return h + (okp.length ? '<p class="cal-fuente" data-cal-diario="fuentes">Datos reales con su hora, sacados de: ' + esc(okp.join(", ")) + ".</p>" : "");
  }
  if (!es.length) {
    h += '<p class="cal-vacio" style="padding:10px 6px"><b>No consta actividad con hora ese día.</b></p>';
  } else if (h0 === "todo") {
    const porHora = new Map();
    es.forEach((e, i) => { const k = String(e.hora).slice(0, 2); if (!porHora.has(k)) porHora.set(k, []); porHora.get(k).push([e, i]); });
    for (const [k, lista] of [...porHora.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      h += '<h4 class="cal-hh" data-hora="' + k + '">' + k + ':00 <span class="n">· ' + lista.length + (lista.length === 1 ? " entrada" : " entradas") + " · " + textoProy(proyectosDeLista(lista).length) + "</span> " + etiquetasProy(proyectosDeLista(lista).map((p) => p.nombre)) + "</h4>";
      h += tablaEntradas(lista);
    }
  } else {
    const lista = entradasDe(d, h0);
    const pos = hs.indexOf(h0);
    h += '<div class="cal-nav"><button type="button" data-cal-hora-nav="-1"' + (pos <= 0 ? " disabled" : "") + ' title="Hora anterior con actividad">◀</button><span class="t">' + h0 + ":00 · " + lista.length + (lista.length === 1 ? " entrada" : " entradas") + ' · ' + textoProy(proyectosDeLista(lista).length) + '</span> ' + etiquetasProy(proyectosDeLista(lista).map((p) => p.nombre)) + '<button type="button" data-cal-hora-nav="1"' + (pos >= hs.length - 1 ? " disabled" : "") + ' title="Hora siguiente con actividad">▶</button></div>';
    h += tablaEntradas(lista);
  }
  h += bloqueCurso;
  const ok = (d.fuentes || []).filter((f) => f.ok).map((f) => f.nombre + " (" + f.n + ")");
  const no = (d.fuentes || []).filter((f) => !f.ok).map((f) => f.nombre);
  h += '<p class="cal-fuente" data-cal-diario="fuentes">Datos reales con su hora, sacados de: ' + esc(ok.join("; ") || "ninguna fuente") + "." + (no.length ? " Sin datos ese día: " + esc(no.join("; ")) + "." : "") + " No incluye cifras de consumo ni el contenido de las conversaciones.</p>";
  for (const a of d.avisos || []) h += '<p class="cal-fuente">⚠ ' + esc(a) + "</p>";
  return h;
}

const corto = (s, n) => { s = String(s || ""); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…"; };
/** Dos o tres palabras que resumen una hora: quiénes intervinieron y, si hay sitio, de qué tipo. */
function marcasHora(lista) {
  const cs = [];
  for (const [e] of lista) { const c = claseDe(e); if (!cs.includes(c)) cs.push(c); }
  return ["silicio", "carbono"].filter((c) => cs.includes(c)).map((c) => '<span class="cal-clase ' + c + '">' + (c === "carbono" ? "C" : "S") + "</span>").join("");
}
function resumenHora(lista) {
  const quienes = [];
  for (const [e] of lista) { const q = String(quienVisible(e) || "").replace(/\s*\(.*\)\s*$/, "").trim(); if (q && !quienes.includes(q)) quienes.push(q); }
  const tipos = [];
  for (const [e] of lista) { const t = (TIPOS_DIARIO[e.tipo] || ["Cambio"])[0]; if (!tipos.includes(t)) tipos.push(t); }
  const q = quienes.length ? corto(quienes.slice(0, 2).join(", ") + (quienes.length > 2 ? " +" + (quienes.length - 2) : ""), 34) : "";
  return [q, tipos.slice(0, 2).map((t) => t.toLowerCase()).join(" y ")].filter(Boolean).join(" · ");
}

/** Izquierda, bajo el mes: la visión general por horas (contadores compactos, barras por hora y una fila por hora con actividad). */
export function diarioIzqHtml(d, elegida, proyecto = null, consumo = null) {
  PROY_ACTIVO = proyecto;
  if (!d) return '<p class="cal-mis-v">…</p>';
  if (!d.ok) return '<p class="cal-mis-v">No se pudo abrir el diario.</p>';
  const es = d.entradas || [], c = d.contadores || {}, vivo = !!d.hoy;
  const sel = horaEfectiva(d, elegida);
  let h = '<div class="cal-ov" data-cal-vision>';
  const celda = (v, e, t) => '<span title="' + esc(t) + '"><b>' + esc(v) + "</b>" + esc(e) + "</span>";
  const kpi = (v, ab, t) => '<span title="' + esc(t) + '"><b>' + esc(v) + "</b>" + esc(ab) + "</span>";
  const nProy = contarProyectos(es).length;
  h += '<div class="cal-ov-k denso" data-cal-kpis-izq>' +
    kpi(String(c.entradas || 0), "entr.", (vivo ? "entradas hasta ahora: " : "entradas del día: ") + (c.entradas || 0)) +
    kpi(String(c.versiones || 0), "vers.", "versiones publicadas en admira.live: " + (c.versiones || 0)) +
    kpi(String(c.cambios || 0), "camb.", "cambios fusionados en GitHub: " + (c.cambios || 0)) +
    kpi(String(c.ideas || 0), "ideas", "ideas del Consejo presentadas a las 08:00: " + (c.ideas || 0)) +
    kpi((c.encargosAbiertos || 0) + "·" + (c.encargosCerrados || 0), "enc.", "encargos abiertos · cerrados: " + (c.encargosAbiertos || 0) + " abiertos y " + (c.encargosCerrados || 0) + " cerrados") +
    kpi(String(c.decisiones || 0), "dec.", "decisiones de Carlos (mejoras elegidas): " + (c.decisiones || 0)) +
    kpi(String(nProy), "proy.", "proyectos distintos trabajados ese día: " + nProy + (nProy ? " (" + contarProyectos(es).map((p) => p.nombre).join(", ") + ")" : "")) +
    kpi(es.length ? d.primera + "→" + d.ultima : "—", "", "primera → última actividad con hora").replace("<span ", '<span class="cal-horario" ') + "</div>";
  const conTok = horasConConsumo(consumo);
  if (consumo && consumo.ok && consumo.sinDato && consumo.sinDato.length) h += '<p class="cal-parcial cal-parcial-dia">' + esc(parcialTxt(consumo.sinDato)) + "</p>";
  if (consumo && consumo.ok && Array.isArray(consumo.horas) && consumo.sinHora > Math.max(1000, (consumo.tok || 0) * 0.01))
    h += '<p class="cal-parcial cal-parcial-dia">' + esc("⚠ " + tokTxt(consumo.sinHora) + tx(" tokens sin hora asignada", " tokens without an hour")) + "</p>";
  if (!es.length && !conTok.length) return h + '<p class="cal-mis-v">Sin actividad registrada ese día</p></div>';
  const max = Math.max(1, ...(d.horas || []));
  const ha = vivo ? +String(d.generadoHora || "00").slice(0, 2) : 99;
  h += '<div class="cal-horas" role="img" aria-label="Actividad por hora" data-cal-diario="horas">' + (d.horas || []).map((n, i) => {
    const hh = String(i).padStart(2, "0");
    const cls = ["cal-hb", n ? "" : "cero", vivo && i === ha ? "ahora" : "", vivo && i > ha ? "futuro" : "", sel === hh ? "sel" : ""].filter(Boolean).join(" ");
    return '<button type="button" class="' + cls + '" data-cal-hora="' + hh + '" title="' + hh + ":00 · " + n + (n === 1 ? " entrada" : " entradas") + '"><span class="b"><span style="height:' + (n ? Math.max(6, Math.round((n / max) * 100)) : 0) + '%"></span></span><i>' + (i % 6 === 0 ? hh : "") + "</i></button>";
  }).join("") + "</div>";
  h += '<button type="button" class="cal-oh todo' + (sel === "todo" ? " sel" : "") + '" data-cal-todo title="Ver todas las horas seguidas en la derecha">Todo el día · ' + es.length + (es.length === 1 ? " entrada" : " entradas") + " · " + textoProy(contarProyectos(es).length) + consumoDia(consumo) + "</button>";
  const hs = [...new Set([...horasConActividad(d), ...conTok])].sort();
  for (const hh of hs) {
    const lista = entradasDe(d, hh);
    h += '<button type="button" class="cal-oh' + (sel === hh ? " sel" : "") + '" data-cal-hora="' + hh + '" title="Ver las entradas de las ' + hh + ':00 en la derecha"><b>' + hh + ":00</b> · " + lista.length + (lista.length === 1 ? " entrada" : " entradas") + " · " + textoProy(proyectosDeLista(lista).length) + consumoHora(consumo, hh) +
      '<span class="q">' + marcasHora(lista) + esc(resumenHora(lista)) + '</span><span class="q cal-pq" data-cal-proyectos="' + hh + '">' + etiquetasProy(proyectosDeLista(lista).map((p) => p.nombre)) + "</span></button>";
  }
  return h + "</div>";
}


/** «Ideas del día · N» en la columna izquierda del Calendario (Carlos, 30-dic-2026 12:10). */
const ORDEN_ESTADO = { "sin desarrollar": 0, "en desarrollo": 1, demo: 2, desarrollada: 2, descartada: 3 };
const inicioEstado = (i) => { const t = tiempoVisible(i); return t ? instanteDesarrollo(t.inicio) : null; };
function compararInicioEstado(a, b) {
  const x = inicioEstado(a), y = inicioEstado(b);
  if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1;
  return x - y;
}
const INICIALES = (n) => String(n || "?").split(/\s+/).map((x) => x[0] || "").join("").slice(0, 2).toUpperCase();
export function ideasDiaHtml(d, orden = null, plegado = false, ahora = Date.now()) {
  if (!d || !d.ok) return "";
  const ideas = Array.isArray(d.ideasDia) ? d.ideasDia.slice() : [];
  const col = orden && orden.col ? orden.col : "pieza";
  const dir = orden && orden.dir === -1 ? -1 : 1;
  const val = (i) => col === "pieza" ? Number(i.pieza) : col === "consejero" ? String(i.consejero || "") : col === "titulo" ? String(i.titulo || "") : (ORDEN_ESTADO[i.estado] ?? 0);
  ideas.sort((a, b) => { const x = val(a), y = val(b); const c = typeof x === "number" ? x - y : x.localeCompare(y, "es"); const t = col === "estado" ? compararInicioEstado(a, b) : 0; return (c || t || a.pieza - b.pieza) * dir; });
  const flecha = (k) => col === k ? (dir === 1 ? " ▲" : " ▼") : "";
  const th = (k, t) => '<th data-cal-ideas-orden="' + k + '" title="Ordenar por ' + t + '" style="cursor:pointer">' + t + flecha(k) + "</th>";
  let h = '<details class="cal-ideas-dia" data-cal-ideas-dia' + (plegado ? "" : " open") + '><summary>Ideas del día · ' + ideas.length + "</summary>";
  if (!ideas.length) return h + '<p class="cal-mis-v">Sin ideas del Consejo ese día</p></details>';
  const sb = (k, t) => '<button type="button" class="cal-idea-ord' + (col === k ? " activa" : "") + '" data-cal-ideas-orden="' + k + '" title="Ordenar por ' + t + '">' + t + flecha(k) + "</button>";
  h += '<div class="cal-ideas-orden"><span>Orden:</span>' + sb("pieza", "#") + sb("consejero", "Consejero") + sb("titulo", "Idea") + sb("estado", "Estado") + "</div>";
  h += '<div class="cal-ideas-lista">';
  for (const i of ideas) {
    const tiempo = tiempoVisible(i);
    const vistaTiempo = vistaTiempoDesarrollo(tiempo, ahora, idiomaCal());
    const estado = i.estado === "descartada" ? "descartada · generando otra…" : tiempo ? vistaTiempo.texto : "sin desarrollar";
    const det = i.desarrollo ? " · encargo " + esc(i.desarrollo.etiqueta || "") + (i.desarrollo.agente ? " · " + esc(i.desarrollo.agente) : "") + (i.desarrollo.estado ? " · " + esc(i.desarrollo.estado) : "") : "";
    const accion = i.estado === "descartada" ? "" : i.demo
      ? '<button type="button" class="cal-idea-ver" data-cal-idea-demo="' + esc(i.demo) + '" data-idea-pieza="' + Number(i.pieza) + '" title="Abrir la demo de esta idea en Win95">Ver demo</button>'
      : '<button type="button" class="cal-idea-ejec" data-cal-idea-ejecutar="' + Number(i.pieza) + '" data-idea-titulo="' + esc(i.titulo || "") + '" data-idea-quien="' + esc(i.consejero || "") + '" title="' + (i.desarrollo ? "Ver el estado del desarrollo" : "¿Implementamos esta idea?") + '">' + (i.desarrollo ? "Estado" : "Ejecutar") + "</button>";
    h += '<div class="cal-idea-fila' + (i.estado === "descartada" ? " descartada" : "") + '" data-idea-pieza="' + Number(i.pieza) + '" data-idea-titulo="' + esc(i.titulo || "") + '" data-idea-quien="' + esc(i.consejero || "") + '" title="' + (i.estado === "descartada" ? "Idea descartada: se está generando otra del mismo consejero" : "Clic: explicación del consejero · doble clic: ¿implementamos esta idea?") + '">' +
      '<div class="cal-idea-l1"><b>#' + Number(i.pieza) + '</b> <span class="cal-idea-av" title="' + esc(i.consejero || "") + '">' + esc(INICIALES(i.consejero)) + "</span> <span>" + esc(i.corto || i.consejero || "") + "</span>" +
      '<span class="cal-idea-est e-' + (i.estado === "descartada" ? "desc" : tiempo && tiempo.estado === "desarrollada" ? "demo" : i.desarrollo ? "dev" : "no") + '" title="' + esc(tiempo ? vistaTiempo.detalle : estado) + det + '"' + atributosPanelDesarrollo(i) + '>' + esc(estado) + "</span></div>" +
      '<div class="cal-idea-l2"><span class="cal-idea-tit" title="' + esc(i.titulo || "") + '">' + esc(i.titulo || "") + (i.edicion ? ' <small class="cal-idea-editada" style="font-size:10px;font-style:italic" title="' + esc(tx("Idea editada", "Edited idea")) + '">' + esc(tx("editada", "edited")) + "</small>" : "") + "</span>" + accion + "</div></div>";
  }
  return h + "</div></details>";
}

/* El estado «en desarrollo» abre el seguimiento del DeepAgent; el resto de la fila conserva sus acciones. */
export function atributosPanelDesarrollo(i) {
  const t = tiempoVisible(i);
  if (!i || i.estado === "descartada" || !t || t.estado !== "en desarrollo") return "";
  return ' data-idea-desarrollo="' + Number(i.pieza) + '" role="button" tabindex="0"' +
    ' style="cursor:pointer;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:2px"';
}
let cargaPanelDesarrollo = null;
function abrirPanelDesarrollo(o) {
  const abrir = () => window.IdeaDesarrolloPanel && window.IdeaDesarrolloPanel.abrir(o);
  if (window.IdeaDesarrolloPanel) { abrir(); return; }
  if (!cargaPanelDesarrollo) {
    cargaPanelDesarrollo = new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = "/assets/idea-desarrollo-panel.js?v=20261231-panel-deepagent";
      sc.onload = resolve;
      sc.onerror = () => { cargaPanelDesarrollo = null; sc.remove(); reject(new Error("No se ha podido abrir el panel de desarrollo.")); };
      document.head.appendChild(sc);
    });
  }
  cargaPanelDesarrollo.then(abrir).catch((e) => { window.alert(e.message); });
}

/* ---------- Ideas y Demos con su hora de creación (Carlos, 30-dic-2026 13:09) ---------- */
const esFiltroCreaciones = (f) => f === "ideas" || f === "demos";
const ESTADO_ORDEN_CREACION = { "sin desarrollar": 0, "en desarrollo": 1, demo: 2, desarrollada: 2, descartada: 3 };
const textoEstadoCreacion = (i, ahora = Date.now()) => {
  const t = tiempoVisible(i);
  return i.estado === "descartada" ? tx("descartada · generando otra…", "discarded · generating another…")
    : t ? vistaTiempoDesarrollo(t, ahora, idiomaCal()).texto : tx("sin desarrollar", "not developed");
};

/* Colores de Estado y miniatura del Short original (Carlos, 31-dic-2026 12:23 CET). */
export function colorEstadoCreacion(estado) {
  const e = String(estado || "").trim().toLowerCase();
  if (["en desarrollo", "en curso", "encargado", "encargada", "in_progress", "ack", "blocked", "terminado sin publicar", "terminado_sin_publicar"].includes(e)) return "amarillo";
  if (["demo", "desarrollada", "desarrollado", "implementada", "implementado", "terminada", "terminado", "hecha", "hecho", "publicada", "publicado", "done", "published"].includes(e)) return "verde";
  if (e === "descartada") return "gris";
  return "rojo"; // sin desarrollar, pendiente o sin dato: la tabla muestra «sin desarrollar»
}
function celdaNumeroCreacion(f) {
  const numero = "#" + Number(f.pieza);
  const m = f.miniaturaOriginal;
  if (!m || typeof m !== "object" || !((Array.isArray(m.imagenes) && m.imagenes.length) || m.video || m.stockId)) return "<td>" + numero + "</td>";
  return '<td class="cal-cr-num"><div class="cal-cr-numcaja"><img class="cal-cr-mini" loading="lazy" decoding="async" alt="" draggable="false" width="24" height="36" referrerpolicy="no-referrer" data-cal-cr-mini="' + esc(JSON.stringify(m)) + '"><span>' + numero + "</span></div></td>";
}

const textoOrigen = (v) => ({ video: tx("Vídeo", "Video"), imagen: tx("Imagen", "Image"), texto: tx("Texto", "Text") }[v] || "");
const celdaOrigen = (f) => {
  const t = String(f.origen || "").split(",").map(textoOrigen).filter(Boolean).join(", ");
  return '<td class="cal-cr-origen" title="' + esc(f.fuenteOrigen || t || tx("Origen no registrado", "Origin not recorded")) + '">' +
    (t ? esc(t) : '<span class="cal-cr-nada">' + esc(tx("sin dato", "no data")) + "</span>") + "</td>";
};

export function ordenarCreaciones(filas, modo, orden = null) {
  const o = orden || { col: "creada", dir: modo === "demos" ? -1 : 1 };
  const dir = o.dir === -1 ? -1 : 1;
  const valor = (f) => {
    if (o.col === "creada") return instanteCreacion(f.creada);
    if (o.col === "pieza") return Number(f.pieza) || null;
    if (o.col === "origen") return f.origen ? String(f.origen).split(",").map(textoOrigen).join(", ") : null;
    if (o.col === "consejero") return String(f.corto || f.consejero || "") || null;
    if (o.col === "estado") return ESTADO_ORDEN_CREACION[f.estado] ?? 0;
    if (o.col === "idea") return (f.ideas || []).length ? Math.min(...f.ideas.map((i) => Number(i.pieza))) : null;
    return String(f.titulo || "") || null;
  };
  return (filas || []).map((f, n) => ({ f, n })).sort((a, b) => {
    const x = valor(a.f), y = valor(b.f);
    if (x == null || y == null) {
      if (x == null && y == null) return a.n - b.n;
      return x == null ? 1 : -1;
    }
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), idiomaCal(), { sensitivity: "base", numeric: true });
    return (c || (o.col === "estado" ? compararInicioEstado(a.f, b.f) : 0)) * dir || a.n - b.n;
  }).map((x) => x.f);
}

export function creacionesHtml(modo, datos, orden = null, ahora = Date.now(), dia = "", todas = false) {
  if (!datos) return '<p class="cal-mis-v">' + esc(modo === "demos" ? tx("Abriendo las demos…", "Opening demos…") : tx("Abriendo las ideas…", "Opening ideas…")) + "</p>";
  if (!datos.ok) return '<p class="cal-mis-v">' + esc(tx("No se pudo abrir la lista: ", "Could not open the list: ") + (datos.error || "error")) + ' <button type="button" data-cal-cr-reintentar>' + esc(tx("Reintentar", "Retry")) + "</button></p>";
  let base = (modo === "demos" ? datos.demos : datos.ideas) || [];
  if (!todas && dia) {
    base = base.filter((f) => {
      if (modo === "ideas" && f.dia) return f.dia === dia;
      const t = instanteCreacion(f.creada);
      return t != null && partesMadrid(t).fecha === dia;
    });
  }
  const filas = ordenarCreaciones(base, modo, orden);
  const sinFecha = modo === "demos" && !todas && dia ? (datos.demos || []).filter((f) => instanteCreacion(f.creada) == null).length : 0;
  const avisoFecha = sinFecha ? '<p class="cal-cr-resumen">' + esc(sinFecha + tx(sinFecha === 1 ? " demo sin fecha de creación; está en Todas." : " demos sin fecha de creación; están en Todas.", sinFecha === 1 ? " demo without a creation date; see All." : " demos without a creation date; see All.")) + "</p>" : "";
  const o = orden || { col: "creada", dir: modo === "demos" ? -1 : 1 };
  const cols = modo === "demos"
    ? [["creada", tx("Creada", "Created")], ["titulo", "Demo"], ["consejero", tx("Consejero", "Councillor")], ["origen", tx("Origen", "Source")], ["idea", tx("Idea", "Idea")]]
    : [["creada", tx("Creada", "Created")], ["pieza", "#"], ["consejero", tx("Consejero", "Councillor")], ["origen", tx("Origen", "Source")], ["titulo", tx("Idea", "Idea")], ["estado", tx("Estado", "Status")]];
  let h = '<div class="cal-cr" data-cal-cr="' + modo + '" data-cal-cr-alcance="' + (todas ? "todas" : "dia") + '"><p class="cal-cr-resumen">' + esc(
    modo === "demos"
      ? filas.length + tx(filas.length === 1 ? " demo de Win95" : " demos de Win95", filas.length === 1 ? " Win95 demo" : " Win95 demos") + (todas ? tx(" · todos los días", " · all days") : dia ? " · " + fechaLarga(dia) : "") + tx(" · Inicio › Documentos › Demos · hora de Madrid", " · Start › Documents › Demos · Madrid time")
      : filas.length + tx(filas.length === 1 ? " idea" : " ideas", filas.length === 1 ? " idea" : " ideas") + (todas ? tx(" · todos los días", " · all days") : dia ? tx(" del ", " for ") + fechaLarga(dia) : "") + tx(" · hora de creación (Madrid)", " · creation time (Madrid)")
  ) + "</p>";
  if (!filas.length) return h + '<p class="cal-mis-v">' + esc(todas
    ? (modo === "demos" ? tx("No hay demos.", "No demos.") : tx("No hay ideas del Consejo.", "No council ideas."))
    : (modo === "demos" ? tx("No hay demos creadas ese día.", "No demos created that day.") : tx("Sin ideas del Consejo ese día.", "No council ideas that day."))) + "</p>" + avisoFecha + "</div>";
  h += '<table class="cal-cr-tabla" data-cal-tabla="diario-' + modo + '"><colgroup>' + (modo === "demos"
    ? '<col style="width:17%"><col style="width:27%"><col style="width:17%"><col style="width:14%"><col style="width:25%">'
    : '<col style="width:12%"><col style="width:14%"><col style="width:12%"><col style="width:10%"><col style="width:25%"><col style="width:27%">') + '</colgroup><thead><tr>' +
    cols.map(([k, t]) => {
      const activo = o.col === k;
      return '<th scope="col" tabindex="0" data-cal-cr-orden="' + k + '" aria-sort="' + (activo ? (o.dir === -1 ? "descending" : "ascending") : "none") + '" title="' + esc(tx("Ordenar por ", "Sort by ") + t) + '">' +
        esc(t) + (activo ? (o.dir === -1 ? " ▼" : " ▲") : "") + "</th>";
    }).join("") + "</tr></thead><tbody>";
  const hora = (f) => {
    let t = textoCreacion(f.creada, ahora, todas ? "" : dia);
    if (todas && t) {
      const pm = partesMadrid(instanteCreacion(f.creada));
      const [y, m, d] = pm.fecha.split("-");
      t = d + "-" + tx(MESES_CORTOS[+m - 1], ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m - 1]) + (y !== partesMadrid(ahora).fecha.slice(0, 4) ? "-" + y : "") + " " + pm.hora;
    }
    if (!t) return '<td class="cal-cr-hora">' + esc(tx("sin dato", "no data")) + "</td>";
    const [a, b] = t.includes(" ") ? t.split(" ") : ["", t];
    const fuente = f.fuenteHora ? (f.fuenteHora === "hora" ? tx("Fecha de creación guardada en la idea", "Creation time stored on the idea") : f.fuenteHora) : (f.fuente || "");
    return '<td class="cal-cr-hora" title="' + esc(new Date(f.creada).toLocaleString(idiomaCal() === "en" ? "en-GB" : "es-ES", { timeZone: "Europe/Madrid" }) + " (Madrid)" + (fuente ? " · " + fuente : "")) + '"><time datetime="' + esc(f.creada) + '">' +
      (a ? "<small>" + esc(a) + "</small>" : "") + esc(b) + "</time></td>";
  };
  for (const f of filas) {
    if (modo === "ideas") {
      const desc = f.estado === "descartada";
      h += '<tr class="cal-cr-fila' + (desc ? " descartada" : "") + '"' + (desc ? "" : ' tabindex="0"') + ' data-idea-pieza="' + Number(f.pieza) + '" data-idea-titulo="' + esc(f.titulo || "") + '" data-idea-quien="' + esc(f.consejero || "") + '" title="' + esc(desc ? tx("Idea descartada", "Discarded idea") : tx("Pulsa para oír la explicación del consejero", "Click to hear the councillor’s explanation")) + '">' +
        hora(f) + celdaNumeroCreacion(f) + '<td title="' + esc(f.consejero || "") + '">' + esc(f.corto || f.consejero || "") + "</td>" + celdaOrigen(f) + "<td><b>" + esc(f.titulo || "") + '</b>' + (f.edicion ? " <small>" + esc(tx("editada", "edited")) + "</small>" : "") +
        (f.sustituye ? "<small>#" + Number(f.sustituye) + " → #" + Number(f.pieza) + "</small>" : "") + '</td><td class="cal-cr-estado" data-color="' + colorEstadoCreacion(f.estado) + '"' + (tiempoVisible(f) ? ' title="' + esc(vistaTiempoDesarrollo(tiempoVisible(f), ahora, idiomaCal()).detalle) + '"' : '') + atributosPanelDesarrollo(f) + '><span class="cal-cr-est e-' + esc(String(f.estado || "").replace(/\s+/g, "-")) + '">' + esc(textoEstadoCreacion(f, ahora)) + "</span></td></tr>";
    } else {
      h += '<tr class="cal-cr-fila" tabindex="0" data-cal-cr-demo="' + esc(f.id) + '" title="' + esc(tx("Abrir la demo ", "Open demo ") + f.titulo) + '">' + hora(f) +
        "<td><b>" + esc(f.titulo || "") + "</b></td>" + (f.consejero
          ? '<td class="cal-cr-consejero" title="' + esc(f.consejero + (f.fuenteConsejero ? " · " + f.fuenteConsejero : "")) + '">' + esc(f.consejero) + "</td>"
          : '<td class="cal-cr-consejero"><span class="cal-cr-nada">' + esc(tx("sin dato", "no data")) + "</span></td>") +
        celdaOrigen(f) +
        "<td>" + ((f.ideas || []).length
          ? f.ideas.map((i) => '<span class="cal-cr-enlace">' + "#" + Number(i.pieza) + (i.corto ? " · " + esc(i.corto) : "") + "<small>" + esc(i.titulo || "") + "</small></span>").join("")
          : '<span class="cal-cr-nada">' + esc(tx("sin idea enlazada", "no linked idea")) + "</span>") + "</td></tr>";
    }
  }
  return h + "</tbody></table>" + avisoFecha + "</div>";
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

/** Abre la demo Win95 enlazada a una idea, en su propia ventana del escritorio. */
function abrirDemoIdea(url, pieza) {
  const u = String(url || "");
  if (!/^\/windows95\//.test(u) || u.includes("..")) return;
  // Si la demo tiene su propia ventana de Win95 (Inicio › Documentos › Demos), se abre esa.
  const propias = { "/windows95/demo-ojo-pantalla.html": "openDemoOjoPantalla", "/windows95/demo-consejo.html": "openDemoConsejo" };
  const fn = propias[u.split("?")[0]];
  if (fn && typeof window[fn] === "function") { try { window[fn](); return; } catch (_) {} }
  const desk = document.getElementById("desk") || document.body;
  let win = document.getElementById("ideaDemoWin");
  if (!win) {
    win = document.createElement("div");
    win.id = "ideaDemoWin";
    win.className = "win";
    win.style.cssText = "position:absolute;left:40px;top:30px;width:min(1100px,92%);height:min(760px,90%);z-index:2147482000;display:flex;flex-direction:column;background:#c0c0c0";
    win.innerHTML = '<div class="titlebar" style="display:flex;justify-content:space-between;align-items:center;padding:2px 4px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700"><span data-idea-demo-tit>Demo</span><button type="button" data-idea-demo-cerrar aria-label="Cerrar" style="width:18px;height:16px">✕</button></div><iframe title="Demo de la idea" allow="autoplay; fullscreen" allowfullscreen style="border:0;flex:1;width:100%;background:#000"></iframe>';
    desk.appendChild(win);
    win.querySelector("[data-idea-demo-cerrar]").addEventListener("click", () => win.remove());
    try { makeDraggableGlobal(win); } catch (_) {}
  }
  win.querySelector("[data-idea-demo-tit]").textContent = "Demo · idea #" + (pieza || "");
  const f = win.querySelector("iframe");
  if (f.getAttribute("src") !== u) f.setAttribute("src", u);
  win.style.display = "flex";
}
function makeDraggableGlobal(win) {
  const bar = win.querySelector(".titlebar");
  bar.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const sx = e.clientX, sy = e.clientY, ox = win.offsetLeft, oy = win.offsetTop;
    const mv = (m) => { win.style.left = ox + m.clientX - sx + "px"; win.style.top = oy + m.clientY - sy + "px"; };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  });
}

export function crearCalendario(env) {
  const doc = env.document || document;
  const fetchImpl = env.fetch || ((...a) => fetch(...a));
  const ahora = env.ahora || (() => Date.now());
  const st = { mes: hoyMadrid(ahora()).slice(0, 7), dias: [], sel: "", parte: null, confirmar: "", msg: "", enviando: false, ultimo: null, mision: -1, vista: "dia", resumen: null, periodo: null, anio: 0, q: 0, selSemana: "", actividad: {}, diario: null, pest: "parte", horaSel: null, proySel: null, filtro: "ambos" };
  let w = null;
  let reloj = null;
  const estado = (t) => { const s = w && w.querySelector(".cal-st"); if (s) s.textContent = t; };
  const getJson = (url) => fetchImpl(url, { cache: "no-store", credentials: "same-origin", headers: { accept: "application/json" } })
    .then((r) => r.json().catch(() => ({ ok: false, error: "HTTP " + r.status })).then((j) => (r.status === 401 ? { ok: false, error: "inicia sesión en admira.live" } : j)));

  function pintarMes() {
    if (!w) return;
    w.querySelector(".cal-mes").textContent = tituloMes(st.mes);
    const grid = w.querySelector(".cal-grid");
    if (st.vista === "trimestre") { grid.innerHTML = trimestresHtml(st.anio, st.q); grid.classList.remove("semana"); tituloBarra(); return; }
    grid.classList.toggle("semana", st.vista === "semana");
    grid.innerHTML = mesHtml(st.mes, st.dias, { sel: st.vista === "dia" ? st.sel : "", hoy: hoyMadrid(ahora()), semanas: st.vista === "semana", selSemana: st.vista === "semana" ? st.selSemana : "", actividad: st.actividad });
    const tit = w.querySelector(".cal-mes");
    if (tit) { if (st.vista === "mes") { tit.setAttribute("data-cal", "mes-resumen"); tit.title = "Ver el resumen de " + tituloMes(st.mes); } else { tit.removeAttribute("data-cal"); tit.title = ""; } }
    tituloBarra();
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
  let arrastreColumnas = null;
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
    if (t.classList.contains("cal-redimensionable")) {
      // Cada columna cambia por separado; si la tabla crece, el panel permite desplazarse a los lados.
      t.style.tableLayout = "fixed";
      t.style.width = anchos.reduce((n, a) => n + Math.round(a), 0) + "px";
      t.style.minWidth = "";
      return;
    }
    // La tabla ocupa siempre el ancho del parte: las columnas se reparten y el texto se ajusta, sin cortes.
    t.style.width = "100%";
    t.style.minWidth = "";
  }
  function prepararTablas() {
    prepararMasTablas();
    const guardadas = leerColumnas();
    w.querySelectorAll(".cal-det table.cal-tabla").forEach((t, idx) => {
      const id = t.getAttribute("data-cal-tabla") || ("t" + idx);
      t.setAttribute("data-cal-tabla", id);
      const celdas = celdasCabecera(t);
      if (celdas.length < 2) return;
      celdas.forEach((c, i) => {
        if (i === celdas.length - 1) return;
        c.style.position = "relative";
        if ([...c.children].some((x) => x.classList.contains("cal-cg"))) return;
        const g = doc.createElement("span"); g.className = "cal-cg"; g.setAttribute("data-col", String(i));
        g.title = "Arrastra para cambiar el ancho de la columna";
        c.appendChild(g);
      });
      if (guardadas[id]) fijarAnchos(t, guardadas[id]);
    });
  }
  function guardarAnchos(t, anchos) {
    const id = t.getAttribute("data-cal-tabla");
    if (!id) return;
    const g = leerColumnas(); g[id] = anchos.map((a) => Math.round(a));
    guardarLS(CLAVE_COLUMNAS, JSON.stringify(g));
  }
  function prepararMasTablas() {
    if (!w) return;
    const guardadas = leerColumnas();
    const vistos = new Map();
    w.querySelectorAll("table").forEach((t) => {
      if (t.matches(".cal-det table.cal-tabla") || t.closest(".cal-grid") || t.classList.contains("cal-barras")) return;
      const celdas = celdasCabecera(t);
      if (celdas.length < 1 || !celdas.every((c) => c.tagName === "TH")) return;
      const nombres = celdas.map((c) => c.getAttribute("data-cal-cr-orden") || c.textContent.replace(/[▲▼]/g, "").trim()).join("|");
      if (!t.hasAttribute("data-cal-tabla")) {
        const lado = t.closest(".cal-izq") ? "izq" : "der";
        const base = lado + ":" + nombres;
        const n = vistos.get(base) || 0;
        vistos.set(base, n + 1);
        t.setAttribute("data-cal-tabla", base + (n ? ":" + n : ""));
      }
      t.classList.add("cal-redimensionable");
      let nuevo = false;
      if (!t._calColumnasIniciales) {
        const cg = t.querySelector(":scope > colgroup");
        t._calColumnasIniciales = { html: cg ? cg.outerHTML : "", width: t.style.width, minWidth: t.style.minWidth };
        nuevo = true;
      }
      celdas.forEach((c, i) => {
        if ([...c.children].some((x) => x.classList.contains("cal-cg"))) return;
        if (c.style.position !== "sticky" && doc.defaultView && doc.defaultView.getComputedStyle(c).position === "static") c.style.position = "relative";
        const g = doc.createElement("span");
        g.className = "cal-cg"; g.setAttribute("data-col", String(i));
        g.setAttribute("role", "separator"); g.setAttribute("aria-orientation", "vertical");
        g.setAttribute("aria-label", tx("Cambiar el ancho de la columna", "Resize column"));
        g.tabIndex = 0;
        g.title = tx("Arrastra para cambiar el ancho de la columna. Doble clic: ancho normal.", "Drag to resize the column. Double-click to reset.");
        c.appendChild(g);
      });
      const id = t.getAttribute("data-cal-tabla");
      const guardado = guardadas[id];
      if (nuevo && Array.isArray(guardado) && guardado.length === celdas.length && guardado.every((a) => Number.isFinite(a) && a >= 36)) fijarAnchos(t, guardado);
    });
  }
  function activarColumnas() {
    const det = w.querySelector(".cal-det");
    let arr = null;
    let suprimirClick = false;
    const comunes = w;
    let ultimoArrastre = 0;
    comunes.addEventListener("pointerdown", (e) => { suprimirClick = false; }, true);
    comunes.addEventListener("click", (e) => {
      const g = e.target.closest && e.target.closest(".cal-cg");
      if (g || (suprimirClick && e.detail !== 0 && Date.now() - ultimoArrastre < 1000)) {
        e.preventDefault(); e.stopImmediatePropagation();
        suprimirClick = false;
      }
    }, true);
    comunes.addEventListener("dblclick", (e) => {
      const g = e.target.closest && e.target.closest("table.cal-redimensionable .cal-cg");
      if (!g) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const t = g.closest("table");
      const datos = leerColumnas(); delete datos[t.getAttribute("data-cal-tabla")];
      guardarLS(CLAVE_COLUMNAS, JSON.stringify(datos));
      const cg = t.querySelector(":scope > colgroup"); if (cg) cg.remove();
      const ini = t._calColumnasIniciales;
      if (ini && ini.html) t.insertAdjacentHTML("afterbegin", ini.html);
      t.classList.remove("cal-fija");
      t.style.tableLayout = "";
      t.style.width = ini ? ini.width : "";
      t.style.minWidth = ini ? ini.minWidth : "";
    }, true);
    comunes.addEventListener("keydown", (e) => {
      const g = e.target.closest && e.target.closest("table.cal-redimensionable .cal-cg");
      if (!g || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      e.preventDefault(); e.stopPropagation();
      const t = g.closest("table"), i = +g.getAttribute("data-col");
      const anchos = celdasCabecera(t).map((c) => c.offsetWidth);
      anchos[i] = Math.max(36, anchos[i] + (e.key === "ArrowLeft" ? -12 : 12));
      fijarAnchos(t, anchos); guardarAnchos(t, anchos);
    });
    for (const tipo of ["mousedown", "pointerdown"]) comunes.addEventListener(tipo, (e) => {
      if (e.target.closest && e.target.closest(".cal-cg")) e.stopPropagation();
    });
    comunes.addEventListener("pointerdown", (e) => {
      const g = e.target.closest && e.target.closest(".cal-cg");
      if (!g) return;
      const t = g.closest("table");
      const celdas = celdasCabecera(t);
      if (e.button != null && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      const independiente = t.classList.contains("cal-redimensionable");
      const esc = escala() || 1;
      const anchos = celdas.map((c) => independiente ? (c.getBoundingClientRect().width / esc) : c.offsetWidth);
      fijarAnchos(t, anchos);
      arr = { t, i: +g.getAttribute("data-col"), x: e.clientX, anchos, nuevos: anchos.slice(), independiente, pointerId: e.pointerId, id: t.getAttribute("data-cal-tabla") };
      arrastreColumnas = arr;
      suprimirClick = true; ultimoArrastre = Date.now();
      try { g.setPointerCapture(e.pointerId); } catch (_) {}
      w.classList.add("cal-arrastrando");
    });
    comunes.addEventListener("pointermove", (e) => {
      if (!arr) return;
      const d = (e.clientX - arr.x) / escala();
      const nuevos = arr.anchos.slice();
      if (arr.independiente) {
        nuevos[arr.i] = Math.max(36, arr.anchos[arr.i] + d);
        arr.nuevos = nuevos;
        fijarAnchos(arr.t, nuevos);
        return;
      }
      const j = arr.i + 1;
      const dd = Math.max(36 - arr.anchos[arr.i], Math.min(d, arr.anchos[j] - 36));
      nuevos[arr.i] = arr.anchos[arr.i] + dd;
      nuevos[j] = arr.anchos[j] - dd;
      fijarAnchos(arr.t, nuevos);
    });
    const fin = () => {
      if (!arr) return;
      const cols = arr.t.querySelectorAll("colgroup col");
      const anchos = arr.independiente ? arr.nuevos.map((a) => Math.round(a)) : [...cols].map((c) => parseFloat(c.style.width) || 0);
      ultimoArrastre = Date.now();
      const g = leerColumnas(); g[arr.id] = anchos; guardarLS(CLAVE_COLUMNAS, JSON.stringify(g));
      arr = null; arrastreColumnas = null; w.classList.remove("cal-arrastrando");
      const lista = w.querySelector(".cal-mis-l");
      if (lista && lista.hasAttribute("data-cal-cr-clave") && lista._crHtml === null) pintarMisiones();
      prepararMasTablas();
    };
    comunes.addEventListener("pointerup", fin);
    comunes.addEventListener("pointercancel", fin);
    det.addEventListener("dblclick", (e) => {
      const g = e.target.closest && e.target.closest(".cal-cg");
      if (!g) return;
      const t = g.closest("table");
      const datos = leerColumnas(); delete datos[t.getAttribute("data-cal-tabla")]; guardarLS(CLAVE_COLUMNAS, JSON.stringify(datos));
      const cg = t.querySelector("colgroup"); if (cg) cg.remove();
      t.classList.remove("cal-fija"); t.style.width = ""; t.style.minWidth = "";
    });
    comunes.addEventListener("lostpointercapture", fin);
    const MO = env.MutationObserver || (doc.defaultView && doc.defaultView.MutationObserver);
    if (MO) {
      const obs = new MO(() => { if (!arrastreColumnas) prepararMasTablas(); });
      obs.observe(w, { childList: true, subtree: true });
    }
    prepararMasTablas();

  }

  /* Ideas y Demos en la columna del Diario del día. */
  const crCache = new Map();
  const crPendientes = new Map();
  let crSeq = 0;
  let crAncho = null;
  const crClave = (modo, dia) => modo === "demos" ? "demos" : "ideas:" + (st.crTodas ? "todas" : dia);

  function cargarCreaciones(forzar = false) {
    const modo = st.filtro, dia = st.crTodas && modo === "ideas" ? "todas" : st.sel;
    if (!st.sel) return;
    if (!w || !dia || !esFiltroCreaciones(modo)) return;
    const k = crClave(modo, dia);
    if (crPendientes.has(k) && !forzar) return;
    if (!forzar && crCache.has(k)) return;
    const seq = ++crSeq;
    crPendientes.set(k, seq);
    const url = "/api/consejo/ideas-consejeros?filtro=" + modo + (modo === "ideas" ? "&dia=" + encodeURIComponent(dia) : "");
    getJson(url).catch(() => ({ ok: false, error: tx("sin conexión", "no connection") })).then((j) => {
      if (crPendientes.get(k) !== seq) return;
      crPendientes.delete(k);
      crCache.set(k, j && j.ok ? j : { ok: false, error: (j && j.error) || "error" });
      if (w && st.vista === "dia" && esFiltroCreaciones(st.filtro) && crClave(st.filtro, st.sel) === k) pintarMisiones();
    });
  }

  function datosCreaciones() {
    const modo = st.filtro;
    const j = crCache.get(crClave(modo, st.sel)) || null;
    if (!j || !j.ok || modo !== "demos") return j;
    // Si el menú tiene una demo recién añadida, también se enseña; sin fecha conocida no se inventa ninguna.
    try {
      const lista = env.listarDemos ? env.listarDemos() : null;
      if (Array.isArray(lista)) {
        const faltan = lista.filter((d) => !(j.demos || []).some((x) => x.id === d.id));
        if (faltan.length) return { ...j, demos: [...(j.demos || []), ...faltan.map((d) => ({ id: d.id, titulo: d.name || d.label, url: d.url || "", creada: "", ideas: [] }))] };
      }
    } catch (_) {}
    return j;
  }

  function ajustarAnchoCreaciones() {
    if (!w) return;
    const izq = w.querySelector(".cal-izq"); if (!izq) return;
    if (st.vista === "dia" && esFiltroCreaciones(st.filtro)) {
      if (!crAncho) {
        const actual = izq.offsetWidth || 0;
        const lim = limitesIzq();
        const deseado = Math.min(520, lim.max);
        crAncho = { antes: izq.style.width, puesto: null };
        if (actual > 0 && actual < 500 && deseado > actual) {
          izq.style.width = deseado + "px";
          crAncho.puesto = izq.style.width;
        }
      }
    } else if (crAncho) {
      if (crAncho.puesto && izq.style.width === crAncho.puesto) izq.style.width = crAncho.antes;
      crAncho = null;
    }
  }

  /* Miniaturas perezosas: no se pide nada hasta que la celda entra en pantalla. */
  const miniaturasCache = new Map();
  const miniaturasPendientes = new Map();
  let observadorMini = null;
  let videosMini = 0;
  const colaVideosMini = [];
  function urlMiniSegura(v) {
    if (typeof v !== "string") return "";
    if (/^\/(?!\/)[^\\\s]*$/.test(v)) return v;
    try { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password ? u.href : ""; } catch (_) { return ""; }
  }
  function cargarImagenMini(url) {
    return new Promise((resolve) => {
      const u = urlMiniSegura(url);
      if (!u) { resolve(""); return; }
      const im = doc.createElement("img");
      let hecho = false;
      const fin = (ok) => { if (hecho) return; hecho = true; clearTimeout(t); im.onload = null; im.onerror = null; resolve(ok ? u : ""); };
      const t = setTimeout(() => fin(false), 8000);
      im.referrerPolicy = "no-referrer";
      im.onload = () => fin(im.naturalWidth > 0 && !(u.startsWith("https://i.ytimg.com/") && im.naturalWidth === 120 && im.naturalHeight === 90));
      im.onerror = () => fin(false);
      im.src = u;
    });
  }
  function fotogramaMini(url) {
    return new Promise((resolve) => {
      const u = urlMiniSegura(url);
      if (!u) { resolve(""); return; }
      const v = doc.createElement("video");
      let hecho = false;
      const fin = (res) => {
        if (hecho) return;
        hecho = true;
        clearTimeout(t);
        v.onerror = v.onloadedmetadata = v.onseeked = null;
        try { v.removeAttribute("src"); v.load(); } catch (_) {}
        resolve(res || "");
      };
      const t = setTimeout(() => fin(""), 10000);
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous";
      v.onerror = () => fin("");
      v.onloadedmetadata = () => {
        try { v.currentTime = Number.isFinite(v.duration) && v.duration > 0 ? Math.min(1, v.duration / 3) : 0.1; }
        catch (_) { fin(""); }
      };
      v.onseeked = () => {
        try {
          if (!v.videoWidth || !v.videoHeight) { fin(""); return; }
          const c = doc.createElement("canvas");
          c.width = 72; c.height = 108;
          const ctx = c.getContext("2d");
          const escalaImagen = Math.max(c.width / v.videoWidth, c.height / v.videoHeight);
          const sw = c.width / escalaImagen, sh = c.height / escalaImagen;
          ctx.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height);
          fin(c.toDataURL("image/jpeg", 0.8));
        } catch (_) { fin(""); }
      };
      v.src = u;
    });
  }
  function encolarVideoMini(url) {
    return new Promise((resolve) => {
      const ejecutar = async () => {
        videosMini++;
        let res = "";
        try { res = await fotogramaMini(url); } catch (_) {}
        videosMini--;
        resolve(res);
        const siguiente = colaVideosMini.shift();
        if (siguiente) siguiente();
      };
      if (videosMini < 2) ejecutar(); else colaVideosMini.push(ejecutar);
    });
  }
  async function resolverMini(m) {
    const vistos = new Set();
    const probar = async (u) => {
      if (!u || vistos.has(u)) return "";
      vistos.add(u);
      return cargarImagenMini(u);
    };
    for (const u of (Array.isArray(m.imagenes) ? m.imagenes : [])) {
      const ok = await probar(u);
      if (ok) return ok;
    }
    const video = urlMiniSegura(m.video);
    if (m.stockId && /^[A-Za-z0-9_-]{4,60}$/.test(String(m.stockId))) {
      try {
        const r = await fetchImpl("https://stock.admira.store/stock/" + encodeURIComponent(m.stockId) + "/meta.json", { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(6000) });
        if (r.ok) {
          const meta = await r.json();
          for (const k of ["thumbnail", "poster", "thumb", "miniatura", "fotograma"]) {
            const ok = await probar(urlMiniSegura(meta && meta[k]));
            if (ok) return ok;
          }
        }
      } catch (_) {}
    }
    return video ? encolarVideoMini(video) : "";
  }
  function activarMini(im, celda) {
    const datos = im.getAttribute("data-cal-cr-mini");
    let tarea = miniaturasPendientes.get(datos);
    if (!tarea) {
      tarea = (async () => {
        if (miniaturasCache.has(datos)) return miniaturasCache.get(datos);
        let res = "";
        try { res = await resolverMini(JSON.parse(datos)); } catch (_) {}
        if (miniaturasCache.size >= 500) miniaturasCache.delete(miniaturasCache.keys().next().value);
        miniaturasCache.set(datos, res);
        return res;
      })().finally(() => { miniaturasPendientes.delete(datos); });
      miniaturasPendientes.set(datos, tarea);
    }
    tarea.then((res) => {
      if (!res) { im.remove(); return; }
      im.addEventListener("error", () => { miniaturasCache.delete(datos); im.remove(); }, { once: true });
      im.setAttribute("src", res);
      im.classList.add("cargada");
    }).catch(() => im.remove());
  }
  function prepararMiniaturas(l) {
    if (observadorMini) { observadorMini.disconnect(); observadorMini = null; }
    const lista = typeof l.querySelectorAll === "function" ? [...l.querySelectorAll("img[data-cal-cr-mini]")] : [];
    if (!lista.length) return;
    const Observador = (doc.defaultView && doc.defaultView.IntersectionObserver) || globalThis.IntersectionObserver;
    const celdas = new Map();
    if (typeof Observador === "function") {
      observadorMini = new Observador((entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const im = celdas.get(e.target);
          if (observadorMini) observadorMini.unobserve(e.target);
          celdas.delete(e.target);
          if (im) activarMini(im, e.target);
        }
      }, { rootMargin: "100px" });
    }
    for (const im of lista) {
      const datos = im.getAttribute("data-cal-cr-mini");
      const celda = im.closest("td");
      if (!celda) continue;
      if (miniaturasCache.has(datos)) activarMini(im, celda);
      else if (observadorMini) { celdas.set(celda, im); observadorMini.observe(celda); }
      else activarMini(im, celda);
    }
  }

  function pintarCreaciones(l) {
    cargarCreaciones(false);
    const modo = st.filtro;
    const orden = (st.crOrden && st.crOrden[modo]) || null;
    const html = creacionesHtml(modo, datosCreaciones(), orden, ahora(), st.sel, !!st.crTodas);
    const clave = crClave(modo, st.sel) + (st.crTodas ? ":todas" : ":" + st.sel);
    if (arrastreColumnas && arrastreColumnas.t.isConnected && l.contains(arrastreColumnas.t)) {
      l._crHtml = null; // Se vuelve a pintar al terminar de reajustar.
      return;
    }
    if (l.getAttribute("data-cal-cr-clave") !== clave || l._crHtml !== html || !l.querySelector(".cal-cr, .cal-mis-v")) {
      const mismo = l.getAttribute("data-cal-cr-clave") === clave;
      const activo = doc.activeElement;
      const foco = mismo && activo && l.contains(activo) ? activo : null;
      const attr = foco ? ["data-cal-cr-orden", "data-cal-cr-demo", "data-idea-pieza"].find((a) => foco.hasAttribute(a)) : null;
      const val = attr ? foco.getAttribute(attr) : null;
      const top = mismo ? l.scrollTop : 0;
      l.innerHTML = html;
      l._crHtml = html;
      prepararMasTablas();
      try { prepararMiniaturas(l); } catch (_) {}
      l.setAttribute("data-cal-cr-clave", clave);
      l.scrollTop = top;
      if (attr) { const n = [...l.querySelectorAll("[" + attr + "]")].find((e) => e.getAttribute(attr) === val); if (n) n.focus({ preventScroll: true }); }
    }
  }

  function abrirCreacionDemo(id) {
    const j = datosCreaciones();
    const d = j && j.ok && (j.demos || []).find((x) => String(x.id) === String(id));
    if (!d) return;
    try {
      if (typeof env.abrirDemo === "function" && env.abrirDemo(d.id)) return;
    } catch (e) { estado(tx("No se pudo abrir la demo: ", "Could not open the demo: ") + (e && e.message || e)); return; }
    if (d.url) {
      const pieza = d.ideas && d.ideas[0] ? d.ideas[0].pieza : "";
      abrirDemoIdea(d.url, pieza);
      const win = doc.getElementById("ideaDemoWin");
      if (win && !pieza) win.querySelector("[data-idea-demo-tit]").textContent = "Demo · " + d.titulo;
    }
  }

  /* ---------- Misiones del día ---------- */
  function pintarMisiones() {
    const l = w && w.querySelector(".cal-mis-l"); if (!l) return;
    ajustarAnchoCreaciones();
    const c = w.querySelector(".cal-mis-t");
    if (st.vista !== "dia") {
      const ms = (st.resumen && st.resumen.misiones) || [];
      if (c) c.textContent = "Misiones " + (st.vista === "semana" ? "de la semana" : st.vista === "mes" ? "del mes" : "del trimestre") + (ms.length ? " · " + ms.length : "");
      l.innerHTML = !st.resumen ? '<p class="cal-mis-v">…</p>' : !ms.length ? '<p class="cal-mis-v">Sin misiones registradas en este periodo</p>' :
        ms.map((m, i) => '<button type="button" class="cal-mi' + (st.mision === i ? " sel" : "") + '" data-cal-mision-per="' + i + '" title="Ver en el resumen de la derecha">' +
          '<span class="q" style="display:inline;margin-right:3px">' + esc(dmCorto(m.fecha)) + "</span>" + (m.numero ? "<b>" + esc(m.numero) + "</b>" : "") + esc(m.titulo) +
          (m.quien ? '<span class="q">' + esc(m.quien) + "</span>" : "") + "</button>").join("");
      return;
    }
    const hayDiario = st.sel && st.diario && st.diario.ok && st.diario.fecha === st.sel;
    const msParte = st.parte ? misionesDelParte(st.parte) : [];
    // Hay diario: la visión general por horas va a la izquierda (pt1593u). Sin diario, las misiones del parte como antes.
    // Ideas y Demos no dependen de que ese día tenga diario guardado.
    st.izq = hayDiario || (st.sel && esFiltroCreaciones(st.filtro)) ? "diario" : "parte";
    const guardadoIzq = l.scrollTop;
    if (st.izq === "diario" && esFiltroCreaciones(st.filtro)) {
      pintarCreaciones(l);
    } else {
      if (l.hasAttribute("data-cal-cr-clave")) { l.removeAttribute("data-cal-cr-clave"); l._crHtml = null; }
    }
    if (st.izq === "diario" && esFiltroCreaciones(st.filtro)) {
      // La columna muestra las ideas o las demos con su hora de creación.
    } else if (st.izq === "diario") {
      l.innerHTML = diarioIzqHtml(diarioVista(), st.horaSel, st.proySel, consumoDe(st.sel)) + (msParte.length ? '<div class="cal-mis-t" style="margin-top:2px">Misiones del día</div>' + misionesHtml(st.parte, st.mision) : "");
    } else l.innerHTML = misionesHtml(st.sel ? st.parte : null, st.mision);
    l.scrollTop = guardadoIzq;
    if (st.izq === "diario" && esFiltroCreaciones(st.filtro) && l._crClavePintada !== l.getAttribute("data-cal-cr-clave")) {
      l.scrollTop = 0;
      l._crClavePintada = l.getAttribute("data-cal-cr-clave");
    } else if (!(st.izq === "diario" && esFiltroCreaciones(st.filtro))) l._crClavePintada = null;
    let cajaIdeas = w.querySelector("[data-cal-ideas-caja]");
    if (!cajaIdeas) { cajaIdeas = document.createElement("div"); cajaIdeas.setAttribute("data-cal-ideas-caja", ""); l.parentNode.appendChild(cajaIdeas); }
    cajaIdeas.innerHTML = st.izq === "diario" && !esFiltroCreaciones(st.filtro) ? ideasDiaHtml(st.diario, st.ideasOrden, st.ideasPlegado, ahora()) : "";
    if (c) {
      const txt = st.izq === "diario" && esFiltroCreaciones(st.filtro)
        ? "Diario del día" + (st.sel ? " · " + (+st.sel.slice(8, 10)) : "")
        : (st.izq === "diario" ? "Diario del día" : "Misiones del día") + (st.sel ? " · " + (+st.sel.slice(8, 10)) : "") + (st.izq === "diario" ? consumoCabecera(consumoDe(st.sel)) : "");
      if (st.izq === "diario" && st.vista === "dia") {
        const focoTodas = doc.activeElement && c.contains(doc.activeElement) && doc.activeElement.hasAttribute("data-cal-cr-todas");
        const todas = esFiltroCreaciones(st.filtro) && !!st.crTodas;
        const titulo = esFiltroCreaciones(st.filtro)
          ? '<span class="cal-cr-titulo"><span>' + esc(txt) + '</span><button type="button" class="cal-cr-todas" data-cal-cr-todas aria-pressed="' + (todas ? "true" : "false") + '" title="' + esc(todas ? tx("Mostrando todos los días. Pulsa para volver al día seleccionado.", "Showing all days. Click to return to the selected day.") : tx("Mostrar todos los días", "Show all days")) + '">' + (todas ? "✓ " : "") + esc(tx("Todas", "All")) + "</button></span>"
          : '<span>' + esc(txt) + '</span>';
        c.innerHTML = titulo + '<select class="cal-filtro" data-cal-filtro title="Ver interacciones con Silicio (agentes), con Carbono (personas), Ideas o Demos" aria-label="Filtrar Diario del día">' +
          FILTROS.map(([v, t]) => '<option value="' + v + '"' + (st.filtro === v ? " selected" : "") + ">" + t + "</option>").join("") + "</select>";
        if (focoTodas) { const b = c.querySelector("[data-cal-cr-todas]"); if (b) b.focus({ preventScroll: true }); }
      } else c.textContent = txt;
    }
  }
  function diarioVista() { return filtrarDiario(st.diario, esFiltroCreaciones(st.filtro) ? "ambos" : st.filtro); }
  function consumoDe(f) { return st.consumo && st.consumo.dia === f ? st.consumo : null; }
  /* #8270: consumo del día (solo con sesión). No bloquea el diario: llega aparte y repinta la columna izquierda. */
  async function cargarConsumo(f) {
    const c = await getJson(URL_CONSUMO + "?dia=" + f).catch(() => null);
    if (st.sel !== f) return;
    st.consumo = c && c.ok ? c : null;
    if (st.vista === "dia") pintarMisiones();
  }
  function irAMisionPeriodo(i) {
    const ms = (st.resumen && st.resumen.misiones) || [];
    const m = ms[i]; if (!m) return;
    st.mision = i; pintarMisiones();
    const det = w.querySelector(".cal-det");
    det.querySelectorAll(".cal-resaltado").forEach((n) => n.classList.remove("cal-resaltado"));
    const filas = [...det.querySelectorAll("table[data-cal-tabla=resumen-misiones] tr")];
    const n = filas.find((tr) => tr.children.length === 4 && tr.children[0].textContent === dmCorto(m.fecha) && tr.children[1].textContent === (m.numero || "") && tr.children[2].textContent.startsWith(m.titulo || ""));
    if (!n) { estado((m.numero || m.titulo) + " no aparece en el resumen de la derecha."); return; }
    n.classList.add("cal-resaltado");
    det.scrollTop = Math.max(0, (n.getBoundingClientRect().top - det.getBoundingClientRect().top) / escala() + det.scrollTop - 8);
  }
  function consultaPeriodo() {
    const p = st.periodo || {};
    if (st.vista === "semana") return "tipo=semana&dia=" + encodeURIComponent(p.dia || st.sel || hoyMadrid(ahora()));
    if (st.vista === "mes") return "tipo=mes&mes=" + encodeURIComponent(st.mes);
    return "tipo=trimestre&anio=" + st.anio + "&q=" + st.q;
  }
  async function verResumen() {
    if (!w || st.vista === "dia") return;
    const consulta = consultaPeriodo();
    st.resumen = null; st.mision = -1;
    pintarMes(); pintarMisiones();
    const d = w.querySelector(".cal-det");
    d.innerHTML = '<p class="cal-vacio">Preparando el resumen…</p>';
    const j = await getJson(URL_API + "/resumen?" + consulta).catch(() => ({ ok: false, error: "sin conexión" }));
    if (st.vista === "dia" || consultaPeriodo() !== consulta) return;
    st.resumen = j && j.ok ? j : null;
    if (st.resumen && st.vista === "semana") st.selSemana = st.resumen.clave;
    d.innerHTML = resumenHtml(j);
    d.scrollTop = 0;
    prepararTablas(); pintarMes(); pintarMisiones();
    estado(st.resumen ? st.resumen.titulo + ": " + st.resumen.diasConParte + " de " + st.resumen.diasPeriodo + " días con parte." : "No se pudo abrir el resumen: " + ((j && j.error) || "error"));
  }
  async function cambiarVista(v) {
    if (!["dia", "semana", "mes", "trimestre"].includes(v)) return;
    st.vista = v; st.mision = -1;
    w.querySelectorAll(".cal-vista").forEach((b) => { const a = b.getAttribute("data-cal-vista") === v; b.classList.toggle("activa", a); b.setAttribute("aria-selected", a ? "true" : "false"); });
    if (v !== "dia") pararVivo();
    if (v === "dia") { pintarMes(); pintarParte(); programarVivo(); estado(st.parte ? "Parte del " + fechaCorta(st.sel) + "." : "Elige un día marcado para ver su parte."); return; }
    const base = st.sel || hoyMadrid(ahora());
    if (v === "semana") st.periodo = { dia: base };
    if (v === "trimestre") { st.anio = +st.mes.slice(0, 4); st.q = Math.floor((+st.mes.slice(5, 7) - 1) / 3) + 1; }
    await verResumen();
  }
  function tituloBarra() {
    const t = w && w.querySelector(".cal-bar .cal-mes"); if (!t) return;
    let txt = tituloMes(st.mes), corto = txt;
    if (st.vista === "dia" && st.sel) { txt = fechaLarga(st.sel); corto = (+st.sel.slice(8, 10)) + " " + txt.split(" ").slice(-4).join(" "); }
    else if (st.vista === "semana" && st.resumen) { txt = st.resumen.titulo; corto = "Semana " + st.resumen.semana; }
    else if (st.vista === "trimestre") { txt = st.resumen && st.resumen.titulo ? st.resumen.titulo : "Trimestre Q" + st.q + " de " + st.anio; corto = "Q" + st.q + " " + st.anio; }
    t.dataset.largo = txt; t.dataset.corto = corto;
    t.textContent = txt; t.title = txt;
    if (t.scrollWidth > t.clientWidth + 1 && corto !== txt) t.textContent = corto;
  }
  function ajustarTitulo() {
    const t = w && w.querySelector(".cal-bar .cal-mes"); if (!t || !t.dataset.largo) return;
    t.textContent = t.dataset.largo;
    if (t.scrollWidth > t.clientWidth + 1 && t.dataset.corto && t.dataset.corto !== t.dataset.largo) t.textContent = t.dataset.corto;
  }
  async function moverPeriodo(paso) {
    if (st.vista === "dia") {
      st.crTodas = false;
      const base = st.sel || hoyMadrid(ahora());
      const f = sumarDias(base, paso);
      if (f.slice(0, 7) !== st.mes) await cargarMes(f.slice(0, 7));
      return verDia(f);
    }
    if (st.vista === "semana") { const p = st.periodo || { dia: st.sel || hoyMadrid(ahora()) }; st.periodo = { dia: sumarDias(p.dia, 7 * paso) }; st.mes = st.periodo.dia.slice(0, 7) === st.mes ? st.mes : st.periodo.dia.slice(0, 7); await cargarMes(st.mes); return verResumen(); }
    if (st.vista === "mes") { await cargarMes(mesVecino(st.mes, paso)); return verResumen(); }
    st.q += paso; if (st.q < 1) { st.q = 4; st.anio--; } if (st.q > 4) { st.q = 1; st.anio++; }
    return verResumen();
  }

  function elegirHora(hh, { reiniciarScroll = true } = {}) {
    const d = diarioVista(); if (!d || !d.ok) return;
    if (hh !== "todo" && !horasConActividad(d).includes(hh)) { estado("A las " + hh + ":00 no consta nada."); return; }
    st.horaSel = hh; st.proySel = null;
    if (st.parte) st.pest = "diario";
    const det = w.querySelector(".cal-det");
    const antes = det.scrollTop;
    pintarParte();
    det.scrollTop = reiniciarScroll ? 0 : antes;
    estado(hh === "todo" ? "Diario · todo el día: " + d.entradas.length + " entradas." : "Diario · " + rango(hh) + ": " + entradasDe(d, hh).length + " entradas.");
  }
  function elegirProyecto(nombre) {
    const d = diarioVista(); if (!d || !d.ok || !nombre) return;
    st.proySel = nombre;
    if (st.parte) st.pest = "diario";
    pintarParte();
    w.querySelector(".cal-det").scrollTop = 0;
    const n = (d.entradas || []).filter((e) => (e.proyectos && e.proyectos.length ? e.proyectos : ["Otros"]).includes(nombre)).length;
    estado("Proyecto " + nombre + ": " + n + (n === 1 ? " entrada" : " entradas") + " de todo el día.");
  }
  function moverHora(paso) {
    const d = diarioVista(); if (!d || !d.ok) return;
    const hs = horasConActividad(d); const pos = hs.indexOf(horaEfectiva(d, st.horaSel));
    const n = hs[pos + paso]; if (n) elegirHora(n);
  }
  function irAEntrada(i) {
    const es = (st.diario && st.diario.entradas) || []; const e = es[i]; if (!e) return;
    if (st.parte && st.pest !== "diario") { st.pest = "diario"; pintarParte(); }
    st.mision = i; pintarMisiones();
    const det = w.querySelector(".cal-det");
    det.querySelectorAll(".cal-resaltado").forEach((n) => n.classList.remove("cal-resaltado"));
    const fila = det.querySelector('[data-cal-ent="' + i + '"]');
    if (!fila) { estado(e.hora + " · " + e.titulo); return; }
    fila.classList.add("cal-resaltado");
    det.scrollTop = Math.max(0, (fila.getBoundingClientRect().top - det.getBoundingClientRect().top) / escala() + det.scrollTop - 8);
    estado(e.hora + " · " + e.titulo + (e.quien ? " · " + e.quien : ""));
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
    if (!(st.diario && st.diario.ok && st.diario.fecha === st.sel)) st.mision = -1;
    if (!st.sel) { d.innerHTML = '<p class="cal-vacio">Elige un día marcado para ver su parte.</p>'; pintarMisiones(); return; }
    const guardado = d.scrollTop;
    const conDiario = st.diario && st.diario.ok && st.diario.fecha === st.sel;
    if (st.parte) {
      const nd = conDiario ? (diarioVista().entradas || []).length : 0;
      const pest = conDiario ? '<div class="cal-pest" role="tablist"><button type="button" class="' + (st.pest === "parte" ? "activa" : "") + '" role="tab" data-cal-pest="parte">Parte del día</button><button type="button" class="' + (st.pest === "diario" ? "activa" : "") + '" role="tab" data-cal-pest="diario">Diario por horas · ' + nd + "</button></div>" : "";
      d.innerHTML = pest + (conDiario && st.pest === "diario" ? diarioHtml(diarioVista(), { sinParte: false, hora: st.horaSel, proyecto: st.proySel }) : parteHtml(st.parte, { confirmar: st.confirmar, ultimoMsg: st.msg }));
    } else if (st.diario && st.diario.fecha === st.sel) {
      d.innerHTML = diarioHtml(diarioVista(), { sinParte: true, hora: st.horaSel, proyecto: st.proySel });
    } else d.innerHTML = parteHtml(null);
    prepararTablas();
    if (guardado) d.scrollTop = guardado;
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
    if (!j || !j.ok) { st.dias = []; st.actividad = {}; pintarMes(); estado("No se pudo cargar: " + ((j && j.error) || "error")); return j; }
    st.dias = j.dias || []; st.ultimo = j.ultimo || null; st.actividad = j.actividad || {};
    pintarMes();
    estado(st.dias.length ? st.dias.length + (st.dias.length === 1 ? " día con parte" : " días con parte") + " en " + tituloMes(st.mes) + ". Elige uno." : "No hay partes guardados en " + tituloMes(st.mes) + "." + (st.ultimo ? " El último es del " + fechaCorta(st.ultimo) + "." : ""));
    return j;
  }
  async function verDia(fecha) {
    const f = fechaValida(fecha); if (!f) return;
    if (st.sel && st.sel !== f) st.crTodas = false;
    st.sel = f; st.confirmar = ""; st.msg = "";
    if (f.slice(0, 7) !== st.mes) await cargarMes(f.slice(0, 7)); else pintarMes();
    w.querySelector(".cal-det").innerHTML = '<p class="cal-vacio">Abriendo el ' + esc(fechaCorta(f)) + "…</p>";
    st.diario = null; st.pest = "parte"; st.horaSel = null; st.proySel = null; st.mision = -1; st.consumo = null;
    cargarConsumo(f);
    if (esFiltroCreaciones(st.filtro)) cargarCreaciones(true);
    const [j, dj] = await Promise.all([
      getJson(URL_API + "?dia=" + f).catch(() => ({ ok: false, error: "sin conexión" })),
      getJson(URL_API + "/diario?dia=" + f).catch(() => ({ ok: false, error: "sin conexión" })),
    ]);
    if (st.sel !== f) return;
    st.diario = dj && dj.ok ? dj : null;
    if (!j || !j.ok) { st.parte = null; pintarParte(); estado("No se pudo abrir el parte: " + ((j && j.error) || "error")); programarVivo(); return; }
    st.parte = j.parte || null;
    pintarParte();
    programarVivo();
    const nd = st.diario ? st.diario.entradas.length : 0;
    estado(st.parte ? "Parte del " + fechaCorta(f) + "." + (st.parte.eleccion ? " Elegiste la " + st.parte.eleccion.letra + "." : " Ninguna mejora elegida todavía.") + (nd ? " Pestaña «Diario por horas»: " + nd + " entradas." : "")
      : st.diario ? "Diario por horas del " + fechaCorta(f) + ": " + nd + (nd === 1 ? " entrada" : " entradas") + (nd ? ", de " + st.diario.primera + " a " + st.diario.ultima : "") + (st.diario.hoy ? " · en vivo" : "") + ". No hay parte guardado ese día."
      : "No hay parte guardado el " + fechaCorta(f) + "." + (dj && dj.error ? " El diario no se pudo abrir: " + dj.error + "." : ""));
  }
  /* Hoy se refresca solo cada 3 minutos mientras la ventana está abierta (pt1592u). */
  function pararVivo() { if (reloj != null) { try { (env.clearInterval || clearInterval)(reloj); } catch (_) {} reloj = null; } }
  function programarVivo() {
    pararVivo();
    if (!w || st.vista !== "dia" || !st.diario || !st.diario.hoy || st.diario.fecha !== hoyMadrid(ahora())) return;
    reloj = (env.setInterval || setInterval)(() => { refrescarDiario(); }, env.msVivo || 180000);
  }
  async function refrescarDiario() {
    if (!w || w.style.display === "none" || st.vista !== "dia" || !st.sel || st.sel !== hoyMadrid(ahora())) return;
    const f = st.sel;
    const dj = await getJson(URL_API + "/diario?dia=" + f).catch(() => null);
    cargarConsumo(f);
    if (esFiltroCreaciones(st.filtro)) cargarCreaciones(true);
    if (!dj || !dj.ok || st.sel !== f || st.vista !== "dia") return;
    st.diario = dj;
    const mas = (st.dias || []).some((d) => d.fecha === f);
    if (!mas) st.actividad = { ...st.actividad, [f]: dj.entradas.length };
    if (!st.parte || st.pest === "diario") pintarParte(); else pintarMisiones();
    estado("Diario de hoy actualizado a las " + dj.generadoHora + ": " + dj.entradas.length + " entradas.");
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
    const vb = e.target.closest("[data-cal-vista]");
    if (vb) { cambiarVista(vb.getAttribute("data-cal-vista")); return; }
    const qb = e.target.closest("[data-cal-q]");
    if (qb) { st.q = +qb.getAttribute("data-cal-q"); verResumen(); return; }
    const sw = e.target.closest("[data-cal-semana]");
    if (sw) { st.periodo = { dia: sw.getAttribute("data-cal-semana") }; verResumen(); return; }
    const mp = e.target.closest("[data-cal-mision-per]");
    if (mp) { irAMisionPeriodo(+mp.getAttribute("data-cal-mision-per")); return; }
    const pe = e.target.closest("[data-cal-pest]");
    if (pe) { st.pest = pe.getAttribute("data-cal-pest") === "diario" ? "diario" : "parte"; pintarParte(); return; }
    const pc = e.target.closest("[data-cal-proy]");
    if (pc) { e.preventDefault(); e.stopPropagation(); elegirProyecto(pc.getAttribute("data-cal-proy")); return; }
    const volv = e.target.closest("[data-cal-volver]");
    if (volv) { st.proySel = null; if (st.horaSel) elegirHora(st.horaSel); else { pintarParte(); w.querySelector(".cal-det").scrollTop = 0; } return; }
    const td0 = e.target.closest("[data-cal-todo]");
    if (td0) { st.proySel = null; elegirHora("todo"); return; }
    const hn = e.target.closest("[data-cal-hora-nav]");
    if (hn) { if (!hn.disabled) moverHora(+hn.getAttribute("data-cal-hora-nav")); return; }
    const hb = e.target.closest("[data-cal-hora]");
    if (hb) { st.proySel = null; elegirHora(hb.getAttribute("data-cal-hora")); return; }
    const mi = e.target.closest("[data-cal-mision]");
    if (mi) { irAMision(+mi.getAttribute("data-cal-mision")); return; }
    const bt = e.target.closest("[data-cal-cr-todas]");
    if (bt) {
      if (!esFiltroCreaciones(st.filtro)) return;
      st.crTodas = !st.crTodas;
      cargarCreaciones(false);
      pintarMisiones();
      return;
    }
    const td = e.target.closest("td[data-dia]");
    if (td) {
      const f = td.getAttribute("data-dia");
      if (st.vista === "semana") { st.periodo = { dia: f }; if (f.slice(0, 7) !== st.mes) cargarMes(f.slice(0, 7)).then(() => verResumen()); else verResumen(); return; }
      if (st.vista === "mes") { estado("Estás en la vista Mes: pulsa el título del mes para su resumen, o cambia a Día."); return; }
      st.crTodas = false; verDia(f); pintarMisiones(); return;
    }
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
    if (act === "prev") return void moverPeriodo(-1);
    if (act === "next") return void moverPeriodo(1);
    if (act === "mes-resumen") return void verResumen();
    if (act === "anio-prev") { st.anio--; return void verResumen(); }
    if (act === "anio-next") { st.anio++; return void verResumen(); }
    if (act === "hoy") {
      st.crTodas = false;
      const hoy = hoyMadrid(ahora());
      // pt1595u: «Hoy» siempre lleva a la vista Día de hoy, vengas de Semana, Mes o Trimestre y de otro mes o año.
      st.vista = "dia"; st.periodo = { dia: hoy }; st.selSemana = "";
      w.querySelectorAll(".cal-vista").forEach((b) => { const a = b.getAttribute("data-cal-vista") === "dia"; b.classList.toggle("activa", a); b.setAttribute("aria-selected", a ? "true" : "false"); });
      return void cargarMes(hoy.slice(0, 7)).then(() => verDia(hoy));
    }
    if (act === "si") return void enviar("elegir", st.confirmar);
    if (act === "no") { st.confirmar = ""; pintarMejoras(); estado("No se ha elegido nada."); return; }
    if (act === "deshacer") return void enviar("deshacer");
  }
  function onKey(e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("td[data-dia][role=button]")) { e.preventDefault(); st.crTodas = false; verDia(e.target.getAttribute("data-dia")); pintarMisiones(); }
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
      '<div class="cal-bar"><button class="btn cal-flecha" data-cal="prev" title="Anterior">◀</button>' +
      '<span class="cal-modos" role="tablist">' + [["dia", "Día"], ["semana", "Semana"], ["mes", "Mes"], ["trimestre", "Trimestre"]].map(([v, t]) => '<button type="button" class="cal-vista' + (v === "dia" ? " activa" : "") + '" role="tab" data-cal-vista="' + v + '" aria-selected="' + (v === "dia" ? "true" : "false") + '">' + t + "</button>").join("") + '</span>' +
      '<span class="cal-mes"></span><button class="btn cal-hoy" data-cal="hoy" title="Ir a hoy">Hoy</button><button class="btn cal-flecha" data-cal="next" title="Siguiente">▶</button></div>' +
      '<div class="cal-main"><div class="cal-izq"><div class="cal-grid"></div><div class="cal-ley"><span title="Día con parte guardado"><i></i>con parte</span><span title="Día con diario, sin parte"><i class="d"></i>con diario</span><span title="Mejora que elegiste"><b>b</b>elegiste</span><span title="Hoy"><span class="hoy" style="border:1px solid #c00000;padding:0 2px">13</span> hoy</span></div><div class="cal-mis"><div class="cal-mis-t">Misiones del día</div><div class="cal-mis-l"></div></div></div><div class="cal-sep" role="separator" aria-orientation="vertical" tabindex="0" title="Arrastra para hacer más estrecha o más ancha la columna; doble clic para el ancho normal"></div><div class="cal-det"></div></div>' +
      '<div class="cal-st">Calendario: elige un día marcado para ver su parte.</div>';
    env.desk().appendChild(w);
    w.querySelectorAll("[data-ico]").forEach((el) => { if (!el.firstChild) el.innerHTML = (env.icons && env.icons[el.getAttribute("data-ico")]) || ICONO; });
    try { env.makeDraggable(w.querySelector(".tb"), w); } catch (_) {}
    try { env.attachResize && env.attachResize(w); } catch (_) {}
    w.addEventListener("pointerdown", () => { try { env.focusWin(w); } catch (_) {} });
    w.addEventListener("click", onClick);
    // Doble clic sobre una entrada «Idea» (Carlos, 30-dic-2026 11:59): ¿implementamos la idea?
    w.addEventListener("dblclick", (e) => {
      const tr = e.target.closest && e.target.closest("[data-idea-pieza]");
      if (!tr || (e.target.closest && e.target.closest("a"))) return;
      e.preventDefault();
      const abrir = () => window.IdeaImplementar && window.IdeaImplementar.preguntar({ pieza: Number(tr.dataset.ideaPieza), titulo: tr.dataset.ideaTitulo || "", consejero: tr.dataset.ideaQuien || "" });
      if (window.IdeaImplementar) abrir();
      else { const sc = document.createElement("script"); sc.src = "/assets/idea-implementar.js"; sc.onload = abrir; document.head.appendChild(sc); }
    });
    const cargarIdeaImplementar = (fn) => {
      if (window.IdeaImplementar) return fn();
      const sc = document.createElement("script"); sc.src = "/assets/idea-implementar.js"; sc.onload = fn; document.head.appendChild(sc);
    };
    let clicIdea = null;
    // Clic en Estado «en desarrollo»: seguimiento en vivo. El doble clic conserva «¿Implementamos?».
    let clicPanelDesarrollo = null;
    w.addEventListener("click", (e) => {
      const celda = e.target.closest && e.target.closest("[data-idea-desarrollo]");
      if (!celda) return;
      const fila = celda.closest("[data-idea-pieza]");
      if (!fila || fila.classList.contains("descartada")) return;
      if (clicPanelDesarrollo) clearTimeout(clicPanelDesarrollo);
      if (clicIdea) { clearTimeout(clicIdea); clicIdea = null; }
      const pieza = Number(celda.getAttribute("data-idea-desarrollo"));
      if (!pieza) return;
      clicPanelDesarrollo = setTimeout(() => {
        clicPanelDesarrollo = null;
        abrirPanelDesarrollo({ pieza, titulo: fila.getAttribute("data-idea-titulo") || "", origen: celda });
      }, 280);
    });
    w.addEventListener("keydown", (e) => {
      const celda = e.target;
      if (!celda || !celda.matches || !celda.matches("[data-idea-desarrollo]")) return;
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault(); e.stopPropagation();
      const fila = celda.closest("[data-idea-pieza]");
      if (fila && !fila.classList.contains("descartada")) abrirPanelDesarrollo({ pieza: Number(celda.getAttribute("data-idea-desarrollo")), titulo: fila.getAttribute("data-idea-titulo") || "", origen: celda });
    }, true);

    // Clic simple sobre una idea (Carlos, 30-dic-2026 12:28): explicación del consejero. Doble clic sigue siendo «¿Implementamos?».
    w.addEventListener("click", (e) => {
      if (e.target.closest && e.target.closest("button, a, input, select, summary, [data-idea-desarrollo]")) return;
      const fila = e.target.closest && e.target.closest("[data-idea-pieza]");
      if (!fila || fila.classList.contains("descartada")) return;
      const pieza = Number(fila.getAttribute("data-idea-pieza"));
      if (!pieza) return;
      if (clicIdea) clearTimeout(clicIdea);
      clicIdea = setTimeout(() => {
        clicIdea = null;
        const abrir = () => window.IdeaImplementar && window.IdeaImplementar.explicacion(pieza);
        if (window.IdeaImplementar) abrir();
        else { const sc = document.createElement("script"); sc.src = "/assets/idea-implementar.js"; sc.onload = abrir; document.head.appendChild(sc); }
      }, 280);
    });
    w.addEventListener("dblclick", () => {
      if (clicIdea) { clearTimeout(clicIdea); clicIdea = null; }
      if (clicPanelDesarrollo) { clearTimeout(clicPanelDesarrollo); clicPanelDesarrollo = null; }
    }, true);
    window.addEventListener("idea-explicacion-cerrada", () => { try { if (st.sel) verDia(st.sel); } catch (_) {} });
    window.addEventListener("message", (e) => { if (e.origin === location.origin && e.data && (e.data.tipo === "idea-descartada-cambio" || e.data.tipo === "idea-editada-cambio")) { try { if (st.sel) verDia(st.sel); } catch (_) {} if (e.data.tipo === "idea-editada-cambio" && esFiltroCreaciones(st.filtro)) cargarCreaciones(true); } });
    w.addEventListener("click", (e) => {
      const th = e.target.closest && e.target.closest("[data-cal-ideas-orden]");
      if (th) {
        const col = th.getAttribute("data-cal-ideas-orden");
        const o = st.ideasOrden || { col: "pieza", dir: 1 };
        st.ideasOrden = { col, dir: o.col === col ? -o.dir : 1 };
        pintarMisiones();
        return;
      }
      const ej = e.target.closest && e.target.closest("[data-cal-idea-ejecutar]");
      if (ej) {
        e.preventDefault();
        cargarIdeaImplementar(() => window.IdeaImplementar.preguntar(
          { pieza: Number(ej.getAttribute("data-cal-idea-ejecutar")), titulo: ej.getAttribute("data-idea-titulo") || "", consejero: ej.getAttribute("data-idea-quien") || "" },
          { alCerrar: () => { try { if (st.sel) verDia(st.sel); } catch (_) {} } }));
        return;
      }
      const vd = e.target.closest && e.target.closest("[data-cal-idea-demo]");
      if (vd) { e.preventDefault(); abrirDemoIdea(vd.getAttribute("data-cal-idea-demo"), vd.getAttribute("data-idea-pieza")); }
    });
    w.addEventListener("click", (e) => {
      const t = e.target;
      if (!t || !t.closest) return;
      const th = t.closest("[data-cal-cr-orden]");
      if (th) {
        const modo = st.filtro, col = th.getAttribute("data-cal-cr-orden");
        if (!st.crOrden) st.crOrden = {};
        const o = st.crOrden[modo] || { col: "creada", dir: modo === "demos" ? -1 : 1 };
        st.crOrden[modo] = { col, dir: o.col === col ? -o.dir : 1 };
        guardarLS("win95-calendario-orden-creaciones", JSON.stringify(st.crOrden));
        pintarMisiones();
        return;
      }
      if (t.closest("[data-cal-cr-reintentar]")) { cargarCreaciones(true); return; }
      const demo = t.closest("[data-cal-cr-demo]");
      if (demo && (e.detail || 0) < 2) abrirCreacionDemo(demo.getAttribute("data-cal-cr-demo"));
    });
    w.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const t = e.target;
      if (!t || !t.matches) return;
      if (t.matches("[data-cal-cr-orden], [data-cal-cr-demo]")) { e.preventDefault(); e.stopPropagation(); t.click(); return; }
      if (t.matches(".cal-cr-fila[data-idea-pieza]") && !t.classList.contains("descartada")) {
        e.preventDefault(); e.stopPropagation();
        const pieza = Number(t.getAttribute("data-idea-pieza"));
        cargarIdeaImplementar(() => window.IdeaImplementar.explicacion(pieza));
      }
    });

    w.addEventListener("toggle", (e) => {
      const d = e.target;
      if (d && d.matches && d.matches("details[data-cal-ideas-dia]")) st.ideasPlegado = !d.open;
    }, true);
    w.addEventListener("change", (e) => {
      const f = e.target.closest && e.target.closest("[data-cal-filtro]"); if (!f) return;
      st.filtro = FILTROS.some(([v]) => v === f.value) ? f.value : "ambos";
      if (!esFiltroCreaciones(st.filtro)) st.crTodas = false;
      guardarLS("win95-calendario-filtro", st.filtro);
      if (esFiltroCreaciones(st.filtro)) cargarCreaciones(true);
      pintarParte();
      if (esFiltroCreaciones(st.filtro)) estado("Diario: " + (st.filtro === "ideas" ? tx("Ideas del día, con su hora de creación.", "Ideas of the day, with creation time.") : tx("Demos de Win95, con su hora de creación.", "Win95 demos, with creation time.")));
      else estado("Diario: " + (st.filtro === "ambos" ? "Silicio y Carbono" : st.filtro === "silicio" ? "solo Silicio (agentes)" : "solo Carbono (personas)") + ".");
    });
    w.addEventListener("keydown", onKey);
    activarSeparador(); activarColumnas();
    // Si la ventana cambia de ancho, el título se acorta o se recorta sin romper la fila.
    try { if (typeof ResizeObserver === "function") new ResizeObserver(() => ajustarTitulo()).observe(w); } catch (_) {}
    return w;
  }
  async function abrir(opts = {}) {
    if (!w || w.style.display === "none") st.crTodas = false;
    if (!w) crearVentana();
    const fg = leerLS("win95-calendario-filtro"); st.filtro = FILTROS.some(([v]) => v === fg) ? fg : "ambos";
    try { const oc = JSON.parse(leerLS("win95-calendario-orden-creaciones") || "null"); if (oc && typeof oc === "object") st.crOrden = oc; } catch (_) {}
    w.style.display = "flex"; w.setAttribute("data-display", "flex");
    try { env.addTask("calw", "Calendario", "calendario", [w]); } catch (_) {}
    try { env.focusWin(w); } catch (_) {}
    crAncho = null;
    restaurarAnchoIzq();
    pintarMes(); pintarParte();
    const dia = fechaValida(opts.dia);
    const j = await cargarMes(dia ? dia.slice(0, 7) : st.mes);
    const objetivo = dia || st.sel || hoyMadrid(ahora());
    if (objetivo) await verDia(objetivo);
    return w;
  }
  function cerrar() { pararVivo(); if (w) w.style.display = "none"; try { env.removeTask("calw"); } catch (_) {} }
  return { abrir, cerrar, verDia, cargarMes, estado: st, elegir: (l) => enviar("elegir", l), deshacer: () => enviar("deshacer") };
}
