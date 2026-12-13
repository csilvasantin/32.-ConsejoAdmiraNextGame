/**
 * win95-xpaceos-ui.mjs — Ventana XpaceOS de Win95: disposición de los elementos como en
 * «Pantallas» de macOS / «Configuración de pantalla» de Windows (Carlos, 13-12-2026 16:32).
 * Rectángulos a escala de su resolución, con nombre y número; se arrastran con imán a los bordes de
 * los vecinos; uno es el principal; se giran y se quitan; «Añadir elemento…» lista los gemelos de
 * ainimation.studio; «Configuración básica» = este navegador + iPhone Duo + Samsung Galaxy Z Fold 8.
 * La lógica pura está en /win95-xpaceos-lib.mjs. Aquí solo hay DOM.
 */
import { limpiarPrevios, pintarPrevios } from "./win95-xpaceos-live.mjs?v=20261213-live1";
import * as D from "./win95-xpaceos-lib.mjs?v=20261213-monitores-tv";

const S = { disp: {}, sel: null, gem: null, cargando: null, pop: false, aviso: "" };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const resTxt = (el) => { const t = D.tamano(el); return t.desconocido ? "resolución desconocida" : t.w + "×" + t.h; };
const panelTxt = (e) => e.estadoFold === "cerrado" ? "Cerrado · exterior" : e.estadoFold === "abierto" ? "Abierto · interior" : "";
const ETQ = { pantalla: "Pantalla", taza: "Taza", movil: "Móvil", tablet: "Tablet", reloj: "Reloj", teclado: "Teclado", ventilador: "Ventilador", grupo: "Grupo", otro: "Otro" };

const ETIQUETAS = { emitiendo: "En emisión", pausa: "En pausa", conectado: "Conectado", desconectado: "Sin señal", desconocido: "Sin datos" };
const ESCRITORIO = "admira-win95-monitores-macstudio";
let vista = null;

function version() {
  const marca = document.querySelector?.('meta[name="admiranext-version"]')?.content || "";
  const sello = marca.match(/v\.(\d{2})\.(\d{2})\.\d{2}(\d{2})\.(r\d+)/);
  return sello ? "Admira v." + [sello[3], sello[2], sello[1], sello[4]].join(".") : "";
}

function guardarPreferencias(v) {
  try { v.ctx.storage?.setItem(ESCRITORIO, JSON.stringify({ detectar: v.detectar, ocultos: v.ocultos })); } catch {}
}

export function cerrarMonitores() {
  if (!vista) return;
  clearTimeout(vista.timer);
  vista.peticion?.abort();
  document.removeEventListener("visibilitychange", vista.visibilidad);
  limpiarPrevios(vista);
  vista = null;
}

function observar(cuerpo, ctx, d) {
  if (!cuerpo.isConnected) return;
  if (vista && (vista.cuerpo !== cuerpo || vista.ctx.activo.id !== ctx.activo.id)) cerrarMonitores();
  if (vista) { vista.ctx = ctx; return; }
  let prefs;
  try { prefs = JSON.parse(ctx.storage?.getItem(ESCRITORIO) || "null"); } catch {}
  const detectar = ctx.activo.id === "navegador" && (ctx.macStudio || prefs?.detectar === true);
  if (!detectar && !d.elementos.some((e) => D.BASICA_GEMELOS.includes(e.gemelo))) return;
  const v = vista = { cuerpo, ctx, detectar, ocultos: Array.isArray(prefs?.ocultos) ? prefs.ocultos : [], datos: null,
    previos: new Map(), live: !!ctx.live, muestra: 0 };
  v.visibilidad = () => { if (document.hidden) limpiarPrevios(v); else consultar(v); };
  document.addEventListener("visibilitychange", v.visibilidad);
  if (detectar && ctx.macStudio && !prefs?.detectar) guardarPreferencias(vista);
  consultar(vista);
}

