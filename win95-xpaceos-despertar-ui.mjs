/** Controles de Despertar Mix. La carga del panel solo lee estado; nunca despierta dispositivos. */
import { MIX_DISPOSITIVOS } from "./win95-xpaceos-mix.mjs";
import { API_DESPERTAR, COLORES_DESPERTAR, ESPERA_DESPERTAR, idiomaMix, textoMix, resumenMix } from "./win95-xpaceos-despertar-lib.mjs";
import * as R from "./win95-xpaceos-despertar-receptor.mjs";

let datos = {}, enviando = false, leyendo = false, cargado = false, timer = 0, error = "", flotaEnCurso = false;
let panel = null, firma = "", pendienteTimer = false;
const flotaIntentada = new Set();
const localIntentado = new Set();
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const activos = () => Object.values(datos).some(x => x.orden && !["listo", "fallo", "pendiente"].includes(x.estado));

async function pedir(body) {
  const r = await fetch(API_DESPERTAR, body ? {
    method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(25000)
  } : { credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(15000) });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.ok) { const e = new Error("Mix"); e.status = r.status; throw e; }
  return d;
}
function estilos() {
  if (document.getElementById("xo-despertar-css")) return;
  const s = document.createElement("style");
  s.id = "xo-despertar-css";
  s.textContent = `
#xpw .xo-despertar{flex:none;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:2px 5px;padding:3px 4px;background:#c0c0c0;border:1px solid;border-color:#808080 #fff #fff #808080;font:11px/13px Tahoma,Arial,sans-serif;color:#000;min-width:0}
#xpw .xo-despertar .xd-acciones{display:flex;align-items:center;gap:4px}
#xpw .xo-despertar button{font:11px Tahoma,Arial,sans-serif;padding:1px 6px;min-height:22px}
#xpw .xo-despertar [data-xd=iniciar]{font-weight:bold}
#xpw .xo-despertar a[data-xd=nube]{font:11px Tahoma,Arial,sans-serif;color:#000080;white-space:nowrap}
#xpw .xd-lista{grid-column:2;grid-row:1 / span 2;align-self:stretch;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;min-width:0;margin:0;padding:0;list-style:none}
#xpw .xd-lista li{display:flex;align-items:center;gap:5px;min-width:0;padding:2px 5px;background:#fff;border:1px solid #808080;box-sizing:border-box}
#xpw .xd-luz{flex:none;display:inline-block;width:11px;height:11px;border:1px solid #333;background:#fff;box-sizing:border-box}
#xpw .xd-texto{display:flex;flex-direction:column;min-width:0;overflow:hidden}
#xpw .xd-texto b{font-weight:bold;line-height:13px}
#xpw .xd-texto b,#xpw .xd-texto span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:13px}
#xpw .xd-resumen{grid-column:1;grid-row:2;margin:0;max-width:225px;font-size:10px;line-height:12px}
#xpw .xo-despertar [data-xd=asociar]{grid-column:1;max-width:100%}
#xpw .xo-despertar [hidden]{display:none!important}
#xpw :has(> .xo-despertar) > .xo-lista:not(.xo-altura){max-height:112px;min-height:82px}
#xpw :has(> .xo-despertar) > .xo-lista .xo-hoja td{padding-top:1px;padding-bottom:1px}
#xpw :has(> .xo-despertar) > .xo-nota{display:none}
@media(max-width:560px){#xpw .xo-despertar{grid-template-columns:1fr}#xpw .xd-lista{grid-column:1;grid-row:auto;grid-template-columns:repeat(3,minmax(0,1fr))}}
`;
  document.head.append(s);
}

