/* Win95 · marca persistente de cierre de sesión (2-ene-2027). No guarda contenido ni datos personales.
   Se guarda fuera de Cache Storage para que, tras cerrar sesión, no quede ninguna caché de la interfaz. */
(function (g) {
  'use strict';
  var memoria = { cerrado: false, id: '' };
  function normal(v) { return v || { cerrado: false, id: '' }; }
  function nuevoId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); }
  g.win95Acceso = function (accion, idEsperado) {
    function aplicar(v) {
      v = normal(v);
      if (accion === 'cerrar') return { cerrado: true, id: nuevoId() };
      if (accion === 'abrir' && v.cerrado && v.id === idEsperado) return { cerrado: false, id: v.id };
      return v;
    }
    return new Promise(function (resolve, reject) {
      var idb;
      try { idb = g.indexedDB; } catch (_) {}
      if (!idb) { memoria = aplicar(memoria); resolve(memoria); return; }
      var r;
      try { r = idb.open('admira-win95-acceso', 1); } catch (e) { reject(e); return; }
      r.onupgradeneeded = function () {
        if (!r.result.objectStoreNames.contains('acceso')) r.result.createObjectStore('acceso');
      };
      r.onerror = function () { reject(r.error); };
      r.onsuccess = function () {
        var db = r.result;
        try {
          var tx = db.transaction('acceso', accion ? 'readwrite' : 'readonly');
          var os = tx.objectStore('acceso');
          var q = os.get('actual');
          var out;
          q.onsuccess = function () {
            out = aplicar(q.result);
            if (accion) os.put(out, 'actual');
          };
          tx.oncomplete = function () { db.close(); resolve(out); };
          tx.onerror = tx.onabort = function () { db.close(); reject(tx.error || new Error('IndexedDB')); };
        } catch (e) { db.close(); reject(e); }
      };
    });
  };
})(typeof self !== 'undefined' ? self : this);

/*
 * auth-gate.js — verja de acceso (soft gate) para admira.live
 *
 * Prehome / login pixel-art (estética Indiana Jones / Fate of Atlantis, VGA).
 * Login con Google (Google Identity Services). Solo entran los emails de WHITELIST.
 * ⚠️ Es un bloqueo BLANDO: oculta la UI hasta validar, pero el contenido sigue en el
 *    código fuente (sitio estático público). Disuade, no es seguridad fuerte.
 *
 * El ID token sólo existe en memoria durante la pestaña; nunca se persiste.
 *
 * Instalación: en el <head> de cada página a proteger, lo más arriba posible:
 *   <script src="/auth-gate.js"></script>
 * La identidad y la allowlist se validan exclusivamente en FleetControl. El
 * navegador sólo conserva una cookie de sesión __Host- HttpOnly.
 */
