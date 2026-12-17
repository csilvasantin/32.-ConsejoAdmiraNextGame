/* Win95 · «Omarchy en vivo» (Carlos, 15-dic-2026): el escritorio de un Omarchy real que corre en una VM del AdmiraNeXT03,
 * dentro de una ventana de Win95. No es una skin: es su pantalla por VNC (noVNC, assets/novnc/) a través de
 * /api/win95/omarchy, que decide quién entra y cómo («control» = ve y maneja; «ver» = solo mira).
 *
 *   Ejecutar: «omarchy real» · «omarchy vivo» · «omarchy live» · «linux».   Inicio → Programas → Omarchy (en vivo).
 *
 * Una sola sesión compartida: quien entra ve y mueve el mismo escritorio. Si la máquina está apagada, lo dice y no hace nada.
 * Botones de Super: el navegador se queda con casi todas las combinaciones de la tecla Super/⌘, así que las más usadas de
 * Omarchy se mandan con botón. «Pantalla completa» saca la pantalla del marco de 640×480 (píxel real).
 * No toca nada si no se abre. Se desactiva con ?omv=0.
 */
(function (root) {
  "use strict";
  var doc = root.document;
  if (!doc || root.Win95OmarchyVivo) return;
  try { if (new URL(root.location.href).searchParams.get("omv") === "0") return; } catch (e) {}
  var API = "/api/win95/omarchy", NOVNC = "/assets/novnc/core/rfb.js?v=1.7.0", CLAVE = "omvivo";
  var XK = { Super: 0xffeb, Intro: 0xff0d, Espacio: 0x20, Escape: 0xff1b, Alt: 0xffe9 };
  var ATAJOS = [
    { t: "Lanzador", d: "Super + Espacio", k: [XK.Super, XK.Espacio] },
    { t: "Terminal", d: "Super + Intro", k: [XK.Super, XK.Intro] },
    { t: "Menú", d: "Super + Alt + Espacio", k: [XK.Super, XK.Alt, XK.Espacio] },
    { t: "Atajos", d: "Super + K", k: [XK.Super, 0x6b] },
    { t: "Cerrar ventana", d: "Super + W", k: [XK.Super, 0x77] },
    { t: "Esc", d: "Escape", k: [XK.Escape] }
  ];
  var S = { w: null, rfb: null, modo: null, RFB: null, intento: 0 };
  function wm() { return root.__win95WM || {}; }   // gestor de ventanas de Win95 (addTask, focusWin, minimize…)
  function qs(s, r) { return (r || doc).querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function estilos() {
    if (qs("#omv-css")) return;
    var st = doc.createElement("style"); st.id = "omv-css";
    st.textContent =
      "#omvivo{width:620px;height:400px}" +
      "#omvivo .omv-cuerpo{position:absolute;left:3px;right:3px;top:22px;bottom:3px;display:flex;flex-direction:column;background:#1a1b26;color:#c0caf5;min-height:0}" +
      "#omvivo .omv-barra{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:3px;padding:3px 4px;background:#16161e;font:10px/1.2 ui-monospace,Menlo,Consolas,monospace}" +
      "#omvivo .omv-barra button{font:inherit;color:#c0caf5;background:#24283b;border:1px solid #414868;border-radius:0;padding:2px 6px;cursor:pointer;box-shadow:none}" +
      "#omvivo .omv-barra button:hover{background:#2f3549}#omvivo .omv-barra button[disabled]{opacity:.4;cursor:default}" +
      "#omvivo .omv-estado{margin-left:auto;color:#737aa2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:50%}" +
      "#omvivo .omv-estado.ok{color:#9ece6a}#omvivo .omv-estado.mal{color:#f7768e}" +
      "#omvivo .omv-pantalla{flex:1;min-height:0;position:relative;background:#0f101a;overflow:hidden}" +
      "#omvivo .omv-pantalla:fullscreen{width:100vw;height:100vh}" +
      "#omvivo .omv-aviso{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:16px;text-align:center;font:11px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#a9b1d6;background:#0f101a}" +
      "#omvivo .omv-aviso b{color:#c0caf5;font-size:13px}#omvivo .omv-aviso[hidden]{display:none}" +
      "#omvivo .omv-aviso button{font:inherit;color:#16161e;background:#7aa2f7;border:0;padding:4px 12px;cursor:pointer}";
    (doc.head || doc.documentElement).appendChild(st);
  }

  function estado(txt, clase) {
    var e = S.w && qs(".omv-estado", S.w); if (!e) return;
    e.textContent = txt || ""; e.className = "omv-estado" + (clase ? " " + clase : "");
  }
  function aviso(titulo, texto, boton) {
    var a = S.w && qs(".omv-aviso", S.w); if (!a) return;
    if (!titulo) { a.hidden = true; return; }
    a.hidden = false;
    a.innerHTML = "<b>" + esc(titulo) + "</b><span>" + esc(texto || "") + "</span>" + (boton ? '<button type="button" data-omv-reintentar>' + esc(boton) + "</button>" : "");
  }
  function botones(on) {
    if (!S.w) return;
    Array.prototype.forEach.call(S.w.querySelectorAll("[data-omv-k]"), function (b) { b.disabled = !on || S.modo !== "control"; });
  }

  function montar() {
    if (S.w) return S.w;
    var desk = qs("#desk"); if (!desk) return null;
    estilos();
    var w = doc.createElement("div");
    w.id = "omvivo"; w.className = "win"; w.setAttribute("aria-label", "Omarchy en vivo");
    w.style.left = "10px"; w.style.top = "24px"; w.style.display = "none";
    w.innerHTML = '<div class="tb"><span class="t">Omarchy (en vivo)</span><span class="x" data-omv-min title="Minimizar">_</span><span class="x gap" data-omv-cerrar title="Cerrar">×</span></div>' +
      '<div class="omv-cuerpo"><div class="omv-barra">' +
      ATAJOS.map(function (a, i) { return '<button type="button" data-omv-k="' + i + '" title="' + esc(a.d) + '" disabled>' + esc(a.t) + "</button>"; }).join("") +
      '<button type="button" data-omv-fs title="Saca la pantalla del marco de Win95">Pantalla completa</button>' +
      '<span class="omv-estado" role="status"></span></div>' +
      '<div class="omv-pantalla"><div class="omv-lienzo" style="position:absolute;left:0;top:0;right:0;bottom:0"></div><div class="omv-aviso" hidden></div></div></div>';
    desk.appendChild(w);
    S.w = w;
    qs("[data-omv-cerrar]", w).addEventListener("click", function (e) { e.stopPropagation(); cerrar(); });
    qs("[data-omv-min]", w).addEventListener("click", function (e) { e.stopPropagation(); if (typeof wm().minimize === "function") wm().minimize(CLAVE); else cerrar(); });
    qs("[data-omv-fs]", w).addEventListener("click", function () {
      var p = qs(".omv-pantalla", w);
      try { if (doc.fullscreenElement) doc.exitFullscreen(); else if (p.requestFullscreen) p.requestFullscreen(); } catch (e) {}
    });
    w.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("button") : null; if (!t) return;
      if (t.hasAttribute("data-omv-reintentar")) { conectar(); return; }
      var i = t.getAttribute("data-omv-k");
      if (i !== null && ATAJOS[+i]) { teclas(ATAJOS[+i].k); try { S.rfb && S.rfb.focus(); } catch (x) {} }
    });
    // Lo que se teclea dentro es para Omarchy: que los atajos de Win95 no se lo coman.
    ["keydown", "keyup", "keypress"].forEach(function (ev) { qs(".omv-pantalla", w).addEventListener(ev, function (e) { e.stopPropagation(); }); });
    w.addEventListener("pointerdown", function () { if (typeof wm().focusWin === "function") wm().focusWin(w); });
    if (typeof wm().makeDraggable === "function") { try { wm().makeDraggable(qs(".tb", w), w); } catch (e) {} }
    return w;
  }

  function teclas(lista) {
    if (!S.rfb || S.modo !== "control") return;
    var i;
    try {
      for (i = 0; i < lista.length; i++) S.rfb.sendKey(lista[i], null, true);
      for (i = lista.length - 1; i >= 0; i--) S.rfb.sendKey(lista[i], null, false);
    } catch (e) {}
  }

  function soltar() {
    var r = S.rfb; S.rfb = null;
    if (r) { try { r.disconnect(); } catch (e) {} }
    var l = S.w && qs(".omv-lienzo", S.w); if (l) l.innerHTML = "";
    botones(false);
  }

  function urlWs() { return (root.location.protocol === "https:" ? "wss://" : "ws://") + root.location.host + API; }

  function conectar() {
    if (!S.w) return;
    soltar();
    var yo = ++S.intento;
    aviso("Conectando…", "Preguntando por el equipo.");
    estado("conectando…");
    root.fetch(API, { credentials: "same-origin", cache: "no-store" }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { st: r.status, j: j || {} }; });
    }).then(function (x) {
      if (yo !== S.intento || !S.w) return;
      if (x.st === 401) { estado("sin sesión", "mal"); aviso("Hace falta sesión", "Omarchy en vivo solo se abre con la sesión de admira.live iniciada."); return; }
      if (x.st !== 200 || !x.j.ok) { estado("sin respuesta", "mal"); aviso("No se pudo preguntar", "El servidor no ha contestado (" + x.st + ").", "Reintentar"); return; }
      if (!x.j.configurado) { estado("sin conectar", "mal"); aviso("Omarchy todavía no está conectado", "Falta montar la máquina y el túnel (docs/OMARCHY-STREAMING.md).", "Reintentar"); return; }
      S.modo = x.j.modo === "control" ? "control" : "ver";
      return (S.RFB ? Promise.resolve(S.RFB) : import(NOVNC).then(function (m) { S.RFB = m.default; return S.RFB; })).then(function (RFB) {
        if (yo !== S.intento || !S.w) return;
        var rfb = new RFB(qs(".omv-lienzo", S.w), urlWs(), { wsProtocols: ["binary"] });
        rfb.viewOnly = S.modo !== "control";
        rfb.scaleViewport = true; rfb.resizeSession = false; rfb.background = "#0f101a"; rfb.focusOnClick = true;
        rfb.addEventListener("connect", function () {
          if (S.rfb !== rfb) return;
          aviso(null); botones(true);
          estado(S.modo === "control" ? "conectado · control (sesión compartida)" : "conectado · solo ver", "ok");
        });
        rfb.addEventListener("disconnect", function (ev) {
          if (S.rfb !== rfb) return;
          S.rfb = null; botones(false);
          estado("desconectado", "mal");
          aviso("Sin señal", ev && ev.detail && ev.detail.clean ? "La sesión se ha cerrado." : "El equipo no responde: puede estar apagado o sin túnel.", "Reconectar");
        });
        rfb.addEventListener("securityfailure", function () { estado("rechazado", "mal"); });
        S.rfb = rfb;
      });
    }).catch(function () {
      if (yo !== S.intento || !S.w) return;
      estado("error", "mal"); aviso("No se pudo conectar", "Fallo de red o del visor.", "Reintentar");
    });
  }

  function abrir() {
    var w = montar(); if (!w) return { ok: false, message: "El escritorio no está listo." };
    w.style.display = "block";
    var M = wm(), T = typeof M.tasks === "function" ? M.tasks() : null;
    if (T && T[CLAVE] && T[CLAVE].min && typeof M.toggleTask === "function") M.toggleTask(CLAVE);
    if (typeof M.addTask === "function") { try { M.addTask(CLAVE, "Omarchy (en vivo)", "startRun", [w]); } catch (e) {} }
    if (typeof M.focusWin === "function") M.focusWin(w);
    if (!S.rfb) conectar();
    return { ok: true, message: "Omarchy en vivo" };
  }
  function cerrar() {
    S.intento++;
    soltar();
    try { if (doc.fullscreenElement) doc.exitFullscreen(); } catch (e) {}
    if (S.w) S.w.style.display = "none";
    if (typeof wm().removeTask === "function") { try { wm().removeTask(CLAVE); } catch (e) {} }
  }

  root.Win95OmarchyVivo = { abrir: abrir, cerrar: cerrar, reconectar: conectar, ATAJOS: ATAJOS, API: API };
})(window);
