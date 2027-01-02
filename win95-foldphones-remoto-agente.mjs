// Agente remoto en el móvil controlado: captura Win95, WebRTC DataChannel + respaldo HTTP y reproducción de eventos.
import { fpNormalizarEventoRemoto, fpPantallaRemota } from "./win95-foldphones-remoto-lib.mjs?v=20270102-fp-remoto1";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];
const CHUNK_SIZE = 14000;

let activo = null;

function t(es, en) { return document.documentElement.lang === "en" ? en : es; }

function medidasPantalla() {
  const w = Math.max(120, Math.round(window.innerWidth || document.documentElement.clientWidth || 440));
  const h = Math.max(120, Math.round(window.innerHeight || document.documentElement.clientHeight || 800));
  const orientacion = w > h ? "landscape" : "portrait";
  const plegado = Math.min(w, h) >= 620 || w >= 680 ? "desplegado" : "plegado";
  return fpPantallaRemota({ w, h, orientacion, plegado });
}

function pintarPulso(cx, cy, color = "#39ff14") {
  try {
    const d = document.createElement("div");
    d.dataset.fpRemotoUi = "1";
    d.style.cssText = "position:fixed;z-index:2147483644;pointer-events:none;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:2px solid " + color + ";background:rgba(57,255,20,.22);left:" + Math.round(cx) + "px;top:" + Math.round(cy) + "px;transition:transform .24s ease-out,opacity .24s ease-out;";
    document.body.append(d);
    requestAnimationFrame(() => { d.style.transform = "scale(1.9)"; d.style.opacity = "0"; });
    setTimeout(() => d.remove(), 260);
  } catch {}
}

function montarBanner(origen, alDetener) {
  quitarBanner();
  const marco = document.createElement("div");
  marco.id = "fp-remoto-marco";
  marco.dataset.fpRemotoUi = "1";
  marco.style.cssText = "position:fixed;inset:0;z-index:2147483645;pointer-events:none;border:4px solid #39ff14;box-shadow:inset 0 0 18px rgba(57,255,20,.45);";

  const barra = document.createElement("div");
  barra.id = "fp-remoto-banner";
  barra.dataset.fpRemotoUi = "1";
  barra.setAttribute("role", "status");
  barra.style.cssText = "position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:2147483646;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 16px);padding:5px 10px;background:rgba(10,20,12,.94);color:#b7ffbe;border:2px solid #39ff14;font:700 12px/1.2 Tahoma,Arial,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.6);";

  const texto = document.createElement("span");
  texto.textContent = t("Controlado remotamente desde ", "Remotely controlled from ") + (origen || "Win95");
  texto.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.dataset.fpRemotoDetener = "1";
  btn.textContent = t("Detener", "Stop");
  btn.style.cssText = "padding:3px 9px;background:#b40000;color:#fff;border:1px solid #ff9999;font:700 11px Tahoma,Arial,sans-serif;cursor:pointer;flex:0 0 auto;";
  btn.onclick = (e) => { e.stopPropagation(); alDetener("destino"); };

  barra.append(texto, btn);
  document.body.append(marco, barra);
}

function quitarBanner() {
  document.getElementById("fp-remoto-marco")?.remove();
  document.getElementById("fp-remoto-banner")?.remove();
}

