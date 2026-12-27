import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MODOS_FUENTE,
  bandasEspectro,
  caidaBarras,
  estadoEcualizador,
  vigenciaTrasFallo,
  textoFuente,
  etiquetaModo,
  etiquetaFuenteActiva,
  textoEscuchandoFuente,
  textosFuentes,
  esUrlCorsSegura,
  nivelRmsDesdeWave,
  nivelEnergiaDesdeFreq,
  seleccionarFuenteAuto,
  detenerStream,
  capturarStreamEquipo,
  capturarStreamMicrofono,
  crearGrafoStreamExterno,
  textosCunaoVacio,
  esperarSenalReal,
  textoBarraEstadoMusicologo,
} from "./win95-musicologo-fuentes-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const win95Html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const musUi = readFileSync(join(raiz, "win95-musicologo-ui.mjs"), "utf8");
const xpLive = readFileSync(join(raiz, "win95-xpaceos-live.mjs"), "utf8");
const xpMando = readFileSync(join(raiz, "win95-xpaceos-mando.mjs"), "utf8");
const xpUi = readFileSync(join(raiz, "win95-xpaceos-ui.mjs"), "utf8");
const headers = readFileSync(join(raiz, "_headers"), "utf8");

function waveConAmplitud(amp) {
  const arr = new Uint8Array(256);
  for (let i = 0; i < arr.length; i++) arr[i] = Math.round(128 + amp * Math.sin(i * 0.25));
  return arr;
}

function freqConNivel(val) {
  return new Uint8Array(128).fill(val);
}

test("detección automática entre Winamp, XpaceOS («Escuchar aquí»), Media Player y Napster", () => {
  const xpace = {
    id: "xpaceos",
    tipo: "xpaceos",
    activa: true,
    equipo: "iPhone 14 Pro Max",
    wave: waveConAmplitud(45),
    freq: freqConNivel(90),
  };
  const winampParado = {
    id: "winamp",
    tipo: "winamp",
    activa: false,
    wave: new Uint8Array(256).fill(128),
    freq: freqConNivel(0),
  };
  const elegida1 = seleccionarFuenteAuto([winampParado, xpace], { lang: "es" });
  assert.ok(elegida1);
  assert.equal(elegida1.tipo, "xpaceos");
  assert.equal(elegida1.etiqueta, "XpaceOS · iPhone 14 Pro Max");
  assert.equal(textoEscuchandoFuente(elegida1, "es"), "Escuchando: XpaceOS · iPhone 14 Pro Max");
  assert.equal(textoEscuchandoFuente(elegida1, "en"), "Listening: XpaceOS · iPhone 14 Pro Max");

  // Media Player solo
  const mp = { id: "mediaplayer", tipo: "mediaplayer", activa: true, wave: waveConAmplitud(30), freq: freqConNivel(60) };
  const elegida2 = seleccionarFuenteAuto([winampParado, mp], { lang: "es" });
  assert.equal(elegida2.tipo, "mediaplayer");
  assert.equal(elegida2.etiqueta, "Media Player");

  // Napster solo
  const nap = { id: "napster", tipo: "napster", activa: true, wave: waveConAmplitud(25), freq: freqConNivel(50) };
  const elegida3 = seleccionarFuenteAuto([winampParado, nap], { lang: "es" });
  assert.equal(elegida3.tipo, "napster");
  assert.equal(elegida3.etiqueta, "Napster");

  // Nada activo
  assert.equal(seleccionarFuenteAuto([winampParado], { lang: "es" }), null);
});

test("prioriza la fuente con señal más fuerte cuando hay más de una activa", () => {
  const winampSuave = {
    id: "winamp",
    tipo: "winamp",
    activa: true,
    wave: waveConAmplitud(12),
    freq: freqConNivel(25),
  };
  const xpaceFuerte = {
    id: "xpaceos",
    tipo: "xpaceos",
    activa: true,
    equipo: "Samsung Galaxy Z Fold 8",
    wave: waveConAmplitud(70),
    freq: freqConNivel(140),
  };
  const mpMedio = {
    id: "mediaplayer",
    tipo: "mediaplayer",
    activa: true,
    wave: waveConAmplitud(35),
    freq: freqConNivel(70),
  };

  const ganadora = seleccionarFuenteAuto([winampSuave, mpMedio, xpaceFuerte], { lang: "es" });
  assert.equal(ganadora.tipo, "xpaceos");
  assert.equal(ganadora.etiqueta, "XpaceOS · Samsung Galaxy Z Fold 8");
  assert.ok(nivelRmsDesdeWave(xpaceFuerte.wave) > nivelRmsDesdeWave(winampSuave.wave));
  assert.ok(nivelEnergiaDesdeFreq(xpaceFuerte.freq) > nivelEnergiaDesdeFreq(mpMedio.freq));

  // Si Winamp suena más fuerte que XpaceOS, gana Winamp
  const winampFuerte = { ...winampSuave, wave: waveConAmplitud(95), freq: freqConNivel(180) };
  const ganadora2 = seleccionarFuenteAuto([xpaceFuerte, winampFuerte], { lang: "es" });
  assert.equal(ganadora2.tipo, "winamp");
  assert.equal(ganadora2.etiqueta, "Winamp");
});

