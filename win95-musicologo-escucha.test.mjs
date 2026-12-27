import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  esRecopilatorio, submuestrear, codificarWav, puntuarLetra, elegirCandidato, letraSuficiente,
  claveCancion, esNombreDelMix, palabrasLetra, textosEscucha,
} from "./win95-musicologo-escucha-lib.mjs";
import { identificarPorEscucha } from "./win95-musicologo-escucha-servidor.mjs";

const MELT = "Moving forward using all my breath\nMaking love to you was never second best\nI saw the world crashing all around your face\nNever really knowing it was always mesh and lace\nI'll stop the world and melt with you\nYou've seen the difference and it's getting better all the time\nThere's nothing you and I won't do\nI'll stop the world and melt with you";
const RULE = "Welcome to your life\nThere's no turning back\nEven while we sleep\nWe will find you\nActing on your best behaviour\nTurn your back on Mother Nature\nEverybody wants to rule the world";
const DEFEAT = "We got defeat we got defeat we got defeat we got defeat";

test("recopilatorio: duración ≥ 10 min o título de mix", () => {
  assert.equal(esRecopilatorio({ title: "Best 80's Songs from 80's Films" }, 9920), true);
  assert.equal(esRecopilatorio({ title: "Cualquier cosa" }, 600), true);
  assert.equal(esRecopilatorio({ title: "Greatest Hits 1985" }, 200), true);
  assert.equal(esRecopilatorio({ title: "Summer Megamix" }, 0), true);
  assert.equal(esRecopilatorio({ title: "Take On Me" }, 225), false);
  assert.equal(esRecopilatorio(null, 0), false);
});

test("WAV PCM16 mono y submuestreo a 16 kHz", () => {
  const src = new Float32Array(48000).fill(0.5);
  const sub = submuestrear(src, 48000, 16000);
  assert.equal(sub.length, 16000);
  assert.ok(Math.abs(sub[10] - 0.5) < 1e-6);
  const wav = codificarWav(sub, 16000);
  assert.equal(wav.length, 44 + 32000);
  assert.equal(String.fromCharCode(...wav.subarray(0, 4)), "RIFF");
  assert.equal(String.fromCharCode(...wav.subarray(8, 12)), "WAVE");
  const v = new DataView(wav.buffer);
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getUint16(34, true), 16);
});

test("verificación por secuencia contigua: acepta la letra real, rechaza coincidencias sueltas", () => {
  const oido = "I'll stop the world, I'll never";
  assert.ok(puntuarLetra(oido, MELT).coincidencias >= 5);
  assert.ok(puntuarLetra(oido, RULE).coincidencias < 5);
  const elegido = elegirCandidato(oido, [
    { titulo: "Everybody Wants to Rule the World", artista: "Tears for Fears", letras: [RULE] },
    { titulo: "I Melt With You", artista: "Modern English", letras: [MELT] },
  ]);
  assert.equal(elegido.titulo, "I Melt With You");
});

test("tolera una letra mal oída por palabra larga", () => {
  const p = puntuarLetra("you've seen the diference and its getting beter", MELT);
  assert.ok(p.coincidencias >= 6, JSON.stringify(p));
});

test("un estribillo repetido mal oído no basta (pocas palabras distintas)", () => {
  assert.equal(elegirCandidato("We got defeat. We got defeat. We got defeat.", [{ titulo: "We Got Defeat", artista: "Descendents", letras: [DEFEAT] }]), null);
});

test("sin letra suficiente no se identifica (alucinaciones típicas de Whisper)", () => {
  assert.equal(letraSuficiente("Thank you."), false);
  assert.equal(letraSuficiente("music"), false);
  assert.equal(letraSuficiente("la la la la la"), false);
  assert.equal(letraSuficiente("I don't need it."), false, "frase hecha: no identifica ninguna canción");
  assert.equal(letraSuficiente("I'm just too I'm just too"), false);
  assert.equal(letraSuficiente("This is the sound of my soul"), true);
  assert.equal(letraSuficiente("I'll stop the world and melt with you"), true);
});

