/** Sonido por pantalla y energía exclusiva de los Philips verticales (Carlos, 30-dic-2026). */
export const CANALES_AUDIO = Object.freeze({
  "planeta-admiranext01": "AdmiraNeXT01",
  "planeta-admiranext01-v": "V01",
  "planeta-admiranext02-b": "AdmiraNeXT02 · Der",
  "planeta-admiranext03": "AdmiraNeXT03",
  "planeta-admiranext03-v": "V03",
  "planeta-admiranext04-b": "AdmiraNeXT04 · Der",
  "planeta-admiranext05": "AdmiraNeXT05",
  "planeta-admiranext05-v": "V05",
});
export const tieneAudio = (id) => typeof id === "string" && Object.hasOwn(CANALES_AUDIO, id);
export function monitorVertical(id) {
  const m = /^planeta-admiranext(0[135])-v$/.exec(String(id || ""));
  return m ? "V" + m[1] : null;
}
let observador = null, programado = false;
let audio = {};
let ultimo = 0, leyendo = null, timer = null, raiz = null, fetcher = null, generacion = 0;
const enviando = new Set();

function nodo(tag, texto, clase) {
  const n = document.createElement(tag);
  if (texto != null) n.textContent = texto;
  if (clase) n.className = clase;
  return n;
}
function info(id) {
  const a = audio[id] || { sonido: false, estado: "defecto" };
  const base = a.sonido ? "Sonido activado" : "Silenciado";
  const extra = a.estado === "defecto" ? " (por defecto)" : a.estado === "enviado" ? " · esperando acuse del player" : a.estado === "fallo" ? " · " + a.motivo : "";
  return { icono: a.sonido ? "🔊" : "🔇", titulo: base + extra, a };
}
export function pintarIconosAudio(cuerpo = raiz) {
  if (!cuerpo || typeof document === "undefined") return;
  for (const el of cuerpo.querySelectorAll(".xo-area .xo-el,.xo-fila")) {
    const id = el.dataset.el;
    if (!tieneAudio(id)) continue;
    const mapa = el.classList.contains("xo-el");
    const celda = mapa ? null : el.cells?.[1];
    const host = mapa ? el : (celda?.querySelector("[data-monitor]") || celda);
    if (!host) continue;
    let b = host.querySelector(":scope > .xo-audio");
    if (!b) {
      b = nodo("span", "", "xo-audio");
      if (mapa) b.setAttribute("style", "position:absolute;right:3px;bottom:2px;font-size:13px;line-height:16px;background:#fff;border:1px solid #808080;padding:0 2px;pointer-events:none;z-index:5");
      else b.setAttribute("style", "display:inline-block;margin-left:4px;white-space:nowrap");
      host.appendChild(b);
    }
    const x = info(id);
    const texto = x.icono + (x.a.estado === "enviado" ? "…" : x.a.estado === "fallo" ? "!" : "");
    if (b.textContent !== texto) b.textContent = texto;
    b.title = CANALES_AUDIO[id] + ": " + x.titulo;
    b.setAttribute("aria-label", b.title);
    b.dataset.audio = x.a.sonido ? "on" : "off";
  }
}
async function pedir(f, url, body) {
  try {
    const r = await (f || fetch)(url, body
      ? { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify(body) }
      : { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } });
    const d = await r.json().catch(() => ({}));
    return { ok: !!(r.ok && d && d.ok), status: r.status, d: d || {} };
  } catch { return { ok: false, status: 0, d: { motivo: "Sin conexión con admira.live." } }; }
}
function aplicar(d) {
  for (const [id, a] of Object.entries(d.audio || {})) {
    if (!tieneAudio(id)) continue;
    const prev = audio[id];
    if (prev && prev.t > a.t) continue;
    audio[id] = a;
  }
  pintarIconosAudio();
}
export async function cargarAudio(f = fetcher) {
  if (leyendo) return leyendo;
  const g = generacion;
  ultimo = Date.now();
  leyendo = (async () => {
    const r = await pedir(f, "/api/win95/xpaceos-emision?audio=1");
    if (r.ok && g === generacion) aplicar(r.d);
    else if (r.status === 401 || r.status === 403) { audio = {}; pintarIconosAudio(); }
    leyendo = null;
    return r;
  })();
  return leyendo;
}
export function montarAudio(cuerpo, ctx) {
  if (typeof document === "undefined") return;
  raiz = cuerpo; fetcher = ctx?.fetch || fetch;
  pintarIconosAudio(cuerpo);
  if (typeof MutationObserver !== "undefined") {
    observador?.disconnect();
    observador = new MutationObserver((cambios) => {
      if (programado) return;
      const relevante = cambios.some((c) => {
        const el = c.target.nodeType === 1 ? c.target : c.target.parentElement;
        return el?.closest?.(".xo-fila > td:nth-child(2), .xo-area") && !el.closest(".xo-audio");
      });
      if (!relevante) return;
      programado = true;
      requestAnimationFrame(() => {
        programado = false;
        if (raiz?.isConnected) pintarIconosAudio(raiz);
        else { observador?.disconnect(); observador = null; }
      });
    });
    observador.observe(cuerpo, { childList: true, characterData: true, subtree: true });
  }
  if (Date.now() - ultimo > 15000) cargarAudio();
  if (!timer) {
    timer = setInterval(() => {
      if (!raiz || !raiz.isConnected) { clearInterval(timer); timer = null; return; }
      const vencido = Object.values(audio).some((a) => a.estado === "enviado");
      if (document.hidden) return;
      if (vencido || Date.now() - ultimo > 30000) cargarAudio();
    }, 5000);
    timer?.unref?.();
  }
}
function aviso(cuerpo, texto) {
  if (!cuerpo) return;
  document.querySelectorAll(".xo-audio-aviso").forEach((x) => x.remove());
  const host = cuerpo.closest?.("#stage") || document.body;
  const a = nodo("div", null, "win xo-audio-aviso");
  a.setAttribute("role", "status"); a.setAttribute("aria-live", "polite");
  a.setAttribute("style", "position:absolute;right:12px;bottom:36px;z-index:100000;max-width:420px;padding:6px 8px;background:#c0c0c0;color:#000;border:2px outset #fff");
  a.append(nodo("span", texto + " "));
  const c = nodo("button", "Cerrar", "btn"); c.type = "button"; c.onclick = () => a.remove(); a.append(c);
  host.append(a);
  setTimeout(() => a.remove(), 12000);
}
export async function cambiarSonido(cuerpo, ctx, ids, sonido) {
  ids = ids.filter(tieneAudio).filter((id) => !enviando.has(id));
  if (!ids.length) return;
  const f = ctx?.fetch || fetch;
  raiz = cuerpo;
  ids.forEach((id) => enviando.add(id));
  generacion++;
  aviso(cuerpo, (sonido ? "Activando sonido en " : "Silenciando ") + ids.map((id) => CANALES_AUDIO[id]).join(", ") + "…");
  const r = await pedir(f, "/api/win95/xpaceos-emision", { accion: "audio", pantallas: ids, sonido });
  if (!r.ok) {
    ids.forEach((id) => enviando.delete(id));
    aviso(cuerpo, r.d.motivo || (r.status === 401 || r.status === 403 ? "Necesitas una sesión con permiso para cambiar el sonido." : "No se pudo cambiar el sonido."));
    return;
  }
  aplicar(r.d);
  const errores = {};
  for (const id of ids) if (r.d.audio?.[id]?.error) errores[id] = r.d.audio[id].error;
  const inicio = Date.now();
  while (Date.now() - inicio < 50000 && ids.some((id) => !errores[id] && audio[id]?.estado === "enviado")) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (leyendo) await leyendo;
    await cargarAudio(f);
  }
  ids.forEach((id) => enviando.delete(id));
  const lineas = ids.map((id) => {
    if (errores[id]) return errores[id];
    const a = audio[id] || {};
    if (a.estado === "ok") return CANALES_AUDIO[id] + ": " + (a.sonido ? "🔊 sonido activado" : "🔇 silenciado") + " · confirmado por el player.";
    if (a.estado === "enviado") return CANALES_AUDIO[id] + ": el player todavía no ha confirmado la orden.";
    return CANALES_AUDIO[id] + ": " + (a.motivo || "no se pudo confirmar el cambio.");
  });
  aviso(cuerpo, lineas.join(" "));
}

