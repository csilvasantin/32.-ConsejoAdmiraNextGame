import { cargarMix, pintarMix, pintarPrevioMix } from "./win95-xpaceos-mix-ui.mjs?v=20270102-despertar1";
/**
 * win95-xpaceos-planeta.mjs — Xpacio «Planeta» dentro de XpaceOS (Carlos, 28-12-2026):
 * las cinco máquinas AdmiraNeXT01–05 de la zona interactiva de Planeta, para elegirlas y remotarlas.
 *
 * Estado real, sin inventar nada:
 *  · /api/win95/equipos (público, solo lectura): en línea / fuera de línea y hace cuánto fue el último latido.
 *  · /api/win95/previo (solo con sesión; sin ella responde 401 y se respeta): estado del previo del player y,
 *    si está en vivo, su último fotograma. Sin sesión se dice «previo solo con sesión».
 * Si una fuente no responde, se muestra «Sin dato».
 */
import { MAQUINAS_PLANETA, maquinaPlaneta, pantallaPlaneta, textoClasePlaneta } from "./win95-xpaceos-lib.mjs?v=20261228-renombrar1";
import { screensaverDe, ponerScreensaver } from "./win95-xpaceos-screensaver.mjs?v=20261231-ss1";
import { rotuloPrevio } from "./win95-streamdeck-previo-lib.mjs";
import { canalPlayer, playerEmitiendo } from "./win95-xpaceos-emision-lib.mjs?v=20261229-mando1";
import { recorteMonitor, respaldoMonitor, CAPTURA_REFRESCO_MS, CAPTURA_VIGENTE_MS } from "./win95-xpaceos-capturas.mjs?v=20261229-mando1";
import { cerrarRemoto, hashtagReciente } from "./win95-xpaceos-mando-planeta.mjs?v=20261229-mando1";
import { crearEmision, consultarEmision, pararEmision } from "./win95-xpaceos-emision.mjs?v=20261229-mando1";
import { columnas as columnasHoja } from "./win95-xpaceos-hoja.mjs?v=20261230-audio1";
const indiceColumna = (k) => columnasHoja.findIndex(([c]) => c === k);
import { limpiarOptimista, monitorVerificadoApagado, feedbackOrden, ordenSeguida, estadoVisible } from "./win95-energia-feedback-lib.mjs";

export const PLANETA_REFRESCO_MS = 15000;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function hace(seg) {
  if (!Number.isFinite(seg) || seg < 0) return "";
  if (seg < 90) return Math.round(seg) + " s";
  if (seg < 5400) return Math.round(seg / 60) + " min";
  if (seg < 172800) return Math.round(seg / 3600) + " h";
  return Math.round(seg / 86400) + " días";
}

/** Texto de estado de una máquina a partir de las fuentes reales. */
export function estadoMaquina(pc, p) {
  const eq = p?.equipos?.[pc];
  let base;
  if (!p || !p.equiposCargados) base = "Buscando…";
  else if (!eq) base = p.equiposError ? "Sin dato de la flota" : "Sin dato";
  else if (eq.estado === "en-linea") base = "En línea";
  else if (eq.estado === "fuera") base = "Fuera de línea";
  else base = "Sin dato";
  const partes = [base];
  if (p?.previos?.[pc]) {
    const r = rotuloPrevio(p.previos[pc]);
    if (r?.texto) partes.push("previo " + r.texto);
  }
  return partes.join(" · ");
}

/** Estado corto para el lienzo (el detalle del previo va en la tabla). */
export function estadoCortoMaquina(pc, p) {
  return estadoMaquina(pc, p).split(" · ")[0];
}

export function senalMaquina(pc, p) {
  const eq = p?.equipos?.[pc];
  if (!eq) return "";
  return eq.estado === "en-linea" ? "emitiendo" : eq.estado === "fuera" ? "desconectado" : "";
}

function crearPlaneta() {
  return { equipos: null, equiposCargados: false, equiposError: false, equiposAhora: 0, previos: null, previoSinSesion: false,
    imagenes: {}, hashes: {}, capturas: {}, capturasT: {}, recortes: {}, ultimos: {}, energiaAcceso: null, timer: null, cargando: false, previoActivo: false, previoError: false, emision: crearEmision() };
}

