/**
 * Win95 · Panel interactivo de El Musicólogo dentro de #asistf.
 * Conecta directamente con window.Win95MusicologoBridge (A.analyser y estado de Winamp),
 * busca el vídeo oficial en YouTube (/api/musicologo/youtube) y lo muestra debajo con el
 * botón real de Admira.Studio Importer (/api/win95/importar + handoff admira.studio).
 */
import {
  analizarFrecuencias,
  estimarBpm,
  identificarPistaWinamp,
  fraseAnuncio,
  elegirVozMasculina,
  actualizarHistorial,
  formatearTiempo,
  normalizarIdioma,
  construirQueryYoutube,
  normalizarVideosYoutube,
} from "./win95-musicologo-lib.mjs";

let limpieza = () => {};
let historialSesion = [];

export function cerrarMusicologo() {
  limpieza();
  limpieza = () => {};
  const el = document.querySelector("#asistMusicologo");
  if (el) el.remove();
}

function crearEstilo() {
  if (document.querySelector("#asistMusicologoEstilo")) return;
  const s = document.createElement("style");
  s.id = "asistMusicologoEstilo";
  s.textContent = [
    "#asistf:has(#asistMusicologo) .body{overflow-y:auto;min-width:0}",
    "#asistf:has(#asistMusicologo) .asist-cara{height:76px;flex-shrink:0}",
    "#asistMusicologo{flex:none;min-width:0;border:2px inset #eee;background:#111827;color:#e5eefc;margin:0 0 5px;font:11px Tahoma,sans-serif}",
    "#asistMusicologo .mus-hd{display:flex;align-items:center;gap:6px;padding:4px 6px;background:#1e293b;border-bottom:1px solid #334155}",
    "#asistMusicologo .mus-hd img{width:24px;height:24px;border-radius:4px;flex:none}",
    "#asistMusicologo .mus-hd b{font-size:11px;color:#f8fafc;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#asistMusicologo .mus-badge{font:bold 10px Tahoma,sans-serif;padding:1px 5px;border-radius:3px;background:#334155;color:#cbd5e1}",
    "#asistMusicologo .mus-badge.escuchando{background:#0284c7;color:#fff}",
    "#asistMusicologo .mus-badge.ok{background:#15803d;color:#fff}",
    "#asistMusicologo .mus-badge.aviso{background:#92400e;color:#fef3c7}",
    "#asistMusicologo .mus-viz{display:flex;align-items:flex-end;gap:3px;height:34px;padding:5px 8px 4px;background:#090d16;border-bottom:1px solid #1e293b}",
    "#asistMusicologo .mus-bar{flex:1;min-height:3px;height:3px;background:linear-gradient(to top,#22c55e,#38bdf8,#facc15);border-radius:1px 1px 0 0;transition:height 60ms linear}",
    "#asistMusicologo .mus-ctrls{display:flex;flex-wrap:wrap;gap:4px;padding:5px 6px;background:#c0c0c0;color:#111;border-bottom:1px solid #808080;align-items:center}",
    "#asistMusicologo .mus-ctrls .btn{font:11px Tahoma,sans-serif;padding:2px 6px;cursor:pointer}",
    "#asistMusicologo .mus-ctrls .btn.activo{background:#000080;color:#fff;font-weight:bold}",
    "#asistMusicologo .mus-chk{display:inline-flex;align-items:center;gap:3px;font-size:10px;margin-left:auto;cursor:pointer}",
    "#asistMusicologo .mus-res{padding:6px 8px;background:#0f172a;min-height:50px}",
    "#asistMusicologo .mus-titulo{font:bold 13px Tahoma,sans-serif;color:#facc15;margin-bottom:2px;word-break:break-word}",
    "#asistMusicologo .mus-artista{font:bold 11px Tahoma,sans-serif;color:#7dd3fc;margin-bottom:3px}",
    "#asistMusicologo .mus-meta{font:10px/1.4 Tahoma,sans-serif;color:#cbd5e1}",
    "#asistMusicologo .mus-aviso{font:11px/1.45 Tahoma,sans-serif;color:#fde68a}",
    "#asistMusicologo .mus-vid{border-top:1px solid #1e293b;padding:6px 8px;background:#0a1020}",
    "#asistMusicologo .mus-vid-hd{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px}",
    "#asistMusicologo .mus-vid-t{font:bold 11px Tahoma,sans-serif;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}",
    "#asistMusicologo .mus-vid-nav{display:inline-flex;align-items:center;gap:3px;flex:none;font:10px Tahoma,sans-serif;color:#94a3b8}",
    "#asistMusicologo .mus-vid-nav .btn{padding:1px 5px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistMusicologo .mus-vid-frame{position:relative;width:100%;aspect-ratio:16/9;max-height:155px;background:#000;border:1px solid #334155;overflow:hidden;margin-bottom:5px}",
    "#asistMusicologo .mus-vid-frame.mus-cine iframe{position:absolute;inset:-60px 0;width:100%;height:calc(100% + 120px);border:0;display:block;pointer-events:none}",
    "#asistMusicologo .mus-vid-ctrl{display:flex;align-items:center;gap:6px;margin-bottom:5px;font:10px Tahoma,sans-serif;color:#94a3b8}",
    "#asistMusicologo .mus-vid-ctrl .btn{padding:1px 6px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistMusicologo .mus-vid-sub{font:10px/1.35 Tahoma,sans-serif;color:#94a3b8;margin-bottom:6px}",
    "#asistMusicologo .mus-imp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding-top:4px;border-top:1px dotted #1e293b}",
    "#asistMusicologo .mus-imp-btn{background:#4e9432;color:#fff;font:bold 11px Tahoma,sans-serif;padding:3px 8px;border:2px outset #8be263;cursor:pointer}",
    "#asistMusicologo .mus-imp-btn:disabled{opacity:.65;cursor:default}",
    "#asistMusicologo .mus-imp-link{font:10px Tahoma,sans-serif;color:#7dd3fc;text-decoration:underline}",
    "#asistMusicologo .mus-imp-st{flex:1 0 100%;font:10px/1.4 Tahoma,sans-serif;color:#fde68a;margin-top:2px}",
    "#asistMusicologo .mus-imp-st.ok{color:#86efac}",
    "#asistMusicologo .mus-imp-st.err{color:#fca5a5}",
    "#asistMusicologo .mus-hist{border-top:1px solid #1e293b;padding:4px 6px;background:#0b1120;max-height:74px;overflow-y:auto}",
    "#asistMusicologo .mus-hist-t{font:bold 10px Tahoma,sans-serif;color:#94a3b8;margin-bottom:2px}",
    "#asistMusicologo .mus-hist-item{display:flex;justify-content:space-between;gap:6px;font:10px/1.4 Tahoma,sans-serif;color:#cbd5e1;border-bottom:1px dotted #1e293b;padding:1px 0}",
    "#asistMusicologo .mus-hist-item b{color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#asistMusicologo .mus-hist-item span{color:#94a3b8;flex:none}",
  ].join("\n");
  document.head.append(s);
}