test("gestión de Pestaña o equipo (getDisplayMedia): valida audio y detiene tracks si falta audio", async () => {
  const llamadas = [];
  let videoStopped = false;
  const fakeStreamSinAudio = {
    getAudioTracks: () => [],
    getTracks: () => [{ stop() { videoStopped = true; } }],
  };
  const mdSinAudio = {
    async getDisplayMedia(opts) {
      llamadas.push(opts);
      return fakeStreamSinAudio;
    },
  };

  const r1 = await capturarStreamEquipo(mdSinAudio, "es");
  assert.equal(r1.ok, false);
  assert.equal(r1.motivo, "sin-audio");
  assert.equal(videoStopped, true, "debe detener el track de vídeo si no hay audio");
  assert.match(r1.mensaje, /Compartir audio/i);
  assert.equal(llamadas[0].video, true);
  assert.deepEqual(llamadas[0].audio, { echoCancellation: false, noiseSuppression: false, autoGainControl: false });

  const r1En = await capturarStreamEquipo(mdSinAudio, "en");
  assert.equal(r1En.ok, false);
  assert.match(r1En.mensaje, /Share audio/i);

  // Con pista de audio presente
  let stoppedCount = 0;
  const audioTrack = { stop() { stoppedCount++; } };
  const videoTrack = { stop() { stoppedCount++; } };
  const fakeStreamOk = {
    getAudioTracks: () => [audioTrack],
    getTracks: () => [videoTrack, audioTrack],
  };
  const r2 = await capturarStreamEquipo({ async getDisplayMedia() { return fakeStreamOk; } }, "es");
  assert.equal(r2.ok, true);
  assert.equal(r2.audioTracks.length, 1);
  detenerStream(r2.stream);
  assert.equal(stoppedCount, 2);
});

