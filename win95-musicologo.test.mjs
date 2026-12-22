import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ASISTENTES, buscarAsistente, filasAsistentes, parseRunAsistente } from "./win95-asistentes-lib.mjs";
import {
  analizarFrecuencias,
  estimarBpm,
  limpiarTituloArchivo,
  identificarPistaWinamp,
  fraseAnuncio,
  elegirVozMasculina,
  esVozFemenina,
  actualizarHistorial,
  formatearTiempo,
  construirQueryYoutube,
  urlEmbedYoutube,
  urlAdmiraStudioImporter,
  normalizarVideosYoutube,
} from "./win95-musicologo-lib.mjs";
import { pedidoMusicologo, TAGS_MUSICOLOGO } from "./functions/api/win95/importar.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const win95Html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const botsHtml = readFileSync(join(raiz, "bots/index.html"), "utf8");
const headers = readFileSync(join(raiz, "_headers"), "utf8");

test("catálogo: El Musicólogo figura en ASISTENTES, en Win95 y en bots/index.html", () => {
  const m = buscarAsistente("musicologo");
  assert.ok(m, "musicologo debe existir en ASISTENTES");
  assert.equal(m.nombre, "El Musicólogo");
  assert.equal(buscarAsistente("El Musicólogo").id, "musicologo");
  assert.equal(parseRunAsistente("musicologo").id, "musicologo");
  assert.equal(parseRunAsistente("asistente musicologo").id, "musicologo");
  assert.equal(parseRunAsistente("/asistenteMusicologo").id, "musicologo");
  assert.equal(parseRunAsistente("/asistentemusicologo").id, "musicologo");
  assert.equal(parseRunAsistente("asistenteMusicologo").id, "musicologo");
  assert.ok(filasAsistentes().some((f) => f.id === "musicologo" && f.Asistente === "El Musicólogo"), "El Musicólogo debe aparecer en la tabla Asistentes Admira");
  for (const archivo of ["yk-frame.js", "admira-bar.js", "app.js"]) {
    const src = readFileSync(join(raiz, archivo), "utf8");
    assert.match(src, /asistentemusicologo/i, archivo + " debe registrar /asistenteMusicologo");
    assert.match(src, /\/windows95\/\?abrir=musicologo/, archivo + " debe abrir /windows95/?abrir=musicologo");
  }
  assert.ok(ASISTENTES.length >= 10);

  assert.match(win95Html, /id="ampMusicologo"/);
  assert.match(win95Html, /Win95MusicologoBridge/);
  assert.match(win95Html, /\/win95-musicologo-ui\.mjs/);
  assert.match(win95Html, /a==='musicologo'/);

  assert.match(botsHtml, /<script src="\/admira-bar\.js"><\/script>/);
  assert.match(botsHtml, /import \{ ASISTENTES \} from "\/win95-asistentes-lib\.mjs"/);
  assert.match(botsHtml, /\/windows95\/icons\/musicologo\.svg/);

  assert.match(headers, /\/win95-musicologo-lib\.mjs\r?\n\s+Content-Type: text\/javascript/);
  assert.match(headers, /\/win95-musicologo-ui\.mjs\r?\n\s+Content-Type: text\/javascript/);
});

test("analizarFrecuencias distingue silencio de señal real de audio", () => {
  const freqSilencio = new Uint8Array(512).fill(0);
  const waveSilencio = new Uint8Array(1024).fill(128);
  const s0 = analizarFrecuencias(freqSilencio, waveSilencio);
  assert.equal(s0.hayAudio, false);
  assert.equal(s0.rms, 0);
  assert.equal(s0.bandas.length, 12);

  const freqMusica = new Uint8Array(512).fill(110);
  const waveMusica = new Uint8Array(1024);
  for (let i = 0; i < waveMusica.length; i++) waveMusica[i] = Math.round(128 + 60 * Math.sin(i * 0.2));
  const s1 = analizarFrecuencias(freqMusica, waveMusica);
  assert.equal(s1.hayAudio, true);
  assert.ok(s1.rms > 0.2);
  assert.ok(s1.nivelDb > -20);
});

test("estimarBpm calcula el tempo a partir de pulsos reales", () => {
  assert.equal(estimarBpm([]), null);
  assert.equal(estimarBpm([100, 600]), null);
  assert.equal(estimarBpm([0, 500, 1000, 1500, 2000]), 120);
});