function mostrarEstado(cuerpo, d) {
  const v = vista;
  if (!v || v.cuerpo !== cuerpo) return;
  const datos = v.datos;
  const externos = d.elementos.filter((e) => D.BASICA_GEMELOS.includes(e.gemelo));
  for (const etiqueta of cuerpo.querySelectorAll("[data-monitor]")) {
    const s = datos?.[etiqueta.dataset.monitor];
    etiqueta.dataset.estado = s?.estado || "desconocido";
    const texto = datos ? ETIQUETAS[s?.estado] || "Sin datos" : "Buscando…";
    etiqueta.textContent = texto;
    etiqueta.title = [s?.pantalla, texto, s?.titulo].filter(Boolean).join(" · ");
    const rect = etiqueta.closest(".xo-el");
    if (rect) {
      rect.title = etiqueta.title;
      etiqueta.style.display = "";
      if (rect.clientHeight < 54 || etiqueta.scrollWidth > rect.clientWidth - 8) etiqueta.style.display = "none";
    }
  }
  pintarPrevios(v);
  const anuncio = cuerpo.querySelector('[data-xo="tv-resumen"]');
  if (!anuncio) return;
  const activos = new Set(externos.filter((e) => ["emitiendo", "pausa", "conectado"].includes(datos?.[e.gemelo]?.estado)).map(e => e.gemelo));
  const elegido = datos?.[externos.find((e) => e.id === S.sel)?.gemelo];
  const resumen = !datos ? "Buscando monitores externos…" : v.error || (S.gem && !S.gem.gemelos.length ?
    "Catálogo no disponible. Pulsa Detectar monitores para reintentar." :
    activos.size + (activos.size === 1 ? " monitor externo conectado" : " monitores externos conectados"));
  const texto = [resumen, elegido?.pantalla, elegido?.titulo].filter(Boolean).join(" · ");
  if (anuncio.textContent !== texto) anuncio.textContent = texto;
}

async function consultar(v) {
  if (vista !== v || v.peticion) return;
  clearTimeout(v.timer);
  if (!v.cuerpo.isConnected) { cerrarMonitores(); return; }
  if (document.hidden || v.cuerpo.closest("#xpw")?.style.display === "none") {
    limpiarPrevios(v);
    v.timer = setTimeout(() => consultar(v), 3000); return;
  }
  const control = v.peticion = new AbortController();
  const reloj = setTimeout(() => control.abort(), 9000);
  const f = v.ctx.fetch || fetch;
  const anterior = S.gem;
  try {
    const [json, cat] = await Promise.all([
      f("/api/win95/monitores", { cache: "no-store", credentials: "same-origin", signal: control.signal })
        .then((r) => r.ok ? r.json() : null).then((datos) => { v.muestra = performance.now(); return datos; }).catch(() => null),
      gemelos(f),
    ]);
    if (vista !== v || !v.cuerpo.isConnected) return;
    v.datos = json?.ok && json.monitores || {};
    v.error = !json?.ok || D.BASICA_GEMELOS.every((id) => v.datos[id]?.estado === "desconocido") ? "Sin conexión con admira.tv" : "";
    const d = disposicion(v.ctx);
    const nuevo = v.detectar ? D.incorporarMonitores(d, cat.gemelos, v.datos, v.ocultos) : d;
    // Un latido ordinario nunca sustituye el DOM del editor ni interrumpe un arrastre.
    const cambioCatalogo = anterior?.fuente !== cat.fuente;
    if ((nuevo !== d || cambioCatalogo) && !S.pop && !v.arrastrando && !v.cuerpo.querySelector(".xo-edit :focus")) {
      if (nuevo !== d) guardar(v.ctx, nuevo);
      pintar(v.cuerpo, v.ctx);
    } else mostrarEstado(v.cuerpo, d);
  } finally {
    clearTimeout(reloj);
    v.peticion = null;
    if (vista === v) {
      if (!v.cuerpo.isConnected) cerrarMonitores();
      else v.timer = setTimeout(() => consultar(v), v.live ? 2500 : 15000);
    }
  }
}