function hablarMasculino(texto, lang) {
  if (!texto) return;
  const idioma = normalizarIdioma(lang);
  if (window.AdmiraVoces && typeof window.AdmiraVoces.speak === "function") {
    try {
      const langTag = idioma === "ca" ? "ca-ES" : (idioma === "en" ? "en-US" : "es-ES");
      window.AdmiraVoces.speak("Steve Wozniak", texto, { lang: langTag });
      return;
    } catch { /* fallback a Web Speech estrictamente masculino */ }
  }
  try {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function") return;
    const voz = elegirVozMasculina(window.speechSynthesis.getVoices() || [], idioma);
    if (!voz) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = voz;
    u.lang = voz.lang || (idioma === "ca" ? "ca-ES" : (idioma === "en" ? "en-US" : "es-ES"));
    u.rate = 1.02;
    u.pitch = 0.96;
    window.speechSynthesis.speak(u);
  } catch { /* noop */ }
}

export function mostrarMusicologo(opts = {}) {
  const ventana = document.querySelector("#asistf");
  const globo = document.querySelector("#asistGlobo");
  if (!ventana || !globo) return;
  cerrarMusicologo();
  crearEstilo();

  const bridge = window.Win95MusicologoBridge || null;
  const panel = document.createElement("section");
  panel.id = "asistMusicologo";
  panel.setAttribute("aria-label", "Panel de El Musicólogo · Escucha de Winamp");
  panel.innerHTML =
    '<div class="mus-hd">' +
      '<img src="/windows95/icons/musicologo.svg" alt="El Musicólogo" width="24" height="24">' +
      '<b>El Musicólogo · oído de Winamp</b>' +
      '<span class="mus-badge" id="musEstado">En espera</span>' +
    '</div>' +
    '<div class="mus-viz" id="musViz" aria-hidden="true">' + new Array(12).fill('<span class="mus-bar"></span>').join("") + '</div>' +
    '<div class="mus-ctrls">' +
      '<button type="button" class="btn" id="musEscuchar">🎧 Escuchar Winamp</button>' +
      '<button type="button" class="btn activo" id="musContinuo" aria-pressed="true" title="Detectar automáticamente cada cambio de canción">∞ Continua</button>' +
      '<button type="button" class="btn" id="musVerVideo" disabled title="Buscar y mostrar el vídeo de esta canción en YouTube">🎬 Ver vídeo</button>' +
      '<button type="button" class="btn" id="musAnunciar" disabled title="Anunciar con voz masculina">🔊 Anunciar</button>' +
      '<label class="mus-chk"><input type="checkbox" id="musVozAuto"> Voz auto</label>' +
    '</div>' +
    '<div class="mus-res" id="musRes" role="status" aria-live="polite">' +
      '<div class="mus-aviso">Pulsa «Escuchar Winamp» para analizar el audio que está sonando.</div>' +
    '</div>' +
    '<div class="mus-vid" id="musVideoBox" hidden aria-live="polite"></div>' +
    '<div class="mus-hist" id="musHist" hidden>' +
      '<div class="mus-hist-t">Historial de canciones identificadas</div>' +
      '<div id="musHistLista"></div>' +
    '</div>';
  globo.after(panel);

  const badge = panel.querySelector("#musEstado");
  const barras = Array.from(panel.querySelectorAll(".mus-bar"));
  const btnEscuchar = panel.querySelector("#musEscuchar");
  const btnContinuo = panel.querySelector("#musContinuo");
  const btnVerVideo = panel.querySelector("#musVerVideo");
  const btnAnunciar = panel.querySelector("#musAnunciar");
  const chkVozAuto = panel.querySelector("#musVozAuto");
  const boxRes = panel.querySelector("#musRes");
  const boxVideo = panel.querySelector("#musVideoBox");
  const boxHist = panel.querySelector("#musHist");
  const listaHist = panel.querySelector("#musHistLista");

  let vivo = true;
  let continuo = true;
  let escuchandoAhora = false;
  let ultimaClave = "";
  let ultimoResultado = null;
  let rafId = 0;
  let timerEscucha = 0;
  let timerContinuo = 0;
  let timerImpSondeo = 0;

  // Estado del bloque de vídeo YouTube + Admira.Studio Importer
  let videosActuales = [];
  let videoIdx = 0;
  let videoQueryActual = "";
  let impGen = 0;

  function setBadge(texto, clase) {
    badge.textContent = texto;
    badge.className = "mus-badge" + (clase ? " " + clase : "");
  }

  function pintarHistorial() {
    if (!historialSesion.length) {
      boxHist.hidden = true;
      return;
    }
    boxHist.hidden = false;
    listaHist.replaceChildren();
    for (const h of historialSesion) {
      const row = document.createElement("div");
      row.className = "mus-hist-item";
      const b = document.createElement("b");
      b.textContent = "♪ " + h.titulo + " — " + h.artista;
      const sp = document.createElement("span");
      sp.textContent = h.hora;
      row.append(b, sp);
      listaHist.append(row);
    }
  }

  function limpiarVideo() {
    impGen++;
    if (timerImpSondeo) { clearTimeout(timerImpSondeo); timerImpSondeo = 0; }
    videosActuales = [];
    videoIdx = 0;
    videoQueryActual = "";
    boxVideo.hidden = true;
    boxVideo.replaceChildren();
    btnVerVideo.classList.remove("activo");
  }

  function pintarVideoActual() {
    boxVideo.replaceChildren();
    if (!videosActuales.length) {
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = "No se encontró ningún vídeo en YouTube para esta canción.";
      boxVideo.append(av);
      return;
    }
    const v = videosActuales[videoIdx] || videosActuales[0];

    const hd = document.createElement("div");
    hd.className = "mus-vid-hd";
    const tit = document.createElement("div");
    tit.className = "mus-vid-t";
    tit.textContent = "🎬 " + (v.title || v.videoId);
    tit.title = v.title || v.videoId;
    hd.append(tit);

    if (videosActuales.length > 1) {
      const nav = document.createElement("div");
      nav.className = "mus-vid-nav";
      const prev = document.createElement("button");
      prev.type = "button";
      prev.className = "btn";
      prev.textContent = "◀";
      prev.title = "Vídeo anterior";
      prev.onclick = () => { videoIdx = (videoIdx - 1 + videosActuales.length) % videosActuales.length; pintarVideoActual(); };
      const cnt = document.createElement("span");
      cnt.textContent = (videoIdx + 1) + "/" + videosActuales.length;
      const next = document.createElement("button");
      next.type = "button";
      next.className = "btn";
      next.textContent = "▶";
      next.title = "Siguiente resultado de YouTube";
      next.onclick = () => { videoIdx = (videoIdx + 1) % videosActuales.length; pintarVideoActual(); };
      nav.append(prev, cnt, next);
      hd.append(nav);
    }

    const frameWrap = document.createElement("div");
    frameWrap.className = "mus-vid-frame mus-cine";
    const ifr = document.createElement("iframe");
    ifr.src = v.embedUrl;
    ifr.title = v.title || "Vídeo de YouTube";
    ifr.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
    ifr.setAttribute("allowfullscreen", "");
    ifr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frameWrap.append(ifr);

    const sub = document.createElement("div");
    sub.className = "mus-vid-sub";
    const durTxt = v.duration > 0 ? " · " + formatearTiempo(v.duration) : "";
    sub.className = "mus-vid-ctrl";
    let muted = true;
    const btnMute = document.createElement("button");
    btnMute.type = "button"; btnMute.className = "btn"; btnMute.id = "musVidMute";
    btnMute.textContent = "🔇 Mute";
    btnMute.title = "Por defecto en silencio: solo suena Winamp";
    btnMute.onclick = () => {
      muted = !muted;
      try { ifr.contentWindow.postMessage(JSON.stringify({ event: "command", func: muted ? "mute" : "unMute", args: [] }), "https://www.youtube-nocookie.com"); } catch {}
      btnMute.textContent = muted ? "🔇 Mute" : "🔊 Sonido";
    };
    const info = document.createElement("span");
    info.textContent = (v.channel || "YouTube") + durTxt;
    sub.append(btnMute, info);

    // Barra real del Admira.Studio Importer
    const impBar = document.createElement("div");
    impBar.className = "mus-imp-bar";

    const btnImp = document.createElement("button");
    btnImp.type = "button";
    btnImp.id = "musImportar";
    btnImp.className = "mus-imp-btn";
    btnImp.textContent = v.yaEnStock ? "✓ Ya en Admira.Studio" : "⬇ Importar a Admira.Studio";
    btnImp.disabled = !!v.yaEnStock;
    btnImp.title = "Importar este vídeo al Stock de admira.studio con el Admira.Studio Importer (#win95 #musicologo)";

    const lnkImp = document.createElement("a");
    lnkImp.id = "musImporterLink";
    lnkImp.className = "mus-imp-link";
    lnkImp.href = v.importerUrl;
    lnkImp.target = "_blank";
    lnkImp.rel = "noopener noreferrer";
    lnkImp.textContent = "↗ Admira.Studio Importer";
    lnkImp.title = "Abrir directamente en Admira.Studio Importer";

    const lnkYt = document.createElement("a");
    lnkYt.className = "mus-imp-link";
    lnkYt.href = v.url;
    lnkYt.target = "_blank";
    lnkYt.rel = "noopener noreferrer";
    lnkYt.textContent = "↗ YouTube";

    const stImp = document.createElement("div");
    stImp.id = "musImpEstado";
    stImp.className = "mus-imp-st" + (v.yaEnStock ? " ok" : "");
    stImp.textContent = v.yaEnStock
      ? "Este vídeo ya está disponible en el Stock de admira.studio" + (v.stockId ? " (" + v.stockId + ")." : ".")
      : "";

    btnImp.onclick = () => { void importarVideoEnAdmiraStudio(v, btnImp, stImp); };

    impBar.append(btnImp, lnkImp, lnkYt, stImp);
    boxVideo.append(hd, frameWrap, sub, impBar);
  }

  async function importarVideoEnAdmiraStudio(video, btnImp, stImp) {
    if (!vivo || !video || !video.videoId) return;
    const gen = ++impGen;
    if (timerImpSondeo) { clearTimeout(timerImpSondeo); timerImpSondeo = 0; }
    btnImp.disabled = true;
    btnImp.textContent = "⏳ Importando…";
    stImp.className = "mus-imp-st";
    stImp.textContent = "Enviando vídeo al Admira.Studio Importer (/api/win95/importar)…";

    try {
      const r = await fetch("/api/win95/importar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ origen: "musicologo", id: video.videoId, titulo: video.title || "" }),
      });
      const d = await r.json().catch(() => ({}));
      if (!vivo || gen !== impGen) return;

      if (r.status === 401) {
        btnImp.disabled = false;
        btnImp.textContent = "⬇ Importar a Admira.Studio";
        stImp.className = "mus-imp-st err";
        stImp.textContent = "Necesitas sesión activa en admira.live para importar aquí, o usa «↗ Admira.Studio Importer».";
        return;
      }
      if (!r.ok || !d || !d.ok) {
        btnImp.disabled = false;
        btnImp.textContent = "⬇ Reintentar importar";
        stImp.className = "mus-imp-st err";
        stImp.textContent = "No se pudo lanzar la importación (" + ((d && d.error) || ("HTTP " + r.status)) + "). Puedes abrirlo en «↗ Admira.Studio Importer».";
        return;
      }
      if (d.yaEnStock) {
        video.yaEnStock = true;
        video.stockId = d.stockId || "";
        btnImp.disabled = true;
        btnImp.textContent = "✓ Ya en Admira.Studio";
        stImp.className = "mus-imp-st ok";
        stImp.textContent = "Este vídeo ya estaba en el Stock de admira.studio" + (d.stockId ? " (" + d.stockId + ")." : ".");
        return;
      }
      if (d.job) {
        stImp.textContent = "En cola en Admira.Studio Importer (trabajo " + d.job + ")…";
        const sondear = async () => {
          if (!vivo || gen !== impGen) return;
          try {
            const rs = await fetch("/api/win95/importar?job=" + encodeURIComponent(d.job) + "&nodo=" + encodeURIComponent(d.nodo || 0), {
              credentials: "same-origin",
              cache: "no-store",
            });
            const ds = await rs.json().catch(() => ({}));
            if (!vivo || gen !== impGen) return;
            const st = String((ds && ds.state) || "");
            if (st === "published" || st === "done") {
              video.yaEnStock = true;
              video.stockId = (ds && ds.assetId) || "";
              btnImp.disabled = true;
              btnImp.textContent = "✓ Importado en Admira.Studio";
              stImp.className = "mus-imp-st ok";
              stImp.textContent = "✓ Importado en el Stock de admira.studio con #win95 #musicologo" + (video.stockId ? " (" + video.stockId + ")." : ".");
              return;
            }
            if (st === "error" || st === "failed" || st === "notfound") {
              btnImp.disabled = false;
              btnImp.textContent = "⬇ Reintentar importar";
              stImp.className = "mus-imp-st err";
              stImp.textContent = "Error al importar: " + ((ds && (ds.detail || ds.error)) || st) + ". Puedes usar «↗ Admira.Studio Importer».";
              return;
            }
            stImp.textContent = "Descargando y publicando en Admira.Studio (" + (st || "en curso") + ")…";
            timerImpSondeo = setTimeout(sondear, 3000);
          } catch {
            if (!vivo || gen !== impGen) return;
            timerImpSondeo = setTimeout(sondear, 3500);
          }
        };
        timerImpSondeo = setTimeout(sondear, 2500);
      }
    } catch {
      if (!vivo || gen !== impGen) return;
      btnImp.disabled = false;
      btnImp.textContent = "⬇ Reintentar importar";
      stImp.className = "mus-imp-st err";
      stImp.textContent = "Sin respuesta del servidor. Puedes abrir directamente «↗ Admira.Studio Importer».";
    }
  }

  async function buscarYMostrarVideo() {
    if (!vivo || !ultimoResultado || !ultimoResultado.ok) return;
    const query = construirQueryYoutube(ultimoResultado);
    if (!query) return;

    // Si ya tenemos resultados para esta misma canción y está visible, alternar oculto/visible
    if (!boxVideo.hidden && videoQueryActual === query && videosActuales.length) {
      boxVideo.hidden = true;
      btnVerVideo.classList.remove("activo");
      return;
    }

    boxVideo.hidden = false;
    btnVerVideo.classList.add("activo");
    btnVerVideo.disabled = true;
    boxVideo.innerHTML = '<div class="mus-aviso">🎬 Buscando en YouTube: «' + query.replace(/</g, "&lt;") + '»…</div>';

    try {
      const r = await fetch("/api/musicologo/youtube?q=" + encodeURIComponent(query) + "&limit=5", {
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(14000),
      });
      const d = await r.json().catch(() => ({}));
      if (!vivo) return;
      if (!r.ok || !d || !d.ok) {
        boxVideo.replaceChildren();
        const av = document.createElement("div");
        av.className = "mus-aviso";
        av.textContent = r.status === 401
          ? "Inicia sesión en admira.live para buscar el vídeo en YouTube desde aquí."
          : ("No se pudo buscar el vídeo en YouTube ahora (" + ((d && d.error) || ("HTTP " + r.status)) + ").");
        boxVideo.append(av);
        return;
      }
      videosActuales = normalizarVideosYoutube(d.videos || []);
      videoIdx = 0;
      videoQueryActual = query;
      pintarVideoActual();
    } catch {
      if (!vivo) return;
      boxVideo.replaceChildren();
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = "No se pudo conectar con la búsqueda de YouTube. Reinténtalo en unos segundos.";
      boxVideo.append(av);
    } finally {
      if (vivo) btnVerVideo.disabled = !(ultimoResultado && ultimoResultado.ok);
    }
  }

  function pintarResultado(res, anunciarSiAuto) {
    const claveAnterior = ultimoResultado && ultimoResultado.ok ? ultimoResultado.clave : "";
    ultimoResultado = res;
    boxRes.replaceChildren();
    if (!res || !res.ok) {
      btnAnunciar.disabled = true;
      btnVerVideo.disabled = true;
      limpiarVideo();
      setBadge(res && res.motivo === "silencio" ? "Silencio" : "Parado", "aviso");
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = (res && res.mensaje) || "Winamp no está sonando ahora mismo.";
      boxRes.append(av);
      const st = bridge ? bridge.getWinampState() : null;
      if (st && !st.open && bridge && typeof bridge.openWinamp === "function") {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn";
        b.style.marginTop = "5px";
        b.textContent = "▶ Abrir Winamp";
        b.onclick = () => bridge.openWinamp();
        boxRes.append(b);
      }
      if (bridge && typeof bridge.setGlobo === "function" && res && res.mensaje) {
        bridge.setGlobo(res.mensaje);
      }
      return;
    }

    btnAnunciar.disabled = false;
    btnVerVideo.disabled = false;
    if (claveAnterior && claveAnterior !== res.clave && !boxVideo.hidden) {
      // Si cambió la canción mientras el vídeo estaba abierto, actualizar vídeo automáticamente
      videoQueryActual = "";
      void buscarYMostrarVideo();
    }

    setBadge("Identificada", "ok");
    const t = document.createElement("div");
    t.className = "mus-titulo";
    t.textContent = "♪ " + res.titulo;
    const a = document.createElement("div");
    a.className = "mus-artista";
    a.textContent = res.artista + (res.album ? " · " + res.album : "");
    const m = document.createElement("div");
    m.className = "mus-meta";
    const tiempo = res.duracion > 0
      ? formatearTiempo(res.transcurrido) + " / " + formatearTiempo(res.duracion)
      : formatearTiempo(res.transcurrido);
    const dbTxt = typeof res.nivelDb === "number" ? " · Señal " + res.nivelDb + " dB" : "";
    m.textContent = (res.apunte || res.fuente) + " · " + tiempo + dbTxt;
    boxRes.append(t, a, m);

    const lang = bridge ? bridge.getLang() : "es";
    const frase = fraseAnuncio(res, lang);
    if (bridge && typeof bridge.setGlobo === "function" && frase) {
      bridge.setGlobo(frase + (res.apunte ? " (" + res.apunte + ")" : ""));
    }
    historialSesion = actualizarHistorial(historialSesion, res);
    pintarHistorial();

    if (anunciarSiAuto && chkVozAuto.checked && frase) {
      hablarMasculino(frase, lang);
    }
  }

  function bucleVisual() {
    if (!vivo) return;
    const sig = bridge ? bridge.getAudioSignal() : null;
    if (sig && sig.freq && sig.wave) {
      const m = analizarFrecuencias(sig.freq, sig.wave, 12);
      for (let i = 0; i < barras.length; i++) {
        const h = Math.max(3, Math.round((m.bandas[i] || 0) * 28));
        barras[i].style.height = h + "px";
      }
    } else {
      for (let i = 0; i < barras.length; i++) barras[i].style.height = "3px";
    }
    rafId = requestAnimationFrame(bucleVisual);
  }
  rafId = requestAnimationFrame(bucleVisual);

  async function consultarIcySiAplica(est) {
    const src = est && est.track && est.track.src ? String(est.track.src) : "";
    if (!/^https:\/\//i.test(src)) return null;
    if (/\.(mp3|wav|ogg|m4a|flac|aac)(\?|$)/i.test(src)) return null;
    try {
      const r = await fetch("/api/musicologo/identificar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ streamUrl: src }),
        signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  async function escucharAhora(desdeContinuo = false) {
    if (!vivo || escuchandoAhora || !bridge) return;
    const est0 = bridge.getWinampState();
    const lang = bridge.getLang();
    if (!est0 || !est0.open || est0.state !== "play") {
      ultimaClave = "";
      if (!desdeContinuo) pintarResultado(identificarPistaWinamp(est0, null, { idioma: lang }), false);
      else setBadge("Parado", "aviso");
      return;
    }

    escuchandoAhora = true;
    btnEscuchar.disabled = true;
    setBadge("Escuchando…", "escuchando");

    const inicio = performance.now();
    const durMuestra = desdeContinuo ? 900 : 1400;
    let hayAudioAlgunaVez = false;
    let maxRms = 0;
    let maxFreq = 0;
    let mejorDb = -60;
    let ultimoPerfil = "equilibrada";
    let audioAnalizable = false;
    const picosMs = [];
    let ultimoPico = 0;

    await new Promise((resolve) => {
      const paso = () => {
        if (!vivo) { resolve(); return; }
        const sig = bridge.getAudioSignal();
        if (sig && sig.running && sig.freq && sig.wave) {
          audioAnalizable = true;
          const m = analizarFrecuencias(sig.freq, sig.wave, 12);
          if (m.hayAudio) hayAudioAlgunaVez = true;
          if (m.rms > maxRms) maxRms = m.rms;
          if (m.energiaFreq > maxFreq) maxFreq = m.energiaFreq;
          if (m.nivelDb > mejorDb) mejorDb = m.nivelDb;
          ultimoPerfil = m.perfilEspectral;
          const ahora = performance.now();
          if (m.rms > Math.max(0.03, maxRms * 0.72) && ahora - ultimoPico > 260) {
            picosMs.push(ahora);
            ultimoPico = ahora;
          }
        }
        if (performance.now() - inicio >= durMuestra) resolve();
        else timerEscucha = setTimeout(paso, 90);
      };
      paso();
    });

    if (!vivo) return;
    const est1 = bridge.getWinampState();
    let reconocimientoExterno = null;
    if (est1 && est1.state === "play" && est1.track && !est1.track.title && est1.track.src) {
      reconocimientoExterno = await consultarIcySiAplica(est1);
    }
    if (!vivo) return;

    const muestra = {
      hayAudio: hayAudioAlgunaVez,
      rms: maxRms,
      energiaFreq: maxFreq,
      nivelDb: audioAnalizable ? mejorDb : null,
      perfilEspectral: ultimoPerfil,
      bpmEstimado: estimarBpm(picosMs),
      duracionMuestraMs: Math.round(performance.now() - inicio),
      audioAnalizable,
    };

    const res = identificarPistaWinamp(est1, muestra, { idioma: lang, reconocimientoExterno });
    const cambio = res.ok && res.clave !== ultimaClave;
    if (res.ok) ultimaClave = res.clave;
    pintarResultado(res, !desdeContinuo || cambio);

    escuchandoAhora = false;
    btnEscuchar.disabled = false;
  }

  btnEscuchar.addEventListener("click", () => { void escucharAhora(false); });
  btnVerVideo.addEventListener("click", () => { void buscarYMostrarVideo(); });
  btnContinuo.addEventListener("click", () => {
    continuo = !continuo;
    btnContinuo.classList.toggle("activo", continuo);
    btnContinuo.setAttribute("aria-pressed", continuo ? "true" : "false");
  });
  btnAnunciar.addEventListener("click", () => {
    if (!ultimoResultado || !ultimoResultado.ok) return;
    const lang = bridge ? bridge.getLang() : "es";
    hablarMasculino(fraseAnuncio(ultimoResultado, lang), lang);
  });

  timerContinuo = setInterval(() => {
    if (!vivo || !continuo || escuchandoAhora || !bridge) return;
    const est = bridge.getWinampState();
    if (!est || !est.open || est.state !== "play") {
      if (ultimaClave) {
        ultimaClave = "";
        setBadge("Parado", "aviso");
      }
      return;
    }
    const claveRapida = est.track ? String(est.track.stockId || est.track.src || est.track.title || est.cur) : String(est.cur);
    if (claveRapida && claveRapida !== ultimaClave) {
      void escucharAhora(true);
    }
  }, 1800);

  pintarHistorial();
  limpieza = () => {
    vivo = false;
    impGen++;
    if (rafId) cancelAnimationFrame(rafId);
    if (timerEscucha) clearTimeout(timerEscucha);
    if (timerContinuo) clearInterval(timerContinuo);
    if (timerImpSondeo) clearTimeout(timerImpSondeo);
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* noop */ }
  };

  if (opts.autoEscuchar !== false) {
    setTimeout(() => { if (vivo) void escucharAhora(false); }, 180);
  }
}