// Capturador ligero del DOM de Win95 a 3-8 fps sobre un canvas reutilizable.
function crearCapturador() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  let ultimoData = "";
  let ultimoEnvio = 0;

  return function capturar(forzar = false) {
    const W = Math.max(120, Math.round(window.innerWidth || 440));
    const H = Math.max(120, Math.round(window.innerHeight || 800));
    const maxW = 420;
    const k = Math.min(1, maxW / W);
    const cw = Math.max(120, Math.round(W * k));
    const ch = Math.max(120, Math.round(H * k));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#008080";
    ctx.fillRect(0, 0, cw, ch);
    ctx.scale(k, k);

    let presupuesto = 900;
    function pintar(el, prof = 0) {
      if (!el || prof > 14 || --presupuesto <= 0) return;
      if (el.dataset?.fpRemotoUi === "1") return;
      const tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "LINK" || tag === "META" || tag === "NOSCRIPT") return;
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) return;

      const clip = el !== document.body && (s.overflow === "hidden" || s.overflow === "clip" || s.overflow === "auto" || s.overflow === "scroll");
      ctx.save();
      try {
        if (Number(s.opacity) < 1) ctx.globalAlpha *= Number(s.opacity);
        if (s.backgroundColor && s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent") {
          ctx.fillStyle = s.backgroundColor;
          ctx.fillRect(r.left, r.top, r.width, r.height);
        }
        if (s.backgroundImage && s.backgroundImage.startsWith("linear-gradient")) {
          const cols = s.backgroundImage.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g);
          if (cols && cols.length >= 2) {
            const g = ctx.createLinearGradient(r.left, r.top, r.right, r.top);
            g.addColorStop(0, cols[0]); g.addColorStop(1, cols[cols.length - 1]);
            ctx.fillStyle = g;
            ctx.fillRect(r.left, r.top, r.width, r.height);
          }
        }
        const btw = parseFloat(s.borderTopWidth) || 0;
        const bbw = parseFloat(s.borderBottomWidth) || 0;
        const blw = parseFloat(s.borderLeftWidth) || 0;
        const brw = parseFloat(s.borderRightWidth) || 0;
        if (btw > 0 && s.borderTopStyle !== "none") { ctx.fillStyle = s.borderTopColor; ctx.fillRect(r.left, r.top, r.width, btw); }
        if (bbw > 0 && s.borderBottomStyle !== "none") { ctx.fillStyle = s.borderBottomColor; ctx.fillRect(r.left, r.bottom - bbw, r.width, bbw); }
        if (blw > 0 && s.borderLeftStyle !== "none") { ctx.fillStyle = s.borderLeftColor; ctx.fillRect(r.left, r.top, blw, r.height); }
        if (brw > 0 && s.borderRightStyle !== "none") { ctx.fillStyle = s.borderRightColor; ctx.fillRect(r.right - brw, r.top, brw, r.height); }

        if (tag === "IMG" || tag === "CANVAS" || tag === "VIDEO") {
          try {
            if ((tag === "IMG" && el.complete && el.naturalWidth > 0) || (tag === "CANVAS" && el.width > 0) || (tag === "VIDEO" && el.readyState >= 2)) {
              ctx.drawImage(el, r.left, r.top, r.width, r.height);
            }
          } catch {}
          return;
        }
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
          const val = tag === "SELECT" ? (el.selectedOptions?.[0]?.textContent || "") : (el.type === "password" ? "•".repeat((el.value || "").length) : (el.value || el.placeholder || ""));
          if (val) {
            const fs = Math.max(8, Math.min(28, parseFloat(s.fontSize) || 11));
            ctx.fillStyle = el.value ? s.color : "#777";
            ctx.font = fs + "px " + (s.fontFamily || "Tahoma,Arial,sans-serif");
            ctx.textBaseline = "top";
            ctx.fillText(String(val).slice(0, 80), r.left + 4, r.top + 4, Math.max(10, r.width - 8));
          }
          return;
        }
        if (clip) {
          ctx.beginPath(); ctx.rect(r.left, r.top, r.width, r.height); ctx.clip();
        }
        // Si solo tiene nodos de texto directos y sin elementos hijos, dibuja rápido en su caja.
        const elemHijos = el.children.length;
        if (elemHijos === 0) {
          const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
          if (txt) {
            const fs = Math.max(7, Math.min(36, parseFloat(s.fontSize) || 11));
            ctx.fillStyle = s.color;
            ctx.font = (s.fontWeight || "400") + " " + fs + "px " + (s.fontFamily || "Tahoma,Arial,sans-serif");
            ctx.textBaseline = "middle";
            const tx = s.textAlign === "center" ? r.left + r.width / 2 : r.left + (parseFloat(s.paddingLeft) || 2);
            ctx.textAlign = s.textAlign === "center" ? "center" : "left";
            ctx.fillText(txt.slice(0, 90), tx, r.top + r.height / 2, Math.max(8, r.width - 4));
            ctx.textAlign = "left";
          }
          return;
        }
        // Pinta texto directo si mezcla nodos de texto y elementos, más hijos ordenados por z-index.
        const hijos = [];
        for (let i = 0; i < el.childNodes.length; i++) {
          const n = el.childNodes[i];
          if (n.nodeType === 1) {
            const cs = getComputedStyle(n);
            const z = cs.zIndex !== "auto" ? (parseInt(cs.zIndex, 10) || 0) : 0;
            hijos.push({ n, i, z });
          } else if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim()) {
            hijos.push({ n, i, z: 0 });
          }
        }
        hijos.sort((a, b) => a.z - b.z || a.i - b.i);
        for (const h of hijos) {
          if (presupuesto <= 0) break;
          if (h.n.nodeType === 1) {
            pintar(h.n, prof + 1);
          } else {
            const txt = h.n.nodeValue.replace(/\s+/g, " ").trim();
            if (!txt) continue;
            try {
              const range = document.createRange();
              range.selectNodeContents(h.n);
              const q = range.getBoundingClientRect();
              if (q.width > 0 && q.height > 0 && q.right >= 0 && q.bottom >= 0 && q.left <= W && q.top <= H) {
                const fs = Math.max(7, Math.min(32, parseFloat(s.fontSize) || 11));
                ctx.fillStyle = s.color;
                ctx.font = (s.fontWeight || "400") + " " + fs + "px " + (s.fontFamily || "Tahoma,Arial,sans-serif");
                ctx.textBaseline = "top";
                ctx.fillText(txt.slice(0, 80), q.left, q.top, Math.max(8, q.width + 2));
              }
            } catch {}
          }
        }
      } finally {
        ctx.restore();
      }
    }

    pintar(document.body, 0);
    const data = canvas.toDataURL("image/jpeg", 0.56);
    const ahora = Date.now();
    if (!forzar && data === ultimoData && ahora - ultimoEnvio < 1400) return null;
    ultimoData = data;
    ultimoEnvio = ahora;
    return { data, pantalla: medidasPantalla() };
  };
}