test("nunca devuelve el nombre del recopilatorio como canción", () => {
  assert.equal(esNombreDelMix("Best 80's Songs from 80's Films", "Best 80's Songs from 80's Films"), true);
  assert.equal(esNombreDelMix("I Melt With You", "Best 80's Songs from 80's Films"), false);
});

test("claves y contracciones", () => {
  assert.equal(claveCancion("I Melt With You (Remastered)", "Modern English"), claveCancion("I melt with you", "modern english"));
  assert.deepEqual(palabrasLetra("I'll you've don't"), ["i", "will", "you", "have", "do", "not"]);
  assert.match(textosEscucha("en").escuchando, /Listening/);
  assert.match(textosEscucha("es").escuchando, /Escuchando/);
});

function fetchFalso(rutas) {
  return async (url) => {
    const u = String(url);
    for (const [k, v] of rutas) if (u.includes(k)) return new Response(JSON.stringify(typeof v === "function" ? v(u) : v), { status: 200 });
    return new Response("[]", { status: 200 });
  };
}

test("servidor: Whisper + Grok + lrclib → canción verificada", async () => {
  const env = { AI: { run: async () => ({ text: "I'll stop the world and melt with you" }) }, XAI_API_KEY: "x" };
  const f = fetchFalso([
    ["api.x.ai", { choices: [{ message: { content: JSON.stringify({ candidatos: [{ titulo: "Everybody Wants to Rule the World", artista: "Tears for Fears" }, { titulo: "I Melt With You", artista: "Modern English" }] }) } }] }],
    ["track_name=I+Melt", [{ trackName: "I Melt With You", artistName: "Modern English", plainLyrics: MELT }]],
    ["track_name=Everybody", [{ trackName: "Everybody Wants to Rule the World", artistName: "Tears for Fears", plainLyrics: RULE }]],
  ]);
  const r = await identificarPorEscucha({ env, bytes: new Uint8Array(50), contexto: "Best 80's Songs from 80's Films", fetchImpl: f });
  assert.equal(r.ok, true);
  assert.equal(r.titulo, "I Melt With You");
  assert.equal(r.artista, "Modern English");
  assert.equal(r.fuente, "letra");
});

test("servidor: sin confianza → escuchando, sin inventar", async () => {
  const env = { AI: { run: async () => ({ text: "trying to smile but the air is so heavy and dry" }) }, XAI_API_KEY: "x" };
  const f = fetchFalso([
    ["api.x.ai", { choices: [{ message: { content: JSON.stringify({ candidatos: [{ titulo: "Take My Breath Away", artista: "Berlin" }] }) } }] }],
    ["track_name=Take", [{ trackName: "Take My Breath Away", artistName: "Berlin", plainLyrics: "Watching every motion in my foolish lover's game" }]],
  ]);
  const r = await identificarPorEscucha({ env, bytes: new Uint8Array(50), fetchImpl: f });
  assert.equal(r.ok, false);
  assert.equal(r.escuchando, true);
  assert.equal(r.titulo, undefined);
});

test("servidor: sin binding AI ni huella → sin proveedor", async () => {
  const r = await identificarPorEscucha({ env: {}, bytes: new Uint8Array(50), fetchImpl: fetchFalso([]) });
  assert.deepEqual([r.ok, r.motivo], [false, "sin-proveedor"]);
});

test("endpoint: login obligatorio, WAV, límite de tamaño y ninguna clave en el cliente", () => {
  const ep = fs.readFileSync(new URL("./functions/api/musicologo/escuchar.js", import.meta.url), "utf8");
  assert.match(ep, /autorizado\(request, env\)\)\) return json\(\{ ok: false, error: "sesion" \}, 401\)/);
  assert.match(ep, /MAX_BYTES = 1024 \* 1024/);
  assert.match(ep, /esWav\(bytes\)/);
  const ui = fs.readFileSync(new URL("./win95-musicologo-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /\/api\/musicologo\/escuchar/);
  assert.doesNotMatch(ui, /XAI_API_KEY|AUDD_API_TOKEN|api\.x\.ai|api\.audd\.io|Bearer /);
  assert.match(ui, /esRecopilatorio\(est\.track, est\.duration\)/);
  assert.match(ui, /Nunca se muestra el nombre del recopilatorio/);
  const html = fs.readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /getAudioTap:function\(\)/);
});

