/** Confirmación y transferencia visibles en cada pantalla de XpaceOS (30-dic-2026, 12:51 CET). */
import { grupoPrevios } from "./win95-xpaceos-previo.mjs?v=20270101-segmentador-v3";

export const ESPERA_ENTREGA_MS = 15000;

export function modeloEnvio(a, nombre, inicio, ahora = Date.now(), fin = 0) {
  if (!a) return null;
  if (a.estado === "ok") {
    if (fin && ahora - fin > 6000) return null;
    const cache = a.resultado === "h" || (!a.resultado && a.motivo === "Emitiendo; ya estaba descargado");
    return { fase: "fin", entrega: "✓ Entregado a " + nombre, texto: cache ? "Ya en el equipo · emitiendo" : "▶ Emitiendo", barra: false, reintentar: false };
  }
  if (a.estado === "fallo") {
    return { fase: "fallo", entrega: a.entregado ? "✓ Entregado a " + nombre : "⚠ Sin confirmación", texto: a.motivo || "El player no confirmó la orden", barra: false, reintentar: true };
  }
  if (a.entregado || a.estado === "descargando") {
    if (a.estado === "descargando" && a.descarga && Number(a.descarga.pct) > 0) {
      const pct = Math.max(0, Math.min(100, Math.round(Number(a.descarga.pct))));
      return { fase: "transfiriendo", entrega: "✓ Entregado a " + nombre, texto: "Transfiriendo… " + pct + "%", barra: true, pct, reintentar: false };
    }
    return { fase: "transfiriendo", entrega: "✓ Entregado a " + nombre, texto: "Transfiriendo…", barra: true, pct: null, reintentar: false };
  }
  if (ahora - inicio >= ESPERA_ENTREGA_MS) {
    return { fase: "fallo", entrega: "⚠ " + nombre + " no confirma", texto: "El player no ha confirmado la recepción en " + Math.round(ESPERA_ENTREGA_MS / 1000) + " s", barra: false, reintentar: true };
  }
  return { fase: "enviando", entrega: "Enviando a " + nombre + "…", texto: "Esperando confirmación del player", barra: false, reintentar: false };
}

function n(tag, text, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function barra(m) {
  if (!m.barra) return null;
  const b = n("span", null, "xo-envio-barra" + (m.pct == null ? " indeterminada" : ""));
  b.setAttribute("role", "progressbar");
  b.setAttribute("aria-label", "Transferencia del contenido");
  b.setAttribute("aria-valuemin", "0"); b.setAttribute("aria-valuemax", "100");
  if (m.pct != null) b.setAttribute("aria-valuenow", String(m.pct));
  const i = n("i");
  if (m.pct != null) i.style.width = m.pct + "%";
  b.appendChild(i);
  return b;
}
function botones(m, id, reintentar) {
  const out = [];
  if (m.reintentar) {
    const b = n("button", "Reintentar");
    b.type = "button";
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); reintentar(id); });
    out.push(b);
  }
  return out;
}

function idElemento(el) {
  return el.classList.contains("xo-grande") ? String(el.dataset.el || "").slice(5) : el.dataset.el;
}
export function destinosDom(cuerpo, id) {
  if (!cuerpo) return [];
  return [...cuerpo.querySelectorAll(".xo-area > .xo-el[data-el],.xo-grande[data-el],.xo-fila[data-el]")].filter((el) => idElemento(el) === id);
}

export function destellar(cuerpo, ids) {
  if (typeof document === "undefined") return;
  for (const id of ids) for (const el of destinosDom(cuerpo, id)) {
    el.classList.remove("xo-envio-flash");
    void el.offsetWidth;
    el.classList.add("xo-envio-flash");
    setTimeout(() => el.classList.remove("xo-envio-flash"), 1400);
  }
}

let capa = null;
const tarjetas = new Map();

function visible(el, cuerpo) {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2));
  const cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
  if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
  const area = el.closest(".xo-area");
  if (area) {
    const a = area.getBoundingClientRect();
    if (cy < a.top || cy > a.bottom || cx < a.left || cx > a.right) return false;
  }
  const arriba = document.elementFromPoint(cx, cy);
  if (!arriba) return true;
  return el.contains(arriba) || !!arriba.closest?.(".xo-envio-tarjeta") || !!arriba.closest?.(".xo-arrastre-fantasma");
}

