// Ventana Win95 «Remotar · <móvil>» para controlar remotamente el Win95 del otro móvil.
import { fpDispositivo } from "./win95-foldphones-lib.mjs?v=20270102-foldphones";
import { fpNormalizarEventoRemoto, fpRectanguloRemoto, fpEstadoRemotoTexto } from "./win95-foldphones-remoto-lib.mjs?v=20270102-fp-remoto1";

const API = "/api/win95/foldphones";
const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

let ventanaActiva = null;

function t(es, en) { return document.documentElement.lang === "en" ? en : es; }

function nombreOrigenActual() {
  try {
    const id = localStorage.getItem("admira_fp_equipo_v1") || "";
    if (id === "iphone-duo-fisico") return "iPhone Duo";
    if (id === "samsung-fold") return "Samsung Galaxy Z Fold8 Ultra";
  } catch {}
  const ua = navigator.userAgent || "";
  if (/iPhone/i.test(ua)) return "iPhone Duo";
  if (/Android/i.test(ua)) return "Samsung Galaxy Z Fold8 Ultra";
  return "Win95";
}

function clienteId() {
  try {
    let id = localStorage.getItem("admira_fp_cliente_v1");
    if (!id) { id = crypto.randomUUID(); localStorage.setItem("admira_fp_cliente_v1", id); }
    return id;
  } catch { return crypto.randomUUID(); }
}

function estilosRemoto() {
  if (document.getElementById("fp-remoto-css")) return;
  const s = document.createElement("style");
  s.id = "fp-remoto-css";
  s.textContent = `
    .fp-rem-win{position:fixed;z-index:9900;display:flex;flex-direction:column;background:#c0c0c0;border:2px outset #fff;box-shadow:3px 3px 0 rgba(0,0,0,.45);color:#000;font:12px/1.3 Tahoma,Arial,sans-serif;max-width:calc(100vw - 8px);max-height:calc(100vh - 38px);}
    .fp-rem-tb{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:3px 6px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700;cursor:move;user-select:none;}
    .fp-rem-tb .wb{min-width:18px;height:18px;padding:0 4px;background:#c0c0c0;color:#000;border:2px outset #fff;font:700 11px/1 Tahoma,Arial,sans-serif;cursor:pointer;}
    .fp-rem-cuerpo{display:flex;flex-direction:column;gap:6px;padding:6px;flex:1;min-height:0;overflow:hidden;}
    .fp-rem-visor{position:relative;flex:1;min-height:180px;background:#101418;border:2px inset #808080;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none;}
    .fp-rem-visor canvas{display:block;background:#008080;touch-action:none;cursor:crosshair;box-shadow:0 0 0 1px #2b3a2e;}
    .fp-rem-espera{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:12px;text-align:center;color:#b7ffbe;background:rgba(10,20,12,.84);font-size:12px;pointer-events:none;}
    .fp-rem-controles{display:flex;flex-wrap:wrap;gap:4px;align-items:center;}
    .fp-rem-controles button{padding:3px 7px;background:#c0c0c0;color:#000;border:2px outset #fff;font:11px Tahoma,Arial,sans-serif;cursor:pointer;}
    .fp-rem-controles button:active{border-style:inset;}
    .fp-rem-controles .fp-rem-stop{background:#8b0000;color:#fff;border-color:#ff9090;font-weight:700;margin-left:auto;}
    .fp-rem-kbd{display:none;gap:4px;align-items:center;flex-wrap:wrap;padding:4px;background:#dfdfdf;border:1px inset #808080;}
    .fp-rem-kbd.on{display:flex;}
    .fp-rem-kbd input{flex:1;min-width:110px;padding:3px 5px;border:2px inset #808080;background:#fff;color:#000;font:12px Tahoma,Arial,sans-serif;}
    .fp-rem-kbd button{padding:3px 7px;background:#c0c0c0;color:#000;border:2px outset #fff;font:11px Tahoma,Arial,sans-serif;cursor:pointer;}
    .fp-rem-nota{margin:0;font-size:10px;color:#333;line-height:1.25;}
    .fp-rem-status{padding:2px 6px;border-top:1px solid #808080;background:#c0c0c0;font:11px/1.3 Tahoma,Arial,sans-serif;color:#111;display:flex;justify-content:space-between;gap:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  `;
  document.head.append(s);
}