test("servidor: confirma la canción en pantalla sin llamar a Grok, y no la da por buena si se oye otra letra", async () => {
  let grok = 0;
  const f = fetchFalso([
    ["api.x.ai", () => { grok++; return { choices: [{ message: { content: JSON.stringify({ candidatos: [] }) } }] }; }],
    ["track_name=I+Melt", [{ trackName: "I Melt With You", artistName: "Modern English", plainLyrics: MELT }]],
  ]);
  const actual = { titulo: "I Melt With You", artista: "Modern English" };
  const oye = (text) => identificarPorEscucha({ env: { AI: { run: async () => ({ text }) }, XAI_API_KEY: "x" }, bytes: new Uint8Array(50), actual, fetchImpl: f });
  const sigue = await oye("I'll stop the world and melt with you");
  assert.deepEqual([sigue.ok, sigue.titulo, grok], [true, "I Melt With You", 0]);
  const otra = await oye("trying to smile but the air is so heavy and dry");
  assert.deepEqual([otra.ok, otra.motivo], [false, "baja-confianza"]);
  assert.ok(grok > 0);
});

test("servidor: un 429 de lrclib se reintenta y, si persiste, no cuenta como «no coincide» (27-12-2026)", async () => {
  const letra = "Been working so hard\nI'm punching my card\nEight hours, for what?\nOh, tell me what I got";
  const correr = async (limites, actual = null) => {
    let n = 0;
    const f = async (url) => {
      if (String(url).includes("api.x.ai")) return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify({ candidatos: [{ titulo: "Footloose", artista: "Kenny Loggins" }] }) } }] }) };
      if (!String(url).includes("track_name=")) return { ok: true, status: 200, json: async () => [] };
      if (n++ < limites) return { ok: false, status: 429, headers: new Headers(), json: async () => ({}) };
      return { ok: true, status: 200, json: async () => [{ trackName: "Footloose", artistName: "Kenny Loggins", plainLyrics: letra }] };
    };
    return identificarPorEscucha({ env: { AI: { run: async () => ({ text: "I've been working so hard I'm punching my" }) }, XAI_API_KEY: "x" }, bytes: new Uint8Array(50), actual, fetchImpl: f });
  };
  const [una, siempre] = await Promise.all([correr(1), correr(99, { titulo: "Footloose", artista: "Kenny Loggins" })]);
  assert.deepEqual([una.ok, una.titulo], [true, "Footloose"]);
  assert.deepEqual([siempre.ok, siempre.motivo], [false, "sin-consulta"]);
  assert.ok(siempre.pasos.includes("actual:sin-consulta"));
});

test("servidor: con el título acertado y otro artista se busca por título y se devuelve el artista real (27-12-2026)", async () => {
  const letra = "Young hearts die young\nWhen they're all alone and there's no turning back now";
  const f = async (url) => {
    const u = String(url);
    const json = u.includes("api.x.ai") ? { choices: [{ message: { content: JSON.stringify({ candidatos: [{ titulo: "Young Hearts", artista: "Commodores" }] }) } }] }
      : u.includes("artist_name=") || !u.includes("track_name=") ? []
        : [{ trackName: "Young Hearts", artistName: "Smokie", plainLyrics: "Another town, another train, waiting for nothing at all" }, { trackName: "Young Hearts", artistName: "Commuter", plainLyrics: letra }];
    return { ok: true, status: 200, json: async () => json };
  };
  const r = await identificarPorEscucha({ env: { AI: { run: async () => ({ text: "young hearts die young when they're all alone and there's no turning back" }) }, XAI_API_KEY: "x" }, bytes: new Uint8Array(50), fetchImpl: f });
  assert.deepEqual([r.ok, r.titulo, r.artista], [true, "Young Hearts", "Commuter"]);
});