async function cargar(v, repintar) {
  if (v.ctx?.activo?.id === "mix") return cargarMix(v);
  const p = v.planeta;
  if (!p || p.cargando) return;
  p.cargando = true;
  const f = v.ctx.fetch || fetch;
  const emision = consultarEmision(p.emision, f, null);
  try {
    try {
      const r = await f("/api/win95/equipos", { cache: "no-store", headers: { accept: "application/json" } });
      const d = r.ok ? await r.json() : null;
      if (d?.ok && Array.isArray(d.equipos)) {
        p.equipos = {};
        for (const e of d.equipos) if (MAQUINAS_PLANETA.some((m) => m.id === e.id)) p.equipos[e.id] = e;
        p.equiposAhora = Date.now();
        p.equiposError = false;
      } else p.equiposError = true;
    } catch { p.equiposError = true; }
    p.equiposCargados = true;
    try {
      const er = await f("/api/win95/energia", { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
      if (er.status === 401 || er.status === 403) p.energiaAcceso = false;
      if (er.ok) {
        const ed = await er.json();
        p.energiaAcceso = !!ed?.ok;
        if (ed?.ok) {
          globalThis.ADMIRA_ENERGIA_ESTADO = ed;
          p.energia = ed;
        }
      }
    } catch {}
    limpiarOptimista();
    try {
      const r = await f("/api/win95/previo", { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
      p.previoError = !r.ok && r.status !== 401 && r.status !== 403;
      if (r.status === 401 || r.status === 403) { p.previoSinSesion = true; p.previos = null; }
      else if (r.ok) {
        const d = await r.json();
        p.previoSinSesion = false;
        p.previos = d?.ok ? d.pantallas || null : null;
        if (p.previos) for (const kv of ["01V", "05V"]) {
          const s = p.previos[kv];
          if (s?.vivo && s.imagen && s.hash && s.hash !== p.hashes[kv]) {
            try {
              const img = await f("/api/win95/previo?p=" + kv, { credentials: "same-origin", cache: "no-store" });
              if (img.ok) {
                const b = await img.blob();
                const viejo = p.imagenes[kv];
                p.imagenes[kv] = URL.createObjectURL(b);
                p.hashes[kv] = s.hash; p.ultimos[kv] = Date.now();
                if (viejo) setTimeout(() => URL.revokeObjectURL(viejo), 2000);
              }
            } catch {}
          } else if (s && !(s.vivo && s.imagen) && p.imagenes[kv]) {
            p.ultimos[kv] = p.ultimos[kv] || Date.now();
            URL.revokeObjectURL(p.imagenes[kv]); delete p.imagenes[kv]; delete p.hashes[kv];
          }
        }
        if (p.previos) for (const m of MAQUINAS_PLANETA) {
          const k = m.id.slice(-2), s = p.previos[k];
          if (s?.vivo && s.imagen && s.hash && s.hash !== p.hashes[k]) {
            try {
              const img = await f("/api/win95/previo?p=" + k, { credentials: "same-origin", cache: "no-store" });
              if (img.ok) {
                const b = await img.blob();
                const viejo = p.imagenes[k];
                p.imagenes[k] = URL.createObjectURL(b);
                p.hashes[k] = s.hash; p.ultimos[k] = Date.now();
                if (viejo) setTimeout(() => URL.revokeObjectURL(viejo), 2000);
              }
            } catch {}
          } else if (s && !(s.vivo && s.imagen) && p.imagenes[k]) {
              p.ultimos[k] = p.ultimos[k] || Date.now();
            URL.revokeObjectURL(p.imagenes[k]); delete p.imagenes[k]; delete p.hashes[k];
          }
        }
      }
    } catch { p.previoError = true; }
    await emision;
    await cargarCapturas(v, p, f);
  } finally {
    p.cargando = false;
    if (v.planeta === p) repintar();
  }
}

const claveRecorte = (e) => { const q = pantallaPlaneta(e); return !q ? null : q.clase === "doble" ? q.id.slice(-1) : q.clase === "vertical" ? "v" : "principal"; };
const tieneImagenPlayer = (e, p) => { const k = clavePrevioPantalla(e); return !!((k && p?.imagenes?.[k]) || cartelPlayer(e, p)); };
const infoEnergia = (p, pc) => p?.energia?.pcs?.find((x) => x.id === pc) || null;
const esperandoCaptura = (p) => !!p?.energia?.pcs?.some((x) => x.capturaPendiente);
const PEDIDAS = "admira-xpaceos-capturas-pedidas";
let pedidasMem = 0;

async function recortar(blob, pc) {
  const img = await createImageBitmap(blob);
  const out = {};
  for (const c of ["admiranext02", "admiranext04"].includes(pc) ? ["a", "b"] : ["principal", "v"]) {
    const r = recorteMonitor(c, img.width, img.height);
    if (!r) continue;
    const w = Math.max(1, Math.round(r.w * img.width)), h = Math.max(1, Math.round(r.h * img.height));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    cv.getContext("2d").drawImage(img, Math.round(r.x * img.width), Math.round(r.y * img.height), w, h, 0, 0, w, h);
    const b = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.85));
    if (b) out[c] = URL.createObjectURL(b);
  }
  img.close?.();
  return out;
}

/** Capturas del escritorio solo para los PCs con alguna pantalla sin imagen de player. */
async function cargarCapturas(v, p, f) {
  if (!p.energiaAcceso || !p.energia || typeof createImageBitmap !== "function") return;
  const els = v.disp?.elementos || [];
  const pcs = [...new Set(els.filter((e) => maquinaPlaneta(e) && !tieneImagenPlayer(e, p)).map((e) => maquinaPlaneta(e).id))];
  const ahora = Date.now(), pedir = [];
  await Promise.all(pcs.map(async (pc) => {
    const k = pc.slice(-2), en = infoEnergia(p, pc), t = Number(en?.captura?.t) || 0;
    if (ahora - t > CAPTURA_REFRESCO_MS && !en?.capturaPendiente && en?.energia === "encendido") pedir.push(pc);
    if (!t || ahora - t > CAPTURA_VIGENTE_MS || p.capturasT[k] === t) return;
    try {
      const c = await f("/api/win95/energia?captura=" + k, { credentials: "same-origin", cache: "no-store" });
      if (!c.ok || !/image\//.test(c.headers.get("content-type") || "")) return;
      const nuevo = await recortar(await c.blob(), pc);
      const viejo = p.recortes[k];
      p.recortes[k] = nuevo; p.capturasT[k] = t;
      if (viejo) setTimeout(() => Object.values(viejo).forEach((u) => URL.revokeObjectURL(u)), 2000);
    } catch {}
  }));
  if (!pedir.length || p.capturaDenegada || !p.energia.ejecutor?.vivo || document.hidden) return;
  let ult = pedidasMem;
  try { ult = Math.max(ult, Number(localStorage.getItem(PEDIDAS)) || 0); } catch {}
  if (ahora - ult < CAPTURA_REFRESCO_MS) return;
  pedidasMem = ahora;
  try { localStorage.setItem(PEDIDAS, String(ahora)); } catch {}
  try {
    const r = await f("/api/win95/energia", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ accion: "captura", pcs: pedir }) });
    const d = await r.json().catch(() => null);
    if (r.status === 401 || r.status === 403) { p.capturaDenegada = true; pedidasMem = 0; try { localStorage.removeItem(PEDIDAS); } catch {} }
    else if (d?.ok) for (const pc of pedir) { const en = infoEnergia(p, pc); if (en) en.capturaPendiente = true; }
  } catch {}
}

