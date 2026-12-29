/** Estado por pantalla para repartir contenidos. El PC puede estar encendido con un monitor apagado. */
import { pantallaPlaneta, ID_NAVEGADOR_EL, canal } from "./win95-xpaceos-lib.mjs?v=20261229-columna-modo1";

export function claveMonitor(e) {
  const q = pantallaPlaneta(e);
  if (!q) return null;
  if (q.clase === "doble") return q.id.endsWith("-a") ? "a" : "b";
  return q.clase === "vertical" ? "v" : "principal";
}
function clavePrevio(e) {
  const q = pantallaPlaneta(e), k = claveMonitor(e);
  if (!q || k === "a") return null;
  const pc = q.pc.slice(-2);
  if (k === "v") return ["01", "05"].includes(pc) ? pc + "V" : null;
  return pc;
}
const no = (estado, motivo) => ({ activa: false, estado, motivo });
const si = (motivo) => ({ activa: true, estado: "activa", motivo });

export function disponibilidadPantallas(d, { planeta = null, energia = null, datos = null } = {}) {
  const out = {};
  for (const e of d?.elementos || []) {
    const q = pantallaPlaneta(e);
    if (d.xpace === "planeta" && q) {
      const pc = q.pc;
      const eq = planeta?.equipos?.[pc];
      const en = energia?.pcs?.find((x) => x.id === pc);
      if (eq?.estado === "fuera" || en?.energia === "apagado" || en?.apagadoVerificado) {
        out[e.id] = no("apagada", "El equipo " + pc.replace("admiranext", "AdmiraNeXT") + " está apagado o fuera de línea"); continue;
      }
      if (en?.monitorApagado === true && en?.monitorVerificado === true) {
        out[e.id] = no("apagada", "Monitor apagado (verificado)"); continue;
      }
      const tele = en?.monitores?.[claveMonitor(e)];
      if (tele && tele.estado !== "desconocido") {
        if (tele.estado === "activa") {
          // Un previo propio negro sigue indicando que esta pantalla no emite imagen.
          const c = clavePrevio(e);
          if (c && planeta?.negras?.[c] && tele.fuente !== "ddc") {
            out[e.id] = no("apagada", "Pantalla apagada / sin señal: su captura propia está en negro"); continue;
          }
          out[e.id] = si("Monitor activo según la telemetría por pantalla"); continue;
        }
        if (["apagada", "negra", "ausente"].includes(tele.estado)) {
          out[e.id] = no(tele.estado === "ausente" ? "sin-senal" : "apagada",
            "Pantalla apagada / sin señal: " + ({ apagada: "el monitor informa de que está apagado", negra: "su captura propia está en negro", ausente: "no aparece entre los monitores activos del PC" }[tele.estado]));
          continue;
        }
      }
      if (!planeta || !planeta.equiposCargados) { out[e.id] = no("sin-senal", "Comprobando la señal de esta pantalla…"); continue; }
      if (planeta.equiposError || !eq || eq.estado !== "en-linea") {
        if (!(eq?.estado === "en-linea")) { out[e.id] = no("sin-senal", "Sin latido confirmado de esta pantalla"); continue; }
      }
      const c = clavePrevio(e);
      if (!c) { out[e.id] = no("sin-senal", "Pantalla apagada / sin señal: no hay previo propio verificado de este monitor"); continue; }
      const s = planeta.previos?.[c];
      if (planeta.negras?.[c]) { out[e.id] = no("apagada", "Pantalla apagada / sin señal: su captura propia está en negro"); continue; }
      if (s?.vivo === true && s.imagen === true && !["imagen_vieja", "fuera_de_linea", "sin_dato", "sin_captura"].includes(s.estado)) {
        out[e.id] = si("Señal propia en vivo (" + c + ")"); continue;
      }
      if (s?.estado === "fuera_de_linea") { out[e.id] = no("apagada", "Pantalla fuera de línea"); continue; }
      out[e.id] = no("sin-senal", "Pantalla apagada / sin señal: sin previo propio en vivo");
      continue;
    }
    if (e.id === ID_NAVEGADOR_EL || !e.gemelo) { out[e.id] = si("Pantalla local o de diseño"); continue; }
    const s = datos?.[canal(e.gemelo)];
    if (s?.estado === "desconectado" || s?.falloTaza === 11303) out[e.id] = no("apagada", "Dispositivo desconectado");
    else if (s && !["emitiendo", "pausa", "conectado", "gemelo"].includes(s.estado)) out[e.id] = no("sin-senal", "Dispositivo sin señal verificada");
    else out[e.id] = si("Sin indicación de desconexión");
  }
  return out;
}