test("recopilatorio en Media Player: las canciones cercanas del capítulo se comprueban antes que Grok, y solo valen con su letra (27-12-2026)", async () => {
  const { cancionesCercanas } = await import("./win95-musicologo-sync-lib.mjs");
  const caps = [{ inicio: 0, titulo: "1..True", artista: "Spandau Ballet (Sixteen Candles)" }, { inicio: 100, titulo: "2..Oh Yeah", artista: "Yello (Ferris)" }, { inicio: 200, titulo: "3..Footloose", artista: "Kenny Loggins (Footloose)" }, { inicio: 300, titulo: "99 Red Balloons", artista: "Nena" }];
  assert.deepEqual(cancionesCercanas(caps, [210, 205]).map((c) => c.titulo + "/" + c.artista), ["Footloose/Kenny Loggins", "99 Red Balloons/Nena", "Oh Yeah/Yello"]);
  assert.deepEqual(cancionesCercanas([], [5]), []);
  let grok = 0;
  const f = async (url) => {
    const u = String(url);
    if (u.includes("api.x.ai")) { grok++; return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '{"candidatos":[]}' } }] }) }; }
    return { ok: true, status: 200, json: async () => (u.includes("track_name=Footloose") ? [{ trackName: "Footloose", artistName: "Kenny Loggins", plainLyrics: "I'll hit the ceiling\nOr else I'll tear up this town" }] : []) };
  };
  const oye = (text) => identificarPorEscucha({ env: { AI: { run: async () => ({ text }) }, XAI_API_KEY: "x" }, bytes: new Uint8Array(50), cercanas: cancionesCercanas(caps, [210]), fetchImpl: f });
  const bien = await oye("I'll hit the ceiling or else I'll tear up this town");
  assert.deepEqual([bien.ok, bien.titulo, grok], [true, "Footloose", 0]);
  const otra = await oye("trying to smile but the air is so heavy and dry");
  assert.equal(otra.ok, false, "el capítulo por sí solo no identifica");
  assert.ok(grok > 0);
});

test("servidor: vale la primera candidata verificada, sin esperar al modelo lento (27-12-2026)", async () => {
  const env = { AI: { run: async () => ({ text: MELT.replace(/\n/g, " ").split(" ").slice(0, 30).join(" ") }) }, XAI_API_KEY: "x" };
  const cand = (c) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ candidatos: c }) } }] }));
  let lento = 0;
  const f = async (url, init) => {
    if (String(url).includes("api.x.ai")) {
      if (/non-reasoning/.test(init.body)) return cand([{ titulo: "I Melt With You", artista: "Modern English" }]);
      await new Promise((ok) => { lento = setTimeout(ok, 5000); });
      return cand([]);
    }
    return new Response(JSON.stringify(String(url).includes("track_name=I+Melt") ? [{ trackName: "I Melt With You", artistName: "Modern English", plainLyrics: MELT }] : []));
  };
  const t0 = Date.now();
  const r = await identificarPorEscucha({ env, bytes: new Uint8Array(50), fetchImpl: f });
  clearTimeout(lento);
  assert.equal(r.titulo, "I Melt With You");
  assert.ok(Date.now() - t0 < 1500);
});

test("búsqueda: primera consulta a los 6 s y luego sin parar; cronómetro legible (27-12-2026)", async () => {
  const { siguienteConsulta, textoSegundos } = await import("./win95-musicologo-escucha-lib.mjs");
  assert.deepEqual([0, 1, 2, 3, 4].map(siguienteConsulta), [6, 10, 14, 19, 24]);
  for (let i = 0; i < 30; i++) assert.ok(siguienteConsulta(i + 1) > siguienteConsulta(i));
  assert.deepEqual([0, 9.7, 65].map(textoSegundos), ["0 s", "9 s", "1 min 05 s"]);
});