export async function abrirVertical(cuerpo, ctx, id, accion) {
  const monitor = monitorVertical(id);
  if (!monitor) return;
  document.querySelectorAll(".xo-vertical-dlg").forEach((x) => x.remove());
  const f = ctx?.fetch || fetch;
  const d = nodo("dialog", null, "xo-vertical-dlg");
  const encender = accion === "encender_vertical";
  const titulo = (encender ? "Encender monitor vertical Philips" : "Apagar monitor vertical Philips") + " (" + monitor + ")";
  d.setAttribute("aria-label", titulo);
  d.setAttribute("style", "width:min(420px,calc(100vw - 32px));padding:4px;background:#c0c0c0;color:#000;border:2px outset #fff;font:12px Tahoma,Arial,sans-serif");
  const cab = nodo("div", titulo);
  cab.setAttribute("style", "background:#000080;color:#fff;padding:3px 6px;font-weight:bold");
  const box = nodo("div"); box.setAttribute("style", "padding:10px;display:grid;gap:8px");
  const desc = nodo("p", "Solo afecta al monitor vertical " + monitor + " de AdmiraNeXT" + monitor.slice(1) + ". El ordenador y su ultrawide siguen como están.");
  desc.style.margin = "0";
  const estado = nodo("div", "Consultando el estado del monitor…"); estado.setAttribute("role", "status");
  const label = nodo("label", "PIN de energía ");
  const pin = nodo("input"); pin.type = "password"; pin.autocomplete = "off"; pin.maxLength = 32; pin.setAttribute("aria-label", "PIN de energía");
  label.append(pin);
  const login = nodo("button", "Entrar con Google", "btn"); login.type = "button"; login.hidden = true;
  login.onclick = () => { if (typeof window.admiraGateLogin === "function") window.admiraGateLogin(); };
  const acts = nodo("div"); acts.setAttribute("style", "display:flex;justify-content:flex-end;gap:6px");
  const ok = nodo("button", encender ? "Encender " + monitor : "Apagar " + monitor, "btn"); ok.type = "button"; ok.disabled = true;
  const cerrar = nodo("button", "Cancelar", "btn"); cerrar.type = "button";
  let abierto = true;
  cerrar.onclick = () => { abierto = false; pin.value = ""; d.close(); d.remove(); };
  d.addEventListener("cancel", () => { abierto = false; pin.value = ""; d.remove(); });
  d.addEventListener("keydown", (e) => e.stopPropagation());
  acts.append(ok, cerrar); box.append(desc, estado, login, label, acts); d.append(cab, box); document.body.append(d); d.showModal();

  const url = "/api/win95/verticales-philips?monitor=" + monitor;
  const inicial = await pedir(f, url);
  if (!abierto) return;
  if (!inicial.ok) {
    const sin = inicial.status === 401 || inicial.status === 403;
    estado.textContent = sin ? "Para controlar este monitor entra con tu cuenta personal de Google en admira.live." : (inicial.d.motivo || inicial.d.error || "No se pudo consultar el monitor.");
    login.hidden = !sin; label.hidden = sin;
    return;
  }
  const a = inicial.d.agente;
  if (!inicial.d.real) estado.textContent = "Atención: el servidor está en solo simulación; esta orden no tocará el monitor.";
  else if (!a) estado.textContent = "El control de monitores verticales todavía no ha conectado en AdmiraNeXT" + monitor.slice(1) + ".";
  else if (a.presente) estado.textContent = monitor + " está detectado por Windows" + (a.modelo ? " (Philips " + a.modelo + ")" : "") + ". " + (a.sicp ? "Control por red SICP disponible." : a.ddc >= 1 ? "Control DDC/CI disponible." : "No responde por SICP ni por DDC/CI; puede que solo se pueda cambiar con el mando IR.");
  else estado.textContent = "Windows no detecta ahora " + monitor + (a.sicp ? "; responde por la red SICP." : " y no hay control SICP disponible.");
  if (inicial.d.orden?.estado === "pendiente") { estado.textContent += " Ya hay una orden pendiente."; return; }
  ok.disabled = inicial.d.real && !a;
  if (!ok.disabled) pin.focus();

  async function enviar() {
    if (ok.disabled) return;
    const valor = pin.value; pin.value = "";
    if (!valor) { estado.textContent = "Falta el PIN."; return; }
    ok.disabled = true; estado.textContent = "Enviando orden…";
    const r = await pedir(f, "/api/win95/energia", { accion, monitor, pcs: ["admiranext" + monitor.slice(1)], pin: valor, confirmar: true, simulado: false });
    if (!abierto) return;
    if (!r.ok) {
      estado.textContent = r.d.detalle || (r.d.error === "sesion" ? "Entra con tu cuenta personal de Google." : r.d.error) || r.d.motivo || "No se pudo enviar la orden.";
      if (r.d.intentosRestantes != null) estado.textContent += " · quedan " + r.d.intentosRestantes + " intentos.";
      ok.disabled = false;
      if (r.status === 401) login.hidden = false;
      return;
    }
    const orden = r.d.orden;
    label.hidden = true; cerrar.textContent = "Cerrar";
    estado.textContent = "Orden enviada a " + monitor + ". Esperando la confirmación del equipo…";
    const inicio = Date.now();
    while (abierto && Date.now() - inicio < 190000) {
      const e = await pedir(f, url);
      if (!abierto) return;
      const o = e.d.orden;
      if (e.ok && o && o.id === orden.id && o.estado !== "pendiente") {
        estado.textContent = (o.estado === "hecha" ? "" : "No se completó: ") + (o.detalle || o.estado);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    if (abierto) estado.textContent = "El equipo no ha confirmado la orden a tiempo.";
  }
  ok.onclick = enviar;
  pin.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); enviar(); } });
}

export function opcionesAudioVertical(cuerpo, ctx, id, grupo) {
  const items = [];
  const ids = (grupo && grupo.length > 1 ? grupo : [id]).filter(tieneAudio);
  if (ids.length) {
    const destino = ids.length > 1 ? ids.length + " pantallas" : CANALES_AUDIO[ids[0]];
    items.push({ texto: "🔇 Silenciar " + destino, accion: "audio-mute", hacer: () => cambiarSonido(cuerpo, ctx, ids, false) });
    items.push({ texto: "🔊 Activar sonido en " + destino, accion: "audio-unmute", hacer: () => cambiarSonido(cuerpo, ctx, ids, true) });
  }
  const v = monitorVertical(id);
  if (v) {
    items.push({ texto: "Encender monitor vertical Philips (" + v + ")…", accion: "vertical-encender", hacer: () => abrirVertical(cuerpo, ctx, id, "encender_vertical") });
    items.push({ texto: "Apagar monitor vertical Philips (" + v + ")…", accion: "vertical-apagar", hacer: () => abrirVertical(cuerpo, ctx, id, "apagar_vertical") });
  }
  return items;
}
