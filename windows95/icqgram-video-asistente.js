/* ICQGram · Asistentes de Win95 con envío y edición real de vídeo (Carlos pt1644u, 02-01-2027).
   Permite chatear con Admirito, Creativito, Bugito, El Arquitecto y El Musicólogo dentro de ICQGram,
   enviarles vídeos y ejecutar acciones reales en el navegador (recortar, adaptar a 9:16 / 1:1 / 16:9,
   sacar nueva versión sin sonido / velocidad / portada PNG) con coste cero. */
import {
  ASISTENTES_ICQ,
  buscarAsistenteIcq,
  validarVideo,
  formatearDuracion,
  formatearTamano,
  parsearIntencionVideo,
  calcularDimensionesSalida,
  nombreArchivoProcesado,
  construirPayloadVideo,
  etiquetasVideo,
} from "/icqgram-video-lib.mjs";

(function () {
  "use strict";
  if (window.IcqgramVideoAsistente) return;

  var qs = function (s, r) { return (r || document).querySelector(s); };
  var historiales = {}; // asistId -> [{ quien, cls, texto, ts, adjunto, videoRef, mostrarAcciones }]
  var ultimoVideo = {}; // asistId -> { file, url, nombre, tipo, bytes, duracion, ancho, alto }
  var procesandoPorAsist = {};

  function lang() {
    try {
      if (window.AdmiraIdioma && typeof window.AdmiraIdioma.lang === "function") {
        return window.AdmiraIdioma.lang() === "en" ? "en" : "es";
      }
    } catch (e) {}
    return /^en/i.test(document.documentElement.lang || "") || /^\/windows95\b/.test(location.pathname) ? "en" : "es";
  }
  function T() { return etiquetasVideo(lang()); }
  function en() { return lang() === "en"; }
  function hhmm() {
    var d = new Date();
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function esc(s) {
    return String(s || "").replace(/[&<>"]/g, function (c) {
      return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;";
    });
  }
  function setSt(msg) {
    try {
      var P = window.IcqgramInternosPuente;
      if (P && P.estado) P.estado(msg);
    } catch (e) {}
  }

  function listar() {
    return ASISTENTES_ICQ.map(function (a) {
      return {
        id: a.contactId,
        asistId: a.id,
        asistente: true,
        name: a.nombre,
        status: en() ? a.rolEn : a.rolEs,
        color: a.color,
        on: true,
        real: false,
      };
    });
  }

  function grupoHtml(selId, folded, bubFn, envIcon) {
    var L = T();
    var lista = listar();
    var key = "asistentes-win95";
    var h = '<div class="csec' + (folded ? ' col' : '') + '" data-grp="' + key + '">';
    h += '<div class="cgrp" data-grp="' + key + '" title="' + esc(en() ? "Win95 assistants: send them videos to trim, adapt or create new versions" : "Asistentes de Win95: envíales vídeos para recortar, adaptar o sacar nuevas versiones") + '"><span class="chv">' + (folded ? '▸' : '▾') + '</span> ' + esc(L.grupoAsistentes) + ' (' + lista.length + ')</div>';
    h += '<div class="cbody">';
    lista.forEach(function (c) {
      var b = typeof bubFn === "function" ? bubFn(c.color || "#3cc83c") : '<i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + esc(c.color) + '"></i>';
      h += '<div class="crow' + (selId === c.id ? ' sel' : '') + ' asist" data-id="' + esc(c.id) + '" title="' + esc(c.status) + '"><i class="ctog" style="visibility:hidden"></i>' + b + '<span>' + esc(c.name) + '</span><i class="env">' + (envIcon || "") + '</i></div>';
    });
    h += '</div></div>';
    return h;
  }

  function leerMetadatosVideo(url) {
    return new Promise(function (resolve) {
      var v = document.createElement("video");
      v.preload = "metadata";
      v.muted = true;
      v.playsInline = true;
      var listo = false;
      var done = function () {
        if (listo) return;
        listo = true;
        resolve({
          duracion: Number.isFinite(v.duration) && v.duration > 0 ? +v.duration.toFixed(2) : 0,
          ancho: v.videoWidth || 0,
          alto: v.videoHeight || 0,
        });
        v.src = "";
      };
      v.addEventListener("loadedmetadata", done, { once: true });
      v.addEventListener("error", done, { once: true });
      setTimeout(done, 4000);
      v.src = url;
    });
  }

  function elegirMimeGrabacion() {
    if (typeof window.MediaRecorder !== "function") return "";
    var candidatos = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp8",
      "video/webm",
      "video/mp4",
    ];
    for (var i = 0; i < candidatos.length; i++) {
      try {
        if (typeof MediaRecorder.isTypeSupported !== "function" || MediaRecorder.isTypeSupported(candidatos[i])) {
          return candidatos[i];
        }
      } catch (e) {}
    }
    return "";
  }

  function describirAccion(accion) {
    var e = en();
    if (!accion) return e ? "New version" : "Nueva versión";
    if (accion.accion === "recortar") {
      return (e ? "Trim " : "Recorte ") + formatearDuracion(accion.inicio || 0) + "–" + formatearDuracion(accion.fin || 0);
    }
    if (accion.accion === "adaptar") {
      var f = accion.formato || "9:16";
      var nom = f === "9:16" ? (e ? "vertical 9:16" : "vertical 9:16") : f === "1:1" ? (e ? "square 1:1" : "cuadrado 1:1") : (e ? "wide 16:9" : "horizontal 16:9");
      return (e ? "Adapted to " : "Adaptado a ") + nom;
    }
    if (accion.accion === "nueva_version") {
      if (accion.modo === "sin_sonido") return e ? "Muted version" : "Versión sin sonido";
      if (accion.modo === "velocidad") return (e ? "Speed " : "Velocidad ") + accion.velocidad + "×";
      if (accion.modo === "portada") return e ? "Cover PNG" : "Portada PNG";
      return e ? "Re-encoded version" : "Nueva versión";
    }
    return e ? "New version" : "Nueva versión";
  }

  function sacarPortadaPng(videoRef) {
    return new Promise(function (resolve, reject) {
      var v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.crossOrigin = "anonymous";
      v.preload = "auto";
      v.src = videoRef.url;

      v.addEventListener("error", function () { reject(new Error("video_load")); }, { once: true });
      v.addEventListener("loadeddata", function () {
        var dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 1;
        var objetivo = Math.min(dur * 0.25, 0.5);
        var capturar = function () {
          try {
            var dims = calcularDimensionesSalida(v.videoWidth || 640, v.videoHeight || 360, "original", 960);
            var c = document.createElement("canvas");
            c.width = dims.dw;
            c.height = dims.dh;
            var ctx = c.getContext("2d");
            ctx.drawImage(v, dims.sx, dims.sy, dims.sw, dims.sh, 0, 0, dims.dw, dims.dh);
            c.toBlob(function (blob) {
              v.src = "";
              if (!blob) return reject(new Error("blob_fail"));
              var nombre = nombreArchivoProcesado(videoRef.nombre, { accion: "nueva_version", modo: "portada" }, "png");
              var file = new File([blob], nombre, { type: "image/png" });
              resolve({ file: file, url: URL.createObjectURL(file), clase: "imagen", nombre: nombre, tipo: "image/png", bytes: file.size, ancho: dims.dw, alto: dims.dh });
            }, "image/png");
          } catch (err) {
            v.src = "";
            reject(err);
          }
        };
        if (objetivo > 0.05 && Math.abs(v.currentTime - objetivo) > 0.05) {
          v.addEventListener("seeked", capturar, { once: true });
          try { v.currentTime = objetivo; } catch (e) { capturar(); }
        } else {
          capturar();
        }
      }, { once: true });
    });
  }

  function procesarVideoReal(videoRef, accion, onProgreso) {
    if (accion && accion.accion === "nueva_version" && accion.modo === "portada") {
      return sacarPortadaPng(videoRef);
    }
    var mime = elegirMimeGrabacion();
    if (!mime) return Promise.reject(new Error("no_mediarecorder"));

    return new Promise(function (resolve, reject) {
      var v = document.createElement("video");
      v.muted = true; // necesario para autoplay en navegadores modernos; el audio se captura si hace falta
      v.playsInline = true;
      v.crossOrigin = "anonymous";
      v.preload = "auto";
      v.src = videoRef.url;

      var acabado = false;
      var rafId = 0;
      var recorder = null;
      var chunks = [];

      function limpiar() {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        try { v.pause(); } catch (e) {}
        v.src = "";
      }

      v.addEventListener("error", function () {
        if (acabado) return;
        acabado = true;
        limpiar();
        reject(new Error("video_load"));
      }, { once: true });

      v.addEventListener("loadeddata", function () {
        if (acabado) return;
        var dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : (videoRef.duracion || 3);
        var inicio = accion && accion.accion === "recortar" ? Math.max(0, Math.min(dur - 0.1, Number(accion.inicio) || 0)) : 0;
        var fin = accion && accion.accion === "recortar" ? Math.max(inicio + 0.1, Math.min(dur, Number(accion.fin) || dur)) : dur;
        // Límite práctico de seguridad para evitar bloqueos largos en móvil (máx. 60 s de re-codificación)
        if (fin - inicio > 60) fin = inicio + 60;
        var formato = accion && accion.accion === "adaptar" ? (accion.formato || "9:16") : "original";
        var velocidad = accion && accion.accion === "nueva_version" && accion.modo === "velocidad" ? (Number(accion.velocidad) || 1.5) : 1;
        var sinSonido = !!(accion && accion.accion === "nueva_version" && accion.modo === "sin_sonido");

        var dims = calcularDimensionesSalida(v.videoWidth || 640, v.videoHeight || 360, formato, 720);
        var canvas = document.createElement("canvas");
        canvas.width = dims.dw;
        canvas.height = dims.dh;
        var ctx = canvas.getContext("2d");
        if (!ctx || typeof canvas.captureStream !== "function") {
          acabado = true;
          limpiar();
          reject(new Error("no_mediarecorder"));
          return;
        }

        var stream = canvas.captureStream(24);
        if (!sinSonido) {
          try {
            var vs = typeof v.captureStream === "function" ? v.captureStream() : (typeof v.mozCaptureStream === "function" ? v.mozCaptureStream() : null);
            if (vs) {
              vs.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
            }
          } catch (e) {}
        }

        try {
          recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1400000 });
        } catch (e) {
          try { recorder = new MediaRecorder(stream); } catch (e2) {
            acabado = true;
            limpiar();
            reject(new Error("no_mediarecorder"));
            return;
          }
        }

        recorder.ondataavailable = function (ev) {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onerror = function () {
          if (acabado) return;
          acabado = true;
          limpiar();
          reject(new Error("recorder_error"));
        };
        recorder.onstop = function () {
          if (acabado) return;
          acabado = true;
          var tipoFinal = (recorder && recorder.mimeType) || mime || "video/webm";
          var ext = /mp4/i.test(tipoFinal) ? "mp4" : "webm";
          var blob = new Blob(chunks, { type: tipoFinal });
          limpiar();
          if (!blob.size) { reject(new Error("empty_output")); return; }
          var nombre = nombreArchivoProcesado(videoRef.nombre, accion, ext);
          var file = new File([blob], nombre, { type: tipoFinal });
          var outUrl = URL.createObjectURL(file);
          var durSalida = +((fin - inicio) / velocidad).toFixed(2);
          resolve({
            file: file,
            url: outUrl,
            clase: "video",
            nombre: nombre,
            tipo: tipoFinal,
            bytes: file.size,
            duracion: durSalida,
            ancho: dims.dw,
            alto: dims.dh,
          });
        };

        var arrancarGrabacion = function () {
          try { v.playbackRate = velocidad; } catch (e) {}
          ctx.drawImage(v, dims.sx, dims.sy, dims.sw, dims.sh, 0, 0, dims.dw, dims.dh);
          recorder.start(150);
          var detener = function () {
            if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
            try { v.pause(); } catch (e) {}
            if (recorder && recorder.state !== "inactive") {
              try { recorder.stop(); } catch (e) {}
            }
          };
          var pintar = function () {
            if (acabado) return;
            ctx.drawImage(v, dims.sx, dims.sy, dims.sw, dims.sh, 0, 0, dims.dw, dims.dh);
            var prog = Math.max(0, Math.min(1, (v.currentTime - inicio) / Math.max(0.1, fin - inicio)));
            if (onProgreso) onProgreso(prog);
            if (v.ended || v.currentTime >= fin - 0.03) {
              detener();
              return;
            }
            rafId = requestAnimationFrame(pintar);
          };
          v.addEventListener("ended", detener, { once: true });
          var p = v.play();
          if (p && typeof p.catch === "function") {
            p.catch(function () { detener(); });
          }
          rafId = requestAnimationFrame(pintar);
        };

        if (inicio > 0.05) {
          v.addEventListener("seeked", arrancarGrabacion, { once: true });
          try { v.currentTime = inicio; } catch (e) { arrancarGrabacion(); }
        } else {
          arrancarGrabacion();
        }
      }, { once: true });
    });
  }

  function subirResultadoSiSesion(file, clase) {
    var TG = window.IcqgramTG;
    var C = window.ChatHiloClient;
    var jwt = "";
    try { jwt = (C && C.credencial && C.credencial()) || ""; } catch (e) {}
    if (!TG || !TG.subir || !jwt || jwt.split(".").length !== 3) return Promise.resolve(null);
    return TG.subir("/api/chat/icqgram-archivo", file, {
      "Content-Type": file.type || "application/octet-stream",
      "X-ICQGram-Nombre": encodeURIComponent(file.name || "video.webm"),
      "X-ICQGram-Sticker": "0",
      "Authorization": "Bearer " + jwt,
    }).then(function (r) {
      if (r && r.d && r.d.ok && r.d.adjunto && r.d.adjunto.id) {
        return Object.assign({}, r.d.adjunto, { url: "/api/chat/icqgram-archivo?id=" + r.d.adjunto.id });
      }
      return null;
    }).catch(function () { return null; });
  }

  function pintarMensaje(asistId, item) {
    var h = qs("#icqHist");
    if (!h) return null;
    var d = document.createElement("div");
    d.className = "im" + (item.cls === "them" ? " im-asistente" : "");
    var b = document.createElement("b");
    b.className = "who " + item.cls;
    b.textContent = item.quien + ":";
    var ts = document.createElement("span");
    ts.className = "ts";
    ts.textContent = "(" + item.ts + ")";
    var tx = document.createElement("div");
    tx.className = "tx";
    tx.textContent = item.texto || "";
    d.appendChild(b);
    d.appendChild(document.createTextNode(" "));
    d.appendChild(ts);
    d.appendChild(tx);

    if (item.adjunto && window.IcqgramTG && window.IcqgramTG.pintarAdjunto) {
      window.IcqgramTG.pintarAdjunto(d, item.adjunto);
    }
    if (item.mostrarAcciones && item.videoRef) {
      d.appendChild(crearPanelAcciones(asistId, item.videoRef));
    }
    h.appendChild(d);
    h.scrollTop = h.scrollHeight;
    return d;
  }

  function crearPanelAcciones(asistId, videoRef) {
    var L = T();
    var wrap = document.createElement("div");
    wrap.className = "icq-asist-panel";
    var bar = document.createElement("div");
    bar.className = "icq-asist-acciones";

    var recorteCaja = document.createElement("div");
    recorteCaja.className = "icq-asist-recorte";
    recorteCaja.hidden = true;
    var durMax = videoRef.duracion > 0 ? +videoRef.duracion.toFixed(1) : 5;
    var finSug = +(Math.min(durMax, Math.max(1, durMax * 0.6))).toFixed(1);
    recorteCaja.innerHTML =
      '<label>' + esc(L.desde) + ' <input type="number" class="icq-rec-ini" min="0" step="0.5" value="0"></label>' +
      '<label>' + esc(L.hasta) + ' <input type="number" class="icq-rec-fin" min="0.5" step="0.5" value="' + esc(finSug) + '"></label>' +
      '<button type="button" class="btn icq-rec-ok">' + esc(L.aplicarRecorte) + '</button>';

    var btns = [
      { txt: "✂️ " + L.recortar, fn: function () { recorteCaja.hidden = !recorteCaja.hidden; } },
      { txt: "📱 " + L.adaptar916, fn: function () { ejecutarAccion(asistId, videoRef, { accion: "adaptar", formato: "9:16" }); } },
      { txt: "⬜ " + L.adaptar11, fn: function () { ejecutarAccion(asistId, videoRef, { accion: "adaptar", formato: "1:1" }); } },
      { txt: "🖥️ " + L.adaptar169, fn: function () { ejecutarAccion(asistId, videoRef, { accion: "adaptar", formato: "16:9" }); } },
      { txt: "🔇 " + L.sinSonido, fn: function () { ejecutarAccion(asistId, videoRef, { accion: "nueva_version", modo: "sin_sonido" }); } },
      { txt: "⚡ " + L.rapido, fn: function () { ejecutarAccion(asistId, videoRef, { accion: "nueva_version", modo: "velocidad", velocidad: 1.5 }); } },
      { txt: "🐢 " + L.lento, fn: function () { ejecutarAccion(asistId, videoRef, { accion: "nueva_version", modo: "velocidad", velocidad: 0.75 }); } },
      { txt: "🖼️ " + L.portada, fn: function () { ejecutarAccion(asistId, videoRef, { accion: "nueva_version", modo: "portada" }); } },
    ];
    btns.forEach(function (def) {
      var bt = document.createElement("button");
      bt.type = "button";
      bt.className = "btn";
      bt.textContent = def.txt;
      bt.addEventListener("click", def.fn);
      bar.appendChild(bt);
    });
    qs(".icq-rec-ok", recorteCaja).addEventListener("click", function () {
      var ini = Number(qs(".icq-rec-ini", recorteCaja).value) || 0;
      var fin = Number(qs(".icq-rec-fin", recorteCaja).value) || finSug;
      if (fin <= ini) fin = ini + 1;
      recorteCaja.hidden = true;
      ejecutarAccion(asistId, videoRef, { accion: "recortar", inicio: ini, fin: fin });
    });

    wrap.appendChild(bar);
    wrap.appendChild(recorteCaja);
    return wrap;
  }

  function agregarAlHistorial(asistId, item) {
    if (!historiales[asistId]) historiales[asistId] = [];
    historiales[asistId].push(item);
    var activo = window.IcqgramInternosPuente && window.IcqgramInternosPuente.actual ? window.IcqgramInternosPuente.actual() : null;
    if (activo && activo.tipo === "asistente" && activo.persona === asistId) {
      return pintarMensaje(asistId, item);
    }
    return null;
  }

  function ejecutarAccion(asistId, videoRef, accion) {
    if (procesandoPorAsist[asistId]) return;
    var a = buscarAsistenteIcq(asistId);
    if (!a || !videoRef) return;
    var L = T();
    procesandoPorAsist[asistId] = true;
    var etiqueta = describirAccion(accion);
    setSt(L.procesando + " " + etiqueta);

    var nodoProg = agregarAlHistorial(asistId, {
      quien: a.nombre,
      cls: "them",
      ts: hhmm(),
      texto: L.procesando + " (" + etiqueta + ")",
    });
    var barraProg = null;
    if (nodoProg) {
      barraProg = document.createElement("div");
      barraProg.className = "icq-asist-progreso";
      barraProg.textContent = "0%";
      nodoProg.appendChild(barraProg);
    }

    procesarVideoReal(videoRef, accion, function (p) {
      var pct = Math.round(p * 100);
      if (barraProg) barraProg.textContent = pct + "%";
      setSt(L.procesando + " " + pct + "%");
    }).then(function (res) {
      if (barraProg) barraProg.remove();
      return subirResultadoSiSesion(res.file, res.clase).then(function (remoto) {
        var adjFinal = {
          id: remoto ? remoto.id : null,
          url: remoto ? remoto.url : res.url,
          nombre: res.nombre,
          tipo: res.tipo,
          bytes: res.bytes,
          clase: res.clase,
          duracion: res.duracion || null,
          ancho: res.ancho || null,
          alto: res.alto || null,
        };
        var nuevaRef = res.clase === "video" ? Object.assign({}, res, { url: adjFinal.url }) : videoRef;
        if (res.clase === "video") ultimoVideo[asistId] = nuevaRef;
        var detalles = [];
        if (res.duracion) detalles.push(formatearDuracion(res.duracion));
        if (res.ancho && res.alto) detalles.push(res.ancho + "×" + res.alto);
        detalles.push(formatearTamano(res.bytes, lang()));
        agregarAlHistorial(asistId, {
          quien: a.nombre,
          cls: "them",
          ts: hhmm(),
          texto: (res.clase === "imagen" ? L.portadaLista : L.listo) + " " + etiqueta + " (" + detalles.join(" · ") + ")",
          adjunto: adjFinal,
          videoRef: nuevaRef,
          mostrarAcciones: res.clase === "video",
        });
        setSt((res.clase === "imagen" ? L.portadaLista : L.listo) + " " + etiqueta);
      });
    }).catch(function (err) {
      if (barraProg) barraProg.remove();
      var msg = err && err.message === "no_mediarecorder" ? L.sinSoporte : L.errorProceso;
      agregarAlHistorial(asistId, {
        quien: a.nombre,
        cls: "them",
        ts: hhmm(),
        texto: msg,
        videoRef: videoRef,
        mostrarAcciones: true,
      });
      setSt(msg);
    }).then(function () {
      procesandoPorAsist[asistId] = false;
    });
  }

  function abrir(contactId, hooks) {
    var a = buscarAsistenteIcq(contactId);
    if (!a) return false;
    if (hooks && hooks.prepararVentana) hooks.prepararVentana(a);
    var hist = qs("#icqHist");
    if (hist) hist.innerHTML = "";
    if (!historiales[a.id] || !historiales[a.id].length) {
      historiales[a.id] = [{
        quien: a.nombre,
        cls: "them",
        ts: hhmm(),
        texto: T().soloVideoAsist,
      }];
    }
    historiales[a.id].forEach(function (item) { pintarMensaje(a.id, item); });
    setSt(en() ? (a.nombre + " · ready for video") : (a.nombre + " · listo para recibir vídeo"));
    document.dispatchEvent(new CustomEvent("icqgram:privado"));
    return true;
  }

  function enviarTexto(asistId, texto) {
    var a = buscarAsistenteIcq(asistId);
    var limpio = String(texto || "").trim();
    if (!a || !limpio) return;
    agregarAlHistorial(a.id, { quien: "Carlos", cls: "me", ts: hhmm(), texto: limpio });
    var prev = ultimoVideo[a.id];
    var intencion = parsearIntencionVideo(limpio, prev || {});
    if (intencion && prev) {
      ejecutarAccion(a.id, prev, intencion);
      return;
    }
    agregarAlHistorial(a.id, {
      quien: a.nombre,
      cls: "them",
      ts: hhmm(),
      texto: prev ? T().saludoVideo : T().soloVideoAsist,
      videoRef: prev || null,
      mostrarAcciones: !!prev,
    });
  }

  function recibirAdjunto(asistId, file, clase, texto, subirFn) {
    var a = buscarAsistenteIcq(asistId);
    if (!a || !file) return Promise.resolve();
    var L = T();
    var esVid = clase === "video" || validarVideo(file, lang()).ok;
    if (esVid) {
      var val = validarVideo(file, lang());
      if (!val.ok) {
        setSt(val.error);
        return Promise.reject(new Error(val.error));
      }
    }
    var localUrl = URL.createObjectURL(file);
    var metaP = esVid ? leerMetadatosVideo(localUrl) : Promise.resolve({ duracion: 0, ancho: 0, alto: 0 });
    var subirP = typeof subirFn === "function" ? subirFn().catch(function () { return null; }) : Promise.resolve(null);

    return Promise.all([metaP, subirP]).then(function (arr) {
      var meta = arr[0] || {};
      var remoto = arr[1];
      var payload = construirPayloadVideo({ tipo: "asistente", persona: a.id }, {
        id: remoto ? remoto.id : null,
        nombre: file.name || "video.mp4",
        tipo: file.type || "video/mp4",
        bytes: file.size || 0,
        duracion: meta.duracion || null,
        ancho: meta.ancho || null,
        alto: meta.alto || null,
        url: remoto ? ("/api/chat/icqgram-archivo?id=" + remoto.id) : localUrl,
      }, texto);
      if (!esVid) payload.adjunto.clase = clase || "archivo";

      agregarAlHistorial(a.id, {
        quien: "Carlos",
        cls: "me",
        ts: hhmm(),
        texto: texto || "",
        adjunto: payload.adjunto,
      });

      if (!esVid) {
        agregarAlHistorial(a.id, { quien: a.nombre, cls: "them", ts: hhmm(), texto: L.soloVideoAsist });
        return payload;
      }

      // Guardamos el blob local para procesar en el navegador sin problemas de red/CORS
      var videoRef = {
        file: file,
        url: localUrl,
        nombre: payload.adjunto.nombre,
        tipo: payload.adjunto.tipo,
        bytes: payload.adjunto.bytes,
        duracion: meta.duracion || 0,
        ancho: meta.ancho || 0,
        alto: meta.alto || 0,
      };
      ultimoVideo[a.id] = videoRef;

      var resumen = [];
      if (meta.duracion) resumen.push(formatearDuracion(meta.duracion));
      if (meta.ancho && meta.alto) resumen.push(meta.ancho + "×" + meta.alto);
      resumen.push(formatearTamano(file.size, lang()));

      var intencion = parsearIntencionVideo(texto, videoRef);
      agregarAlHistorial(a.id, {
        quien: a.nombre,
        cls: "them",
        ts: hhmm(),
        texto: L.saludoVideo + " (" + resumen.join(" · ") + ")",
        videoRef: videoRef,
        mostrarAcciones: true,
      });

      if (intencion) {
        ejecutarAccion(a.id, videoRef, intencion);
      }
      return payload;
    });
  }


  function sincronizarIdiomaLista() {
    var L = T(), e = en();
    var grp = qs('#clist .cgrp[data-grp="asistentes-win95"]');
    if (grp) {
      var chv = grp.querySelector(".chv");
      var chvHtml = chv ? chv.outerHTML : '<span class="chv">▾</span>';
      grp.innerHTML = chvHtml + " " + esc(L.grupoAsistentes) + " (" + ASISTENTES_ICQ.length + ")";
      grp.title = e
        ? "Win95 assistants: send them videos to trim, adapt or create new versions"
        : "Asistentes de Win95: envíales vídeos para recortar, adaptar o sacar nuevas versiones";
    }
    ASISTENTES_ICQ.forEach(function (a) {
      var row = qs('#clist .crow.asist[data-id="' + a.contactId + '"]');
      if (row) row.title = e ? a.rolEn : a.rolEs;
    });
  }
  window.addEventListener("admira:languagechange", function () { setTimeout(sincronizarIdiomaLista, 20); });
  if (typeof MutationObserver === "function") {
    new MutationObserver(sincronizarIdiomaLista).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  window.IcqgramVideoAsistente = {
    listar: listar,
    buscar: buscarAsistenteIcq,
    grupoHtml: grupoHtml,
    abrir: abrir,
    enviarTexto: enviarTexto,
    recibirAdjunto: recibirAdjunto,
    ejecutarAccion: ejecutarAccion,
  };
})();