test("gestión de Micrófono (sala): sin echoCancellation/noiseSuppression/autoGainControl y nunca conectado a destination", async () => {
  let constraints = null;
  let trackStopped = false;
  const fakeStream = {
    getAudioTracks: () => [{ stop() { trackStopped = true; } }],
    getTracks: () => [{ stop() { trackStopped = true; } }],
  };
  const md = {
    async getUserMedia(opts) {
      constraints = opts;
      return fakeStream;
    },
  };

  const cap = await capturarStreamMicrofono(md, "es");
  assert.equal(cap.ok, true);
  assert.deepEqual(constraints, {
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  // Comprobar grafo externo: NUNCA conecta a ctx.destination y limpia tracks al detener()
  const conexiones = [];
  let ctxClosed = false;
  class FakeAudioContext {
    constructor() {
      this.state = "running";
      this.destination = { _esDestination: true };
    }
    createMediaStreamSource() {
      return {
        connect(dest) { conexiones.push(dest); },
        disconnect() {},
      };
    }
    createAnalyser() {
      return {
        fftSize: 2048,
        smoothingTimeConstant: 0.8,
        frequencyBinCount: 1024,
        connect(dest) { conexiones.push(dest); },
        disconnect() {},
        getByteFrequencyData() {},
        getByteTimeDomainData() {},
      };
    }
    close() { ctxClosed = true; return Promise.resolve(); }
  }

  const grafo = crearGrafoStreamExterno(FakeAudioContext, cap.stream);
  assert.ok(grafo);
  assert.equal(conexiones.some((d) => d && d._esDestination), false, "jamás debe conectar a destination");
  grafo.detener();
  assert.equal(trackStopped, true, "detener() debe parar todos los MediaStreamTrack");
  assert.equal(ctxClosed, true, "detener() debe cerrar el AudioContext privado");
});

test("textos ES/EN con AdmiraIdioma.t (sin catalán) y validación de URLs CORS seguras", () => {
  assert.deepEqual(MODOS_FUENTE, ["auto", "winamp", "mediaplayer", "equipo", "microfono"]);
  assert.equal(etiquetaModo("mediaplayer", "es"), "Admira Media Player");
  assert.equal(etiquetaModo("auto", "es"), "Automático (Win95)");
  assert.equal(etiquetaModo("auto", "en"), "Auto (Win95)");
  assert.equal(etiquetaModo("equipo", "es"), "Pestaña o equipo");
  assert.equal(etiquetaModo("equipo", "en"), "Tab or system");
  assert.equal(etiquetaModo("microfono", "es"), "Micrófono (sala)");
  assert.equal(etiquetaModo("microfono", "en"), "Microphone (room)");
  assert.equal(etiquetaFuenteActiva({ tipo: "xpaceos", equipo: "iPhone Duo" }, "es"), "XpaceOS · iPhone Duo");

  const tEs = textosFuentes("es");
  const tEn = textosFuentes("en");
  assert.equal(tEs.tituloPanel, "El Musicólogo · oído de Win95");
  assert.equal(tEn.tituloPanel, "The Musicologist · Win95 ear");

  // AdmiraIdioma.t por defecto cuando no se pasa lang explícito
  const prev = globalThis.AdmiraIdioma;
  try {
    globalThis.AdmiraIdioma = { t: (_es, en) => en };
    assert.equal(textoFuente("Hola", "Hello"), "Hello");
    globalThis.AdmiraIdioma = { t: (es) => es };
    assert.equal(textoFuente("Hola", "Hello"), "Hola");
  } finally {
    globalThis.AdmiraIdioma = prev;
  }

  // URLs seguras para crossOrigin="anonymous"
  assert.equal(esUrlCorsSegura("https://stock.admira.store/stock/123/asset-h264.mp4", "https://www.admira.live"), true);
  assert.equal(esUrlCorsSegura("https://api.admira.store/stock/asset/123", "https://www.admira.live"), true);
  assert.equal(esUrlCorsSegura("/windows95/salida-xpaceos.html", "https://www.admira.live"), true);
  assert.equal(esUrlCorsSegura("blob:https://www.admira.live/abc", "https://www.admira.live"), false);
  assert.equal(esUrlCorsSegura("https://ejemplo-externo.test/video.mp4", "https://www.admira.live"), false);
});

test("cableado en Win95, El Musicólogo, XpaceOS y _headers: no bloquea con Winamp parado", () => {
  assert.ok(headers.includes("/win95-musicologo-fuentes-lib.mjs"), "_headers debe declarar win95-musicologo-fuentes-lib.mjs");
  assert.ok(win95Html.includes("__win95AudioTaps=new WeakMap()"), "index.html debe usar WeakMap");
  assert.ok(win95Html.includes("getAudioSources:win95FuentesAudio"), "bridge debe exponer getAudioSources");
  assert.ok(win95Html.includes("getAudioTap:function()"), "bridge debe conservar getAudioTap");
  assert.ok(win95Html.includes("getWinampState:function()"), "bridge debe conservar getWinampState");
  assert.ok(win95Html.includes("Win95XpaceOSAudio"), "index.html debe leer Win95XpaceOSAudio");
  assert.ok(win95Html.includes("#mpVideo"), "index.html debe incluir Media Player");
  assert.ok(win95Html.includes("#napAudio"), "index.html debe incluir Napster");
  assert.ok(musUi.includes('id="musFuenteSel"'), "UI debe tener selector de fuente");
  assert.ok(musUi.includes('id="musFuenteVivo"'), "UI debe tener indicador vivo de fuente");
  assert.ok(musUi.includes("escucharFuenteExterna"), "UI debe soportar fuentes distintas de Winamp");
  assert.ok(musUi.includes('if (fuente && fuente.tipo !== "winamp")'), "UI no debe bloquearse con Winamp parado");
  assert.ok(!musUi.includes("oído de Winamp"), "UI no debe decir oído de Winamp");
  assert.ok(xpLive.includes('m.crossOrigin = "anonymous"'), "XpaceOS live debe aplicar crossOrigin seguro");
  assert.ok(xpLive.includes('removeAttribute("crossorigin")'), "XpaceOS live debe tener fallback sin crossOrigin");
  assert.ok(xpMando.includes('media.crossOrigin="anonymous"'), "XpaceOS mando debe aplicar crossOrigin seguro");
  assert.ok(xpMando.includes('removeAttribute("crossorigin")'), "XpaceOS mando debe tener fallback sin crossOrigin");
  assert.ok(xpUi.includes("export function audioActivo()"), "XpaceOS UI debe exportar audioActivo()");
  assert.ok(xpUi.includes("window.Win95XpaceOSAudio = { activa: audioActivo }"), "XpaceOS UI debe exponer Win95XpaceOSAudio");
});

test("auto-escucha externa: esperarSenalReal detecta señal tras silencio inicial y resume AudioContext suspendido", async () => {
  let llamadas = 0;
  let reloj = 0;
  const waveSilencio = new Uint8Array(64).fill(128);
  const freqSilencio = new Uint8Array(32).fill(0);
  const waveSonido = new Uint8Array(64).fill(170);
  const freqSonido = new Uint8Array(32).fill(120);
  const res = await esperarSenalReal(
    () => {
      llamadas++;
      return llamadas < 3
        ? { running: true, freq: freqSilencio, wave: waveSilencio }
        : { running: true, freq: freqSonido, wave: waveSonido };
    },
    { maxMs: 1000, intervalMs: 100, now: () => reloj, sleep: async (ms) => { reloj += ms; } }
  );
  assert.equal(res.haySenal, true);
  assert.equal(res.analizable, true);
  assert.equal(llamadas, 3);

  let reloj2 = 0;
  const resSil = await esperarSenalReal(
    () => ({ running: true, freq: freqSilencio, wave: waveSilencio }),
    { maxMs: 300, intervalMs: 100, now: () => reloj2, sleep: async (ms) => { reloj2 += ms; } }
  );
  assert.equal(resSil.haySenal, false);
  assert.equal(resSil.analizable, true);

  let resumed = false;
  class FakeCtxSuspendido {
    constructor() { this.state = "suspended"; }
    resume() { resumed = true; this.state = "running"; return Promise.resolve(); }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return { fftSize: 2048, frequencyBinCount: 1024, getByteFrequencyData() {}, getByteTimeDomainData() {}, disconnect() {} }; }
    close() { return Promise.resolve(); }
  }
  const g = crearGrafoStreamExterno(FakeCtxSuspendido, { getTracks: () => [] });
  assert.ok(g);
  assert.equal(resumed, true);
  g.detener();
});

test("Cuñao vacío: texto bilingüe ES/EN actualizado (sin limitar a Winamp) y botones de escucha directa", () => {
  const es = textosCunaoVacio("es");
  const en = textosCunaoVacio("en");
  assert.doesNotMatch(es.mensaje, /escuche Winamp/i);
  assert.match(es.mensaje, /XpaceOS/);
  assert.match(es.mensaje, /pestaña|equipo/i);
  assert.match(es.mensaje, /micrófono/i);
  assert.match(es.mensaje, /Modo DJ/);
  assert.match(es.btnAuto, /Win95.*XpaceOS/);
  assert.match(es.btnEquipo, /pestaña o equipo/i);
  assert.match(es.btnMicrofono, /micrófono/i);
  assert.match(en.mensaje, /XpaceOS/);
  assert.match(en.btnEquipo, /tab or computer/i);
  assert.match(en.btnMicrofono, /microphone/i);

  const cunaoSrc = readFileSync(new URL("./win95-musicologo-cunao-ui.mjs", import.meta.url), "utf8");
  assert.match(cunaoSrc, /textosCunaoVacio/);
  assert.match(cunaoSrc, /lanzarEscuchaDesdeCunao\("auto"\)/);
  assert.match(cunaoSrc, /lanzarEscuchaDesdeCunao\("equipo"\)/);
  assert.match(cunaoSrc, /lanzarEscuchaDesdeCunao\("microfono"\)/);
  assert.doesNotMatch(cunaoSrc, /escuche Winamp/);
});

test("reapertura de + Musicólogo y barra de estado en vivo con fuentes externas", () => {
  assert.equal(
    textoBarraEstadoMusicologo({ modo: "equipo", fuente: { tipo: "equipo", etiqueta: "Pestaña o equipo" }, escuchando: true, cancion: null }, "es"),
    "🎧 Escuchando · Pestaña o equipo"
  );
  assert.equal(
    textoBarraEstadoMusicologo({ modo: "microfono", fuente: { tipo: "microfono", etiqueta: "Micrófono (sala)" }, escuchando: false, cancion: null }, "es"),
    "🎧 Escuchando · Micrófono (sala)"
  );
  assert.equal(
    textoBarraEstadoMusicologo({ modo: "auto", fuente: { tipo: "xpaceos", equipo: "Fold 8" }, escuchando: false, cancion: null }, "en"),
    "🎧 Listening · XpaceOS · Fold 8"
  );
  assert.equal(
    textoBarraEstadoMusicologo({ modo: "equipo", fuente: { tipo: "equipo", etiqueta: "Pestaña o equipo" }, escuchando: false, cancion: { titulo: "If You Leave", artista: "OMD" } }, "es"),
    "♪ If You Leave · OMD · Pestaña o equipo"
  );
  assert.equal(
    textoBarraEstadoMusicologo({ modo: "auto", fuente: null, escuchando: false, cancion: null }, "es"),
    ""
  );

  const uiSrc = readFileSync(new URL("./win95-musicologo-ui.mjs", import.meta.url), "utf8");
  const blqSrc = readFileSync(new URL("./win95-asistente-bloques.mjs", import.meta.url), "utf8");
  const htmlSrc = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.ok(blqSrc.includes("window.Win95AsistenteBloques ="));
  assert.ok(uiSrc.includes("async function activarModoFuente("));
  assert.ok(uiSrc.includes("reEscucharPendiente = true"));
  assert.ok(uiSrc.includes("window.Win95Musicologo = apiMusicologo"));
  assert.ok(htmlSrc.includes("win95:musicologo-fuente"));
  assert.ok(htmlSrc.includes("Win95AsistenteBloques.abrirSubventana('panel')"));
  assert.ok(htmlSrc.includes("Win95Musicologo.estadoFuente"));
});

// ---------- Ecualizador real de Cuñao (27-12-2026) ----------
test("ecualizador: un tono grave sube barras graves, uno agudo las agudas y el silencio ninguna", () => {
  const espectro = (hz) => { const f = new Uint8Array(1024); if (hz) f[Math.round(hz / (22050 / 1024))] = 230; return f; };
  const mayor = (b) => b.indexOf(Math.max(...b));
  const grave = bandasEspectro(espectro(110)), agudo = bandasEspectro(espectro(9000));
  assert.ok(mayor(grave) <= 4, "110 Hz a la izquierda");
  assert.ok(mayor(agudo) >= 12, "9 kHz a la derecha");
  assert.ok(Math.max(...grave) > 0.8);
  assert.deepEqual(bandasEspectro(espectro(0)), new Array(16).fill(0));
  assert.deepEqual(bandasEspectro(new Uint8Array(1024).fill(40)), new Array(16).fill(0), "el ruido de fondo no mueve barras");
  assert.deepEqual(bandasEspectro(null), new Array(16).fill(0));
});

test("ecualizador: sube al instante y cae poco a poco", () => {
  assert.deepEqual(caidaBarras([0], [0.9], 0.016), [0.9]);
  const b = caidaBarras([1], [0], 0.1)[0];
  assert.ok(b > 0.6 && b < 0.9);
});

test("ecualizador: distingue sonando, silencio, audio no accesible y sin fuente", () => {
  const freq = new Uint8Array(1024), wave = new Uint8Array(2048).fill(128), fuerte = wave.map((v, i) => (i % 2 ? 180 : 76));
  const base = { modo: "microfono", tipo: "microfono", etiqueta: "Micrófono (sala)", running: true, freq };
  assert.equal(estadoEcualizador({ ...base, wave: fuerte }, "es").estado, "sonando");
  assert.equal(estadoEcualizador({ ...base, wave }, "es").texto, "Micrófono (sala) · silencio");
  assert.equal(estadoEcualizador({ ...base, wave: fuerte, running: false }, "es").estado, "ilegible");
  assert.equal(estadoEcualizador({ modo: "mediaplayer", tipo: "" }, "es").texto, "Admira Media Player · parado");
  assert.equal(estadoEcualizador(null, "es").estado, "sin-fuente");
  assert.equal(estadoEcualizador({ modo: "auto", dj: true }, "es").estado, "ilegible");
});

test("ecualizador: Cuñao ya no lleva animación decorativa y Media Player carga el stock con CORS", () => {
  const ui = readFileSync(new URL("./win95-musicologo-cunao-ui.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /@keyframes cunaoEq/);
  assert.match(ui, /api\.senal\(\)/);
  const mp = readFileSync(new URL("./windows95/apps/mediaplayer.js", import.meta.url), "utf8");
  assert.match(mp, /next\.crossOrigin='anonymous'/);
});

test("vigencia: otra letra o silencio retiran la canción ya; un tramo instrumental se tolera una vez", () => {
  for (const m of ["baja-confianza", "silencio", "sesion", "sin-captura"]) assert.equal(vigenciaTrasFallo(m, 0).retirar, true, m);
  const uno = vigenciaTrasFallo("sin-letra", 0);
  assert.equal(uno.retirar, false);
  assert.equal(vigenciaTrasFallo("sin-letra", uno.fallos).retirar, true);
});
