/** Plano y tabla del Xpacio Mix: un escritorio con el MBP14 en el centro y los Fold a ambos lados. */
import { montarDespertar } from "./win95-xpaceos-despertar-ui.mjs?v=20270102-despertar1";
import { dispositivoMix, API_MIX } from "./win95-xpaceos-mix.mjs";
import { columnas } from "./win95-xpaceos-hoja.mjs?v=20261230-audio1";
import { consultarEmision } from "./win95-xpaceos-emision.mjs?v=20261229-mando1";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const indice = (k) => columnas.findIndex(([c]) => c === k);
const hora = (t) => new Date(t).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", second: "2-digit" });

function estilos() {
  if (typeof document === "undefined" || document.getElementById("xo-mix-css")) return;
  const s = document.createElement("style");
  s.id = "xo-mix-css";
  s.textContent = [
    "#xpw .xo-area.xo-mix-escritorio,#xpw .xo-area.xo-mix-escritorio.xo-con-plantilla{background:#d8cbb4}",
    "#xpw .xo-area.xo-mix-escritorio{background:linear-gradient(#e8dfcf,#cdbb9f);box-shadow:inset 0 0 0 5px #a58b68,inset 0 0 0 7px #806749}",
    "#xpw .xo-area.xo-mix-escritorio.xo-con-plantilla{background:#d8cbb4}",
    ".xo-mix-rotulo{position:absolute;left:12px;top:8px;z-index:1;padding:1px 6px;background:#fff8;color:#3c3024;font:bold 11px Tahoma,Arial,sans-serif;pointer-events:none}",
    "#xpw .xo-el.xo-mix{display:flex;flex-direction:column;overflow:hidden;background:#173b75;color:#fff}",
    "#xpw .xo-el.xo-mix-movil{border:3px solid #222;border-radius:10px;box-shadow:0 4px 0 #0005}",
    "#xpw .xo-el.xo-mix-mbp14{border:4px solid #4b4b4b;border-bottom:10px solid #6b6b6b;border-radius:6px 6px 2px 2px;box-shadow:0 5px 0 #0005}",
    "#xpw .xo-el.xo-mix .xo-nom{font-weight:bold}",
    "#xpw .xo-el.xo-mix>.xo-num{position:static;flex:none;display:block;text-align:center;margin:0;padding:0;line-height:13px}",
    "#xpw .xo-el.xo-mix>.xo-nom{position:static;flex:none;display:block;text-align:center;margin:0;padding:0;line-height:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}",
    "#xpw .xo-el.xo-mix>[hidden]{display:none!important}",
    "#xpw .xo-el.xo-mix-movil .xo-mix-tipo{display:none}",
    "#xpw .xo-el.xo-mix-movil .xo-mix-info{gap:3px;padding:1px 2px;font-size:10px;line-height:12px}",
    "#xpw .xo-el.xo-mix-movil .xo-mix-estado{gap:3px;line-height:12px}",
    "#xpw .xo-el.xo-mix.xo-mini .xo-mix-info{display:none}",
    "#xpw .xo-el.xo-mix .xo-tv{display:none}",
    "#xpw .xo-el.xo-mix .xo-mix-info{flex:1 1 auto;min-height:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:3px 6px;text-align:center;box-sizing:border-box;pointer-events:none;font:11px/13px Tahoma,Arial,sans-serif;color:#fff;position:relative;z-index:3}",
    "#xpw .xo-el.xo-mix.xo-con-previo .xo-mix-info{justify-content:flex-end;text-shadow:0 0 3px #000,0 1px 2px #000}",
    "#xpw .xo-el.xo-mix .xo-mix-estado{display:inline-flex;align-items:center;justify-content:center;gap:5px;font-weight:bold}",
    "#xpw .xo-el.xo-mix .xo-mix-dot{display:inline-block;flex:none;width:8px;height:8px;border-radius:50%;background:#c0c0c0;border:1px solid #333}",
    "#xpw .xo-el.xo-mix .xo-mix-dot[data-estado=en-linea]{background:#00ff00}",
    "#xpw .xo-el.xo-mix .xo-mix-dot[data-estado=fuera]{background:#d00000}",
    "#xpw .xo-el.xo-mix .xo-mix-titulo{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#xpw .xo-el.xo-mix.xo-mini .xo-mix-info{display:none}"
  ].join("\n");
  document.head.appendChild(s);
}