function respaldo(e, p) {
  const q = pantallaPlaneta(e), k = q.pc.slice(-2), clave = clavePrevioPantalla(e);
  const en = infoEnergia(p, q.pc), rec = p?.recortes?.[k];
  const t = rec ? p.capturasT[k] : Number(en?.captura?.t) || 0;
  return respaldoMonitor({
    c: { acceso: p?.energiaAcceso, t, url: rec?.[claveRecorte(e)] || "", ausente: !!rec && !rec[claveRecorte(e)], unico: q.clase === "doble", pidiendo: !!en?.capturaPendiente },
    s: clave ? p?.previos?.[clave] : null, propio: !!canalPlayer(e.id),
    fuera: p?.equipos?.[q.pc]?.estado === "fuera", ultimo: (clave && p?.ultimos?.[clave]) || 0,
  });
}

export function arrancarPlaneta(v, repintar) {
  if (v.planeta) return;
  const p = v.planeta = crearPlaneta();
  p.repintar = repintar;
  p.emision.repintar = () => { if (v.planeta === p) repintar(); };
  const tick = () => {
    if (v.planeta !== p) return;
    if (!document.hidden && v.cuerpo.isConnected) Promise.resolve(cargar(v, repintar)).then(() => {
      if (v.planeta === p && esperandoCaptura(p)) { clearTimeout(p.timer); p.timer = setTimeout(tick, 6000); }
    });
    const ords = globalThis.ADMIRA_ENERGIA_ESTADO?.ordenes || [];
    const curso = ords.some((o) => o.estado === "pendiente" || o.estado === "recogida");
    p.timer = setTimeout(tick, curso ? 2000 : PLANETA_REFRESCO_MS);
  };
  tick();
  // El screensaver se consulta aparte para reflejar también su cierre en pocos segundos.
  let consultando=false;
  const consultarSS=async()=>{
    if(v.planeta!==p || consultando || document.hidden || !v.cuerpo?.isConnected)return;
    consultando=true;
    try{
      const f=v.ctx.fetch||fetch;
      const r=await f("/api/win95/screensaver?estado=1",{credentials:"same-origin",cache:"no-store",headers:{accept:"application/json"}});
      if(v.planeta!==p)return;
      if(r.status===401||r.status===403){
        const previo=!!p.screensaver;
        p.screensaver=null;p.firmaScreensaver=null;
        globalThis.ADMIRA_SCREENSAVER_ESTADO=null;
        if(previo)repintar();
        return;
      }
      if(!r.ok)return;
      const d=await r.json();
      if(!d?.ok || !d.pcs || v.planeta!==p)return;
      const firma=JSON.stringify(Object.entries(d.pcs).map(([pc,x])=>[pc,!!x.activo,x.activo?x.saver:"",x.activo?x.ordenId:"",x.activo?x.consejero:""]));
      const cambio=p.firmaScreensaver!==firma;
      p.firmaScreensaver=firma;p.screensaver=d;
      globalThis.ADMIRA_SCREENSAVER_ESTADO=d;
      if(cambio)repintar();
    }catch{}
    finally{consultando=false;}
  };
  if (v.ctx?.activo?.id !== "mix") {
    consultarSS();
    p.timerScreensaver=setInterval(consultarSS,4000);
  }
}