test("limpiarTituloArchivo separa Artista - Título y limpia extensiones/prefijos", () => {
  assert.deepEqual(limpiarTituloArchivo("01 - Daft Punk - Around the World.mp3"), {
    artista: "Daft Punk",
    titulo: "Around the World",
  });
  assert.deepEqual(limpiarTituloArchivo("Mi_Cancion_Demo.wav", "Admira"), {
    artista: "Admira",
    titulo: "Mi Cancion Demo",
  });
  assert.deepEqual(limpiarTituloArchivo("https://radio.example.com/stream"), {
    artista: "",
    titulo: "",
  });
});

test("identificarPistaWinamp: parado o en silencio nunca inventa canción", () => {
  const parado = identificarPistaWinamp({ open: true, state: "stop", track: { title: "Fake" } }, null, { idioma: "es" });
  assert.equal(parado.ok, false);
  assert.equal(parado.motivo, "parado");
  assert.match(parado.mensaje, /no está sonando/i);

  const pausado = identificarPistaWinamp({ open: true, state: "pause", track: { title: "Fake" } }, null, { idioma: "ca" });
  assert.equal(pausado.ok, false);
  assert.equal(pausado.motivo, "parado");
  assert.match(pausado.mensaje, /no està sonant/i);

  const silencio = identificarPistaWinamp(
    { open: true, state: "play", track: { title: "Cancion Muda", artist: "X" } },
    { hayAudio: false, duracionMuestraMs: 1400, audioAnalizable: true, nivelDb: -60 },
    { idioma: "es" }
  );
  assert.equal(silencio.ok, false);
  assert.equal(silencio.motivo, "silencio");
  assert.match(silencio.mensaje, /silencio|volumen a cero/i);
});

test("identificarPistaWinamp: reconoce pistas reales, ICY, AudD y es honesto con streams sin metadatos", () => {
  const studio = identificarPistaWinamp(
    {
      open: true,
      state: "play",
      elapsed: 42,
      duration: 185,
      track: { stockId: "stk-1", title: "Neon Horizon", artist: "Admira Studio", bpm: 124, src: "https://stock.admira.store/neon.mp3" },
    },
    { hayAudio: true, rms: 0.25, nivelDb: -12, perfilEspectral: "graves", duracionMuestraMs: 1400, audioAnalizable: true },
    { idioma: "es" }
  );
  assert.equal(studio.ok, true);
  assert.equal(studio.titulo, "Neon Horizon");
  assert.equal(studio.artista, "Admira Studio");
  assert.match(studio.fuente, /Admira Studio/);
  assert.match(studio.apunte, /124 BPM/);
  assert.equal(fraseAnuncio(studio, "es"), "Está sonando «Neon Horizon» de Admira Studio.");
  assert.equal(fraseAnuncio(studio, "ca"), "Està sonant «Neon Horizon» de Admira Studio.");
  assert.equal(fraseAnuncio(studio, "en"), 'Now playing "Neon Horizon" by Admira Studio.');

  const icy = identificarPistaWinamp(
    { open: true, state: "play", icyTitle: "Queen - Don't Stop Me Now", icyStation: "Classic FM", track: { src: "https://stream.example.com/live" } },
    { hayAudio: true, duracionMuestraMs: 1400, audioAnalizable: true },
    { idioma: "es" }
  );
  assert.equal(icy.ok, true);
  assert.equal(icy.metodo, "icy");
  assert.equal(icy.titulo, "Don't Stop Me Now");
  assert.equal(icy.artista, "Queen");

  const sinMeta = identificarPistaWinamp(
    { open: true, state: "play", track: { src: "https://stream.example.com/stream" } },
    { hayAudio: true, duracionMuestraMs: 1400, audioAnalizable: true },
    { idioma: "es" }
  );
  assert.equal(sinMeta.ok, false);
  assert.equal(sinMeta.motivo, "stream-sin-metadatos");
  assert.match(sinMeta.mensaje, /No voy a inventarme/i);
});

test("regla estricta de género: El Musicólogo solo usa voz masculina (nunca Herena, Montserrat ni otra femenina)", () => {
  const soloFemeninasCa = [
    { name: "Microsoft Herena Online (Natural) - Catalan", lang: "ca-ES" },
    { name: "Montserrat", lang: "ca-ES" },
  ];
  assert.equal(elegirVozMasculina(soloFemeninasCa, "ca"), null);

  const mixtasCa = [
    ...soloFemeninasCa,
    { name: "Microsoft Enric Online (Natural) - Catalan", lang: "ca-ES" },
  ];
  const vCa = elegirVozMasculina(mixtasCa, "ca");
  assert.equal(vCa.name, "Microsoft Enric Online (Natural) - Catalan");
  assert.equal(esVozFemenina(vCa), false);

  const mixtasEs = [
    { name: "Microsoft Elvira Online (Natural)", lang: "es-ES" },
    { name: "Mónica", lang: "es-ES" },
    { name: "Jorge", lang: "es-ES" },
  ];
  assert.equal(elegirVozMasculina(mixtasEs, "es").name, "Jorge");

  const mixtasEn = [
    { name: "Samantha", lang: "en-US" },
    { name: "Daniel", lang: "en-GB" },
  ];
  assert.equal(elegirVozMasculina(mixtasEn, "en").name, "Daniel");
});