function colorear(n, estado) {
  n.style.background = COLORES_DESPERTAR[estado] || COLORES_DESPERTAR.pendiente;
}
function render() {
  if (!panel?.isConnected) return;
  const lang = idiomaMix();
  const fallos = MIX_DISPOSITIVOS.filter(d => datos[d.id]?.estado === "fallo").map(d => d.id);
  const android = /Android/i.test(navigator.userAgent);
  const nueva = JSON.stringify([datos, lang, enviando, error, android, R.asociacionMix()]);
  if (firma === nueva && panel.firstChild) return;
  firma = nueva;
  panel.innerHTML =
    '<div class="xd-acciones"><button type="button" class="btn" data-xd="iniciar"' + (enviando ? " disabled" : "") +
      ' title="' + esc(textoMix("ayuda", lang)) + '">' + esc(textoMix("boton", lang)) + '</button>' +
      '<button type="button" class="btn" data-xd="reintentar"' + (!fallos.length ? " hidden" : "") + (enviando || activos() ? " disabled" : "") +
      '>' + esc(textoMix("reintentar", lang)) + '</button>' +
      '<a data-xd="nube" target="_blank" rel="noopener" href="/fold-mix/configurar?lang=' + (lang === "en" ? "en" : "es") +
      '" title="' + esc(lang === "en" ? "Set up cloud connection for the Folds" : "Configurar la conexión en la nube de los Fold") + '">' +
      (lang === "en" ? "Cloud" : "Nube") + '</a></div>' +
    '<ul class="xd-lista">' + MIX_DISPOSITIVOS.map(d => {
      const x = datos[d.id] || { estado: "pendiente" };
      const corto = d.id === "mix-fold5" ? "Fold 5" : d.id === "mix-fold8" ? "Fold 8" : "MBP14";
      const detalle = x.estado === "listo" && x.titulo ? x.titulo :
        x.estado === "fallo" && x.motivo ? textoMix(x.motivo, lang) : "";
      const t = x.estado === "fallo" && detalle ? textoMix("fallo", lang) + " · " + detalle : textoMix(x.estado, lang);
      const completo = textoMix(x.estado, lang) + (detalle ? " · " + detalle : "");
      return '<li data-xd-equipo="' + d.id + '" data-estado="' + esc(x.estado) + '" title="' + esc(d.nombre + " · " + completo) + '">' +
        '<i class="xd-luz" aria-hidden="true" style="background:' + (COLORES_DESPERTAR[x.estado] || "#ffffff") + '"></i>' +
        '<span class="xd-texto"><b>' + esc(corto) + ""  + '</b><span>' + esc(t) + '</span></span></li>';
    }).join("") + '</ul>' +
    (android ? '<select aria-label="' + esc(textoMix("este", lang)) + '" data-xd="asociar"><option value="">' + esc(textoMix("este", lang)) +
      '</option><option value="mix-fold5"' + (R.asociacionMix() === "mix-fold5" ? " selected" : "") + '>Fold 5</option><option value="mix-fold8"' +
      (R.asociacionMix() === "mix-fold8" ? " selected" : "") + '>Fold 8</option></select>' : "") +
    '<div class="xd-resumen" role="status" aria-live="polite">' + esc(error ? textoMix(error, lang) : resumenMix(datos, lang)) + '</div>';
  for (const li of panel.querySelectorAll("[data-xd-equipo]")) colorear(li.querySelector(".xd-luz"), li.dataset.estado);
  for (const d of MIX_DISPOSITIVOS) {
    const caja = panel.parentElement?.querySelector('.xo-area > .xo-el[data-el="' + d.id + '"]');
    if (caja) caja.dataset.despertar = datos[d.id]?.estado || "pendiente";
  }
}

async function flotaMesh() {
  if (!window.AdmiraFleetMesh) {
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "/control/fleet-mesh.js?v=20261110-control-lan-55a36066f39c";
      s.onload = resolve;
      s.onerror = () => reject(new Error("Flota"));
      document.head.append(s);
    });
  }
  return window.AdmiraFleetMesh.create({ timeoutMs: 20000, cooldownMs: 15000 });
}
export function peticionesFlotaMix(control = "macbookpronegro14") {
  return [
    { machine: control, action: "displaywake" },
    { machine: control, action: "signage_on", arg: "macbookpronegro14|gracia||0" }
  ];
}
async function respaldoMac(x) {
  if (!x?.flota || !x.orden || flotaIntentada.has(x.orden) || flotaEnCurso) return;
  flotaIntentada.add(x.orden);
  flotaEnCurso = true;
  try {
    let control = "macbookpronegro14";
    try {
      const r = await fetch("/api/win95/equipos", { cache: "no-store", credentials: "same-origin" });
      const d = r.ok ? await r.json() : null;
      const c = d?.equipos?.find(e => e.id === "mbp14")?.control;
      if (c?.id && /^[a-z0-9._-]{2,64}$/i.test(c.id)) control = c.id;
    } catch {}
    const m = await flotaMesh();
    let ok = false;
    for (const p of peticionesFlotaMix(control)) {
      const out = await m.json("/action", { method: "POST", headers: { "Content-Type": "application/json" },
        commandId: window.AdmiraFleetMesh.commandId(), body: JSON.stringify(p) });
      if (p.action === "signage_on") ok = !!out?.response?.ok && !out.data?.error && (out.data?.rc == null || out.data.rc === 0);
    }
    if (!ok) throw new Error("Flota");
    datos["mix-mbp14"] = { ...datos["mix-mbp14"], vias: [...(x.vias || []), "flota"] };
  } catch {
    // Si Carlos está en el propio MBP14, abrir allí el contenido en local antes de dejarlo sin emitir.
    const local = await R.identificar();
    if (local === "mix-mbp14" && !localIntentado.has(x.orden) && datos["mix-mbp14"]?.orden === x.orden) {
      localIntentado.add(x.orden);
      void R.abrirMixLocal("mix-mbp14", { id: x.orden, inicio: x.inicio });
    } else if (datos["mix-mbp14"]?.orden === x.orden && x.vias?.length === 0) {
      datos["mix-mbp14"] = { ...datos["mix-mbp14"], estado: "fallo", motivo: "envio" };
    }
  } finally { flotaEnCurso = false; firma = ""; render(); }
}