/** Al encender Previo, pide ya los fotogramas (incluidos los verticales 01V y 05V) sin esperar al siguiente ciclo. */
export function refrescarPlaneta(v) {
  const p = v?.planeta;
  if (!p || p.cargando) return;
  cargar(v, p.repintar || (() => {}));
}

export function pararPlaneta(v) {
  const p = v?.planeta;
  if (!p) return;
  clearTimeout(p.timer);
  clearInterval(p.timerScreensaver);
  if(globalThis.ADMIRA_SCREENSAVER_ESTADO===p.screensaver)globalThis.ADMIRA_SCREENSAVER_ESTADO=null;
  pararEmision(p.emision);
  cerrarRemoto(p);
  for (const u of [...Object.values(p.imagenes), ...Object.values(p.recortes || {}).flatMap((r) => Object.values(r))]) try { URL.revokeObjectURL(u); } catch {}
  v.planeta = null;
}

/** Rótulo corto de cada pantalla calcada sobre la foto: nombre, tipo y estado real del equipo. */
function dibujo(e, m, p) {
  const q = pantallaPlaneta(e);
  // Cada monitor, su propio fotograma: nunca el del monitor vecino.
  const k = clavePrevioPantalla(e);
  const url = k && !apagadaEn(m.id, e, p) ? p?.imagenes?.[k] : "";
  const fondo = url ? ' style="background-image:url(&quot;' + esc(url) + '&quot;)"' : "";
  return '<span class="xo-pl" data-clase="' + esc(q?.clase || "") + '" aria-hidden="true"' + fondo + '>' +
    '<span class="xo-pl-tipo">' + esc(textoClasePlaneta(q)) + '</span><span class="xo-pl-estado">' + esc(estadoCortoMaquina(m.id, p)) + '</span></span>';
}