/** Analiza los píxeles de una captura propia. */
export function pixelesNegros(data) {
  if (!data || !data.length) return false;
  let negros = 0, total = 0;
  for (let i = 0; i + 2 < data.length; i += 4) {
    total++;
    if (data[i] < 16 && data[i + 1] < 16 && data[i + 2] < 16) negros++;
  }
  return total > 0 && negros / total >= 0.97;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const f = (n) => +Number(n).toFixed(3);

/** Un lienzo común en SVG. Cada pantalla muestra exactamente su recorte con viewBox. */
export function svgReparto(disp, reparto, id, imagen = "") {
  if (!reparto || reparto.modoContenido === "normal" || !reparto.objetivo.includes(id)) return "";
  const ext = reparto.modoContenido === "extendido";
  const c = ext ? reparto.envolvente : null;
  const g = ext ? reparto.regiones?.[id] : { u0: 0, v0: 0, u1: 1, v1: 1 };
  if (!g) return "";
  const W = ext && c?.w > 0 ? c.w : 1600, H = ext && c?.h > 0 ? c.h : 900;
  const orden = (disp?.elementos || []).filter((e) => reparto.objetivo.includes(e.id))
    .map((e, i) => ({ e, i })).sort((a, b) => (a.e.x - b.e.x) || (a.e.y - b.e.y) || a.i - b.i);
  const pos = orden.findIndex((x) => x.e.id === id) + 1;
  const x = g.u0 * W, y = g.v0 * H, w = Math.max(0.001, (g.u1 - g.u0) * W), h = Math.max(0.001, (g.v1 - g.v0) * H);
  let base = "";
  if (imagen) {
    base = '<image href="' + esc(imagen) + '" x="0" y="0" width="' + f(W) + '" height="' + f(H) + '" preserveAspectRatio="' + (ext ? "none" : "xMidYMid meet") + '"/>';
  } else {
    // Franjas continuas en coordenadas del lienzo común; sin identificadores SVG que choquen al clonar las mallas.
    const colores = ["#123c78","#174d91","#175fa3","#126f9e","#117f91","#168b78","#398b4e","#74873a","#a47b2c","#b6652b","#ae4c45","#974363"];
    for (let i = 0; i < colores.length; i++) base += '<rect x="' + f(i * W / colores.length) + '" y="0" width="' + f(W / colores.length + 0.2) + '" height="' + f(H) + '" fill="' + colores[i] + '"/>';
    for (let i = 1; i < 12; i++) base += '<line x1="' + f(i * W / 12) + '" y1="0" x2="' + f(i * W / 12) + '" y2="' + f(H) + '" stroke="#fff" stroke-opacity=".38" vector-effect="non-scaling-stroke"/>';
    for (let i = 1; i < 4; i++) base += '<line x1="0" y1="' + f(i * H / 4) + '" x2="' + f(W) + '" y2="' + f(i * H / 4) + '" stroke="#fff" stroke-opacity=".38" vector-effect="non-scaling-stroke"/>';
    base += '<path d="M0 ' + f(H * .8) + ' C ' + f(W * .3) + ' 0, ' + f(W * .65) + ' ' + f(H) + ', ' + f(W) + ' ' + f(H * .2) + '" fill="none" stroke="#ffff99" stroke-width="2" vector-effect="non-scaling-stroke"/>';
  }
  const etiqueta = ext ? pos + "/" + reparto.objetivo.length : "Clonado";
  return '<svg class="xo-reparto-svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + [x,y,w,h].map(f).join(" ") + '" preserveAspectRatio="none" aria-hidden="true">' + base + '</svg><b class="xo-reparto-num">' + etiqueta + '</b>';
}