function indicador(e) {
  return D.BASICA_GEMELOS.includes(e.gemelo) ? '<span class="xo-tv" data-monitor="' + e.gemelo + '"></span>' : "";
}

/** Gemelos de ainimation.studio (una vez por sesión; la fuente viva o la copia). */
export function gemelos(fetcher) {
  if (S.gem?.gemelos.length) return Promise.resolve(S.gem);
  if (!S.cargando) S.cargando = D.cargarGemelos(fetcher || ((u, o) => fetch(u, o))).then((g) => { S.gem = g; S.cargando = null; return g; });
  return S.cargando;
}

/** Disposición del Xpace (de localStorage o inicial), con el navegador vivo. */
export function disposicion(ctx) {
  const id = ctx.activo.id;
  if (!S.disp[id]) S.disp[id] = D.leerDisposicion(ctx.storage, id) || D.disposicionInicial(id, ctx.medida, ctx.activo.elementos);
  S.disp[id] = D.conNavegadorVivo(S.disp[id], ctx.medida);
  return S.disp[id];
}

/** Texto del icono de la bandeja. */
export function tooltip(ctx) {
  const d = disposicion(ctx); const n = d.elementos.length;
  const p = d.elementos.find((e) => e.principal) || d.elementos[0];
  if (n <= 1) return "XpaceOS: " + ctx.activo.nombre + " · " + (p ? resTxt(p) : "");
  return "XpaceOS: " + ctx.activo.nombre + " · " + n + " elementos";
}

function guardar(ctx, d) { S.disp[ctx.activo.id] = d; D.guardarDisposicion(ctx.storage, d); if (ctx.onCambio) ctx.onCambio(); }