/** Pinta las máquinas en el lienzo y completa sus filas de la tabla. */
export function pintarPlaneta(cuerpo, d, v) {
  if (d.xpace === "mix") return pintarMix(cuerpo, d, v);
  const p = v?.planeta;
  for (const e of d.elementos) {
    const m = maquinaPlaneta(e);
    if (!m) continue;
    const caja = cuerpo.querySelector('.xo-el[data-el="' + e.id + '"]');
    if (caja) {
      caja.classList.add("xo-planeta");
      caja.classList.remove("desc");
      caja.querySelector(".xo-pl")?.remove();
      caja.insertAdjacentHTML("beforeend", dibujo(e, m, p));
      caja.dataset.clase = pantallaPlaneta(e)?.clase || "";
      const nom = caja.querySelector(".xo-nom");
      if (nom) nom.hidden = false;
      if (nom) {
        const q2 = pantallaPlaneta(e);
        const corto = q2?.clase === "vertical" ? "V" + m.nombre.slice(-2) : q2?.clase === "doble" ? m.nombre.slice(-2) + (q2.id.endsWith("-a") ? " · Izq" : " · Der") : m.nombre;
        const porDefecto = q2?.nombre || "";
        const personalizado = e.nombre && porDefecto && e.nombre !== porDefecto;
        if (personalizado) { nom.textContent = e.nombre; }
        else if (caja.closest(".xo-area")?.classList.contains("xo-con-plantilla")) { if (!nom.dataset.largo) nom.dataset.largo = nom.textContent; nom.textContent = corto; }
        else if (nom.dataset.largo) { nom.textContent = nom.dataset.largo; delete nom.dataset.largo; }
      }
      caja.dataset.info = e.nombre + " · Planeta · " + textoClasePlaneta(pantallaPlaneta(e)) + "\n" + estadoMaquina(m.id, p);
      caja.title = caja.dataset.info;
    }
    const tr = cuerpo.querySelector('.xo-fila[data-el="' + e.id + '"]');
    if (!tr) continue;
    const eq = p?.equipos?.[m.id];
    const celdas = tr.cells;
    const poner = (i, txt, titulo) => { const td = celdas[typeof i === "string" ? indiceColumna(i) : i]; if (!td) return; const dst = td.querySelector("[data-monitor]") || td; if (dst.textContent !== txt) dst.textContent = txt; if (titulo) td.title = titulo; };
    const mini = celdas[0]?.querySelector(".xo-miniatura");
    const apagado = apagadaEn(m.id, e, p);
    if (mini) {
      const claveMini = clavePrevioPantalla(e);
      const viva = !apagado && claveMini && p?.imagenes?.[claveMini] ? p.imagenes[claveMini] : "";
      const cartel = !apagado && !viva ? cartelPlayer(e, p) : "";
      const alt = !apagado && !viva && !cartel && p?.equiposCargados ? respaldo(e, p) : null;
      const url = viva || cartel || alt?.url || "";
      mini.style.backgroundImage = url ? 'url("' + url + '")' : "";
      mini.classList.toggle("xo-pl-mini", !!url);
      const vacio = p?.previoSinSesion ? "Con sesión" : alt ? alt.corto : "—";
      const sp = mini.querySelector(":scope > span:not(.xo-screensaver)"); if (sp) sp.textContent = apagado ? "Monitor apagado (verificado)" : (url ? "" : vacio);
      mini.title = apagado ? "Monitor apagado (verificado)" : cartel ? "Cartel de la pieza que emite el player (sin captura en vivo)" : viva ? "Previo en vivo de este monitor"
        : p?.previoSinSesion ? "El previo requiere sesión" : alt ? alt.texto : "Sin previo";
      if (celdas[0]) celdas[0].title = mini.title;
    }
    if (mini) {
      const ssMini = apagado ? null : screensaverDe(e.id,p?.screensaver);
      ponerScreensaver(mini, ssMini);
      if (ssMini) { mini.title = ssMini.etiqueta; if (celdas[0]) celdas[0].title = ssMini.etiqueta; }
    }
    poner(1, e.nombre);
    let estado = estadoMaquina(m.id, p);
    if (apagado) estado = "Monitor apagado (verificado)";
    else {
      const datosE = globalThis.ADMIRA_ENERGIA_ESTADO;
      let idAct = "";
      try { idAct = sessionStorage.getItem("admira-energia-orden-activa") || ""; } catch {}
      const ord = ordenSeguida(datosE, idAct);
      const vis = estadoVisible(m.id, datosE, ord);
      if (vis && vis.monitor && vis.monitor !== "activo" && !vis.monitorApagado) estado = vis.monitor;
    }
    let estadoTitulo = estado;
    if (!apagado && estado && estado === estadoMaquina(m.id, p) && !tieneImagenPlayer(e, p)) {
      if (p?.energiaAcceso) { const alt = respaldo(e, p); estado = estado + " · " + alt.nota; estadoTitulo = estadoMaquina(m.id, p) + " · " + alt.texto; }
      else if (!clavePrevioPantalla(e)) estado = estadoTitulo = estado + " · Sin previo propio";
    }
    poner(2, estado, estadoTitulo);
    const marca = celdas[2]?.querySelector("[data-monitor]");
    if (marca) marca.dataset.estado = senalMaquina(m.id, p);
    const em = playerDe(e, p);
    const agentes = eq?.agentes?.length ? "Agentes: " + eq.agentes.join(", ") : "";
    const dato = (i, val, titulo) => {
      const hay = val !== null && val !== undefined && val !== "";
      poner(i, hay ? String(val) : "—", hay ? titulo || String(val) : "Sin dato: esta máquina no publica ese dato en XpaceOS");
      celdas[indiceColumna(i)]?.classList?.toggle("xo-sin", !hay);
      if (tr._datos) tr._datos[i] = hay ? val : null;
    };
    const ht = em ? hashtagReciente(p, e.id) : null;
    const pl = ht ? (ht.v ? "#" + ht.v : "Playlist habitual") : em?.playlist;
    dato("playlist", pl, pl && "Playlist del player admira.tv · " + pl + " · Botón derecho para cambiar el hashtag");
    const celdaPl = celdas[indiceColumna("playlist")];
    if (celdaPl?.dataset && canalPlayer(e.id)) celdaPl.dataset.xoPlaylist = "1";
    dato("total", em?.total, em?.total + " contenidos en la playlist del player");
    dato("descargados", em?.descargados, em?.descargados + " contenidos descargados por el player");
    const env = p?.emision?.orden?.pantallas?.[e.id]?.enviado;
    dato("envio", env ? horaMadrid(env) : null, "Última orden de modo enviada desde XpaceOS · hora de Madrid");
    if (tr._datos) tr._datos.envio = env || null;
    const visto = eq && Number.isFinite(eq.haceS) && p?.equiposAhora ? p.equiposAhora - eq.haceS * 1000 : null;
    if (visto) {
      const hora = new Date(visto).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", second: "2-digit" });
      poner("hora", hora + " (hace " + hace(eq.haceS) + ")", "Último latido según /api/win95/equipos · hora de Madrid");
    } else poner("hora", "—");
    const res = em?.ancho && em?.alto ? em.ancho + "×" + em.alto : null;
    dato("res", res, res ? res + " · resolución que informa el player" : "");
    if (tr._datos && res) { tr._datos.res = em.ancho * em.alto; tr._datos.resTxt = res; }
    const q = pantallaPlaneta(e);
    poner("orientacion", q?.clase === "vertical" ? "vertical" : "horizontal", textoClasePlaneta(q));
    poner("tipo", textoClasePlaneta(pantallaPlaneta(e)));
    const ssTitulo = apagado ? null : screensaverDe(e.id,p?.screensaver);
    dato("titulo", ssTitulo ? ssTitulo.etiqueta : (em?.titulo || agentes), ssTitulo ? ssTitulo.etiqueta : [em?.titulo, agentes].filter(Boolean).join(" · "));
    botonEntrada(tr, e, p);
  }
  vigilarEntrada(cuerpo, d, p);
  pintarFeedbackPlaneta(cuerpo);
}