// Reproductor de eventos normalizados (0-1) en el Win95 local.
function crearReproductor() {
  let dragTarget = null;
  let lastInput = null;

  function punto(ev) {
    const W = window.innerWidth || document.documentElement.clientWidth || 1;
    const H = window.innerHeight || document.documentElement.clientHeight || 1;
    const cx = Math.max(0, Math.min(W - 1, Math.round((ev.x || 0) * W)));
    const cy = Math.max(0, Math.min(H - 1, Math.round((ev.y || 0) * H)));
    return { cx, cy };
  }

  function elementoEn(cx, cy) {
    const el = document.elementFromPoint(cx, cy);
    if (el && el.closest?.("[data-fp-remoto-ui]")) return null;
    return el || document.body;
  }

  function mouseEv(type, cx, cy, extra = {}) {
    return new MouseEvent(type, {
      bubbles: true, cancelable: true, view: window,
      clientX: cx, clientY: cy, screenX: cx, screenY: cy,
      button: extra.button ?? 0, buttons: extra.buttons ?? (type === "mouseup" || type === "click" ? 0 : 1),
      detail: extra.detail ?? 1,
    });
  }

  function ptrEv(type, cx, cy, extra = {}) {
    if (typeof PointerEvent !== "function") return mouseEv(type.replace("pointer", "mouse"), cx, cy, extra);
    return new PointerEvent(type, {
      bubbles: true, cancelable: true, view: window,
      pointerId: 1, pointerType: "touch", isPrimary: true,
      clientX: cx, clientY: cy, screenX: cx, screenY: cy,
      button: extra.button ?? 0, buttons: extra.buttons ?? (type === "pointerup" ? 0 : 1),
    });
  }

  function cerrarVentanaActiva() {
    const dlgs = [...document.querySelectorAll(".fp-dlg")].filter(x => x.offsetParent !== null);
    if (dlgs.length) {
      const btn = dlgs[dlgs.length - 1].querySelector(".tb .wb, .wb.x, button");
      if (btn) { btn.click(); return; }
    }
    const wins = [...document.querySelectorAll(".win.on, .win")].filter(w => {
      if (w.dataset?.fpRemotoUi === "1" || w.classList.contains("cmenu")) return false;
      const cs = getComputedStyle(w);
      return cs.display !== "none" && cs.visibility !== "hidden" && w.offsetWidth > 40;
    });
    wins.sort((a, b) => (parseInt(getComputedStyle(b).zIndex, 10) || 0) - (parseInt(getComputedStyle(a).zIndex, 10) || 0));
    const top = wins[0];
    if (!top) return;
    const closeBtn = top.querySelector('.wb[aria-label*="Cerrar"], .wb[aria-label*="Close"], .wb.x, .tb .wb:last-child, [data-close]');
    if (closeBtn) closeBtn.click();
  }

  return function ejecutar(raw) {
    const ev = fpNormalizarEventoRemoto(raw);
    if (!ev) return;

    if (ev.t === "action") {
      if (ev.btn === "start") {
        document.getElementById("start-btn")?.click();
      } else if (ev.btn === "back") {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        const cmenu = document.querySelector(".cmenu");
        if (cmenu && getComputedStyle(cmenu).display !== "none") {
          document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 2, clientY: 2 }));
        }
      } else if (ev.btn === "close_win") {
        cerrarVentanaActiva();
      }
      return;
    }

    if (ev.t === "text" || ev.t === "key") {
      let el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) el = lastInput;
      if (el && (el.matches?.("input,textarea") || el.isContentEditable)) {
        el.focus?.({ preventScroll: true });
        if (ev.t === "text") {
          if (el.isContentEditable) {
            el.textContent = (el.textContent || "") + ev.text;
          } else {
            const start = el.selectionStart ?? el.value.length;
            const end = el.selectionEnd ?? el.value.length;
            el.value = el.value.slice(0, start) + ev.text + el.value.slice(end);
            try { el.selectionStart = el.selectionEnd = start + ev.text.length; } catch {}
          }
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        } else {
          el.dispatchEvent(new KeyboardEvent("keydown", { key: ev.key, bubbles: true, cancelable: true }));
          if (ev.key === "Backspace" && !el.isContentEditable && typeof el.value === "string") {
            const start = el.selectionStart ?? el.value.length;
            const end = el.selectionEnd ?? el.value.length;
            if (start !== end) {
              el.value = el.value.slice(0, start) + el.value.slice(end);
              try { el.selectionStart = el.selectionEnd = start; } catch {}
            } else if (start > 0) {
              el.value = el.value.slice(0, start - 1) + el.value.slice(start);
              try { el.selectionStart = el.selectionEnd = start - 1; } catch {}
            }
            el.dispatchEvent(new Event("input", { bubbles: true }));
          } else if (ev.key === "Enter" && el.tagName === "TEXTAREA") {
            const start = el.selectionStart ?? el.value.length;
            el.value = el.value.slice(0, start) + "\n" + el.value.slice(start);
            el.dispatchEvent(new Event("input", { bubbles: true }));
          } else if (ev.key === "Enter" && el.form) {
            el.form.requestSubmit?.();
          }
          el.dispatchEvent(new KeyboardEvent("keyup", { key: ev.key, bubbles: true }));
        }
      } else if (ev.t === "key") {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: ev.key, bubbles: true, cancelable: true }));
        document.dispatchEvent(new KeyboardEvent("keyup", { key: ev.key, bubbles: true }));
      }
      return;
    }

    const { cx, cy } = punto(ev);
    const el = elementoEn(cx, cy);
    if (!el) return;

    if (ev.t === "tap" || ev.t === "dbltap") {
      pintarPulso(cx, cy);
      if (el.matches?.("input,textarea,select,[contenteditable]")) {
        lastInput = el;
        el.focus?.({ preventScroll: true });
      }
      el.dispatchEvent(ptrEv("pointerdown", cx, cy));
      el.dispatchEvent(mouseEv("mousedown", cx, cy));
      el.dispatchEvent(ptrEv("pointerup", cx, cy));
      el.dispatchEvent(mouseEv("mouseup", cx, cy));
      el.dispatchEvent(mouseEv("click", cx, cy));
      if (ev.t === "dbltap") {
        el.dispatchEvent(mouseEv("click", cx, cy, { detail: 2 }));
        el.dispatchEvent(mouseEv("dblclick", cx, cy, { detail: 2 }));
      }
      return;
    }

    if (ev.t === "longpress") {
      pintarPulso(cx, cy, "#ffd000");
      el.dispatchEvent(mouseEv("contextmenu", cx, cy, { button: 2, buttons: 2 }));
      return;
    }

    if (ev.t === "drag_start") {
      dragTarget = el;
      pintarPulso(cx, cy, "#55d6ff");
      el.dispatchEvent(ptrEv("pointerdown", cx, cy));
      el.dispatchEvent(mouseEv("mousedown", cx, cy));
      return;
    }

    if (ev.t === "drag_move") {
      const target = dragTarget || el;
      target.dispatchEvent(ptrEv("pointermove", cx, cy));
      window.dispatchEvent(mouseEv("mousemove", cx, cy));
      document.dispatchEvent(mouseEv("mousemove", cx, cy));
      return;
    }

    if (ev.t === "drag_end") {
      const target = dragTarget || el;
      target.dispatchEvent(ptrEv("pointerup", cx, cy));
      window.dispatchEvent(mouseEv("mouseup", cx, cy));
      document.dispatchEvent(mouseEv("mouseup", cx, cy));
      dragTarget = null;
      return;
    }

    if (ev.t === "wheel") {
      let sc = el;
      while (sc && sc !== document.body) {
        const cs = getComputedStyle(sc);
        if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && sc.scrollHeight > sc.clientHeight) break;
        if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && sc.scrollWidth > sc.clientWidth) break;
        sc = sc.parentElement;
      }
      if (sc && sc !== document.body) {
        sc.scrollTop += ev.dy || 0;
        sc.scrollLeft += ev.dx || 0;
      } else {
        window.scrollBy?.(ev.dx || 0, ev.dy || 0);
      }
      el.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: cx, clientY: cy, deltaX: ev.dx || 0, deltaY: ev.dy || 0 }));
    }
  };
}

