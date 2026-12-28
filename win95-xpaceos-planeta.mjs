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
import { MAQUINAS_PLANETA, maquinaPlaneta, pantallaPlaneta, textoClasePlaneta } from "./win95-xpaceos-lib.mjs?v=20261228-plantilla1";
import { rotuloPrevio } from "./win95-streamdeck-previo-lib.mjs";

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
    imagenes: {}, hashes: {}, timer: null, cargando: false };
}

async function cargar(v, repintar) {
  const p = v.planeta;
  if (!p || p.cargando) return;
  p.cargando = true;
  const f = v.ctx.fetch || fetch;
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
      const r = await f("/api/win95/previo", { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
      if (r.status === 401 || r.status === 403) { p.previoSinSesion = true; p.previos = null; }
      else if (r.ok) {
        const d = await r.json();
        p.previoSinSesion = false;
        p.previos = d?.ok ? d.pantallas || null : null;
        if (p.previos) for (const m of MAQUINAS_PLANETA) {
          const k = m.id.slice(-2), s = p.previos[k];
          if (s?.vivo && s.imagen && s.hash && s.hash !== p.hashes[k]) {
            try {
              const img = await f("/api/win95/previo?p=" + k, { credentials: "same-origin", cache: "no-store" });
              if (img.ok) {
                const b = await img.blob();
                const viejo = p.imagenes[k];
                p.imagenes[k] = URL.createObjectURL(b);
                p.hashes[k] = s.hash;
                if (viejo) setTimeout(() => URL.revokeObjectURL(viejo), 2000);
              }
            } catch {}
          } else if (s && !(s.vivo && s.imagen) && p.imagenes[k]) {
            URL.revokeObjectURL(p.imagenes[k]); delete p.imagenes[k]; delete p.hashes[k];
          }
        }
      }
    } catch {}
  } finally {
    p.cargando = false;
    if (v.planeta === p) repintar();
  }
}

export function arrancarPlaneta(v, repintar) {
  if (v.planeta) return;
  const p = v.planeta = crearPlaneta();
  const tick = () => {
    if (v.planeta !== p) return;
    if (!document.hidden && v.cuerpo.isConnected) cargar(v, repintar);
    p.timer = setTimeout(tick, PLANETA_REFRESCO_MS);
  };
  tick();
}

export function pararPlaneta(v) {
  const p = v?.planeta;
  if (!p) return;
  clearTimeout(p.timer);
  for (const u of Object.values(p.imagenes)) try { URL.revokeObjectURL(u); } catch {}
  v.planeta = null;
}

/** Rótulo corto de cada pantalla calcada sobre la foto: nombre, tipo y estado real del equipo. */
function dibujo(e, m, p) {
  const q = pantallaPlaneta(e);
  const k = m.id.slice(-2);
  const url = p?.imagenes?.[k];
  const fondo = url ? ' style="background-image:url(&quot;' + esc(url) + '&quot;)"' : "";
  return '<span class="xo-pl" data-clase="' + esc(q?.clase || "") + '" aria-hidden="true"' + fondo + '>' +
    '<span class="xo-pl-tipo">' + esc(textoClasePlaneta(q)) + '</span><span class="xo-pl-estado">' + esc(estadoCortoMaquina(m.id, p)) + '</span></span>';
}

/** Pinta las máquinas en el lienzo y completa sus filas de la tabla. */
export function pintarPlaneta(cuerpo, d, v) {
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
        if (caja.closest(".xo-area")?.classList.contains("xo-con-plantilla")) { if (!nom.dataset.largo) nom.dataset.largo = nom.textContent; nom.textContent = corto; }
        else if (nom.dataset.largo) { nom.textContent = nom.dataset.largo; delete nom.dataset.largo; }
      }
      caja.dataset.info = e.nombre + " · Planeta · " + textoClasePlaneta(pantallaPlaneta(e)) + "\n" + estadoMaquina(m.id, p);
      caja.title = caja.dataset.info;
    }
    const tr = cuerpo.querySelector('.xo-fila[data-el="' + e.id + '"]');
    if (!tr) continue;
    const eq = p?.equipos?.[m.id];
    const celdas = tr.cells;
    const poner = (i, txt, titulo) => { const td = celdas[i]; if (!td) return; const dst = td.querySelector("[data-monitor]") || td; if (dst.textContent !== txt) dst.textContent = txt; if (titulo) td.title = titulo; };
    const mini = celdas[0]?.querySelector(".xo-miniatura");
    if (mini) {
      const url = p?.imagenes?.[m.id.slice(-2)];
      mini.style.backgroundImage = url ? 'url("' + url + '")' : "";
      mini.classList.toggle("xo-pl-mini", !!url);
      const sp = mini.querySelector("span"); if (sp) sp.textContent = url ? "" : "—";
    }
    poner(1, e.nombre);
    const estado = estadoMaquina(m.id, p);
    poner(2, estado);
    const marca = celdas[2]?.querySelector("[data-monitor]");
    if (marca) marca.dataset.estado = senalMaquina(m.id, p);
    for (const i of [3, 4, 5, 7]) poner(i, "—", "Sin dato: esta máquina no publica ese dato en XpaceOS");
    const visto = eq && Number.isFinite(eq.haceS) && p?.equiposAhora ? p.equiposAhora - eq.haceS * 1000 : null;
    if (visto) {
      const hora = new Date(visto).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", second: "2-digit" });
      poner(6, hora + " (hace " + hace(eq.haceS) + ")", "Último latido según /api/win95/equipos · hora de Madrid");
    } else poner(6, "—");
    poner(8, "—", "Resolución no registrada para esta máquina");
    const q = pantallaPlaneta(e);
    poner(9, q?.clase === "vertical" ? "vertical" : "horizontal", textoClasePlaneta(q));
    poner(10, textoClasePlaneta(pantallaPlaneta(e)));
    poner(12, eq?.agentes?.length ? "Agentes: " + eq.agentes.join(", ") : "—");
  }
}

export const esPlaneta = (ctx) => ctx?.activo?.id === "planeta";