export function pintar(cuerpo, ctx) {
  let d = disposicion(ctx);
  observar(cuerpo, ctx, d);
  const fold = S.gem?.gemelos.find((x) => x.id === "samsung-fold");
  if (fold?.pantallas) {
    const actual = D.sincronizarFold(d, fold);
    if (actual !== d) { d = actual; guardar(ctx, d); }
  } else if (!vista && !S.gem && d.elementos.some((e) => e.gemelo === "samsung-fold")) {
    // Una disposición guardada también necesita los dos paneles al volver a abrir la ventana.
    gemelos(ctx.fetch).then(() => {
      if (cuerpo.isConnected && cuerpo.querySelector('[data-xo="xpace"]')?.value === ctx.activo.id) pintar(cuerpo, ctx);
    });
  }
  if (!d.elementos.some((e) => e.id === S.sel)) S.sel = (d.elementos.find((e) => e.principal) || d.elementos[0] || {}).id || null;
  const num = D.numerar(d.elementos);
  const selEl = d.elementos.find((e) => e.id === S.sel);
  const g = S.gem;
  const opciones = ctx.lista.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === ctx.activo.id ? " selected" : "") + ">" + esc(x.nombre) + "</option>").join("");
  const filas = d.elementos.slice().sort((a, b) => num[a.id] - num[b.id]).map((e) =>
    '<li class="xo-fila' + (e.id === S.sel ? " sel" : "") + '" data-el="' + esc(e.id) + '"><span class="xo-n">' + num[e.id] + '</span><span class="xo-t">' + esc(e.nombre) + "</span>" +
    '<span class="xo-m">' + esc(D.BASICA_GEMELOS.includes(e.gemelo) ? "Monitor externo" : ETQ[e.tipo] || e.tipo) + "</span><span class=\"xo-m\">" + esc(resTxt(e)) + "</span>" +
    (D.orientacionD(e) ? '<span class="xo-m">' + D.orientacionD(e) + "</span>" : "") + (e.principal ? '<span class="xo-p">principal</span>' : "") + indicador(e) + "</li>").join("");
  let edit = "";
  if (fold?.pantallas && selEl?.gemelo === fold.id) {
    const opcionesPanel = ["abierto", "cerrado"].map((estado) => {
      const t = fold.pantallas[estado];
      return '<option value="' + estado + '"' + (selEl.estadoFold === estado ? " selected" : "") + '>' +
        panelTxt({ estadoFold: estado }) + " · " + t.ancho + "×" + t.alto + "</option>";
    }).join("");
    edit = '<label class="xo-edit"><span class="xo-lab">Pantalla del Fold 8</span>' +
      '<select data-xo="panel" aria-label="Pantalla del Fold 8">' +
      (selEl.estadoFold ? "" : '<option selected disabled>Personalizada · ' + esc(resTxt(selEl)) + '</option>') +
      opcionesPanel + '</select></label>';
  } else if (selEl && selEl.id !== D.ID_NAVEGADOR_EL) {
    const r = selEl.resolucion || {};
    edit = '<div class="xo-edit"><span class="xo-lab">Resolución de «' + esc(selEl.nombre) + '»' + (selEl.resolucion ? (selEl.rot === 90 ? " (sin girar)" : "") : " (el gemelo no la trae)") + ':</span>' +
      '<span class="xo-in"><input type="number" min="1" max="20000" step="1" data-xo="ancho" value="' + (r.ancho || "") + '" aria-label="Ancho"> × <input type="number" min="1" max="20000" step="1" data-xo="alto" value="' + (r.alto || "") + '" aria-label="Alto"> px</span>' +
      '<button type="button" class="btn" data-xo="res">Aplicar</button></div>';
  }
  const fuente = g ? (g.fuente === "vivo" ? "en vivo" : g.fuente === "mixta" ? "en vivo, Fold 8 de la copia" : g.fuente === "copia" ? "copia del " + (g.actualizado || "catálogo") : "no disponible") : "cargando…";
  cuerpo.innerHTML =
    '<div class="xo-bar">' +
      '<span class="xo-lab">XpaceOS:</span><select data-xo="xpace" aria-label="XpaceOS activo">' + opciones + "</select>" +
      '<button type="button" class="btn" data-xo="basica" title="Este navegador + iPhone Duo + Samsung Galaxy Z Fold 8">Configuración básica</button>' +
      '<button type="button" class="btn" data-xo="anadir" aria-haspopup="listbox">Añadir elemento…</button>' +
      (ctx.activo.id === "navegador" ? '<button type="button" class="btn" data-xo="detectar" title="Buscar los players del Mac Studio sin cambiar la disposición">Detectar monitores</button>' : "") +
      (vista || ctx.activo.id === "navegador" ? '<button type="button" class="btn xo-directo" data-xo="live" aria-pressed="' + !!vista?.live + '" title="Ver la emisión de los móviles sin sonido">LIVE</button>' : "") +
    "</div>" +
    (vista ? '<div class="xo-tv-resumen"><b>admira.tv</b><span role="status" class="xo-tv-pieza" data-xo="tv-resumen"></span></div>' : "") +
    '<div class="xo-area" data-xo="area" aria-label="Disposición de los elementos"></div>' +
    '<div class="xo-bar">' +
      '<button type="button" class="btn" data-xo="principal"' + (!selEl || selEl.principal ? " disabled" : "") + ">Hacer principal</button>" +
      '<button type="button" class="btn" data-xo="girar"' + (!selEl || selEl.id === D.ID_NAVEGADOR_EL ? " disabled" : "") + ">Girar 90°</button>" +
      '<button type="button" class="btn" data-xo="quitar"' + (!selEl || selEl.id === D.ID_NAVEGADOR_EL ? " disabled" : "") + ">Quitar</button>" +
    "</div>" + edit +
    '<ul class="xo-lista">' + filas + "</ul>" +
    (S.aviso ? '<div class="xo-aviso" role="status">' + esc(S.aviso) + "</div>" : "") +
    '<div class="xo-nota"><span>Gemelos: <b>' + esc(D.GEMELOS_FUENTE_TEXTO) + "</b></span> <span>(" + esc(fuente) + ')</span> <span>Arrastra para alinear: los bordes se imantan.</span><span class="xo-version">' + esc(version()) + '</span></div>';
  const area = cuerpo.querySelector('[data-xo="area"]');
  pintarArea(area, d, num, ctx, cuerpo);
  if (S.pop) pintarPop(area, ctx, cuerpo);
  mostrarEstado(cuerpo, d);
  cuerpo.querySelector('[data-xo="live"]')?.addEventListener("click", (ev) => {
    if (!vista) { pintar(cuerpo, { ...ctx, macStudio: true, live: true }); return; }
    vista.live = !vista.live;
    ev.currentTarget.setAttribute("aria-pressed", String(vista.live));
    if (vista.live) consultar(vista);
    else limpiarPrevios(vista);
  });
  cuerpo.querySelector('[data-xo="detectar"]')?.addEventListener("click", () => {
    const live = vista?.live ?? !!ctx.live;
    cerrarMonitores();
    guardarPreferencias({ ctx, detectar: true, ocultos: [] });
    pintar(cuerpo, { ...ctx, macStudio: true, live });
  });
  // eventos
  cuerpo.querySelector('[data-xo="xpace"]').addEventListener("change", (ev) => { S.sel = null; ctx.onElegirXpace(ev.target.value); });
  cuerpo.querySelector('[data-xo="basica"]').addEventListener("click", async () => {
    if (!S.gem?.gemelos.length) S.gem = null;
    const gg = await gemelos(ctx.fetch);
    if (cuerpo.isConnected && cuerpo.querySelector('[data-xo="xpace"]').value !== ctx.activo.id) return;
    const r = D.configuracionBasica(ctx.medida, gg.gemelos);
    S.aviso = r.faltan.length ? "No están en el catálogo de gemelos: " + r.faltan.join(", ") + "." : "";
    if (r.faltan.length) { pintar(cuerpo, ctx); return; }
    if (ctx.activo.id === "navegador") {
      ctx = { ...ctx, live: vista?.live ?? !!ctx.live };
      guardarPreferencias({ ctx, detectar: true, ocultos: [] });
      cerrarMonitores();
    }
    const nuevo = { ...r.disp, xpace: ctx.activo.id };
    guardar(ctx, nuevo); S.sel = nuevo.elementos.find((e) => e.estadoFold)?.id || null; S.pop = false; pintar(cuerpo, ctx);
  });
  cuerpo.querySelector('[data-xo="anadir"]').addEventListener("click", async () => { S.pop = !S.pop; pintar(cuerpo, ctx); if (S.pop && !S.gem) { await gemelos(ctx.fetch); pintar(cuerpo, ctx); } });
  const btn = (k, fn) => { const b = cuerpo.querySelector('[data-xo="' + k + '"]'); if (b) b.addEventListener("click", () => { fn(); pintar(cuerpo, ctx); }); };
  cuerpo.querySelector('[data-xo="panel"]')?.addEventListener("change", (ev) => {
    guardar(ctx, D.cambiarFold(disposicion(ctx), selEl.id, ev.target.value, fold));
    S.aviso = ""; pintar(cuerpo, ctx);
    cuerpo.querySelector('[data-xo="panel"]')?.focus();
  });
  btn("principal", () => guardar(ctx, D.marcarPrincipal(disposicion(ctx), S.sel)));
  btn("girar", () => guardar(ctx, D.girar(disposicion(ctx), S.sel)));
  btn("quitar", () => {
    if (vista?.detectar && D.BASICA_GEMELOS.includes(selEl?.gemelo)) {
      vista.ocultos = [...new Set([...vista.ocultos, selEl.gemelo])];
      guardarPreferencias(vista);
    }
    guardar(ctx, D.quitar(disposicion(ctx), S.sel)); S.sel = null;
  });
  btn("res", () => {
    const a = cuerpo.querySelector('[data-xo="ancho"]').value, b = cuerpo.querySelector('[data-xo="alto"]').value;
    guardar(ctx, D.fijarResolucion(disposicion(ctx), S.sel, a, b));
  });
  cuerpo.querySelectorAll(".xo-fila").forEach((li) => li.addEventListener("click", () => { S.sel = li.getAttribute("data-el"); pintar(cuerpo, ctx); }));
  cuerpo.querySelectorAll(".xo-edit input").forEach((i) => i.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Enter") cuerpo.querySelector('[data-xo="res"]').click(); }));
}