export function activarAgenteRemoto({ equipo, cliente, sesionId, origen, api = "/api/win95/foldphones", fetchImpl = fetch }) {
  if (activo && activo.sesionId === sesionId) return activo;
  detenerAgenteRemoto();

  const capturar = crearCapturador();
  const reproducir = crearReproductor();
  let vivo = true;
  let pc = null;
  let dc = null;
  let dcAbierto = false;
  let ofertaAplicada = "";
  let iceCtrlVistos = 0;
  const icePendientes = [];
  let respuestaPendiente = null;
  let frameSeq = 0;
  let timerPoll = null;
  let timerRtc = null;

  async function post(body) {
    const r = await fetchImpl(api, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.json().catch(() => ({ ok: false }));
  }

  async function detener(por = "destino") {
    if (!vivo) return;
    vivo = false;
    clearInterval(timerPoll);
    clearInterval(timerRtc);
    try { dc?.close(); } catch {}
    try { pc?.close(); } catch {}
    quitarBanner();
    if (activo?.sesionId === sesionId) activo = null;
    if (por === "destino") {
      try { await post({ remoto: "detener", equipo, cliente, sesionId, por: "destino" }); } catch {}
    }
  }

  montarBanner(origen, detener);

  function enviarFrameDC() {
    if (!vivo || !dcAbierto || !dc || dc.readyState !== "open") return;
    if (dc.bufferedAmount > 96000) return;
    const cap = capturar(false);
    if (!cap) return;
    const seq = ++frameSeq;
    const b64 = cap.data;
    const total = Math.max(1, Math.ceil(b64.length / CHUNK_SIZE));
    for (let i = 0; i < total; i++) {
      try {
        dc.send(JSON.stringify({
          t: "f", seq, i, total,
          d: b64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
          ...(i === 0 ? { p: cap.pantalla, ts: Date.now() } : {}),
        }));
      } catch { break; }
    }
  }

  async function asegurarWebRTC(ofertaSdp, iceCtrl) {
    if (typeof RTCPeerConnection !== "function" || !ofertaSdp) return;
    if (!pc) {
      pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pc.onicecandidate = (e) => {
        if (e.candidate) icePendientes.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate);
      };
      pc.ondatachannel = (e) => {
        dc = e.channel;
        dc.onopen = () => {
          dcAbierto = true;
          clearInterval(timerRtc);
          enviarFrameDC();
          timerRtc = setInterval(enviarFrameDC, 165);
        };
        dc.onclose = () => { dcAbierto = false; clearInterval(timerRtc); };
        dc.onerror = () => { dcAbierto = false; };
        dc.onmessage = (m) => {
          try {
            const msg = JSON.parse(m.data);
            if (msg.t === "ping") { dc.send(JSON.stringify({ t: "pong", ts: msg.ts })); return; }
            if (msg.t === "stop") { detener("controlador"); return; }
            if (msg.t === "ev") reproducir(msg.ev);
          } catch {}
        };
      };
    }
    if (ofertaSdp !== ofertaAplicada) {
      ofertaAplicada = ofertaSdp;
      try {
        await pc.setRemoteDescription({ type: "offer", sdp: ofertaSdp });
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        respuestaPendiente = ans.sdp;
      } catch {}
    }
    if (Array.isArray(iceCtrl) && iceCtrl.length > iceCtrlVistos && pc.remoteDescription) {
      for (let i = iceCtrlVistos; i < iceCtrl.length; i++) {
        try { await pc.addIceCandidate(iceCtrl[i]); } catch {}
      }
      iceCtrlVistos = iceCtrl.length;
    }
  }

  let enVuelo = false;
  async function cicloHttp() {
    if (!vivo || enVuelo) return;
    enVuelo = true;
    try {
      const cap = !dcAbierto ? capturar(frameSeq === 0) : null;
      if (cap) frameSeq++;
      const payload = {
        remoto: "destino",
        equipo,
        cliente,
        sesionId,
        pantalla: cap?.pantalla || medidasPantalla(),
        ...(cap ? { frame: cap.data } : {}),
        ...(respuestaPendiente ? { respuesta: respuestaPendiente } : {}),
        ...(icePendientes.length ? { ice: icePendientes.splice(0, 15) } : {}),
      };
      respuestaPendiente = null;
      const res = await post(payload);
      if (!vivo) return;
      if (!res?.ok || res.detenido) { await detener("controlador"); return; }
      if (res.oferta) await asegurarWebRTC(res.oferta, res.iceControlador);
      if (Array.isArray(res.eventos)) {
        for (const ev of res.eventos) reproducir(ev);
      }
    } catch {}
    finally { enVuelo = false; }
  }

  cicloHttp();
  timerPoll = setInterval(() => {
    if (!vivo) return;
    // Con WebRTC activo solo confirmamos señalización/cierre cada 2 s; en respaldo HTTP cada 280 ms.
    if (dcAbierto && Date.now() % 2000 > 350) return;
    cicloHttp();
  }, 280);

  activo = { sesionId, detener };
  return activo;
}

export function detenerAgenteRemoto() {
  if (activo) activo.detener("controlador");
}