export function pintarEnvios(cuerpo, ordenes, reintentar, cerrar) {
  if (typeof document === "undefined") return;
  const ahora = Date.now(), vivos = new Set(), filasVivas = new Set();
  if (!capa || !capa.isConnected) {
    capa = n("div", null, "xo-envio-capa");
    document.body.appendChild(capa);
    tarjetas.clear();
  }
  for (const [id, o] of ordenes) {
    const a = o.acuses[id];
    const nombre = a?.nombre || id;
    const m = modeloEnvio(a, nombre, o.inicio, ahora, o.fines?.[id] || 0);
    if (!m) continue;
    vivos.add(id);
    const els = destinosDom(cuerpo, id);
    const host = els.find((x) => x.classList.contains("xo-el") && visible(x, cuerpo)) ||
      els.find((x) => x.classList.contains("xo-grande") && visible(x, cuerpo));
    const detalle = o.pieza?.segmentos?.length && m.fase === "transfiriendo" ? "Se transfiere el archivo completo" : "";
    const firma = JSON.stringify([o.token, m, detalle]);
    let t = tarjetas.get(id);
    if (!t || t.firma !== firma) {
      const card = t?.card || n("div", null, "xo-envio-tarjeta");
      card.dataset.pantalla = id;
      card.dataset.fase = m.fase;
      card.setAttribute("role", m.fase === "fallo" ? "alert" : "status");
      const cuerpoTxt = n("div", null, "xo-envio-texto");
      cuerpoTxt.append(n("div", m.entrega, "xo-envio-entrega"), n("div", m.texto, "xo-envio-estado"));
      if (detalle) cuerpoTxt.append(n("div", detalle, "xo-envio-detalle"));
      const b = barra(m); if (b) cuerpoTxt.append(b);
      const acciones = botones(m, id, reintentar);
      if (m.fase === "fallo") {
        const x = n("button", "×"); x.type = "button"; x.setAttribute("aria-label", "Cerrar aviso");
        x.onclick = (e) => { e.stopPropagation(); cerrar(id); };
        acciones.push(x);
      }
      if (acciones.length) { const ac = n("div", null, "xo-envio-acciones"); ac.append(...acciones); cuerpoTxt.append(ac); }
      // Reutiliza la miniatura si es la misma orden.
      let thumb = t && t.token === o.token ? card.querySelector(".xo-previo") : null;
      if (!thumb) thumb = grupoPrevios(o.pieza || {}, true);
      card.replaceChildren(thumb, cuerpoTxt);
      if (!card.isConnected) capa.appendChild(card);
      t = { card, firma, token: o.token };
      tarjetas.set(id, t);
    }
    t.card.hidden = !host;
    if (host) {
      const r = host.getBoundingClientRect();
      const w = t.card.offsetWidth || 220, h = t.card.offsetHeight || 60;
      const left = Math.max(2, Math.min(innerWidth - w - 2, r.left + r.width / 2 - w / 2));
      const top = Math.max(2, Math.min(innerHeight - h - 2, r.top + r.height / 2 - h / 2));
      t.card.style.left = Math.round(left) + "px";
      t.card.style.top = Math.round(top) + "px";
    }

    for (const row of els.filter((x) => x.classList.contains("xo-fila"))) {
      const tabla = row.closest("table");
      const cabeceras = tabla ? [...tabla.querySelectorAll("thead th")] : [];
      for (const clave of ["estado", "titulo"]) {
        let idx = cabeceras.findIndex((th) => th.querySelector("[data-orden]")?.dataset.orden === clave);
        if (idx < 0) idx = clave === "estado" ? 2 : 13;
        const td = row.cells?.[idx];
        if (!td) continue;
        filasVivas.add(td);
        let f = td.querySelector(":scope > .xo-envio-fila");
        if (!f) { f = n("span", null, "xo-envio-fila"); td.appendChild(f); }
        if (f._firma !== firma) {
          f._firma = firma;
          f.dataset.fase = m.fase;
          const texto = n("span", m.texto);
          f.replaceChildren(texto);
          if (detalle) f.appendChild(n("span", " · archivo completo", "xo-envio-detalle"));
          const b = barra(m); if (b) f.appendChild(b);
          if (clave === "estado") f.append(...botones(m, id, reintentar));
        }
      }
      row.classList.add("xo-envio-marcado");
      row.dataset.envio = m.fase;
    }
  }
  for (const [id, t] of tarjetas) if (!vivos.has(id)) { t.card.remove(); tarjetas.delete(id); }
  if (cuerpo) {
    for (const f of cuerpo.querySelectorAll(".xo-envio-fila")) if (!filasVivas.has(f.parentElement)) f.remove();
    for (const row of cuerpo.querySelectorAll(".xo-fila.xo-envio-marcado")) {
      if (!vivos.has(row.dataset.el)) { row.classList.remove("xo-envio-marcado"); delete row.dataset.envio; }
    }
  }
}