test("historial de sesión: deduplica pista consecutiva y mantiene orden más reciente primero", () => {
  let h = [];
  const p1 = { ok: true, clave: "a", titulo: "Track A", artista: "Art 1", fuente: "Winamp", bpm: 120, duracion: 180 };
  const p2 = { ok: true, clave: "b", titulo: "Track B", artista: "Art 2", fuente: "Winamp", bpm: 128, duracion: 210 };
  h = actualizarHistorial(h, p1, 5, "12:00:00");
  h = actualizarHistorial(h, p1, 5, "12:00:05");
  assert.equal(h.length, 1);
  h = actualizarHistorial(h, p2, 5, "12:03:00");
  assert.equal(h.length, 2);
  assert.equal(h[0].titulo, "Track B");
  assert.equal(formatearTiempo(185), "3:05");
});

test("YouTube + Admira.Studio Importer: query limpia, embed seguro, handoff real y pedidoMusicologo", () => {
  assert.equal(construirQueryYoutube({ ok: false, motivo: "parado" }), "");
  assert.equal(
    construirQueryYoutube({ ok: true, titulo: "Around the World", artista: "Daft Punk" }),
    "Daft Punk - Around the World official video"
  );
  assert.equal(
    construirQueryYoutube({ ok: true, titulo: "Neon Horizon", artista: "Artista sin especificar" }),
    "Neon Horizon official video"
  );

  // Embed sin autoplay y solo IDs de 11 caracteres válidos
  assert.equal(urlEmbedYoutube("dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&playsinline=1");
  assert.equal(urlEmbedYoutube("invalido"), "");
  assert.equal(
    urlAdmiraStudioImporter("dQw4w9WgXcQ"),
    "https://admira.studio/stock.html?importSource=chrome&importUrl=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ"
  );
  assert.equal(urlAdmiraStudioImporter("bad"), "");

  // normalizarVideosYoutube descarta IDs inválidos y deduplica
  const vids = normalizarVideosYoutube([
    { videoId: "bad", title: "X" },
    { videoId: "K0HSD_i2DvA", title: "Daft Punk - Around the World", channel: "Daft Punk", duration: 241, yaEnStock: false },
    { videoId: "K0HSD_i2DvA", title: "Duplicado" },
  ]);
  assert.equal(vids.length, 1);
  for (const p of ["autoplay=1", "mute=1", "controls=0", "iv_load_policy=3", "loop=1", "playlist=K0HSD_i2DvA"]) assert.ok(vids[0].embedUrl.includes(p), p);
  assert.match(vids[0].importerUrl, /^https:\/\/admira\.studio\/stock\.html\?importSource=chrome&importUrl=/);

  // pedidoMusicologo usa etiquetas cerradas ["win95", "musicologo"]
  const ped = pedidoMusicologo("K0HSD_i2DvA", "Daft Punk - Around the World");
  assert.equal(ped.url, "https://www.youtube.com/watch?v=K0HSD_i2DvA");
  assert.deepEqual(ped.tags, ["win95", "musicologo"]);
  assert.deepEqual(TAGS_MUSICOLOGO, ["win95", "musicologo"]);

  // UI + endpoints conectados
  const uiSrc = readFileSync(join(raiz, "win95-musicologo-ui.mjs"), "utf8");
  const ytApiSrc = readFileSync(join(raiz, "functions/api/musicologo/youtube.js"), "utf8");
  assert.match(uiSrc, /id="musVerVideo"/);
  assert.match(uiSrc, /id="musVideoBox"/);
  assert.match(uiSrc, /\/api\/musicologo\/youtube\?q=/);
  assert.match(uiSrc, /\/api\/win95\/importar/);
  assert.match(uiSrc, /origen:\s*"musicologo"/);
  assert.match(ytApiSrc, /export async function onRequestGet/);
  assert.match(uiSrc, /"allow", "autoplay; encrypted-media; picture-in-picture"/);
  assert.match(uiSrc, /mus-vid-frame mus-cine/);
  assert.doesNotMatch(uiSrc, /Pulsa ▶ en el vídeo/);
});