function pintarArea(area, d, num, ctx, cuerpo) {
  const W = area.clientWidth || 300, H = area.clientHeight || 140;
  const esc0 = D.escalaPara(d.elementos, W, H, 14);
  for (const e of d.elementos) {
    const t = D.tamano(e);
    const r = document.createElement("div");
    r.className = "xo-el" + (e.principal ? " pri" : "") + (e.id === S.sel ? " sel" : "") + (t.desconocido ? " desc" : "");
    r.setAttribute("data-el", e.id);
    r.setAttribute("role", "button"); r.tabIndex = 0;
    r.setAttribute("aria-label", num[e.id] + " · " + e.nombre + " · " + (e.estadoFold ? panelTxt(e) + " · " : "") + resTxt(e));
    r.style.left = Math.round(esc0.ox + e.x * esc0.k) + "px"; r.style.top = Math.round(esc0.oy + e.y * esc0.k) + "px";
    r.style.width = Math.max(10, Math.round(t.w * esc0.k)) + "px"; r.style.height = Math.max(10, Math.round(t.h * esc0.k)) + "px";
    r.innerHTML = '<b class="xo-num">' + num[e.id] + "</b>" + '<span class="xo-nom">' + esc(e.nombre) + "</span>" + indicador(e);
    area.appendChild(r);
    // el nombre solo se enseña si cabe entero (nada de «…» ni palabras partidas); si no, solo el número
    const nom = r.querySelector(".xo-nom");
    if (nom.scrollWidth > r.clientWidth - 6 || r.clientHeight < 34) nom.remove();
    arrastre(r, e, esc0, ctx, cuerpo);
  }
}