export function cerrarRemotarFoldPhones() {
  if (ventanaActiva) { ventanaActiva.cerrar(); ventanaActiva = null; }
}

export function abrirRemotarFoldPhones(cuerpo, ctx, id, demo = null) {
  estilosRemoto();
  const p = fpDispositivo(id);
  if (!p) return null;
  cerrarRemotarFoldPhones();

  const equipo = p.gemelo;
  const f = ctx?.fetch || fetch;
  const sesionId = crypto.randomUUID();
  const cliente = clienteId();
  const origen = nombreOrigenActual();

  const win = document.createElement("div");
  win.id = "fp-remoto-win";
  win.className = "fp-rem-win";
  win.setAttribute("role", "dialog");
  win.setAttribute("aria-label", t("Remotar", "Remote control") + " · " + p.nombre);

  const vw = window.innerWidth || 900;
  const vh = window.innerHeight || 700;
  const ancho = Math.min(vw - 12, vw <= 560 ? vw - 10 : 480);
  const alto = Math.min(vh - 42, vw <= 560 ? vh - 46 : 640);
  win.style.width = ancho + "px";
  win.style.height = alto + "px";
  win.style.left = Math.max(4, Math.round((vw - ancho) / 2)) + "px";
  win.style.top = Math.max(4, Math.round((vh - alto - 28) / 2)) + "px";

  const tb = document.createElement("div");
  tb.className = "fp-rem-tb";
  const titulo = document.createElement("span");
  titulo.textContent = t("Remotar", "Remote control") + " · " + p.nombre;
  const btnX = document.createElement("button");
  btnX.type = "button"; btnX.className = "wb"; btnX.textContent = "×";
  btnX.setAttribute("aria-label", t("Cerrar", "Close"));
  tb.append(titulo, btnX);

  const body = document.createElement("div");
  body.className = "fp-rem-cuerpo";

  const visor = document.createElement("div");
  visor.className = "fp-rem-visor";
  const canvas = document.createElement("canvas");
  canvas.width = 320; canvas.height = 560;
  const c2d = canvas.getContext("2d");
  const espera = document.createElement("div");
  espera.className = "fp-rem-espera";
  espera.textContent = demo
    ? t("Demo: en modo real verás aquí la pantalla de Win95 del móvil en vivo.", "Demo: in live mode you see the phone's Win95 screen here.")
    : t("Conectando con Win95 en ", "Connecting to Win95 on ") + p.nombre + "…";
  visor.append(canvas, espera);

  const controles = document.createElement("div");
  controles.className = "fp-rem-controles";
  const mkBtn = (txt, fn, cls = "") => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = txt;
    if (cls) b.className = cls;
    b.onclick = fn;
    return b;
  };

  const kbd = document.createElement("div");
  kbd.className = "fp-rem-kbd";
  const kbdInput = document.createElement("input");
  kbdInput.type = "text";
  kbdInput.placeholder = t("Escribir en el campo activo del móvil…", "Type into the phone's active field…");
  kbdInput.setAttribute("aria-label", t("Teclado remoto", "Remote keyboard"));
  const kbdSend = mkBtn(t("Enviar", "Send"), () => {
    const val = kbdInput.value;
    if (!val) return;
    enviarEvento({ t: "text", text: val });
    kbdInput.value = "";
  });
  kbdInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); if (kbdInput.value) kbdSend.click(); else enviarEvento({ t: "key", key: "Enter" }); }
    else if (e.key === "Backspace" && !kbdInput.value) { e.preventDefault(); enviarEvento({ t: "key", key: "Backspace" }); }
    else if (e.key === "Escape") { e.preventDefault(); enviarEvento({ t: "key", key: "Escape" }); }
  });
  kbd.append(
    kbdInput,
    kbdSend,
    mkBtn("⌫", () => enviarEvento({ t: "key", key: "Backspace" })),
    mkBtn("↵", () => enviarEvento({ t: "key", key: "Enter" })),
    mkBtn("Esc", () => enviarEvento({ t: "key", key: "Escape" }))
  );

  controles.append(
    mkBtn("◀ " + t("Atrás", "Back"), () => enviarEvento({ t: "action", btn: "back" })),
    mkBtn("⊞ " + t("Inicio", "Start"), () => enviarEvento({ t: "action", btn: "start" })),
    mkBtn("✕ " + t("Cerrar ventana", "Close window"), () => enviarEvento({ t: "action", btn: "close_win" })),
    mkBtn("⌨ " + t("Teclado", "Keyboard"), () => { kbd.classList.toggle("on"); if (kbd.classList.contains("on")) kbdInput.focus(); }),
    mkBtn("■ " + t("Detener", "Stop"), () => cerrar(true), "fp-rem-stop")
  );

  const nota = document.createElement("p");
  nota.className = "fp-rem-nota";
  nota.textContent = t(
    "Solo controla Win95 en el navegador del móvil, no el sistema operativo. Toque = clic · Doble toque = doble clic · Pulsación larga = botón derecho · Arrastre = mover.",
    "Controls Win95 inside the phone's browser only, not the OS. Tap = click · Double-tap = double-click · Long press = right-click · Drag = move."
  );

  const status = document.createElement("div");
  status.className = "fp-rem-status";
  status.setAttribute("role", "status");

  body.append(visor, controles, kbd, nota);
  win.append(tb, body, status);
  document.body.append(win);

  // Arrastrar ventana por su barra de título.
  tb.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const r = win.getBoundingClientRect();
    const ox = e.clientX - r.left, oy = e.clientY - r.top;
    const mover = (me) => {
      win.style.left = Math.max(0, Math.min(window.innerWidth - 80, me.clientX - ox)) + "px";
      win.style.top = Math.max(0, Math.min(window.innerHeight - 40, me.clientY - oy)) + "px";
    };
    const soltar = () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
  });

  let vivo = true;
  let modo = "conectando";
  let latenciaMs = null;
  let pantalla = { w: 440, h: 860, orientacion: "portrait", plegado: "plegado" };
  let ultimoFrameSeq = 0;
  let frameTimes = [];
  let pc = null;
  let dc = null;
  let dcAbierto = false;
  let respAplicada = "";
  let iceDestVistos = 0;
  const icePendientes = [];
  const colaHttp = [];
  const chunks = new Map();
  let timerPoll = null;
  let timerPing = null;
  let enVuelo = false;

  function actualizarBarra() {
    const ahora = Date.now();
    frameTimes = frameTimes.filter((x) => ahora - x <= 2500);
    const fps = frameTimes.length ? frameTimes.length / 2.5 : 0;
    status.textContent = fpEstadoRemotoTexto({
      modo, latenciaMs, fps, pantalla,
      lang: document.documentElement.lang === "en" ? "en" : "es",
    });
  }

  function ajustarCanvas() {
    const br = visor.getBoundingClientRect();
    if (!br.width || !br.height) return;
    const r = fpRectanguloRemoto(pantalla.w, pantalla.h, br.width - 4, br.height - 4);
    canvas.style.width = r.width + "px";
    canvas.style.height = r.height + "px";
  }

  function pintarImagen(dataUrl, pInfo) {
    if (pInfo?.w && pInfo?.h) pantalla = pInfo;
    ajustarCanvas();
    const img = new Image();
    img.onload = () => {
      if (!vivo) return;
      if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
      c2d.drawImage(img, 0, 0);
      espera.style.display = "none";
      frameTimes.push(Date.now());
      actualizarBarra();
    };
    img.src = dataUrl;
  }

  function enviarEvento(raw) {
    if (!vivo || demo) return;
    const ev = fpNormalizarEventoRemoto({ ...raw, ts: Date.now() });
    if (!ev) return;
    if (dcAbierto && dc && dc.readyState === "open") {
      try { dc.send(JSON.stringify({ t: "ev", ev })); return; } catch {}
    }
    colaHttp.push(ev);
    if (colaHttp.length > 30) colaHttp.splice(0, colaHttp.length - 30);
    if (!enVuelo) cicloEstado();
  }

  // Gestos táctiles y de ratón sobre el lienzo -> coordenadas normalizadas 0..1.
  function coords(e) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
  }

  let gesto = null;
  let ultimoTap = 0;
  let ultimoMove = 0;

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 2) return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    const c = coords(e);
    const timerLP = setTimeout(() => {
      if (gesto && !gesto.arrastrando && !gesto.lp) {
        gesto.lp = true;
        enviarEvento({ t: "longpress", x: gesto.c.x, y: gesto.c.y });
      }
    }, 480);
    gesto = { id: e.pointerId, sx: e.clientX, sy: e.clientY, c, arrastrando: false, lp: false, timerLP };
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!gesto || gesto.id !== e.pointerId || gesto.lp) return;
    const dist = Math.hypot(e.clientX - gesto.sx, e.clientY - gesto.sy);
    const c = coords(e);
    if (!gesto.arrastrando && dist > 10) {
      clearTimeout(gesto.timerLP);
      gesto.arrastrando = true;
      enviarEvento({ t: "drag_start", x: gesto.c.x, y: gesto.c.y });
    }
    if (gesto.arrastrando) {
      const ahora = Date.now();
      if (ahora - ultimoMove >= 30) {
        ultimoMove = ahora;
        enviarEvento({ t: "drag_move", x: c.x, y: c.y });
      }
    }
  });

  function finGesto(e, cancelado = false) {
    if (!gesto || gesto.id !== e.pointerId) return;
    clearTimeout(gesto.timerLP);
    const g = gesto;
    gesto = null;
    if (cancelado || g.lp) return;
    const c = coords(e);
    if (g.arrastrando) {
      enviarEvento({ t: "drag_end", x: c.x, y: c.y });
    } else {
      const ahora = Date.now();
      if (ahora - ultimoTap < 320) {
        ultimoTap = 0;
        enviarEvento({ t: "dbltap", x: c.x, y: c.y });
      } else {
        ultimoTap = ahora;
        enviarEvento({ t: "tap", x: c.x, y: c.y });
      }
    }
  }
  canvas.addEventListener("pointerup", (e) => finGesto(e, false));
  canvas.addEventListener("pointercancel", (e) => finGesto(e, true));
  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const c = coords(e);
    enviarEvento({ t: "longpress", x: c.x, y: c.y });
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const c = coords(e);
    enviarEvento({ t: "wheel", x: c.x, y: c.y, dx: e.deltaX, dy: e.deltaY });
  }, { passive: false });

  async function post(payload) {
    const t0 = performance.now();
    const r = await f(API, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const rtt = performance.now() - t0;
    const data = await r.json().catch(() => ({ ok: false }));
    return { data, rtt };
  }

  async function iniciarWebRTC() {
    if (typeof RTCPeerConnection !== "function") return null;
    try {
      pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pc.onicecandidate = (e) => {
        if (e.candidate) icePendientes.push(e.candidate.toJSON ? e.candidate.toJSON() : e.candidate);
      };
      dc = pc.createDataChannel("fp-remoto", { ordered: true });
      dc.onopen = () => {
        dcAbierto = true;
        modo = "webrtc";
        actualizarBarra();
        clearInterval(timerPing);
        timerPing = setInterval(() => {
          if (dcAbierto && dc?.readyState === "open") {
            try { dc.send(JSON.stringify({ t: "ping", ts: Date.now() })); } catch {}
          }
        }, 1200);
      };
      dc.onclose = () => { dcAbierto = false; if (vivo) { modo = "http"; actualizarBarra(); } };
      dc.onerror = () => { dcAbierto = false; if (vivo) { modo = "http"; actualizarBarra(); } };
      dc.onmessage = (m) => {
        try {
          const msg = JSON.parse(m.data);
          if (msg.t === "pong" && typeof msg.ts === "number") {
            latenciaMs = Math.max(1, Date.now() - msg.ts);
            actualizarBarra();
            return;
          }
          if (msg.t === "f") {
            let entry = chunks.get(msg.seq);
            if (!entry) {
              entry = { total: msg.total, parts: new Array(msg.total), count: 0, p: msg.p };
              chunks.set(msg.seq, entry);
              if (chunks.size > 4) chunks.delete(chunks.keys().next().value);
            }
            if (!entry.parts[msg.i]) { entry.parts[msg.i] = msg.d; entry.count++; }
            if (entry.count === entry.total) {
              chunks.delete(msg.seq);
              pintarImagen(entry.parts.join(""), entry.p);
            }
          }
        } catch {}
      };
      const oferta = await pc.createOffer();
      await pc.setLocalDescription(oferta);
      return oferta.sdp;
    } catch { return null; }
  }

  async function cicloEstado() {
    if (!vivo || demo || enVuelo) return;
    enVuelo = true;
    try {
      const eventos = colaHttp.splice(0, 30);
      const { data, rtt } = await post({
        remoto: "estado",
        equipo,
        cliente,
        sesionId,
        conFrame: !dcAbierto,
        ultimoSeq: ultimoFrameSeq,
        ...(eventos.length ? { eventos } : {}),
        ...(icePendientes.length ? { ice: icePendientes.splice(0, 15) } : {}),
      });
      if (!vivo) return;
      if (!data?.ok) {
        if (data?.error) espera.textContent = data.error;
        return;
      }
      const s = data.sesion;
      if (s?.estado === "detenido") {
        modo = "detenido";
        espera.style.display = "flex";
        espera.textContent = s.detenidoPor === "destino"
          ? t("Control detenido desde el móvil destino.", "Remote control stopped from the target phone.")
          : t("Sesión remota detenida.", "Remote session stopped.");
        actualizarBarra();
        cerrar(false);
        return;
      }
      if (s?.pantalla) { pantalla = s.pantalla; ajustarCanvas(); }
      if (pc && s?.respuesta && s.respuesta !== respAplicada) {
        respAplicada = s.respuesta;
        try { await pc.setRemoteDescription({ type: "answer", sdp: s.respuesta }); } catch {}
      }
      if (pc && Array.isArray(s?.iceDestino) && s.iceDestino.length > iceDestVistos && pc.remoteDescription) {
        for (let i = iceDestVistos; i < s.iceDestino.length; i++) {
          try { await pc.addIceCandidate(s.iceDestino[i]); } catch {}
        }
        iceDestVistos = s.iceDestino.length;
      }
      if (!dcAbierto && data.frame) {
        modo = "http";
        latenciaMs = Math.round(rtt);
        ultimoFrameSeq = s?.frameSeq || ultimoFrameSeq + 1;
        pintarImagen(data.frame, s?.pantalla);
      } else if (!dcAbierto && s?.estado === "conectado") {
        modo = "http";
        latenciaMs = Math.round(rtt);
        actualizarBarra();
      }
    } catch {}
    finally { enVuelo = false; }
  }

  async function arrancar() {
    actualizarBarra();
    ajustarCanvas();
    if (demo) return;
    const oferta = await iniciarWebRTC();
    const { data } = await post({
      remoto: "iniciar",
      equipo,
      cliente,
      sesionId,
      origen,
      ...(oferta ? { oferta } : {}),
    });
    if (!vivo) return;
    if (!data?.ok) {
      espera.textContent = data?.error || t("No se pudo iniciar la sesión remota.", "Could not start the remote session.");
      return;
    }
    cicloEstado();
    timerPoll = setInterval(() => {
      if (!vivo) return;
      if (dcAbierto && Date.now() % 2000 > 350) return;
      cicloEstado();
    }, 260);
  }

  async function cerrar(notificar = true) {
    if (!vivo) return;
    vivo = false;
    clearInterval(timerPoll);
    clearInterval(timerPing);
    if (notificar && dcAbierto && dc?.readyState === "open") {
      try { dc.send(JSON.stringify({ t: "stop" })); } catch {}
    }
    try { dc?.close(); } catch {}
    try { pc?.close(); } catch {}
    if (notificar && !demo) {
      try { await post({ remoto: "detener", equipo, cliente, sesionId, por: "controlador" }); } catch {}
    }
    win.remove();
    if (ventanaActiva?.sesionId === sesionId) ventanaActiva = null;
  }

  btnX.onclick = () => cerrar(true);
  ventanaActiva = { sesionId, win, cerrar };
  arrancar();
  return ventanaActiva;
}