export async function cargarMix(v) {
  const p = v.planeta;
  if (!p || p.cargando) return;
  p.cargando = true;
  const f = v.ctx.fetch || fetch;
  try {
    const [equipo] = await Promise.all([
      (async () => {
        try {
          const r = await f("/api/win95/equipos", { cache: "no-store", headers: { accept: "application/json" } });
          const d = r.ok ? await r.json() : null;
          return d?.ok && Array.isArray(d.equipos) ? d.equipos.find((e) => e.id === "mbp14") || null : null;
        } catch { return null; }
      })(),
      consultarEmision(p.emision, f, null),
    ]);
    if (v.planeta !== p) return;
    p.equipos = equipo ? { mbp14: equipo } : {};
    p.equiposCargados = true;
    p.equiposAhora = Date.now();
    p.previoSinSesion = !!p.emision.sinPermiso;
  } finally { p.cargando = false; }
  if (v.planeta === p) p.repintar?.();
}

export function estadoMix(e, p) {
  const x = p?.emision?.players?.[e.id];
  const eq = e.id === "mix-mbp14" ? p?.equipos?.mbp14 : null;
  if (x?.vivo) return { codigo: "en-linea", texto: x.pausa ? "En pausa" : "En línea · En emisión" };
  if (x?.conectado || eq?.estado === "en-linea") return { codigo: "en-linea", texto: "En línea" };
  if (!p?.equiposCargados) return { codigo: "", texto: "Buscando…" };
  if (eq?.estado === "fuera") return { codigo: "fuera", texto: "Fuera de línea" };
  if (x) return { codigo: "fuera", texto: "Sin señal del player" };
  return { codigo: "", texto: p?.emision?.sinPermiso ? "Requiere sesión" : "Sin dato" };
}

function cartel(e, p) {
  const x = p?.emision?.players?.[e.id];
  return x?.vivo && x.id ? API_MIX + "?poster=" + encodeURIComponent(e.id) + "&i=" + encodeURIComponent(x.id) : "";
}