const horaMadrid = (t) => new Date(t).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", second: "2-digit" });
/** Emisión del player admira.tv propio de esta pantalla (nunca la del monitor vecino). */
export function playerDe(e, p) {
  const x = canalPlayer(e?.id) ? p?.emision?.players?.[e.id] : null;
  return x?.vivo ? x : null;
}
function cartelPlayer(e, p) {
  const x = playerDe(e, p);
  return x?.id ? "/api/win95/xpaceos-emision?poster=" + encodeURIComponent(e.id) + "&i=" + encodeURIComponent(x.id) : "";
}

function pintarFeedbackPlaneta(cuerpo) {
  if (!cuerpo) return;
  limpiarOptimista();
  const datos = globalThis.ADMIRA_ENERGIA_ESTADO;
  let id = "";
  try { id = sessionStorage.getItem("admira-energia-orden-activa") || ""; } catch {}
  const orden = ordenSeguida(datos, id);
  const fb = feedbackOrden(orden, datos);
  let box = cuerpo.querySelector("#xoEnergiaFeedback");
  if (!fb) { box?.remove(); return; }
  if (!box) {
    box = document.createElement("div");
    box.id = "xoEnergiaFeedback";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    const lista = cuerpo.querySelector(".xo-lista");
    if (lista) lista.before(box); else cuerpo.append(box);
  }
  box.dataset.tono = fb.tono;
  box.style.cssText = "margin:2px 4px;padding:3px 6px;font-weight:bold;border:1px solid #808080;" + (fb.tono === "ok" ? "background:#d8f5d0;color:#064d06;" : fb.tono === "error" ? "background:#ffd6d6;color:#7a0000;" : fb.tono === "aviso" ? "background:#fff3c4;color:#5a4300;" : "background:#e8eefc;color:#002060;");
  if (box.textContent !== fb.texto) box.textContent = fb.texto;
}


export const MONITORES_APAGADOS = "admira-win95-xpaceos-monitores-apagados";
/** Borra el estado optimista de r806/r807. Ya no se lee: solo cuenta el servidor. */
export function monitoresApagados(storage) {
  limpiarOptimista(storage);
  return [];
}
const apagadaEn = (pc, e, p) => monitorApagado(pc) && !playerEmitiendo(playerDe(e, p));
export function monitorApagado(pc, storage) {
  limpiarOptimista(storage);
  const datos = globalThis.ADMIRA_ENERGIA_ESTADO;
  const lista = datos?.pcs || [];
  const hit = lista.find((x) => x.id === pc);
  return monitorVerificadoApagado(hit);
}