test("servidor: una frase suelta solo da un acierto provisional (27-12-2026)", async () => {
  const letra = "There's no turning back there's no turning back now I walk away and leave the river far behind";
  const f = fetchFalso([
    ["api.x.ai", { choices: [{ message: { content: JSON.stringify({ candidatos: [{ titulo: "No Turning Back", artista: "Sarah Blasko" }] }) } }] }],
    ["track_name=No+Turning", [{ trackName: "No Turning Back", artistName: "Sarah Blasko", plainLyrics: letra }]],
  ]);
  const oye = (text) => identificarPorEscucha({ env: { AI: { run: async () => ({ text }) }, XAI_API_KEY: "x" }, bytes: new Uint8Array(50), fetchImpl: f });
  const corta = await oye("There's no turning back There's no turning back");
  assert.ok(!corta.ok || corta.provisional);
  const larga = await oye("There's no turning back now I walk away and leave the river far behind");
  assert.deepEqual([larga.ok, larga.provisional], [true, false]);
});

test("acierto seguro: letra con contenido, o estribillo corto con dos modelos de acuerdo (27-12-2026)", async () => {
  const { aciertoSeguro } = await import("./win95-musicologo-escucha-lib.mjs");
  assert.equal(aciertoSeguro("I'm so crazy when I'm waiting for you", "Waiting for You", ["waiting for you"]), false);
  assert.equal(aciertoSeguro("There's no turning back there's no turning back", "No Turning Back", ["no turning back", "no turning back"]), false);
  assert.equal(aciertoSeguro("I've never felt this way before, this time I swear", "I Never Felt This Way Before", ["i never felt this way before"]), false);
  const dont = "Don't, don't, don't you forget about me";
  assert.equal(aciertoSeguro(dont, "Don't You (Forget About Me)", ["do not you"]), false);
  assert.equal(aciertoSeguro(dont, "Don't You (Forget About Me)", ["do not you", "do not you"]), true);
  assert.equal(aciertoSeguro("You don't need money, don't take fame, don't need no credit card to ride this train", "The Power of Love"), true);
});

test("huella acústica: solo si se pide, con tope diario, y reconoce sin letra (27-12-2026)", async () => {
  let audd = 0;
  const m = new Map();
  const env = { AUDD_API_TOKEN: "t", AUDD_ACTIVA: "1", AUDD_MAX_DIA: "2", CHAT_KV: { get: async (k) => m.get(k) || null, put: async (k, v) => { m.set(k, v); } }, AI: { run: async () => ({ text: "" }) } };
  const f = async (u) => {
    if (String(u).includes("audd.io")) { audd++; return new Response(JSON.stringify({ status: "success", result: { title: "Oh Yeah", artist: "Yello" } })); }
    return new Response("[]");
  };
  const oye = (huella) => identificarPorEscucha({ env, bytes: new Uint8Array(50), huella, fetchImpl: f });
  assert.equal((await oye(false)).ok, false);
  env.AUDD_ACTIVA = "";
  await oye(true);
  assert.equal(audd, 0); // con clave pero apagada no sale audio
  env.AUDD_ACTIVA = "1";
  assert.equal(audd, 0);
  assert.deepEqual([(await oye(true)).titulo, (await oye(true)).fuente], ["Oh Yeah", "huella"]);
  const tope = await oye(true);
  assert.deepEqual([tope.ok, audd], [false, 2]);
  assert.ok(tope.pasos.includes("huella:tope-diario"));
});

test("huella acústica: un error de AudD se distingue de «no la conozco» (27-12-2026)", async () => {
  const env = { AUDD_API_TOKEN: "t", AUDD_ACTIVA: "1", CHAT_KV: { get: async () => null, put: async () => {} }, AI: { run: async () => ({ text: "" }) } };
  const con = async (cuerpo) => (await identificarPorEscucha({ env, bytes: new Uint8Array(50), fetchImpl: async (u) => new Response(String(u).includes("audd.io") ? JSON.stringify(cuerpo) : "[]") })).pasos;
  assert.ok((await con({ status: "error", error: { error_code: 900, error_message: "wrong token abcdefabcdefabcdefabcdefabcdef12" } })).includes("huella:error-900 wrong token …"));
  assert.ok((await con({ status: "success", result: null })).includes("huella:no"));
});
