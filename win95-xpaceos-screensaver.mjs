/** Reflejo en XpaceOS del screensaver activo en cada monitor horizontal. */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

export function screensaverDe(id, estado = globalThis.ADMIRA_SCREENSAVER_ESTADO) {
  const m = /^planeta-(admiranext0[1-5])(?:-([abv]))?$/.exec(String(id || ""));
  if (!m || m[2] === "v") return null;
  const pc = m[1].slice(-2), s = estado?.pcs?.[pc];
  if (!s?.activo || !s.saver) return null;
  const doble = pc === "02" || pc === "04";
  const w = doble ? 5120 : 3840, h = doble ? 1440 : 1080;
  const url = "/api/win95/screensaver?pantalla=1&pc=" + pc + "&saver=" + encodeURIComponent(s.saver)
    + (s.consejero ? "&consejero=" + encodeURIComponent(s.consejero) : "") + "&previo=1";
  return {
    pc, url, w, h,
    parte: doble ? (m[2] === "b" ? 1 : 0) : -1,
    nombre: s.saverNombre || s.saver,
    etiqueta: "Screensaver · " + (s.saverNombre || s.saver),
    orden: s.ordenId || ""
  };
}

const observadores = typeof WeakMap !== "undefined" ? new WeakMap() : null;
function ajustar(capa) {
  const fr = capa.querySelector("iframe");
  if (!fr) return;
  const w = capa.clientWidth, h = capa.clientHeight;
  const W = Number(capa.dataset.w), H = Number(capa.dataset.h), parte = Number(capa.dataset.parte);
  if (!w || !h || !W || !H) return;
  const visible = parte < 0 ? W : W / 2;
  // Cada mitad de los equipos dobles muestra su propio monitor.
  const kx = w / visible, ky = h / H;
  fr.style.transform = "translate(" + (parte > 0 ? -w : 0) + "px,0) scale(" + kx + "," + ky + ")";
}

export function ponerScreensaver(host, s, clase = "") {
  if (!host) return;
  let capa = host.querySelector(":scope > .xo-screensaver");
  if (!s) {
    if (capa) { observadores?.get(capa)?.disconnect(); capa.remove(); }
    return null;
  }
  const clave = s.url + "|" + s.orden;
  if (!capa || capa.dataset.clave !== clave) {
    if (capa) { observadores?.get(capa)?.disconnect(); capa.remove(); }
    capa = host.ownerDocument.createElement("span");
    capa.className = "xo-screensaver" + (clase ? " " + clase : "");
    capa.dataset.clave = clave;
    capa.dataset.w = String(s.w); capa.dataset.h = String(s.h); capa.dataset.parte = String(s.parte);
    capa.setAttribute("aria-hidden", "true");
    capa.style.cssText = "position:absolute;inset:0;display:block;overflow:hidden;pointer-events:none;background:#000;z-index:5";
    capa.innerHTML = '<iframe title="' + esc(s.etiqueta) + '" aria-hidden="true" tabindex="-1" sandbox="allow-scripts allow-same-origin" allow="autoplay \'none\'; camera \'none\'; microphone \'none\'" src="' + esc(s.url) + '" style="position:absolute;left:0;top:0;border:0;pointer-events:none;transform-origin:0 0;width:' + s.w + 'px;height:' + s.h + 'px"></iframe>';
    host.append(capa);
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        if (!capa.isConnected) { ro.disconnect(); return; }
        ajustar(capa);
      });
      ro.observe(capa); observadores?.set(capa, ro);
    }
  }
  ajustar(capa);
  return capa;
}