export const esPlaneta = (ctx) => ctx?.activo?.id === "planeta";

/** Clave del previo del Stream Deck que corresponde a cada pantalla de Planeta (03V no publica previo propio). */
export function clavePrevioPantalla(e) {
  const q = pantallaPlaneta(e);
  if (!q) return null;
  const k = q.pc.slice(-2);
  if (q.clase === "vertical") return k === "03" ? null : k + "V";
  // 02 y 04: el canal del Stream Deck y la captura del player son del monitor DERECHO (Admira.tv).
  // El izquierdo es el de trabajo y no tiene captura propia: no se le duplica el fotograma del derecho.
  if (q.clase === "doble" && String(q.id).endsWith("-a")) return null;
  return k;
}

/**
 * Previo dentro de cada monitor virtual. Solo fuentes reales:
 *  · /api/win95/previo: último fotograma en vivo del player de esa pantalla (01–05, 01V y 05V), solo con sesión.
 *  · /api/win95/energia?captura=NN: última captura real del escritorio del equipo (todos sus monitores), solo con sesión.
 *  · Sin imagen: el estado real del previo o del equipo y «Sin previo en vivo» / «Sin señal».
 */
export function pintarPrevioPlaneta(cuerpo, d, v, activo) {
  if (d.xpace === "mix") return pintarPrevioMix(cuerpo, d, v, activo);
  const p = v?.planeta;
  if (p) p.previoActivo = !!activo;
  for (const caja of cuerpo.querySelectorAll(".xo-area .xo-el")) {
    const e = d.elementos.find((x) => x.id === caja.dataset.el);
    const m = e && maquinaPlaneta(e);
    let capa = caja.querySelector(".xo-previo");
    if (!activo || !m) { capa?.remove(); caja.classList.remove("xo-con-previo"); continue; }
    const ss = apagadaEn(m.id,e,p) ? null : screensaverDe(e.id,p?.screensaver);
    if (ss) {
      if (!capa) { capa=document.createElement("span");capa.className="xo-previo";capa.setAttribute("aria-hidden","true");caja.append(capa); }
      caja.classList.add("xo-con-previo");
      if(capa.dataset.fuente!=="screensaver" || capa.dataset.pintado!=="screensaver") {capa.innerHTML="";}
      capa.dataset.fuente="screensaver";capa.dataset.pintado="screensaver";
      ponerScreensaver(capa,ss);
      continue;
    }
    if(capa) capa.querySelector(":scope > .xo-screensaver")?.remove();
    const clave = clavePrevioPantalla(e);
    let url = "", texto = "", fuente = "", pie = "";
    if (apagadaEn(m.id, e, p)) { texto = "Monitor apagado (verificado)"; fuente = "apagado"; }
    else if (clave && p?.imagenes?.[clave]) { url = p.imagenes[clave]; fuente = "previo"; }
    else if (cartelPlayer(e, p)) { url = cartelPlayer(e, p); fuente = "cartel"; }
    else if (p?.energiaAcceso) { const alt = respaldo(e, p); if (alt.url) { url = alt.url; fuente = "captura"; pie = alt.nota; } else texto = alt.texto; }
    if (!url && !texto && fuente !== "apagado") {
      const eq = p?.equipos?.[m.id];
      if (p?.previoSinSesion) texto = "Previo solo con sesión";
      else if (eq?.estado === "fuera") texto = "Fuera de línea · Sin señal";
      else if (clave && p?.previos?.[clave]) texto = (rotuloPrevio(p.previos[clave])?.texto || "sin dato") + " · Sin previo en vivo";
      else if (!clave) texto = "Sin previo propio";
      else texto = "Sin previo en vivo";
    }
    if (!capa) { capa = document.createElement("span"); capa.className = "xo-previo"; capa.setAttribute("aria-hidden", "true"); caja.append(capa); }
    caja.classList.add("xo-con-previo");
    capa.dataset.fuente = url ? fuente : "sin";
    const html = url
      ? '<img alt="" draggable="false" src="' + esc(url) + '">' + (fuente !== "previo" ? '<i class="xo-previo-pie">' + (fuente === "cartel" ? "cartel de la pieza" : esc(pie)) + '</i>' : "")
      : '<i class="xo-previo-txt">' + esc(texto) + '</i>';
    if (capa.innerHTML !== html && !(url && capa.querySelector("img")?.getAttribute("src") === url && capa.dataset.pintado === fuente)) { capa.innerHTML = html; capa.dataset.pintado = fuente; }
  }
}