export const CSS_ENVIO = [
".xo-envio-capa{position:fixed;inset:0;pointer-events:none;z-index:2147481000}",
".xo-envio-tarjeta{position:fixed;display:flex;align-items:center;gap:6px;width:285px;max-width:calc(100vw - 4px);box-sizing:border-box;padding:4px;background:#ffffe1;color:#000;border:2px outset #fff;box-shadow:2px 2px 0 #0008;font:12px 'MS Sans Serif',Tahoma,Arial,sans-serif;pointer-events:none}",
".xo-envio-tarjeta[hidden]{display:none}.xo-envio-tarjeta[data-fase=fin],.xo-envio-tarjeta[data-fase=transfiriendo]{background:#e2f7dc}",
".xo-envio-tarjeta[data-fase=fallo]{background:#ffdddd;color:#800000;border-color:#b00000}",
".xo-envio-texto{flex:1;min-width:0}.xo-envio-entrega{font-weight:bold;line-height:15px}.xo-envio-estado{line-height:15px;overflow-wrap:anywhere}",
".xo-envio-detalle{font-size:10px;line-height:13px;color:#444}",
".xo-envio-acciones{display:flex;gap:4px;margin-top:3px}.xo-envio-acciones button,.xo-envio-fila button{pointer-events:auto;cursor:pointer;background:#c0c0c0;color:#000;border:2px outset #fff;font:12px Tahoma,Arial,sans-serif;padding:0 5px}",
".xo-envio-barra{display:block;position:relative;height:3px;width:100%;min-width:60px;margin-top:3px;background:#fff;border:1px solid #7a9a70;box-sizing:content-box;overflow:hidden}",
".xo-envio-barra i{display:block;height:100%;background:#16a034;transition:width .2s linear}",
".xo-envio-barra.indeterminada i{width:35%;animation:xo-envio-avanza 1.1s linear infinite}",
".xo-envio-fila{display:flex;flex-wrap:wrap;align-items:center;gap:1px 4px;margin-top:2px;font-size:11px;font-weight:bold;color:#004d00;white-space:normal}",
".xo-envio-fila[data-fase=fallo]{color:#a00000}",
"#xpw tr.xo-envio-marcado>td{background:#e8f6e2!important;color:#000!important}",
"#xpw tr.xo-envio-marcado[data-envio=fallo]>td{background:#ffe5e5!important;color:#700!important}",
"#xpw .xo-el.xo-envio-flash,#xpw .xo-grande.xo-envio-flash{animation:xo-envio-flash .45s ease-in-out 3;z-index:7}",
"#xpw tr.xo-envio-flash>td{animation:xo-envio-flash .45s ease-in-out 3}",
"@keyframes xo-envio-flash{0%,100%{outline:3px solid #00ff00;outline-offset:-3px}50%{outline:4px solid #ffff00;outline-offset:-1px;box-shadow:inset 0 0 0 1000px rgba(255,255,0,.35)}}",
"@keyframes xo-envio-avanza{from{transform:translateX(-100%)}to{transform:translateX(300%)}}",
"@media(prefers-reduced-motion:reduce){.xo-envio-barra.indeterminada i{animation-duration:2.4s}#xpw .xo-el.xo-envio-flash{animation:none;outline:3px solid #00ff00}}"
].join(String.fromCharCode(10));