export function pintarMix(cuerpo, d, v) {
  if (d.xpace === "mix") montarDespertar(cuerpo);
  estilos();
  const p = v?.ctx?.activo?.id === "mix" ? v.planeta : null;
  const area = cuerpo.querySelector('[data-xo="area"]');
  if (area) {
    area.classList.add("xo-mix-escritorio");
    if (!area.querySelector(":scope > .xo-mix-rotulo")) {
      const r = document.createElement("span");
      r.className = "xo-mix-rotulo";
      r.textContent = "Escritorio Mix";
      area.prepend(r);
    }
  }
  for (const e of d.elementos) {
    const m = dispositivoMix(e);
    if (!m) continue;
    const x0 = p?.emision?.players?.[e.id];
    const x = x0?.vivo ? x0 : null;
    const eq = e.id === "mix-mbp14" ? p?.equipos?.mbp14 : null;
    const st = estadoMix(e, p);
    const tipo = m.tipo === "movil" ? "Móvil plegable" : "Portátil";
    const agentes = eq?.agentes?.length ? "Agentes: " + eq.agentes.join(", ") : "";
    const caja = cuerpo.querySelector('.xo-el[data-el="' + e.id + '"]');
    if (caja) {
      caja.classList.add("xo-mix", "xo-" + m.id, m.tipo === "movil" ? "xo-mix-movil" : "xo-mix-portatil");
      caja.classList.remove("desc");
      let info = caja.querySelector(":scope > .xo-mix-info");
      if (!info) {
        info = document.createElement("span");
        info.className = "xo-mix-info";
        caja.append(info);
      }
      const html = '<span class="xo-mix-tipo">' + esc(tipo) + '</span><span class="xo-mix-estado"><i class="xo-mix-dot" data-estado="' + st.codigo + '"></i><span>' + esc(st.texto) + '</span></span>' +
        (x?.titulo || agentes ? '<span class="xo-mix-titulo">' + esc(x?.titulo || agentes) + '</span>' : "");
      if (info._html !== html) { info.innerHTML = html; info._html = html; }
      const nom = caja.querySelector(".xo-nom");
      if (nom && m.tipo === "movil" && e.nombre === m.nombre) {
        const corto = m.id === "mix-fold5" ? "Fold 5" : "Fold 8";
        if (nom.textContent !== corto) nom.textContent = corto;
      }
      if (nom) nom.hidden = caja.clientHeight < 34;
      info.hidden = m.tipo === "movil" ? (caja.clientHeight < 150 || caja.clientWidth < 110) : caja.clientHeight < 85;
      caja.dataset.estado = st.codigo === "en-linea" ? "conectado" : st.codigo === "fuera" ? "desconectado" : "desconocido";
      caja.title = [e.nombre, "Mix", st.texto, x?.titulo, agentes].filter(Boolean).join(" · ");
    }
    const tr = cuerpo.querySelector('.xo-fila[data-el="' + e.id + '"]');
    if (!tr) continue;
    const celdas = tr.cells;
    const poner = (k, val) => {
      const i = typeof k === "number" ? k : indice(k), td = celdas[i];
      if (!td) return;
      const hay = val !== null && val !== undefined && val !== "";
      const txt = hay ? String(val) : "—";
      const dst = td.querySelector("[data-monitor]") || td;
      if (dst.textContent !== txt) dst.textContent = txt;
      td.classList.toggle("xo-sin", !hay);
    };
    poner(1, e.nombre);
    poner("estado", st.texto);
    const marca = celdas[indice("estado")]?.querySelector("[data-monitor]");
    if (marca) { marca.dataset.estado = st.codigo === "en-linea" ? "conectado" : st.codigo === "fuera" ? "desconectado" : "desconocido"; marca.removeAttribute("title"); }
    tr.title = caja?.title || e.nombre;
    poner("playlist", x?.playlist);
    const pl = celdas[indice("playlist")];
    if (pl?.dataset) pl.dataset.xoPlaylist = "1";
    poner("total", x?.total);
    poner("descargados", x?.descargados);
    const env = p?.emision?.orden?.pantallas?.[e.id]?.enviado;
    poner("envio", env ? hora(env) : null);
    const flota = eq && Number.isFinite(eq.haceS) && p?.equiposAhora ? p.equiposAhora - eq.haceS * 1000 : 0;
    const visto = Math.max(flota, Number(x0?.ultimaSenal) || 0, Number(x0?.visto) || 0);
    const edad = visto ? Math.max(0, Math.round((Date.now() - visto) / 1000)) : null;
    const desde = edad == null ? "" : edad < 90 ? Math.round(edad) + " s" : edad < 5400 ? Math.round(edad / 60) + " min" : Math.round(edad / 3600) + " h";
    poner("hora", visto ? hora(visto) + " (hace " + desde + ")" : null);
    const reg = e.resolucion;
    const res = x?.ancho && x?.alto ? x.ancho + "×" + x.alto : reg ? (e.rot === 90 ? reg.alto + "×" + reg.ancho : reg.ancho + "×" + reg.alto) : null;
    poner("res", res);
    const w = e.rot === 90 ? (e.alto || m.dibujo[3]) : (e.ancho || m.dibujo[2]);
    const h = e.rot === 90 ? (e.ancho || m.dibujo[2]) : (e.alto || m.dibujo[3]);
    poner("orientacion", h > w ? "vertical" : "horizontal");
    poner("tipo", tipo);
    poner("titulo", x?.titulo || agentes);
    if (tr._datos) Object.assign(tr._datos, {
      nombre: e.nombre, estado: st.texto, playlist: x?.playlist ?? null, total: x?.total ?? null,
      descargados: x?.descargados ?? null, hora: visto || null, envio: env || null,
      titulo: x?.titulo || agentes || null,
      ...(res ? { res: Number(res.split("×")[0]) * Number(res.split("×")[1]), resTxt: res } : {}),
    });
    const mini = celdas[0]?.querySelector(".xo-miniatura");
    if (mini) {
      const url = cartel(e, p);
      mini.style.backgroundImage = url ? 'url("' + url + '")' : "";
      mini.classList.toggle("xo-pl-mini", !!url);
      const sp = mini.querySelector(":scope > span");
      if (sp) sp.textContent = url ? "" : p?.previoSinSesion ? "Con sesión" : "—";
    }
  }
}

export function pintarPrevioMix(cuerpo, d, v, activo) {
  const p = v?.ctx?.activo?.id === "mix" ? v.planeta : null;
  if (p) p.previoActivo = !!activo;
  for (const caja of cuerpo.querySelectorAll(".xo-area > .xo-el")) {
    const e = d.elementos.find((x) => x.id === caja.dataset.el);
    let capa = caja.querySelector(":scope > .xo-previo");
    if (!activo || !e) { capa?.remove(); caja.classList.remove("xo-con-previo"); continue; }
    const url = dispositivoMix(e) ? cartel(e, p) : "";
    const texto = p?.previoSinSesion ? "Previo solo con sesión" : "Sin previo en vivo";
    if (!capa) {
      capa = document.createElement("span");
      capa.className = "xo-previo";
      capa.setAttribute("aria-hidden", "true");
      caja.append(capa);
    }
    caja.classList.add("xo-con-previo");
    capa.dataset.fuente = url ? "cartel" : "sin";
    const html = url ? '<img alt="" draggable="false" src="' + esc(url) + '"><i class="xo-previo-pie">cartel de la pieza</i>' : '<i class="xo-previo-txt">' + esc(texto) + "</i>";
    if (capa._html !== html) { capa.innerHTML = html; capa._html = html; }
  }
}