/** «Este navegador» y otros Xpacios: el espejo del escritorio ya se dibuja; el resto indica que no hay previo. */
export function pintarPrevioOtros(cuerpo, activo) {
  for (const caja of cuerpo.querySelectorAll(".xo-area .xo-el")) {
    let capa = caja.querySelector(".xo-previo");
    if (!activo) { capa?.remove(); caja.classList.remove("xo-con-previo"); continue; }
    if (caja.querySelector(".xo-espejo")) { caja.classList.add("xo-con-previo"); continue; }
    if (!capa) { capa = document.createElement("span"); capa.className = "xo-previo"; capa.setAttribute("aria-hidden", "true"); caja.append(capa); }
    caja.classList.add("xo-con-previo");
    capa.dataset.fuente = "sin";
    capa.innerHTML = '<i class="xo-previo-txt">Sin previo en vivo</i>';
  }
}

// ---- Cambiar entrada de monitor por DDC/CI (Carlos, 31-12-2026 11:11) ----
// Botón «Cambiar entrada» en cada pantalla de AdmiraNeXT01–05 y aviso automático cuando Windows solo ve un monitor
// en un PC de dos: se pide al agente del PC que ponga cada monitor en la entrada de su cable (máx. 1 aviso cada 5 min).
const ENTRADA_AUTO_MS = 5 * 60 * 1000;
const entradaAuto = new Map();
const esPantallaPc = (e) => /^planeta-admiranext0[1-5](-[abv])?$/.test(String(e?.id || ""));

async function pedirEntrada(p, pantalla, boton, pcTodos = "") {
  const f = p?.fetch || fetch;
  if (boton) { boton.disabled = true; boton.textContent = "Enviando…"; }
  try {
    const r = await f("/api/win95/entrada-monitor", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(pcTodos ? { accion: "cambiar_entrada", pc: pcTodos, lado: "todos" } : { accion: "cambiar_entrada", pantalla }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.ok) { if (boton) boton.textContent = "Cambiar entrada"; return { ok: false, error: j?.error || ("HTTP " + r.status) }; }
    if (boton) boton.textContent = "Pedido";
    const pc = j.orden.pc;
    for (let i = 0; i < 20; i++) {
      await new Promise((ok) => setTimeout(ok, 3000));
      const e = await f("/api/win95/entrada-monitor?pc=" + pc, { credentials: "same-origin", cache: "no-store" }).then((x) => x.json()).catch(() => null);
      const o = e?.orden;
      if (o && o.id === j.orden.id && o.estado !== "pendiente") {
        if (boton) { boton.textContent = o.estado === "hecha" ? "Entrada OK" : "Sin cambio"; boton.title = o.detalle || o.estado; }
        return { ok: o.estado === "hecha", detalle: o.detalle };
      }
    }
    if (boton) boton.textContent = "Sin respuesta";
    return { ok: false, error: "sin respuesta del PC" };
  } catch (err) {
    if (boton) boton.textContent = "Cambiar entrada";
    return { ok: false, error: String(err?.message || err) };
  } finally {
    if (boton) setTimeout(() => { boton.disabled = false; boton.textContent = "Cambiar entrada"; }, 15000);
  }
}

function botonEntrada(tr, e, p) {
  if (!esPantallaPc(e) || !p?.energiaAcceso) return;
  const td = tr.cells[tr.cells.length - 1];
  if (!td || td.querySelector("[data-entrada]")) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn xo-entrada"; b.dataset.entrada = e.id;
  b.textContent = "Cambiar entrada";
  b.title = "Poner " + e.nombre + " en la entrada por la que está conectado a su PC (DDC/CI)";
  b.onclick = (ev) => { ev.stopPropagation(); pedirEntrada(p, e.id, b); };
  td.appendChild(b);
}

function vigilarEntrada(cuerpo, d, p) {
  if (!p?.energiaAcceso) return;
  const ahora = Date.now();
  for (const e of d.elementos) {
    if (!esPantallaPc(e)) continue;
    const q = pantallaPlaneta(e);
    if (!q || q.clase !== "doble") continue;
    const alt = respaldo(e, p);
    if (alt?.corto !== "Solo 1 monitor") continue;
    const pc = q.pc;
    if (ahora - (entradaAuto.get(pc) || 0) < ENTRADA_AUTO_MS) continue;
    entradaAuto.set(pc, ahora);
    pedirEntrada(p, "", null, pc.slice(-2));
  }
}