function arrastre(r, e, esc0, ctx, cuerpo) {
  let ini = null;
  r.addEventListener("pointerdown", (ev) => {
    if (ev.button) return;
    ev.preventDefault(); ev.stopPropagation();
    const k = r.getBoundingClientRect().width / (r.offsetWidth || 1) || 1;   // escala del escritorio Win95
    if (vista) vista.arrastrando = true;
    ini = { px: ev.clientX, py: ev.clientY, x: e.x, y: e.y, k, mov: false, id: ev.pointerId };
    try { r.setPointerCapture(ev.pointerId); } catch (_) {}
    if (S.sel !== e.id) { S.sel = e.id; cuerpo.querySelectorAll(".xo-el").forEach((x) => x.classList.toggle("sel", x === r)); }
  });
  r.addEventListener("pointermove", (ev) => {
    if (!ini) return;
    const dx = (ev.clientX - ini.px) / ini.k / esc0.k, dy = (ev.clientY - ini.py) / ini.k / esc0.k;
    if (!ini.mov && Math.abs(dx * esc0.k) + Math.abs(dy * esc0.k) < 3) return;
    ini.mov = true;
    const p = D.encajar(disposicion(ctx).elementos, e.id, ini.x + dx, ini.y + dy, 10 / esc0.k);
    r.style.left = Math.round(esc0.ox + p.x * esc0.k) + "px"; r.style.top = Math.round(esc0.oy + p.y * esc0.k) + "px";
    ini.dest = p;
  });
  const fin = () => {
    if (!ini) return; const i = ini; ini = null;
    if (vista) vista.arrastrando = false;
    if (i.mov && i.dest) {
      const res = D.mover(disposicion(ctx), e.id, i.dest.x, i.dest.y, 10 / esc0.k);
      S.aviso = res.ok ? "" : "Ahí pisaría a otro elemento: vuelve a su sitio.";
      if (res.ok) { delete res.ok; guardar(ctx, res); }
    }
    pintar(cuerpo, ctx);
  };
  r.addEventListener("lostpointercapture", fin); r.addEventListener("pointerup", fin); r.addEventListener("pointercancel", fin);
  r.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault(); ev.stopPropagation(); S.sel = e.id; pintar(cuerpo, ctx);
      (cuerpo.querySelector('[data-xo="panel"]') || cuerpo.querySelector('.xo-el[data-el="' + e.id + '"]'))?.focus();
      return;
    }
    const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!paso) return; ev.preventDefault(); ev.stopPropagation();
    const t = D.tamano(e); const k = ev.shiftKey ? 1 : 0.1;
    const res = D.mover(disposicion(ctx), e.id, e.x + paso[0] * t.w * k, e.y + paso[1] * t.h * k, 0);
    if (res.ok) { delete res.ok; guardar(ctx, res); }
    S.sel = e.id; pintar(cuerpo, ctx); const n = cuerpo.querySelector('.xo-el[data-el="' + e.id + '"]'); if (n) n.focus();
  });
}