const fallosLocales = new Map();
function actualizar(d, usuario = false) {
  if (!d?.dispositivos) return;
  datos = { ...d.dispositivos };
  for (const [id, orden] of fallosLocales) {
    if (datos[id]?.orden === orden && datos[id].estado !== "listo") datos[id] = { ...datos[id], estado: "fallo", motivo: "envio" };
  }
  render();
  if (usuario) {
    const mac = datos["mix-mbp14"];
    if (mac?.flota) void respaldoMac(mac).then(() => {
      const m = datos["mix-mbp14"];
      if (m?.estado === "fallo" && m.motivo === "envio") fallosLocales.set("mix-mbp14", m.orden);
    });
  }
}

// Solo la pestaña que lanzó la orden usa los respaldos, para no duplicar lanzamientos.
let propias = new Set();
function seguirPropias() {
  const m = datos["mix-mbp14"];
  if (m?.orden && propias.has(m.orden) && m.flota) actualizar({ dispositivos: datos }, true);
}
function programar() {
  clearTimeout(timer);
  pendienteTimer = false;
  if (!panel?.isConnected) return;
  if (!activos() && !enviando) return;
  pendienteTimer = true;
  timer = setTimeout(async () => {
    pendienteTimer = false;
    await consultar();
    programar();
  }, 3500);
}
async function consultar() {
  if (leyendo || enviando) return;
  leyendo = true;
  try {
    const d = await pedir();
    actualizar(d);
    seguirPropias();
    if (error === "red" || !error) error = "";
  } catch (e) {
    if (e.status === 401 || e.status === 403) {
      if (Object.values(datos).some(x => x.orden)) error = "sesion";
    }
    for (const d of MIX_DISPOSITIVOS) {
      const x = datos[d.id];
      if (x?.orden && !["listo", "fallo"].includes(x.estado) && Date.now() - x.inicio > ESPERA_DESPERTAR + 10000)
        datos[d.id] = { ...x, estado: "fallo", motivo: "espera" };
    }
  } finally { leyendo = false; render(); }
}

export async function iniciarDespertar(reintento = false) {
  if (enviando) return;
  const ids = reintento ? MIX_DISPOSITIVOS.filter(d => datos[d.id]?.estado === "fallo").map(d => d.id) : MIX_DISPOSITIVOS.map(d => d.id);
  if (!ids.length) return;
  enviando = true; error = "";
  const antes = { ...datos };
  for (const id of ids) datos[id] = { id, estado: "iniciando" };
  render();
  try {
    const local = await R.identificar();
    if (local && ids.includes(local)) await R.cerrarProtectorLocal();
    const d = await pedir({ dispositivos: ids });
    for (const id of ids) {
      fallosLocales.delete(id);
      const x = d.dispositivos?.[id];
      if (x?.orden) propias.add(x.orden);
    }
    cargado = true;
    actualizar(d);
    seguirPropias();
  } catch (e) {
    datos = antes;
    error = e.status === 401 || e.status === 403 ? "sesion" : "red";
  } finally {
    enviando = false; firma = ""; render(); programar();
  }
}

let observador = false;
export function montarDespertar(cuerpo) {
  if (typeof document === "undefined" || !cuerpo) return;
  const area = cuerpo.querySelector('[data-xo="area"]');
  if (!area) return;
  estilos();
  let p = cuerpo.querySelector(".xo-despertar");
  if (!p) {
    p = document.createElement("section");
    p.className = "xo-despertar";
    p.setAttribute("data-no-traducir", "");
    timer = 0;
    area.before(p);
    p.addEventListener("click", e => {
      const b = e.target.closest("[data-xd]");
      if (!b || b.disabled) return;
      if (b.dataset.xd === "iniciar") void iniciarDespertar(false);
      if (b.dataset.xd === "reintentar") void iniciarDespertar(true);
    });
    p.addEventListener("change", e => {
      if (e.target.matches('[data-xd="asociar"]')) R.asociarMix(e.target.value);
    });
    firma = "";
  }
  panel = p;
  p.setAttribute("aria-label", textoMix("boton"));
  render();
  if (!observador) {
    observador = true;
    new MutationObserver(() => { firma = ""; render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    const cerrar = () => {
      datos = {}; propias.clear(); fallosLocales.clear(); cargado = false; clearTimeout(timer);
    };
    window.addEventListener("storage", e => { if (e.key === "admira.win95.salida") cerrar(); });
  }
  if (!cargado) {
    cargado = true;
    void consultar().then(programar);
  } else if (activos() && !enviando && !pendienteTimer) {
    programar();
  }
}