(function () {
  // ===== CONFIG =====
  var CLIENT_ID = "861856772040-e1ri6kpu6maagtb6crdfbb923hsaalgb.apps.googleusercontent.com";

  var AUTH_API = "https://fleet.admira.live/api";
  var LOGIN_URI = "https://www.admira.live/auth/callback";
  var CONNECT_SECONDS = 1.6;     // duración de la "conexión" antes de mostrar el login
  var SCANLINES = true;          // overlay CRT
  var gateUser = null;
  var gateCsrf = "";
  var redirectState = "";
  var manualLoginRequested = false;
  var gisLoading = false, gisError = "", gisAttempt = 0;
  var pendingLoginError = "";
  var loginClickTimer = 0;
  try {
    var returnParams = String(location.search || "") + "&" + String(location.hash || "").replace(/^#/, "");
    if (/(?:^|[?&])acceso=reintentar(?:&|$)/.test(returnParams) ||
        /(?:^|[?&])error=(?:access_denied|login_required|interaction_required|server_error|temporarily_unavailable|invalid_request|unauthorized_client)(?:&|$)/.test(returnParams)) {
      pendingLoginError = "No se pudo completar el inicio de sesión con Google. Pulsa Reintentar acceso.";
    }
  } catch (e) {}
  // Reautenticar el control sin cerrar primero sesiones en relays inaccesibles.
  // La cookie de www no concede permisos al relay: se exige Google de nuevo.
  window.admiraGateLogin = function () {
    manualLoginRequested = true;
    unlocked = false; gateCsrf = ""; gisReady = false;
    phase = "connecting";
    document.documentElement.classList.add("gate-locked");
    if (!document.getElementById("admira-gate-style")) injectStyle();
    ready(function () { mount(); loadGoogle(); });
    return true;
  };
  window.admiraGateUser = function () { return gateUser; };
  window.admiraGateCsrf = function () { return gateCsrf; };
  window.admiraGateCredential = function () { return ""; };
  function borrarCachesWin95() {
    try {
      if (window.caches) return caches.keys().then(function (ks) {
        return Promise.all(ks.filter(function (k) { return k.indexOf("admira-win95-ui-") === 0 || k === "admira-win95-ui-meta" || k === "admira-win95-shell-v1"; }).map(function (k) { return caches.delete(k); }));
      }).catch(function () {});
    } catch (e) {}
    return Promise.resolve();
  }
  function avisarSalidaWin95() {
    function enviar(w) {
      return new Promise(function (resolve) {
        if (!w) { resolve(); return; }
        var hecho = false;
        var ch = typeof MessageChannel !== "undefined" ? new MessageChannel() : null;
        function fin() { if (hecho) return; hecho = true; try { if (ch) ch.port1.close(); } catch (e) {} resolve(); }
        setTimeout(fin, 1200);
        try {
          if (ch) { ch.port1.onmessage = fin; w.postMessage({ tipo: "win95-ui-salir", marcado: true }, [ch.port2]); }
          else { w.postMessage({ tipo: "win95-ui-salir", marcado: true }); fin(); }
        } catch (e) { fin(); }
      });
    }
    try {
      if (!navigator.serviceWorker) return Promise.resolve();
      return navigator.serviceWorker.getRegistrations().then(function (regs) {
        var ws = [];
        function add(w) {
          if (w && w.state === "activated" && /\/(win95-interfaz-sw|windows95\/win95-interfaz-sw)\.js/.test(new URL(w.scriptURL).pathname) && ws.indexOf(w) < 0) ws.push(w);
        }
        regs.forEach(function (reg) { add(reg.active); });
        return Promise.all(ws.map(enviar));
      }).catch(function () {});
    } catch (e) { return Promise.resolve(); }
  }
  window.admiraGateLogout = function () {
    // 2-ene-2027: impedir que las descargas pendientes vuelvan a guardar la interfaz tras cerrar sesión.
    window.__win95Salida = true;
    var marca = String(Date.now()) + "-" + Math.random().toString(36).slice(2);
    try { localStorage.setItem("admira.win95.salida", marca); } catch (e) {}
    try { localStorage.removeItem("admira.win95.sesionVista"); } catch (e) {}
    var accesoCerrado = Promise.resolve();
    try { if (window.win95Acceso) accesoCerrado = Promise.resolve(window.win95Acceso("cerrar")).catch(function () {}); } catch (e) {}
    var borradoLocal = accesoCerrado.then(function () {
      return Promise.all([borrarCachesWin95(), avisarSalidaWin95()]);
    }).then(borrarCachesWin95);
    return borradoLocal.then(function () { return fetch(AUTH_API + "/auth/logout", { method:"POST", credentials:"include", cache:"no-store", headers:{"X-Fleet-CSRF":gateCsrf} })
      .catch(function () {})
      // Puerta de servidor (20-11-2026): también se cierra la cookie de www.
      .then(function () { return fetch("/puerta/salir", { method:"POST", credentials:"same-origin", cache:"no-store", redirect:"manual" }).catch(function () {}); })
      .then(function () {
        try { localStorage.removeItem("admira.win95.sesionVista"); } catch (e) {}
        return borrarCachesWin95();
      })
      .then(function () { gateUser=null; location.reload(); });
    });
  };

  // ===== estado =====
  var phase = "connecting"; // connecting | ready | auth | welcome | error
  var spin = 1;             // multiplicador de giro del emblema (×2.2 en auth)
  var gisReady = false;
  var startTime = 0;
  var rafId = 0;
  // Si la sesión ya es válida antes de montar la verja, no se monta nunca: antes
  // unlock() quitaba los estilos y DOMContentLoaded montaba después la verja sin
  // CSS, que quedaba como franja «CONECTANDO.. 100%» al pie de la home.
  var unlocked = false;
  var offlineUnlock = false;

  // Ocultar la página de inmediato (antes de que se pinte el contenido).
  document.documentElement.classList.add("gate-locked");
  injectStyle();
  loadFonts();

  function ready(fn) { if (document.body) fn(); else document.addEventListener("DOMContentLoaded", fn); }

  // ===== estilos (todo scoped bajo #admira-gate) =====
  function injectStyle() {
    var css = [
      "html.gate-locked body{visibility:hidden!important}",
      "#admira-gate{position:fixed;inset:0;z-index:2147483647;visibility:visible;",
      "background:radial-gradient(circle at 50% 50%,#160f06,#070401);",
      "font-family:'Press Start 2P',monospace;display:flex;align-items:center;justify-content:center;padding:24px}",
      "#admira-gate *{box-sizing:border-box}",
      "@keyframes ag-blink{0%,55%{opacity:1}56%,100%{opacity:.28}}",
      "@keyframes ag-flick{0%,100%{opacity:.16}45%{opacity:.10}70%{opacity:.20}}",
      "@keyframes ag-rise{0%{transform:translateY(9px) scale(.97)}100%{transform:translateY(0) scale(1)}}",
      "#admira-gate .frame{position:relative;width:min(92vw,980px);aspect-ratio:8/5;background:#1c1308;overflow:hidden;",
      "box-shadow:0 0 0 4px #3a2a14,0 0 0 9px #b5651d,0 0 0 13px #2a1d0e,0 0 0 17px #0c0702,0 26px 70px rgba(0,0,0,.75)}",
      "#admira-gate .ov{position:absolute;inset:0;pointer-events:none}",
      "#admira-gate .ov-wash{background:radial-gradient(circle at 50% 56%,rgba(216,154,58,.18),transparent 46%)}",
      "#admira-gate .ov-scan{background:repeating-linear-gradient(0deg,rgba(0,0,0,.30) 0 2px,transparent 2px 4px)}",
      "#admira-gate .ov-flick{background:#1c1308;mix-blend-mode:overlay;animation:ag-flick .14s steps(2) infinite}",
      "#admira-gate .ov-vig{background:radial-gradient(circle at 50% 44%,transparent 38%,rgba(7,4,1,.6))}",
      "#admira-gate .corner{position:absolute;color:#b5651d;font-size:13px}",
      "#admira-gate .corner.tl{top:10px;left:14px}#admira-gate .corner.tr{top:10px;right:14px}",
      "#admira-gate .corner.bl{bottom:10px;left:14px}#admira-gate .corner.br{bottom:10px;right:14px}",
      "#admira-gate .content{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;",
      "justify-content:space-between;padding:6.5% 8% 6%;text-align:center}",
      "#admira-gate .head{display:flex;flex-direction:column;align-items:center;gap:16px;width:100%}",
      "#admira-gate .kicker{font-family:'VT323',monospace;font-size:clamp(15px,2vw,23px);letter-spacing:7px;",
      "white-space:nowrap;color:#d89a3a;text-shadow:1px 1px 0 #2a1d0e}",
      "#admira-gate h1.title{font-family:'Press Start 2P',monospace;font-size:clamp(20px,4.6vw,46px);line-height:1;",
      "color:#e8c25a;text-shadow:3px 3px 0 #7a3f12,6px 6px 0 #2a1d0e;letter-spacing:2px;margin:0}",
      "#admira-gate h1.title .dot{color:#b5651d}",
      "#admira-gate .rule{display:flex;align-items:center;gap:14px;width:min(70%,420px)}",
      "#admira-gate .rule .ln{flex:1;height:3px}",
      "#admira-gate .rule .ln.l{background:linear-gradient(90deg,transparent,#8f4f17)}",
      "#admira-gate .rule .ln.r{background:linear-gradient(90deg,#8f4f17,transparent)}",
      "#admira-gate .rule .dia{color:#d89a3a;font-size:12px}",
      "#admira-gate .emblem{position:relative;display:flex;align-items:center;justify-content:center;",
      "filter:drop-shadow(0 0 18px rgba(232,194,90,.25))}",
      "#admira-gate canvas.emb{width:clamp(150px,24vmin,260px);height:clamp(150px,24vmin,260px);image-rendering:pixelated}",
      "#admira-gate .foot{display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;min-height:122px;justify-content:flex-end}",
      "#admira-gate .status{font-family:'VT323',monospace;font-size:clamp(18px,2.4vw,28px);letter-spacing:5px;",
      "color:#e8c25a;text-shadow:1px 1px 0 #2a1d0e;animation:ag-blink 1.15s steps(1) infinite;min-height:28px}",
      "#admira-gate .track{position:relative;width:min(74%,560px);height:30px;background:#0d0902;",
      "box-shadow:inset 0 0 0 2px #3a2a14,0 0 0 3px #b5651d,0 0 0 5px #0c0702}",
      "#admira-gate .fill{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(#f0cf6a,#d89a3a 52%,#a85c1a);transition:width .12s linear}",
      "#admira-gate .cells{position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 14px,#0d0902 14px 18px);pointer-events:none}",
      "#admira-gate .shine{position:absolute;left:0;right:0;top:0;height:3px;background:rgba(255,240,200,.18);pointer-events:none}",
      "#admira-gate .pct{font-family:'Press Start 2P',monospace;font-size:clamp(11px,1.5vw,16px);color:#d89a3a;letter-spacing:2px}",
      "#admira-gate .ready{display:flex;flex-direction:column;align-items:center;gap:16px;animation:ag-rise .35s ease both}",
      "#admira-gate .gwrap{position:relative;display:inline-flex}",
      "#admira-gate .gbtn{display:flex;align-items:center;gap:16px;cursor:pointer;font-family:'Press Start 2P',monospace;",
      "font-size:clamp(11px,1.7vw,16px);letter-spacing:2px;color:#f4e2b0;padding:18px 28px;background:linear-gradient(#281a06,#160d03);",
      "border:none;box-shadow:inset 0 0 0 2px #3a2a14,0 0 0 3px #b5651d,0 6px 0 #0c0702,0 0 20px rgba(232,194,90,.28);",
      "transition:transform .08s,box-shadow .08s}",
      "#admira-gate .gbtn:hover{box-shadow:inset 0 0 0 2px #5a3d18,0 0 0 3px #e8c25a,0 6px 0 #0c0702,0 0 26px rgba(232,194,90,.45);transform:translateY(-1px)}",
      "#admira-gate .gbtn:active{transform:translateY(4px);box-shadow:inset 0 0 0 2px #3a2a14,0 0 0 3px #b5651d,0 2px 0 #0c0702}",
      "#admira-gate .gg{font-family:'Press Start 2P',monospace;font-size:1.5em;",
      "background:linear-gradient(135deg,#4285F4 0%,#EA4335 38%,#FBBC05 66%,#34A853 100%);",
      "-webkit-background-clip:text;background-clip:text;color:transparent}",
      // Botón oficial de Google superpuesto e invisible: captura el click real → credential JWT.
      "#admira-gate .greal{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;",
      "opacity:.001;z-index:2;overflow:hidden}",
      "#admira-gate .greal>div{transform:scale(3);transform-origin:center}",
      "#admira-gate .prompt{font-family:'VT323',monospace;font-size:clamp(16px,2.1vw,24px);letter-spacing:4px;color:#d89a3a;animation:ag-blink 1.2s steps(1) infinite}",
      "#admira-gate .sub{font-family:'Press Start 2P',monospace;font-size:clamp(9px,1.2vw,12px);color:#8f6a2a;letter-spacing:2px}",
      "#admira-gate .err{font-family:'VT323',monospace;font-size:clamp(16px,2.1vw,24px);letter-spacing:3px;color:#e0563a;text-shadow:1px 1px 0 #2a1d0e;min-height:24px}",
      "#admira-gate .granted{font-family:'Press Start 2P',monospace;font-size:clamp(13px,1.9vw,20px);color:#e8c25a;letter-spacing:2px;text-shadow:2px 2px 0 #2a1d0e}",
      "#admira-gate .welcome-sub{font-family:'VT323',monospace;font-size:clamp(18px,2.3vw,26px);letter-spacing:4px;color:#d89a3a}",
      "#admira-gate .ready-login [hidden]{display:none!important}",
      "#admira-gate .ready-login{width:100%;gap:10px}",
      "#admira-gate .frame:has(.ready-login) .content{gap:8px}",
      "#admira-gate .frame:has(.ready-login){width:min(92vw,980px,calc((100vh - 48px)*1.6))}",
      "#admira-gate .frame:has(.ready-login) .head,#admira-gate .frame:has(.ready-login) .foot{flex:0 0 auto}",
      "#admira-gate .frame:has(.ready-login) .emblem{flex:1 1 0;min-height:0;width:100%;container-type:size}",
      "#admira-gate .frame:has(.ready-login) canvas.emb{width:min(clamp(150px,24vmin,260px),100cqh,100cqw);height:min(clamp(150px,24vmin,260px),100cqh,100cqw)}",
      "#admira-gate .login-actions{display:flex;align-items:center;justify-content:center;width:100%;height:60px;flex:0 0 60px}",
      "#admira-gate .login-actions .gbtn{white-space:nowrap;max-width:100%;height:56px;padding-top:0;padding-bottom:0;align-items:center;justify-content:center}",
      "#admira-gate .ready-login .prompt{line-height:1.2}",
      "@media(max-width:560px){#admira-gate .frame:has(.ready-login){width:100vw}#admira-gate .ready-login .gbtn{font-size:11px;letter-spacing:1px;padding-left:14px;padding-right:14px;gap:10px}#admira-gate .ready-login .prompt{letter-spacing:1px}}",
      "@media(max-width:560px){#admira-gate .frame{width:100vw;aspect-ratio:auto;min-height:100vh}}"
    ].join("");
    var style = document.createElement("style");
    style.id = "admira-gate-style";
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  function loadFonts() {
    try {
      var l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap";
      (document.head || document.documentElement).appendChild(l);
    } catch (e) {}
  }

  // ===== montaje del prehome =====
  function mount() {
    if (unlocked || document.getElementById("admira-gate")) return;
    var g = document.createElement("div");
    g.id = "admira-gate";
    g.innerHTML =
      '<div class="frame">' +
        '<div class="ov ov-wash"></div>' +
        '<span class="corner tl">◆</span><span class="corner tr">◆</span>' +
        '<span class="corner bl">◆</span><span class="corner br">◆</span>' +
        '<div class="content">' +
          '<div class="head">' +
            '<div class="kicker">◆&nbsp;&nbsp;A LIVE ADVENTURE&nbsp;&nbsp;◆</div>' +
            '<h1 class="title">ADMIRA<span class="dot">.</span>LIVE</h1>' +
            '<div class="rule"><div class="ln l"></div><span class="dia">◆</span><div class="ln r"></div></div>' +
          '</div>' +
          '<div class="emblem"><canvas class="emb" width="96" height="96" aria-hidden="true"></canvas></div>' +
          '<div class="foot" id="admira-foot"></div>' +
        '</div>' +
        (SCANLINES ? '<div class="ov ov-scan"></div><div class="ov ov-flick"></div>' : '') +
        '<div class="ov ov-vig"></div>' +
      '</div>';
    document.body.appendChild(g);

    startEmblem(g.querySelector("canvas.emb"));
    startTime = Date.now();
    renderFoot();
    tickProgress();
  }

  // ===== emblema canvas (portado de Admira Prehome.dc.html: draw()/cloud()) =====
  function startEmblem(cv) {
    if (!cv) return;
    var ctx = cv.getContext("2d");
    if (!ctx) return;
    function cloud(fill, s) {
      ctx.save(); ctx.translate(48, 47); ctx.scale(s, s); ctx.fillStyle = fill;
      function arc(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
      arc(0, -5, 7); arc(-8, -1, 6); arc(8, -1, 6); arc(-3, -3, 5.5); arc(4, -3, 5.5);
      ctx.fillRect(-9, -1, 18, 7); ctx.restore();
    }
    function draw(time) {
      var S = 96, c = 48;
      ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, S, S);
      ctx.fillStyle = "#120c04"; ctx.beginPath(); ctx.arc(c, c, 46, 0, 7); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "#3a2a14"; ctx.beginPath(); ctx.arc(c, c, 45, 0, 7); ctx.stroke();
      var steps = 24, q = 2 * Math.PI / steps;
      function snap(a) { return Math.round(a / q) * q; }
      var a1 = snap(time * 0.55 * spin), a2 = snap(-time * 0.85 * spin);
      ctx.save(); ctx.translate(c, c); ctx.rotate(a1);
      for (var i = 0; i < 16; i++) { ctx.rotate(2 * Math.PI / 16); ctx.fillStyle = i % 2 ? "#b5651d" : "#8f4f17"; ctx.fillRect(-3, -44, 6, 9); }
      ctx.restore();
      ctx.lineWidth = 4; ctx.strokeStyle = "#3a2a14"; ctx.beginPath(); ctx.arc(c, c, 37, 0, 7); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = "#d89a3a"; ctx.beginPath(); ctx.arc(c, c, 33, 0, 7); ctx.stroke();
      ctx.save(); ctx.translate(c, c); ctx.rotate(a2);
      for (var j = 0; j < 8; j++) { ctx.rotate(2 * Math.PI / 8); ctx.fillStyle = "#e8c25a"; ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(5, -14); ctx.lineTo(-5, -14); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      ctx.lineWidth = 2; ctx.strokeStyle = "#8f4f17"; ctx.beginPath(); ctx.arc(c, c, 16, 0, 7); ctx.stroke();
      var pulse = 1 + 0.08 * Math.sin(time * 3);
      cloud("#2a1d0e", 1.04 * pulse); cloud("#e8c25a", 0.86 * pulse);
      ctx.save(); ctx.translate(c, c); ctx.scale(0.86 * pulse, 0.86 * pulse); ctx.fillStyle = "#f6e6b6";
      ctx.beginPath(); ctx.arc(-2, -6, 2.4, 0, 7); ctx.fill(); ctx.restore();
    }
    function loop() { draw(Date.now() / 1000); rafId = requestAnimationFrame(loop); }
    rafId = requestAnimationFrame(loop);
  }

  // ===== fases =====
  function foot() { return document.getElementById("admira-foot"); }

  function tickProgress() {
    if (phase !== "connecting") return;
    var t = Date.now() - startTime;
    var p = Math.min(100, (t / (CONNECT_SECONDS * 1000)) * 100);
    var dots = new Array((Math.floor(t / 350) % 4) + 1).join(".");
    var st = foot();
    if (st) {
      var s = st.querySelector(".status"); var f = st.querySelector(".fill"); var pc = st.querySelector(".pct");
      if (s) s.textContent = "CONECTANDO" + dots;
      if (f) f.style.width = p + "%";
      if (pc) pc.textContent = ("00" + Math.floor(p)).slice(-3) + "%";
    }
    // Pasamos a "ready" cuando la barra llega al 100% Y Google está listo.
    if (p >= 100 && gisReady) { phase = "ready"; renderFoot(); return; }
    requestAnimationFrame(tickProgress);
  }

  function gateEmbedded() { return window.top !== window.self; }

  function renderFoot() {
    var f = foot(); if (!f) return;
    if (phase === "connecting") {
      f.innerHTML =
        '<div class="status">CONECTANDO</div>' +
        '<div class="track"><div class="fill"></div><div class="cells"></div><div class="shine"></div></div>' +
        '<div class="pct">000%</div>';
    } else if (phase === "ready") {
      if (gateEmbedded()) {
        f.innerHTML='<div class="ready"><a class="gbtn" id="admira-gexternal" target="_blank" rel="noopener">Entrar con Google en otra pestaña</a><div class="sub">Después de entrar, vuelve a la ventana y pulsa Actualizar.</div></div>';
        document.getElementById("admira-gexternal").href=location.href;
        return;
      }
      var failed = !!gisError;
      var en = gateLang() === "en";
      f.innerHTML =
        '<div class="ready ready-login">' +
          '<div class="prompt">' + (en ? '▸ SIGN IN TO CONTINUE' : '▸ INICIA SESIÓN PARA CONTINUAR') + '</div>' +
          '<div class="err" id="admira-err"' + (failed ? '' : ' hidden') + '></div>' +
          '<div class="login-actions">' +
            '<div class="gwrap"' + (failed ? ' hidden' : '') + '>' +
              '<button class="gbtn" type="button" id="admira-gold"><span class="gg">G</span><span>' + (en ? 'SIGN IN WITH GOOGLE' : 'ENTRAR CON GOOGLE') + '</span></button>' +
              '<div class="greal" id="admira-gbtn"></div>' +
            '</div>' +
            '<button class="gbtn" type="button" id="admira-gretry"' + (failed ? '' : ' hidden') + '>' + (en ? 'Retry access' : 'Reintentar acceso') + '</button>' +
          '</div>' +
        '</div>';
      var err = document.getElementById("admira-err");
      if (err) err.textContent = gisError;
      var retry = document.getElementById("admira-gretry");
      if (retry) {
        retry.hidden = !failed;
        retry.onclick = function () {
          pendingLoginError = "";
          if (loginClickTimer) { clearTimeout(loginClickTimer); loginClickTimer = 0; }
          limpiarRetorno();
          loadGoogle();
          if (gisLoading) {
            phase = "connecting"; startTime = Date.now() - CONNECT_SECONDS * 1000;
            renderFoot(); tickProgress();
          }
        };
      }
      var gold = document.getElementById("admira-gold");
      if (gold) gold.onclick = function () {
        if (!gisReady || !window.google || !google.accounts || !google.accounts.id) {
          mostrarFallo("No se pudo cargar Google. Pulsa Reintentar acceso.");
        } else if (window.navigator && window.navigator.onLine === false) {
          mostrarFallo("Sin conexión. Pulsa Reintentar acceso.");
        } else {
          inicioIntentoGoogle();
        }
      };
      renderGoogleButton();
    } else if (phase === "auth") {
      f.innerHTML = '<div class="status" id="admira-status">AUTENTICANDO</div><div class="sub">VERIFICANDO CREDENCIALES</div>';
    } else if (phase === "welcome") {
      f.innerHTML = '<div class="ready"><div class="granted">◆ ACCESO CONCEDIDO ◆</div><div class="welcome-sub">BIENVENIDO A LA EXPEDICIÓN</div></div>';
    }
  }

  // r11 (10-10-2026): el botón oficial de Google sale en el idioma de la página («Sign in with Google» con ?lang=en).
  function gateLang() {
    try { var q = new URL(location.href).searchParams.get("lang"); if (q) return /^en/i.test(q) ? "en" : "es"; } catch (e) {}
    if (window.AdmiraIdioma && typeof AdmiraIdioma.lang === "function") return AdmiraIdioma.lang() === "en" ? "en" : "es";
    try { var s = localStorage.getItem("admiranext_expert_lang") || localStorage.getItem("xtanco_lang"); if (s) return /^en/i.test(s) ? "en" : "es"; } catch (e) {}
    return /^en/i.test(document.documentElement.lang || "") ? "en" : "es";
  }
  function mostrarFallo(msg) {
    if (unlocked) return;
    if (loginClickTimer) { clearTimeout(loginClickTimer); loginClickTimer = 0; }
    spin = 1; gisError = msg; phase = "ready"; renderFoot();
  }

  function inicioIntentoGoogle() {
    if (unlocked) return;
    if (window.navigator && window.navigator.onLine === false) {
      mostrarFallo("Sin conexión. Pulsa Reintentar acceso."); return;
    }
    if (loginClickTimer) clearTimeout(loginClickTimer);
    // El acceso es por redirección: si tras pulsar seguimos aquí, la navegación ha fallado.
    loginClickTimer = setTimeout(function () {
      loginClickTimer = 0;
      mostrarFallo("Google no responde. Pulsa Reintentar acceso.");
    }, 20000);
  }

  function limpiarRetorno() {
    try {
      var u = new URL(location.href), changed = false;
      if (u.searchParams.get("acceso") === "reintentar") { u.searchParams.delete("acceso"); changed = true; }
      if (/^(access_denied|login_required|interaction_required|server_error|temporarily_unavailable|invalid_request|unauthorized_client)$/.test(u.searchParams.get("error") || "")) {
        u.searchParams.delete("error"); u.searchParams.delete("error_description"); changed = true;
      }
      if (/error=(access_denied|login_required|interaction_required|server_error|temporarily_unavailable|invalid_request|unauthorized_client)/.test(u.hash)) {
        u.hash = ""; changed = true;
      }
      if (changed && window.history && window.history.replaceState) window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function renderGoogleButton() {
    var el = document.getElementById("admira-gbtn");
    if (!gisReady || gisError || !el || !window.google || !google.accounts || !google.accounts.id) return;
    try {
      google.accounts.id.renderButton(el, { theme: "filled_black", size: "large", text: "signin_with", shape: "pill", width: 240, state:redirectState, locale: gateLang(), click_listener: inicioIntentoGoogle });
    } catch (e) {
      mostrarFallo("No se pudo iniciar el acceso seguro. Pulsa Reintentar acceso.");
    }
  }

  if (typeof window.addEventListener === "function") {
    window.addEventListener("offline", function () {
      if (loginClickTimer) mostrarFallo("Sin conexión. Pulsa Reintentar acceso.");
    });
    window.addEventListener("pageshow", function (e) {
      // Al volver atrás desde Google, la página recuperada no debe quedarse con un temporizador antiguo.
      if (e && e.persisted && loginClickTimer) { clearTimeout(loginClickTimer); loginClickTimer = 0; }
    });
  }

  function animateDots() {
    var n = 0;
    return setInterval(function () {
      n = (n + 1) % 4;
      var s = document.getElementById("admira-status");
      if (s) s.textContent = "AUTENTICANDO" + new Array(n + 1).join(".");
    }, 350);
  }

  // Vuelve a "ready" mostrando el error (fase 'error' del README).
  function failBack(msg) {
    pendingLoginError = "✖ " + msg;
    mostrarFallo(pendingLoginError);
  }

  // Win95 sin conexión (2-ene-2027, Carlos): si este navegador ya entró con conexión, sin conexión se abre el escritorio
  // guardado. Solo sin conexión y solo en Win95; con conexión manda siempre el servidor.
  function esWin95SinConexion() {
    try { return navigator.onLine === false && /^\/(windows95|win95)(\/|$)/.test(location.pathname) && localStorage.getItem("admira.win95.sesionVista") === "1"; } catch (e) { return false; }
  }
  function unlock() {
    if (manualLoginRequested || window.__win95Salida) return;
    if (!offlineUnlock) { try { if (/^\/(windows95|win95)(\/|$)/.test(location.pathname)) localStorage.setItem("admira.win95.sesionVista", "1"); } catch (e) {} }
    unlocked = true;
    phase = "unlocked";
    if (loginClickTimer) { clearTimeout(loginClickTimer); loginClickTimer = 0; }
    restaurarReferer();
    if (rafId) cancelAnimationFrame(rafId);
    document.documentElement.classList.remove("gate-locked");
    var g = document.getElementById("admira-gate");
    if (g) g.remove();
    var st = document.getElementById("admira-gate-style");
    if (st) st.remove();
  }

  // ===== arranque: GIS + montaje =====
  function gisFailed(message, attempt) {
    if (attempt !== gisAttempt || unlocked) return;
    gisLoading = false; gisReady = false; gisError = message;
    ready(function () { phase = "ready"; renderFoot(); });
  }
  function initGis(attempt) {
    if (attempt !== gisAttempt) return;
    if (!window.google || !google.accounts || !google.accounts.id) {
      gisFailed("No se pudo cargar Google. Pulsa Reintentar acceso.", attempt); return;
    }
    var returnTo = location.pathname + location.search + location.hash;
    fetchTope("/auth/challenge", { method:"POST", credentials:"include", cache:"no-store", headers:{"Content-Type":"application/json"}, body:JSON.stringify({flow:"redirect",return_to:returnTo}) }, 6000)
      .then(function(r){return r.ok?r.json():Promise.reject(new Error("challenge"));})
      .then(function(challenge){
        if (attempt !== gisAttempt) return;
        if (!challenge || !challenge.state || !challenge.nonce) throw new Error("challenge");
        redirectState=challenge.state;
        google.accounts.id.initialize({ client_id:CLIENT_ID, nonce:challenge.nonce, login_uri:LOGIN_URI, state_cookie_domain:"admira.live",
          ux_mode:"redirect", auto_select:false, cancel_on_tap_outside:false, use_fedcm_for_button:false });
        gisLoading=false; gisReady=true; gisError=pendingLoginError;
        if(phase==="ready")renderFoot();
      }).catch(function(){gisFailed("No se pudo iniciar el acceso seguro. Pulsa Reintentar acceso.", attempt);});
  }

  ready(mount);

  // Google necesita conocer el origen para mostrar su botón. Solo se envía el origen,
  // nunca la ruta ni los parámetros, y se restaura la política privada al entrar.
  var googleReferrer = null;
  function permitirRefererGoogle() {
    try {
      if (googleReferrer || document.getElementById("admira-google-referrer")) return;
      googleReferrer = document.createElement("meta");
      googleReferrer.id = "admira-google-referrer";
      googleReferrer.setAttribute("name", "referrer");
      googleReferrer.setAttribute("content", "strict-origin");
      (document.head || document.documentElement).appendChild(googleReferrer);
    } catch (e) {}
  }
  function restaurarReferer() {
    if (!googleReferrer) return;
    try {
      googleReferrer.remove();
      var priv = document.createElement("meta");
      priv.setAttribute("name", "referrer");
      priv.setAttribute("content", "no-referrer");
      (document.head || document.documentElement).appendChild(priv);
      priv.remove();
    } catch (e) {}
    googleReferrer = null;
  }

  function loadGoogle() {
    // Google se completa a nivel superior: nunca navegar a su login dentro de un iframe.
    if (gateEmbedded()) { ready(function () { phase="ready"; renderFoot(); }); return; }
    if (gisLoading) return;
    permitirRefererGoogle();
    gisLoading = true; gisReady = false; gisError = pendingLoginError;
    var attempt = ++gisAttempt;
    if (window.google && google.accounts && google.accounts.id) { initGis(attempt); return; }
    var s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client" + (gateLang() === "en" ? "?hl=en" : "");
    s.async = true; s.defer = true;
    var timer = setTimeout(function () {
      gisFailed("Google no responde. Pulsa Reintentar acceso.", attempt);
    }, 8000);
    s.onload = function () { clearTimeout(timer); ready(function () { initGis(attempt); }); };
    s.onerror = function () {
      clearTimeout(timer);
      gisFailed("No se pudo cargar Google. Pulsa Reintentar acceso.", attempt);
    };
    (document.head || document.documentElement).appendChild(s);
  }
  // Botones que disparan /api/run, /api/action o un mando equivalente.
  // En solo lectura se apagan; el login de persona no entra por aquí.
  var ACTION_SEL = "#csRun,#acNow,#hackOpen,#dsPreflight,#dsAll,#dsStop,#fleetScreens,#fleetPowerOff,#fleetPowerOn,#ssToggle,#playersStandby,#msgAll,#fixAll,#crtCopy,#crtPaste,#crtCtl,#batchSend,#carbCliSend,button[data-a],button[data-fix],button[data-cmd],button[data-dsa],button[data-st],button[data-take],button.cd-adj,button.modo-opt";
  var soloLectura = false;

  function sesionAgenteLectura(d) {
    return !!(d && d.ok === true && d.agent === true && d.readOnly === true);
  }
  function sesionPersona(d) {
    return !!(d && d.ok === true && d.csrf && d.agent !== true);
  }
  function congelarAcciones() {
    if (!soloLectura) return;
    var nodes = document.querySelectorAll(ACTION_SEL);
    for (var i = 0; i < nodes.length; i++) {
      var b = nodes[i];
      if (b.getAttribute("data-admira-ro") === "1" && b.disabled) continue;
      b.disabled = true;
      b.setAttribute("aria-disabled", "true");
      b.setAttribute("data-admira-ro", "1");
      var titulo = b.getAttribute("title") || "";
      if (titulo.indexOf("solo lectura") < 0) b.setAttribute("title", (titulo ? titulo + " · " : "") + "solo lectura");
    }
  }
  function entrarPersonaPuerta() {
    gateCsrf = "";
    gateUser = { email: "", agent: false, readOnly: false };
    ready(unlock);
  }
  function entrarAgente(d) {
    // Sin csrf: un agente no recibe credencial de escritura.
    gateCsrf = "";
    gateUser = {
      email: String(d.email || "").toLowerCase(),
      name: String(d.name || "agente"),
      agent: true,
      readOnly: true
    };
    ready(function () { unlock(); modoSoloLectura(); });
  }
  function pintarEtiqueta() {
    var name = (gateUser && gateUser.name) || "agente";
    var texto = name + " · solo lectura";
    var top = document.getElementById("admira-topbar");
    var badge = document.getElementById("admira-ro");
    if (top && !badge) {
      badge = document.createElement("span");
      badge.id = "admira-ro";
      badge.setAttribute("role", "status");
      top.appendChild(badge);
    }
    if (badge) badge.textContent = texto;
    var pill = document.getElementById("tokenPill");
    if (pill) {
      pill.textContent = "👁 " + texto;
      pill.title = "Sesión de agente, solo lectura";
    }
  }
  function modoSoloLectura() {
    if (soloLectura) { congelarAcciones(); return; }
    soloLectura = true;
    var name = (gateUser && gateUser.name) || "agente";
    document.documentElement.classList.add("admira-agent-readonly");
    document.documentElement.setAttribute("data-admira-agent", name);
    if (!document.getElementById("admira-ro-style")) {
      var st = document.createElement("style");
      st.id = "admira-ro-style";
      st.textContent = "html.admira-agent-readonly [data-admira-ro='1']{opacity:.45;cursor:not-allowed!important}" +
        "#admira-ro{order:90;display:flex;align-items:center;align-self:center;flex:0 0 auto;max-width:46vw;overflow:hidden;" +
        "text-overflow:ellipsis;font-family:'Press Start 2P',monospace;font-size:7px;line-height:1.4;letter-spacing:.4px;" +
        "color:#1b130a;background:#ffb454;border:2px solid #8b5a14;box-shadow:2px 2px 0 #000;padding:6px 8px;white-space:nowrap}";
      (document.head || document.documentElement).appendChild(st);
    }
    pintarEtiqueta();
    var intentos = 0;
    var reloj = setInterval(function () {
      pintarEtiqueta();
      intentos++;
      var top = document.getElementById("admira-topbar");
      var badge = document.getElementById("admira-ro");
      if ((top && badge && top.contains(badge) && intentos > 8) || intentos > 25) clearInterval(reloj);
    }, 200);
    congelarAcciones();
    var obs = new MutationObserver(function () { congelarAcciones(); });
    obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    document.addEventListener("click", function (e) {
      if (!soloLectura) return;
      var n = e.target && e.target.closest && e.target.closest(ACTION_SEL);
      if (!n) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }, true);
    document.addEventListener("keydown", function (e) {
      if (!soloLectura || e.key !== "Enter" || e.isComposing) return;
      var t = e.target;
      if (!t || t.id !== "csCmd") return;
      if (/^\/?demo\s+(lectura|verja|agente|solo[- ]lectura|readonly)\b/i.test(String(t.value || "").trim())) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    try {
      window.dispatchEvent(new CustomEvent("admira:sesion", { detail: { agent: true, readOnly: true, name: name } }));
    } catch (err) {}
  }

  // Una cookie válida desbloquea sin exponer el token a JavaScript.
  // Persona: hace falta csrf. Agente: solo si agent && readOnly, y sin csrf.
  // Si no hay sesión, se monta el login de Google. Nunca One Tap/FedCM silencioso.
  // ===== PUERTA DE SERVIDOR (Jony, 20-11-2026 · OK Carlos) =====
  // Sin la cookie de www el servidor solo entrega esta verja (window.ADMIRA_PUERTA). Con sesión
  // humana válida en FleetControl se pide un ticket de un minuto y se canjea en /puerta/entrar;
  // el servidor lo comprueba contra FleetControl y firma la cookie. Luego se recarga la página
  // real. Las pantallas que ya tenían sesión entran solas, sin tocar nada.
  function avisoVerja(msg, fallo) {
    if (fallo) pendingLoginError = "✖ " + msg;
    ready(function () { setTimeout(function () {
      if (fallo && pendingLoginError) { mostrarFallo(pendingLoginError); return; }
      var el = document.getElementById("admira-err");
      if (el) { el.hidden = false; el.textContent = "✖ " + msg; }
    }, (CONNECT_SECONDS + 0.4) * 1000); });
  }
  function abrirPuerta(csrf) {
    // Freno de bucle: un contador de intentos (no es credencial) en una cookie de 2 minutos.
    var n = Number((document.cookie.match(/(?:^|;\s*)admira_puerta_intentos=(\d+)/) || [])[1] || 0);
    if (n >= 3) { loadGoogle(); avisoVerja("NO SE PUDO ABRIR LA PUERTA. RECARGA EN DOS MINUTOS.", true); return; }
    document.cookie = "admira_puerta_intentos=" + (n + 1) + "; Max-Age=120; Path=/; Secure; SameSite=Lax";
    fetch(AUTH_API + "/auth/yokup-ticket", { method:"POST", credentials:"include", cache:"no-store", headers:{"Content-Type":"application/json","X-Fleet-CSRF":csrf}, body:"{}" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("ticket")); })
      .then(function (d) {
        if (!d || !d.ticket) throw new Error("ticket");
        return fetch("/puerta/entrar", { method:"POST", credentials:"same-origin", cache:"no-store", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ ticket:String(d.ticket) }) });
      })
      .then(function (r) { if (!r.ok) throw new Error("puerta"); location.reload(); })
      .catch(function () { loadGoogle(); avisoVerja("NO SE PUDO ABRIR LA PUERTA. VUELVE A ENTRAR.", true); });
  }

  // ===== ENTRADA SIN DEPENDER DE NINGÚN EQUIPO (Carlos, 16-dic-2026 · #8277) =====
  // Primero la puerta de Cloudflare (/puerta/estado, cookie de www firmada en Pages). Si reconoce a la
  // persona, se entra YA; FleetControl (relays en los Mac) solo se consulta después, en segundo plano y
  // con tiempo tope, para habilitar las acciones sobre equipos. Si Fleet no responde, solo fallan esas
  // acciones, nunca la entrada. Antes se esperaba a Fleet sin tope y un relay colgado dejaba la verja.
  function fetchTope(url, opts, ms) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, ms) : 0;
    if (ctl) opts.signal = ctl.signal;
    return fetch(url, opts).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function csrfFleetEnSegundoPlano() {
    fetchTope(AUTH_API + "/auth/session", { credentials:"include", cache:"no-store" }, 6000)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!sesionPersona(d)) return;
        gateCsrf = String(d.csrf);
        if (gateUser) gateUser.email = String(d.email || "").toLowerCase();
      })
      .catch(function () {});
  }
  if (esWin95SinConexion()) { offlineUnlock = true; ready(unlock); }
  else fetchTope("/puerta/estado", { credentials:"same-origin", cache:"no-store" }, 6000)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (e) {
      if (e && e.ok === true && e.tipo === "persona") { entrarPersonaPuerta(); csrfFleetEnSegundoPlano(); return; }
      entradaFleet();
    }, function () { entradaFleet(); });

  function entradaFleet() {
  fetchTope(AUTH_API + "/auth/session", { credentials:"include", cache:"no-store" }, 6000)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (window.ADMIRA_PUERTA) {
        if (sesionPersona(d)) { abrirPuerta(String(d.csrf)); return; }
        loadGoogle();
        if (sesionAgenteLectura(d)) avisoVerja("AGENTE: ENTRA CON POST /puerta/agente (CLAVE DE AGENTE).");
        return;
      }
      if (sesionAgenteLectura(d)) { entrarAgente(d); return; }
      if (d && d.ok === true && d.agent === true) { loadGoogle(); return; }
      if (sesionPersona(d)) {
        gateCsrf = String(d.csrf);
        gateUser = { email: String(d.email || "").toLowerCase(), agent: false, readOnly: false };
        ready(unlock);
        return;
      }
      kioscoOGoogle();
    })
    .catch(kioscoOGoogle);
  }

  // Kiosco (Carlos, 25-nov-2026, t1383u: Win95 Xperience en la tapa del iPhone Duo): una pantalla que entró por
  // GET /puerta/kiosco ya tiene la cookie de www firmada por el servidor (HttpOnly, tipo «kiosco»), pero no sesión
  // de FleetControl. Si el servidor la reconoce (/puerta/estado), entra como kiosco de solo lectura (sin csrf, como
  // un agente de lectura). Sin cookie de kiosco, el login de Google de siempre.
  function kioscoOGoogle() {
    fetchTope("/puerta/estado", { credentials:"same-origin", cache:"no-store" }, 6000)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (e) {
        if (e && e.ok === true && e.tipo === "kiosco") { entrarAgente({ name: "kiosco" }); return; }
        // Carlos, 31-dic-2026: una sesión de equipo (AdmiraNeXT) no abre Win95; se pide la cuenta personal de Google.
        if (e && e.ok === true && e.tipo === "dispositivo") { loadGoogle(); return; }
        // Login sin relay (Carlos, 16-dic-2026): si FleetControl no responde, una cookie de www
        // de persona ya firmada por el servidor (/puerta/canje) basta para entrar.
        if (e && e.ok === true && e.tipo === "persona") { entrarPersonaPuerta(); return; }
        if (e && e.ok === true && e.tipo === "invitado") { entrarAgente({ name: "invitado" }); return; }   // pase de los enlaces de admiranext.com: solo lectura de Win95   // AdmiraNeXT con su llave de dispositivo (t1306u)
        loadGoogle();
      })
      .catch(loadGoogle);
  }
})();