function pintarPop(area, ctx, cuerpo) {
  const pop = document.createElement("div"); pop.className = "xo-pop"; pop.setAttribute("role", "listbox"); pop.setAttribute("aria-label", "Gemelos de ainimation.studio");
  const g = S.gem;
  let html = '<div class="xo-pop-t"><span>Añadir elemento · gemelos de ainimation.studio</span><button type="button" class="x" data-xo="cerrarpop" title="Cerrar">×</button></div>';
  if (!g) html += '<div class="xo-vacio">Cargando los gemelos…</div>';
  else if (!g.gemelos.length) html += '<div class="xo-vacio">No se pudo leer el catálogo de gemelos.</div>';
  else html += '<ul>' + g.gemelos.map((x) => {
    const det = x.tipo === "grupo" ? "grupo: " + (x.dispositivos || []).map((id) => { const y = g.gemelos.find((z) => z.id === id); return y ? y.nombre : id; }).join(" + ") : (ETQ[x.tipo] || x.tipo) + " · " + (x.resolucion ? x.resolucion.ancho + "×" + x.resolucion.alto : "resolución desconocida");
    return '<li><button type="button" class="xo-g" role="option" data-gem="' + esc(x.id) + '"><span class="xo-t">' + esc(x.nombre) + '</span><span class="xo-m">' + esc(det) + "</span></button></li>";
  }).join("") + "</ul>";
  pop.innerHTML = html;
  area.appendChild(pop);
  pop.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  pop.querySelector('[data-xo="cerrarpop"]').addEventListener("click", () => { S.pop = false; pintar(cuerpo, ctx); });
  pop.querySelectorAll("[data-gem]").forEach((b) => b.addEventListener("click", () => {
    const x = g.gemelos.find((z) => z.id === b.getAttribute("data-gem")); if (!x) return;
    const antes = new Set(disposicion(ctx).elementos.map((e) => e.id));
    const nd = D.anadirGemelo(disposicion(ctx), x, g.gemelos);
    guardar(ctx, nd); S.pop = false; S.aviso = "";
    const nuevo = nd.elementos.find((e) => !antes.has(e.id)); if (nuevo) S.sel = nuevo.id;
    pintar(cuerpo, ctx);
  }));
  pop.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); S.pop = false; pintar(cuerpo, ctx); } });
}

/** Solo para tests: estado interno. */
export function _estado() { return S; }
