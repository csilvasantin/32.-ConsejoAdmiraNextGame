// node --test win95-admiramp-lib.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MAGNET_THRESHOLD,
  AMP_DESIGN,
  EQ_FREQS,
  EQ_Q,
  EQ_PRESETS,
  sliderToDb,
  dbToSlider,
  preGainFromDb,
  bandGains,
  eqCurveValues,
  nextPresetIndex,
  presetByName,
  box,
  snapWindow,
  descendants,
  connectedCluster,
  undock,
  setDock,
  moveGroup,
  reflowDocks,
  initialAmpLayout,
  ampLayoutBox,
  restackAmpWindows,
  reflowVisibleDocks,
  visibleDockParent,
  shouldUndockOnPointer,
  detectDocks,
  layoutPlaylist,
  skinScale,
  hostPermitido,
  urlPublicaAudio,
  proxyAudioPath,
  corsAllowsOrigin,
  audioPlaybackSrc,
  isProxySrc,
  trackKey,
  shouldProxyAudio,
  cleanLocalName,
  removeSelected,
  mergePlaylist,
  eqLiveBars,
  useFakeSpectrum,
  importStatus,
  isAudioResult,
  ampIsPlaying,
  ampVisorState,
  playerSpectrumActive,
  marqueeCanDraw,
  playlistCounterText,
  playlistCount,
  playerVisorDefaultMode,
  eqWaveSamples,
} from "./win95-admiramp-lib.mjs";
import * as api from "./functions/api/win95/audio.js";
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from "./functions/_puerta.js";
import { win95Fuente } from './win95-fuente.mjs';

const html = win95Fuente();

test("el día arranca con los 3 bloques imantados y alineados en vertical", () => {
  const { positions, docks } = initialAmpLayout(182, 16);
  assert.equal(positions.amp.l, 182);
  assert.equal(positions.eqw.t, positions.amp.b);
  assert.equal(positions.plw.t, positions.eqw.b);
  assert.equal(positions.eqw.l, 182);
  assert.equal(positions.plw.l, 182);
  assert.equal(docks.eqw.parentId, "amp");
  assert.equal(docks.eqw.side, "bottom");
  assert.equal(docks.plw.parentId, "eqw");
  assert.deepEqual(connectedCluster(docks, "amp").sort(), ["amp", "eqw", "plw"].sort());
});

test("al acercar un bloque a ~16 px se imanta al borde y alinea la arista", () => {
  const amp = box("amp", 100, 20, 275, 116);
  const eqw = box("eqw", 104, 20 + 116 + 12, 275, 116); // 12 px debajo, 4 px a la derecha
  const s = snapWindow(eqw, [amp], MAGNET_THRESHOLD);
  assert.equal(s.t, amp.b);
  assert.equal(s.l, amp.l);
  assert.equal(s.dock.parentId, "amp");
  assert.equal(s.dock.side, "bottom");
  assert.equal(s.dock.align, 0);
});

test("se imanta también a izquierda, derecha y arriba", () => {
  const amp = box("amp", 200, 80, 275, 116);
  const right = snapWindow(box("eqw", 200 + 275 + 10, 82, 275, 116), [amp]);
  assert.equal(right.l, amp.r);
  assert.equal(right.dock.side, "right");
  const left = snapWindow(box("eqw", 200 - 275 - 8, 80, 275, 116), [amp]);
  assert.equal(left.l, amp.l - 275);
  assert.equal(left.dock.side, "left");
  const above = snapWindow(box("eqw", 200, 80 - 116 - 15, 275, 116), [amp]);
  assert.equal(above.t, amp.t - 116);
  assert.equal(above.dock.side, "top");
});

test("fuera del umbral no se imanta", () => {
  const amp = box("amp", 0, 0, 275, 116);
  const s = snapWindow(box("eqw", 0, 116 + 40, 275, 116), [amp], 16);
  assert.equal(s.dock, null);
  assert.equal(s.t, 156);
});

test("arrastrar el principal mueve en bloque la cadena Main+Lista+EQ", () => {
  const { positions, docks } = initialAmpLayout(182, 16);
  const moved = moveGroup(positions, "amp", 200, 40, docks, "cluster");
  const dx = 18, dy = 24;
  assert.equal(moved.amp.l, 200);
  assert.equal(moved.amp.t, 40);
  assert.equal(moved.eqw.l, positions.eqw.l + dx);
  assert.equal(moved.eqw.t, positions.eqw.t + dy);
  assert.equal(moved.plw.l, positions.plw.l + dx);
  assert.equal(moved.plw.t, positions.plw.t + dy);
  assert.equal(moved.eqw.t, moved.amp.b);
  assert.equal(moved.plw.t, moved.eqw.b);
});

test("arrastrar Lista o EQ los despega; sus hijos viajan con ellos", () => {
  const { positions, docks } = initialAmpLayout(182, 16);
  const freed = undock(docks, "eqw");
  assert.equal(freed.eqw, undefined);
  assert.equal(freed.plw.parentId, "eqw");
  const moved = moveGroup(positions, "eqw", 40, 10, freed, "subtree");
  assert.equal(moved.amp.l, 182);
  assert.equal(moved.amp.t, 16);
  assert.equal(moved.eqw.l, 40);
  assert.equal(moved.eqw.t, 10);
  assert.equal(moved.plw.t, 10 + positions.eqw.h);
  assert.equal(moved.plw.l, 40);
});

test("setDock evita ciclos y detectDocks reconoce una pila alineada", () => {
  const { positions } = initialAmpLayout();
  const d = detectDocks(positions);
  assert.equal(d.eqw.parentId, "amp");
  assert.equal(d.plw.parentId, "eqw");
  const cyclic = setDock({ amp: { parentId: "eqw", side: "top", align: 0 } }, "eqw", { parentId: "amp", side: "bottom", align: 0 });
  assert.equal(cyclic.eqw, undefined);
  assert.deepEqual(descendants({ eqw: { parentId: "amp" }, plw: { parentId: "eqw" } }, "amp"), ["eqw", "plw"]);
});

test("al cambiar el tamaño del principal, reflow mantiene los imantados pegados", () => {
  const { positions, docks } = initialAmpLayout(182, 16);
  const taller = { ...positions, amp: box("amp", 182, 16, 275, 160) };
  const next = reflowDocks(taller, docks);
  assert.equal(next.eqw.t, 16 + 160);
  assert.equal(next.plw.t, next.eqw.b);
  assert.equal(next.eqw.l, 182);
});

test("al estirar la lista, pistas, scroll y barra inferior rellenan el 100 %", () => {
  const L = layoutPlaylist(275 + 180, 150);
  assert.equal(L.list.l, 10);
  assert.equal(L.list.w, 455 - 10 - 9 - 7);
  assert.equal(L.list.w + L.scrollbar.w + 10 + 9, 455);
  assert.equal(L.scrollbar.l + L.scrollbar.w + 9, 455);
  assert.equal(L.list.h, 150 - 23 - 18);
  assert.equal(L.scrollbar.h, L.list.h);
  assert.equal(L.tools.t + L.tools.h + 7, 150);
  assert.ok(L.tools.w > 200);
  assert.ok(L.fontPx >= 9);
  const slim = layoutPlaylist(275, 140);
  assert.ok(slim.list.w < L.list.w);
  assert.ok(slim.list.w >= 40);
});

test("WINAMP y EQ escalan el interior de forma proporcional, sin huecos de diseño", () => {
  const s = skinScale(550, 218);
  assert.equal(s.sx, 2);
  assert.equal(s.sy, 2);
  assert.equal(s.bodyW, 275);
  assert.equal(s.bodyH, 102);
  const odd = skinScale(400, 116);
  assert.equal(odd.sx, 400 / 275);
  assert.equal(odd.sy, 1);
});

test("EQ: 10 peaking, PRE en dB, ON/OFF y presets reales", () => {
  assert.deepEqual(EQ_FREQS, [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000]);
  assert.equal(EQ_Q, 1.4);
  assert.equal(sliderToDb(0.5), 0);
  assert.equal(sliderToDb(0), 12);
  assert.equal(sliderToDb(1), -12);
  assert.equal(dbToSlider(0), 0.5);
  assert.equal(preGainFromDb(6, true), Math.pow(10, 6 / 20));
  assert.equal(preGainFromDb(6, false), 1);
  assert.deepEqual(bandGains([3, -2, 0, 0, 0, 0, 0, 0, 0, 99], true), [3, -2, 0, 0, 0, 0, 0, 0, 0, 12]);
  assert.deepEqual(eqCurveValues([5, 5, 5, 5, 5, 5, 5, 5, 5, 5], false), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.ok(presetByName("rock"));
  assert.ok(presetByName("AGUDOS"));
  assert.ok(presetByName("SUAVE"));
  assert.equal(EQ_PRESETS.length >= 8, true);
  assert.equal(presetByName("ROCK")[1].length, 10);
  assert.equal(nextPresetIndex(0), 1);
  assert.equal(nextPresetIndex(EQ_PRESETS.length - 1), 0);
});

test("solo se proxifican URLs https de hosts Admira; Stock tiene CORS *", () => {
  assert.equal(hostPermitido("stock.admira.store"), true);
  assert.equal(hostPermitido("api.admira.store"), true);
  assert.equal(hostPermitido("evil.com"), false);
  assert.equal(hostPermitido("admira.store.evil.com"), false);
  assert.equal(urlPublicaAudio("http://stock.admira.store/x.mp3"), "");
  assert.equal(urlPublicaAudio("https://example.com/x.mp3"), "");
  assert.equal(urlPublicaAudio("https://user:pass@stock.admira.store/x.mp3"), "");
  const u = "https://stock.admira.store/stock/1795803270347-c6o6yn/asset.mp3?v=1";
  assert.equal(urlPublicaAudio(u), u);
  assert.equal(audioPlaybackSrc(u), u);
  assert.equal(audioPlaybackSrc(u, { useProxy: true }), "/api/win95/audio?u=" + encodeURIComponent(u));
  assert.equal(isProxySrc(proxyAudioPath(u)), true);
  assert.equal(corsAllowsOrigin("*"), true);
  assert.equal(corsAllowsOrigin("https://www.admira.live"), true);
  assert.equal(corsAllowsOrigin(""), false);
  assert.equal(corsAllowsOrigin("https://evil.com"), false);
});

const FIRMA = "z".repeat(48);
function kvFalso() {
  const m = new Map();
  return { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); }, m };
}
function env() { return { CHAT_KV: kvFalso(), PUERTA_FIRMA: FIRMA }; }

test("GET /api/win95/audio exige sesión, niega hosts ajenos y reenvía Range", async () => {
  const e = env();
  const bare = new Request("https://www.admira.live/api/win95/audio?u=" + encodeURIComponent("https://stock.admira.store/a.mp3"));
  assert.equal((await api.onRequestGet({ request: bare, env: e })).status, 401);

  const puerta = await emitirPuerta(FIRMA, "agente", "lucas");
  const cookie = COOKIE_PUERTA + "=" + puerta.valor;
  const bad = new Request("https://www.admira.live/api/win95/audio?u=" + encodeURIComponent("https://evil.com/a.mp3"), { headers: { Cookie: cookie } });
  assert.equal((await api.onRequestGet({ request: bad, env: e })).status, 400);

  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url: String(url), method: init && init.method, range: init && init.headers && (init.headers.Range || init.headers.range) });
    return new Response("ID3FAKE", {
      status: 206,
      headers: {
        "content-type": "audio/mpeg",
        "content-range": "bytes 0-7/80",
        "content-length": "8",
        "accept-ranges": "bytes",
      },
    });
  };
  const okUrl = "https://stock.admira.store/stock/x/asset.mp3";
  const req = new Request("https://www.admira.live/api/win95/audio?u=" + encodeURIComponent(okUrl), {
    headers: { Cookie: cookie, Range: "bytes=0-7" },
  });
  const r = await api.onRequestGet({ request: req, env: e, fetch: fakeFetch });
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("content-type"), "audio/mpeg");
  assert.equal(r.headers.get("content-range"), "bytes 0-7/80");
  assert.equal(r.headers.get("accept-ranges"), "bytes");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, okUrl);
  assert.equal(calls[0].range, "bytes=0-7");
  assert.equal(await r.text(), "ID3FAKE");
  assert.equal(r.headers.get("set-cookie"), null);
});

test("el HTML cablea imán, escalado del interior y EQ Web Audio con CORS/proxy", () => {
  assert.match(html, /function makeAmpDraggable\(/);
  assert.match(html, /function layoutSkin\(/);
  assert.match(html, /function snapAmpWindow\(/);
  assert.match(html, /function restackAmpDefault\(/);
  assert.match(html, /function restackAmpWindows\(/);
  assert.match(html, /function ampLayoutBox\(/);
  assert.match(html, /restackAmpDefault\(\);/);
  assert.match(html, /shouldUndockOnPointer\(/);
  assert.match(html, /skin-body/);
  assert.match(html, /pl-tools/);
  assert.match(html, /createBiquadFilter/);
  assert.match(html, /f\.type='peaking'/);
  assert.match(html, /createMediaElementSource/);
  assert.match(html, /crossOrigin\s*=\s*['"]anonymous['"]/);
  assert.match(html, /\/api\/win95\/audio/);
  assert.match(html, /tryResume\(\)/);
  assert.match(html, /getByteFrequencyData/);
  assert.match(html, /eqPresetMenu|EQ_PRESETS|#eqPre/);
  assert.match(html, /drawEqGraph\(/);
  assert.match(html, /id="ampAdd"/);
  assert.match(html, /id="ampRemove"/);
  assert.match(html, /id="ampSel"/);
  assert.match(html, /function ampRemoveSelected\(/);
  assert.match(html, /function ampAddLocalFiles\(/);
  assert.match(html, /function openAmpSel\(/);
  assert.match(html, /\/api\/win95\/napster\?q=/);
  assert.match(html, /createObjectURL/);
  assert.match(html, /shouldProxyAudio/);
  assert.match(html, /function eqLiveWaveNow\(/);
  assert.match(html, /getByteTimeDomainData\(A\.wave\)/);
  assert.match(html, /var VZ_MODE_BARS=0/);
  assert.match(html, /var VZ=\{mode:VZ_MODE_BARS/);
  assert.match(html, /function ampIsPlaying\(/);
  assert.match(html, /function ampVisorState\(/);
  assert.match(html, /function playlistCounterText\(/);
  assert.match(html, /if\(!MARQ\.img\) return;/);
  assert.match(html, /try\{ if\(PL\.open\)\{/);
  assert.match(html, /catch\(e\)\{\} requestAnimationFrame\(frame\)/);
  assert.match(html, /ampIsPlaying\(\)&&audioRunning\(\)&&A\.analyser/);
  assert.match(html, /\.prow \.n\{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis\}/);
  assert.match(html, /#plw>#plist\{[^}]*right:16px/);
  assert.match(html, /Importar a #winamp/);
  assert.doesNotMatch(html, /if\(!box\.children\.length\)/);
});


test("QUITAR elimina la pista seleccionada, avanza si sonaba y no la deja en el merge", () => {
  const a = { stockId: "a", title: "Uno", src: "https://stock.admira.store/a.mp3" };
  const b = { stockId: "b", title: "Dos", src: "https://stock.admira.store/b.mp3" };
  const c = { localId: "l1", title: "Local", src: "blob:https://www.admira.live/x" };
  const r = removeSelected([a, b, c], 1, 1, "play");
  assert.equal(r.removed.stockId, "b");
  assert.deepEqual(r.tracks.map((t) => t.stockId || t.localId), ["a", "l1"]);
  assert.equal(r.playIndex, 1);
  assert.equal(r.cur, 1);
  const empty = removeSelected([a], 0, 0, "play");
  assert.equal(empty.state, "stop");
  assert.equal(empty.tracks.length, 0);
  assert.equal(empty.playIndex, null);
  const merged = mergePlaylist({
    stock: [a, b],
    extras: [c],
    hiddenKeys: [trackKey(b)],
  });
  assert.deepEqual(merged.map(trackKey), ["stock:a", "local:l1"]);
  assert.equal(merged.some((t) => t.stockId === "b"), false);
});

test("AÑADIR local limpia el nombre y no proxifica blob:", () => {
  const n = cleanLocalName("Clasicos De Los 80 - Mix.mp3");
  assert.equal(n.artist, "Clasicos De Los 80");
  assert.equal(n.title, "Mix");
  assert.equal(cleanLocalName("tema.wav").artist, "Local");
  assert.equal(cleanLocalName("tema.wav").title, "tema");
  assert.equal(shouldProxyAudio("blob:https://www.admira.live/abc"), false);
  assert.equal(shouldProxyAudio("https://stock.admira.store/stock/x/asset.mp3"), true);
  assert.equal(useFakeSpectrum({ src: "blob:https://x/y" }), false);
  assert.equal(useFakeSpectrum({ bars: 16 }), true);
});

test("SEL importa a la lista de sesión y declara con honestidad que no hay API de escritura en Stock", () => {
  const extra = { stockId: "z", title: "Nueva", src: "https://stock.admira.store/z.mp3", tag: "winamp" };
  const list = mergePlaylist({ stock: [{ stockId: "a", src: "https://stock.admira.store/a.mp3" }], extras: [extra] });
  assert.equal(list.length, 2);
  assert.equal(list[1].stockId, "z");
  assert.match(importStatus(false), /no hay un API para escribir la etiqueta #winamp/i);
  assert.equal(isAudioResult({ tipo: "audio", url: "https://stock.admira.store/a.mp3" }), true);
  assert.equal(isAudioResult({ tipo: "video", url: "https://stock.admira.store/a.mp4" }), false);
});

test("el espectro del EQ sale de datos reales del analizador, no de un pulso inventado", () => {
  const freq = new Uint8Array(512);
  freq[Math.round((60 / 22050) * 512)] = 200;
  freq[Math.round((1000 / 22050) * 512)] = 40;
  const bars = eqLiveBars(freq, 44100, 10);
  assert.equal(bars.length, 10);
  assert.ok(bars[0] > 0.5, "graves vivos");
  assert.ok(bars[4] > 0.1, "1K reacciona");
  assert.ok(eqLiveBars([], 44100).every((v) => v === 0));
});


test("GET /api/win95/audio sigue redirects a hosts Admira y rechaza un 302 a un dominio ajeno", async () => {
  const e = env();
  const puerta = await emitirPuerta(FIRMA, "agente", "lucas");
  const cookie = COOKIE_PUERTA + "=" + puerta.valor;
  const finalUrl = "https://stock.admira.store/stock/x/asset.mp3";
  const mid = "https://api.admira.store/stock/asset/x";
  const calls = [];
  const fakeFetch = async (url, init) => {
    const u = String(url);
    calls.push(u);
    if (u === mid) {
      return new Response(null, { status: 302, headers: { Location: finalUrl } });
    }
    if (u === finalUrl) {
      return new Response("OKAUDIO", { status: 200, headers: { "content-type": "audio/mpeg", "accept-ranges": "bytes" } });
    }
    throw new Error("unexpected " + u);
  };
  const req = new Request("https://www.admira.live/api/win95/audio?u=" + encodeURIComponent(mid), { headers: { Cookie: cookie } });
  const r = await api.onRequestGet({ request: req, env: e, fetch: fakeFetch });
  assert.equal(r.status, 200);
  assert.equal(await r.text(), "OKAUDIO");
  assert.deepEqual(calls, [mid, finalUrl]);

  const evilFetch = async (url) => new Response(null, { status: 302, headers: { Location: "https://evil.com/steal.mp3" } });
  const bad = await api.onRequestGet({
    request: new Request("https://www.admira.live/api/win95/audio?u=" + encodeURIComponent(finalUrl), { headers: { Cookie: cookie } }),
    env: e,
    fetch: evilFetch,
  });
  assert.equal(bad.status, 502);
});

test("el visor del player WINAMP se activa cuando el audio está realmente sonando, aunque PL.state diga stop", () => {
  assert.equal(ampIsPlaying({ state: "stop", elPaused: false, elEnded: false, elSrc: "https://stock.admira.store/a.mp3" }), true);
  assert.equal(ampVisorState({ state: "stop", elPaused: false, elEnded: false, elSrc: "https://stock.admira.store/a.mp3" }), "play");
  assert.equal(playerSpectrumActive({ state: "stop", elPaused: false, elEnded: false, elSrc: "https://stock.admira.store/a.mp3" }), true);
  assert.equal(ampIsPlaying({ state: "play", elPaused: true, elEnded: false, elSrc: "" }), true);
  assert.equal(ampIsPlaying({ state: "stop", elPaused: true, elEnded: false, elSrc: "https://x/a.mp3" }), false);
  assert.equal(ampIsPlaying({ state: "pause", elPaused: true, elEnded: false, elSrc: "https://x/a.mp3" }), false);
  assert.equal(ampVisorState({ state: "pause", elPaused: true, elEnded: false, elSrc: "https://x/a.mp3" }), "pause");
  assert.equal(ampIsPlaying({ state: "stop", seqPlaying: true }), true);
  assert.equal(playerSpectrumActive({ state: "stop" }), false);
  assert.equal(marqueeCanDraw(null), false);
  assert.equal(marqueeCanDraw(undefined), false);
  assert.equal(marqueeCanDraw({ width: 0, height: 0 }), false);
  assert.equal(marqueeCanDraw({ width: 40, height: 7 }), true);
});

test("el contador de la lista nunca pinta 1/0 y usa el total real de pistas", () => {
  assert.equal(playlistCounterText(0, 0, 0, 0), "0/0 0:00/--:--");
  assert.equal(playlistCounterText(0, 3, 0, 0), "1/3 0:00/--:--");
  assert.equal(playlistCounterText(1, 3, 75, 360), "2/3 1:15/6:00");
  assert.equal(playlistCounterText(9, 3, 12, 40), "3/3 0:12/0:40");
  assert.equal(playlistCount(0, 0), 0);
  assert.equal(playlistCount(0, 3), 3);
  assert.equal(playlistCount(3, 0), 3);
  const L = layoutPlaylist(275, 150);
  assert.equal(L.list.l + L.list.w, L.scrollbar.l);
  assert.equal(L.list.r, 16);
  assert.ok(L.list.l + L.list.w + L.list.r === 275);
});

test("el visor WINAMP arranca en barras de espectro y el EQ pinta la onda en tiempo real", () => {
  assert.equal(playerVisorDefaultMode(), 0);
  assert.match(html, /var VZ_MODE_BARS=0,VZ_MODE_WAVE=1/);
  assert.match(html, /var VZ=\{mode:VZ_MODE_BARS/);
  assert.match(html, /VZ\.mode=VZ\.mode===VZ_MODE_BARS\?VZ_MODE_WAVE:VZ_MODE_BARS/);
  assert.match(html, /function eqLiveWaveNow\(/);
  assert.match(html, /function drawEqGraph\(\)\{[\s\S]*?eqLiveWaveNow\(W\)/);
  assert.match(html, /function eqLiveWaveNow\([\s\S]*?getByteTimeDomainData\(A\.wave\)/);
  assert.doesNotMatch(html, /function drawEqGraph\(\)\{[\s\S]*?eqLiveBarsNow/);
  assert.doesNotMatch(html, /function drawEqGraph\(\)\{[\s\S]*?VCOL\[/);
  const silent = new Uint8Array(64).fill(128);
  assert.ok(eqWaveSamples(silent, 10).every((v) => v === 0));
  assert.deepEqual(eqWaveSamples(null, 4), [0, 0, 0, 0]);
  const wave = new Uint8Array(64);
  for (let i = 0; i < 64; i++) wave[i] = i < 32 ? 255 : 1;
  const samples = eqWaveSamples(wave, 10);
  assert.equal(samples.length, 10);
  assert.ok(samples[0] > 0.5, "ataque positivo de la onda");
  assert.ok(samples[9] < -0.5, "valle negativo de la onda");
});

test("ampLayoutBox no usa (0,0) cuando la ventana está oculta: conserva left/top del estilo", () => {
  const hidden = ampLayoutBox("eqw", {
    hidden: true,
    offsetL: 0, offsetT: 0, offsetW: 0, offsetH: 0,
    styleL: 400, styleT: 132, styleW: 275, styleH: 116,
  });
  assert.equal(hidden.l, 400);
  assert.equal(hidden.t, 132);
  assert.equal(hidden.w, 275);
  assert.equal(hidden.h, 116);
  const vis = ampLayoutBox("eqw", {
    hidden: false,
    offsetL: 300, offsetT: 140, offsetW: 275, offsetH: 116,
    styleL: 0, styleT: 0,
  });
  assert.equal(vis.l, 300);
  assert.equal(vis.t, 140);
});

test("mover WINAMP y desactivar/reactivar EQ y PL los deja alineados bajo el player, no en la posición inicial", () => {
  const start = initialAmpLayout(182, 16);
  const moved = moveGroup(start.positions, "amp", 400, 40, start.docks, "cluster");
  assert.equal(moved.amp.l, 400);
  assert.equal(moved.eqw.l, 400);
  assert.equal(moved.plw.l, 400);

  const hidEq = restackAmpWindows(moved, { amp: true, eqw: false, plw: true });
  assert.equal(hidEq.positions.plw.l, 400);
  assert.equal(hidEq.positions.plw.t, hidEq.positions.amp.b);
  assert.equal(hidEq.docks.plw.parentId, "amp");
  assert.equal(hidEq.positions.eqw.l, 400);
  assert.equal(hidEq.positions.eqw.t, hidEq.positions.amp.b);
  assert.notEqual(hidEq.positions.eqw.l, 182);
  assert.notEqual(hidEq.positions.plw.t, 248);

  const shown = restackAmpWindows(hidEq.positions, { amp: true, eqw: true, plw: true });
  assert.equal(shown.positions.eqw.l, 400);
  assert.equal(shown.positions.eqw.t, shown.positions.amp.b);
  assert.equal(shown.positions.plw.l, 400);
  assert.equal(shown.positions.plw.t, shown.positions.eqw.b);
  assert.equal(shown.docks.eqw.parentId, "amp");
  assert.equal(shown.docks.plw.parentId, "eqw");
});

test("al ocultar EQ, el reflow no ancla la playlist a una caja (0,0)", () => {
  const start = initialAmpLayout(182, 16);
  const moved = moveGroup(start.positions, "amp", 360, 20, start.docks, "cluster");
  const hiddenEqBox = { ...moved.eqw, l: 0, t: 0, w: 0, h: 0, r: 0, b: 0 };
  const broken = { ...moved, eqw: hiddenEqBox };
  const fixed = reflowVisibleDocks(broken, start.docks, { amp: true, eqw: false, plw: true });
  assert.equal(visibleDockParent(start.docks, "plw", { amp: true, eqw: false, plw: true }), "amp");
  assert.equal(fixed.plw.l, moved.amp.l);
  assert.equal(fixed.plw.t, moved.amp.b);
  assert.notEqual(fixed.plw.l, 0);
  assert.notEqual(fixed.plw.t, 0);
});

test("desacoplar al arrastrar no parte de (0,0): un clic no desenchufa y el arrastre usa la posición actual", () => {
  assert.equal(shouldUndockOnPointer(0, 0), false);
  assert.equal(shouldUndockOnPointer(3, 0), false);
  assert.equal(shouldUndockOnPointer(4, 0), true);
  assert.equal(shouldUndockOnPointer(0, -5), true);
  const start = initialAmpLayout(182, 16);
  const moved = moveGroup(start.positions, "amp", 410, 50, start.docks, "cluster");
  const eqStart = ampLayoutBox("eqw", {
    hidden: false,
    offsetL: moved.eqw.l, offsetT: moved.eqw.t, offsetW: moved.eqw.w, offsetH: moved.eqw.h,
  });
  assert.equal(eqStart.l, 410);
  assert.equal(eqStart.t, moved.amp.b);
  const dragged = moveGroup(moved, "eqw", eqStart.l + 12, eqStart.t + 8, undock(start.docks, "eqw"), "subtree");
  assert.equal(dragged.eqw.l, 422);
  assert.notEqual(dragged.eqw.l, 182);
  assert.notEqual(dragged.eqw.l, 0);
});

test("mover WINAMP con EQ oculto y reabrir EQ lo coloca bajo el player, empujando PL debajo", () => {
  const start = initialAmpLayout(182, 16);
  const afterHide = restackAmpWindows(start.positions, { amp: true, eqw: false, plw: true });
  const moved = moveGroup(afterHide.positions, "amp", 350, 30, afterHide.docks, "cluster");
  // EQ oculto viaja con el cluster si sigue imantado (posición de estilo, no 0,0)
  assert.equal(moved.eqw.l, 350);
  const reopened = restackAmpWindows(moved, { amp: true, eqw: true, plw: true });
  assert.equal(reopened.positions.eqw.l, 350);
  assert.equal(reopened.positions.eqw.t, reopened.positions.amp.b);
  assert.equal(reopened.positions.plw.l, 350);
  assert.equal(reopened.positions.plw.t, reopened.positions.eqw.b);
  assert.ok(reopened.positions.plw.t >= reopened.positions.eqw.b);
});


test("atajos clásicos de Winamp: Z X C V B, flechas, S y R", async () => {
  const { ampKeyAction } = await import("./win95-admiramp-lib.mjs");
  assert.equal(ampKeyAction("z"), "prev");
  assert.equal(ampKeyAction("X"), "play");
  assert.equal(ampKeyAction("c"), "pause");
  assert.equal(ampKeyAction("v"), "stop");
  assert.equal(ampKeyAction("b"), "next");
  assert.equal(ampKeyAction("ArrowLeft"), "back");
  assert.equal(ampKeyAction("ArrowRight"), "fwd");
  assert.equal(ampKeyAction("ArrowUp"), "volup");
  assert.equal(ampKeyAction("ArrowDown"), "voldown");
  assert.equal(ampKeyAction("s"), "shuffle");
  assert.equal(ampKeyAction("r"), "repeat");
  assert.equal(ampKeyAction("Delete"), null);
  assert.equal(ampKeyAction("c", { metaKey: true }), null);
  assert.equal(ampKeyAction("x", { ctrlKey: true }), null);
  const html = win95Fuente();
  assert.match(html, /function ampKeyAction\(/);
  assert.match(html, /AMP_KEYS=\{z:'prev',x:'play',c:'pause',v:'stop',b:'next'/);
});

test("visor LCD: clic en el tiempo alterna transcurrido / restante (#7886)", async () => {
  const { lcdTimeText, lcdHitsTime } = await import("./win95-admiramp-lib.mjs");
  assert.deepEqual(lcdTimeText(65, 240, false), { neg: false, text: "01:05" });
  assert.deepEqual(lcdTimeText(65, 240, true), { neg: true, text: "02:55" });
  assert.deepEqual(lcdTimeText(250, 240, true), { neg: true, text: "00:00" });
  assert.deepEqual(lcdTimeText(65, 0, true), { neg: false, text: "01:05" });
  assert.equal(lcdHitsTime(8), true);
  assert.equal(lcdHitsTime(30), false);
  const html = win95Fuente();
  assert.match(html, /function lcdTimeText\(/);
  assert.match(html, /admiramp\.timeRemaining/);
});

test("⏏ del player abre archivos y reproduce el primero (#7892)", () => {
  const html = win95Fuente();
  assert.doesNotMatch(html, /llegan pronto/);
  assert.match(html, /qs\('#bEject'\)\.addEventListener\('click',function\(\)\{ AMP_EJECT_PLAY=true;[^\n]*qs\('#ampFile'\)\.click\(\)/);
  assert.match(html, /if\(playNow&&typeof first==='number'&&first<CONFIG\.tracks\.length\) play\(first\)/);
});

test("rueda del ratón sobre el player ajusta el volumen ±5 % (#7900)", async () => {
  const { wheelVolume } = await import("./win95-admiramp-lib.mjs");
  assert.equal(wheelVolume(0.8, -100), 0.85);
  assert.equal(wheelVolume(0.8, 100), 0.75);
  assert.equal(wheelVolume(0.98, -3), 1);
  assert.equal(wheelVolume(0.02, 3), 0);
  assert.equal(wheelVolume(0.5, 0), 0.5);
  const html = win95Fuente();
  assert.match(html, /function wheelVolume\(/);
  assert.match(html, /qs\('#amp'\)\.addEventListener\('wheel'/);
});

test("J: saltar a canción filtra la lista por palabras, sin tildes (#7913)", async () => {
  const { ampJumpMatches, ampKeyAction } = await import("./win95-admiramp-lib.mjs");
  const tr = [
    { artist: "Dire Straits", title: "Money For Nothing" },
    { artist: "Lenny Kravitz", title: "Mr. Cab Driver" },
    { artist: "Admira Studio", title: "Canción Ñoña" },
  ];
  assert.deepEqual(ampJumpMatches(tr, ""), [0, 1, 2]);
  assert.deepEqual(ampJumpMatches(tr, "kravitz"), [1]);
  assert.deepEqual(ampJumpMatches(tr, "cancion admira"), [2]);
  assert.deepEqual(ampJumpMatches(tr, "money lenny"), []);
  assert.deepEqual(ampJumpMatches(tr, "3."), [2]);
  assert.equal(ampKeyAction("j"), "jump");
  const html = win95Fuente();
  assert.match(html, /function ampJumpDialog\(/);
});

test("teclas multimedia: metadatos de la Media Session solo con Winamp sonando o en pausa (#7918)", async () => {
  const { ampMediaMeta } = await import("./win95-admiramp-lib.mjs");
  const t = { artist: "Lenny Kravitz", title: "Mr. Cab Driver" };
  assert.deepEqual(ampMediaMeta("play", 1, t), { title: "Mr. Cab Driver", artist: "Lenny Kravitz", album: "Winamp · admira.live", state: "playing" });
  assert.equal(ampMediaMeta("pause", 1, t).state, "paused");
  assert.equal(ampMediaMeta("stop", 1, t), null);
  assert.equal(ampMediaMeta("play", 4, { artist: "", title: "" }).title, "Pista 5");
  const html = win95Fuente();
  assert.match(html, /function ampMediaSessionSync\(/);
  assert.match(html, /ampMediaSessionSync\(\); \} \}catch\(e\)\{\}/);
});

test("lista desplazable: seguir la fila actual y pulgar de la barra (#7923)", async () => {
  const { plScrollToRow, plThumbTop } = await import("./win95-admiramp-lib.mjs");
  assert.equal(plScrollToRow(0, 96, 3), 0);        // visible: no se mueve
  assert.equal(plScrollToRow(0, 96, 10), 36);      // fila 11 abajo: lo justo
  assert.equal(plScrollToRow(60, 96, 2), 24);      // fila 3 arriba
  assert.equal(plThumbTop(0, 200, 100, 100), 1);
  assert.equal(plThumbTop(100, 200, 100, 100), 81);
  assert.equal(plThumbTop(50, 200, 100, 100), 41);
  assert.equal(plThumbTop(0, 80, 100, 100), 1);   // cabe todo
  const html = win95Fuente();
  assert.match(html, /qs\('#plist'\)\.addEventListener\('wheel'/);
  assert.match(html, /var keepTop=box\.scrollTop;/);
});

test("la lista no se desborda sobre los botones: alto forzado frente al height:auto!important del CSS (#7923)", () => {
  const html = win95Fuente();
  assert.match(html, /list\.style\.setProperty\('height',listH\+'px','important'\)/);
});

test("teclado en la lista: ↑/↓, RePág/AvPág, Inicio/Fin y Enter (#7928)", async () => {
  const { plKeyNav } = await import("./win95-admiramp-lib.mjs");
  assert.deepEqual(plKeyNav("ArrowDown", 0, 14), { sel: 1, play: false });
  assert.deepEqual(plKeyNav("ArrowUp", 0, 14), { sel: 0, play: false });
  assert.deepEqual(plKeyNav("ArrowDown", 13, 14), { sel: 13, play: false });
  assert.deepEqual(plKeyNav("PageDown", 2, 14, 8), { sel: 10, play: false });
  assert.deepEqual(plKeyNav("PageUp", 3, 14, 8), { sel: 0, play: false });
  assert.deepEqual(plKeyNav("End", 0, 14), { sel: 13, play: false });
  assert.deepEqual(plKeyNav("Home", 9, 14), { sel: 0, play: false });
  assert.deepEqual(plKeyNav("Enter", 5, 14), { sel: 5, play: true });
  assert.equal(plKeyNav("x", 5, 14), null);
  assert.equal(plKeyNav("ArrowDown", 0, 0), null);
  const html = win95Fuente();
  assert.match(html, /AMP_FOCUS==='plw'/);
});

test("tooltip de fila con el nombre completo y la duración (#7932)", async () => {
  const { plRowTitle } = await import("./win95-admiramp-lib.mjs");
  const t = { artist: "Admira Studio", title: "Clasicos De Los 80 y 90 En Inglés - Las Mejores Canciones" };
  assert.equal(plRowTitle(7, t, "61:12"), "8. Admira Studio - Clasicos De Los 80 y 90 En Inglés - Las Mejores Canciones (61:12)");
  assert.equal(plRowTitle(0, { artist: "Dire Straits", title: "Money" }, "--:--"), "1. Dire Straits - Money");
  const html = win95Fuente();
  assert.match(html, /r\.title=plRowTitle\(i,t,trackTime\(i\)\);/);
});

test("pista rota: reintenta, luego la salta; para al final o si no queda ninguna (#7937)", async () => {
  const { ampErrorPlan } = await import("./win95-admiramp-lib.mjs");
  assert.equal(ampErrorPlan({ errN: 1 }), "retry");
  assert.equal(ampErrorPlan({ errN: 3, playable: 5 }), "skip");
  assert.equal(ampErrorPlan({ errN: 3, playable: 0 }), "stop");
  assert.equal(ampErrorPlan({ errN: 3, playable: 4, isLast: true }), "stop");
  assert.equal(ampErrorPlan({ errN: 3, playable: 4, isLast: true, repeat: true }), "skip");
  const html = win95Fuente();
  assert.match(html, /function ampTrackFailed\(/);
  assert.match(html, /\.prow\.bad/);
});

test("arrastrar a WinAmp: solo audio; la ventana principal reproduce, la lista añade (#7946)", async () => {
  const { ampDropAccepts, ampDropPlan } = await import("./win95-admiramp-lib.mjs");
  assert.equal(ampDropAccepts({ name: "tema.mp3", type: "" }), true);
  assert.equal(ampDropAccepts({ name: "x", type: "audio/flac" }), true);
  assert.equal(ampDropAccepts({ name: "foto.jpg", type: "image/jpeg" }), false);
  assert.equal(ampDropAccepts({ name: "notas.txt", type: "text/plain" }), false);
  const files = [{ name: "a.mp3", type: "audio/mpeg" }, { name: "b.png", type: "image/png" }, { name: "c.ogg", type: "" }];
  assert.deepEqual(ampDropPlan(files, "amp").files.map((f) => f.name), ["a.mp3", "c.ogg"]);
  assert.equal(ampDropPlan(files, "amp").play, true);
  assert.equal(ampDropPlan(files, "amp").skipped, 1);
  assert.equal(ampDropPlan(files, "plw").play, false);
  assert.equal(ampDropPlan([{ name: "b.png", type: "image/png" }], "amp").play, false);
  const html = win95Fuente();
  assert.match(html, /function ampWireFileDrop\(/);
  assert.match(html, /\.amp-file-drop/);
});

test("parar al acabar la canción: Ctrl+V lo activa y el final de pista para (#7960)", async () => {
  const { ampStopAfterKey, ampEndAction, ampKeyAction } = await import("./win95-admiramp-lib.mjs");
  assert.equal(ampStopAfterKey("v", { ctrlKey: true }), true);
  assert.equal(ampStopAfterKey("V", { ctrlKey: true }), true);
  assert.equal(ampStopAfterKey("v", {}), false);
  assert.equal(ampStopAfterKey("v", { ctrlKey: true, metaKey: true }), false);
  assert.equal(ampKeyAction("v", {}), "stop");
  assert.equal(ampEndAction({ stopAfter: true }), "stop");
  assert.equal(ampEndAction({}), "next");
  const html = win95Fuente();
  assert.match(html, /function stop\(\)\{ AMP_STOP_AFTER=false;/);
  assert.match(html, /ampEndAction\(\{stopAfter:AMP_STOP_AFTER,repeatOne:PL\.repeat\&\&PL\.repeatOne\}\); if\(endA==='stop'\)/);
});

test("#7846 ecualizador: presets Rock, Pop y Clásica, iguales en la página y en la lib, y ganancias suavizadas", () => {
  const page = win95Fuente();
  for (const n of ["rock", "pop", "clásica"]) {
    const p = presetByName(n);
    assert.ok(p, n);
    assert.equal(p[1].length, 10);
    assert.ok(p[1].every((db) => db >= -12 && db <= 12), n);
  }
  // Clásica recorta agudos y deja graves/medios planos (preset clásico de Winamp)
  const cl = presetByName("CLÁSICA")[1];
  assert.deepEqual(cl.slice(0, 6), [0, 0, 0, 0, 0, 0]);
  assert.ok(cl.slice(6).every((db) => db < 0));
  const m = page.match(/var PRESETS=(\[\[.*?\]\]\]);/);
  assert.ok(m, "PRESETS en index.html");
  const pagePresets = JSON.parse(m[1].replace(/'/g, '"'));
  assert.deepEqual(pagePresets, EQ_PRESETS);
  assert.match(page, /function eqSetGain\(param,v\)/);
  assert.match(page, /setTargetAtTime\(v,t,0\.015\)/);
  assert.match(page, /eqSetGain\(A\.bands\[i\]\.gain/);
});

test("#7846 PRESETS abre el menú sin saltar de preset y el menú cabe entero", () => {
  const page = win95Fuente();
  const h = page.match(/qs\('#eqPre'\)\.addEventListener\('click',function\(e\)\{[^\n]*\n?[^\n]*/);
  assert.ok(h);
  assert.doesNotMatch(h[0], /nextPreset\(\)/);
  assert.match(page, /\.eq-presets\.on\{display:grid;grid-template-columns:repeat\(3,auto\)\}/);
  assert.match(page, /nextPreset\(\); await ghostClick\(qs\('#eqPre'\),tk\)/);

});

test("barra de tareas: el botón de Winamp muestra la canción que suena (#7905)", async () => {
  const { ampTaskLabel } = await import("./win95-admiramp-lib.mjs");
  const t = { artist: "Dire Straits", title: "Money For Nothing" };
  assert.equal(ampTaskLabel("play", 0, t), "1. Dire Straits - Money For Nothing - Winamp");
  assert.equal(ampTaskLabel("pause", 2, t), "3. Dire Straits - Money For Nothing - Winamp [Pausa]");
  assert.equal(ampTaskLabel("stop", 0, t), "Winamp");
  assert.equal(ampTaskLabel("play", 0, null), "Winamp");
  const html = win95Fuente();
  assert.match(html, /function ampTaskLabel\(/);
  assert.match(html, /ampUpdateSeek\(\); ampTaskSync\(\);/);

});

test("#8035 cola (Q): encola y desencola por clave, [n] marca el turno y se salta lo que ya no está", async () => {
  const { ampQueueToggle, ampQueueMark, ampQueueNext, ampKeyAction } = await import("./win95-admiramp-lib.mjs");
  let q = ampQueueToggle([], "stock:a"); q = ampQueueToggle(q, "stock:b"); q = ampQueueToggle(q, "stock:c");
  assert.deepEqual(q, ["stock:a", "stock:b", "stock:c"]);
  assert.equal(ampQueueMark(q, "stock:b"), 2); assert.equal(ampQueueMark(q, "stock:z"), 0);
  q = ampQueueToggle(q, "stock:b"); assert.deepEqual(q, ["stock:a", "stock:c"]);
  assert.deepEqual(ampQueueNext(q, ["stock:x", "stock:c"]), { index: 1, queue: [] });
  assert.deepEqual(ampQueueNext(["stock:a"], ["stock:x"]), { index: -1, queue: [] });
  assert.equal(ampKeyAction("q"), "queue"); assert.equal(ampKeyAction("q", { ctrlKey: true }), null);
  assert.match(html, /&&!PL\.shuffle&&!AMP_QUEUE\.length\)\{ stop\(\); return; \} step\(1\);/);
  assert.match(html, /if\(qn&&qn\.index>=0\) i=qn\.index;/);
  assert.match(html, /r\.lastChild\.textContent=\(qm\?'\['\+qm\+'\] ':''\)\+trackTime\(i\);/);
});
test("#8030 Quitar canción se deshace: pila de 20, vuelve a su sitio y la que suena sigue siendo la misma", async () => {
  const { ampUndoPush, ampUndoPlace } = await import("./win95-admiramp-lib.mjs");
  let st = [];
  for (let i = 0; i < 22; i++) {
    const r = ampUndoPush(st, { index: i }, 20); st = r.stack;
    if (i === 21) assert.deepEqual(r.dropped, [{ index: 1 }]);
  }
  assert.equal(st.length, 20); assert.equal(st[0].index, 2);
  assert.deepEqual(ampUndoPlace(5, 2, 4), { at: 2, cur: 5 });
  assert.deepEqual(ampUndoPlace(5, 7, 1), { at: 5, cur: 1 });
  assert.deepEqual(ampUndoPlace(0, 3, 0), { at: 0, cur: 0 });
  assert.match(html, /\['undo','DESHACER QUITAR \(CTRL\+Z\)'\],\['restore','RESTAURAR QUITADAS \('\+AMP_HIDDEN\.size\+'\)'\]/);
  assert.match(html, /AMP_HIDDEN\.clear\(\); saveAmpListState\(\); void refreshWinamp\(\);/);
  assert.doesNotMatch(html, /if\(removed&&removed\.objectUrl\)\{ try\{ URL\.revokeObjectURL/);
});
test("#8025 REP cicla NO → TODAS → UNA y con UNA la canción vuelve a sonar", async () => {
  const { ampRepeatNext, ampRepeatInfo, ampEndAction } = await import("./win95-admiramp-lib.mjs");
  let s = { repeat: false, one: false };
  s = ampRepeatNext(s.repeat, s.one); assert.deepEqual(s, { repeat: true, one: false });
  s = ampRepeatNext(s.repeat, s.one); assert.deepEqual(s, { repeat: true, one: true });
  s = ampRepeatNext(s.repeat, s.one); assert.deepEqual(s, { repeat: false, one: false });
  assert.deepEqual(ampRepeatInfo(true, true), { label: "REP 1", marq: "REPETIR: UNA" });
  assert.equal(ampRepeatInfo(true, false).marq, "REPETIR: TODAS");
  assert.equal(ampRepeatInfo(false, true).marq, "REPETIR: NO");
  assert.equal(ampEndAction({ repeatOne: true }), "again");
  assert.equal(ampEndAction({ repeatOne: true, stopAfter: true }), "stop");
  assert.match(html, /if\(endA==='again'\)\{ play\(PL\.cur\); return; \}/);
  assert.match(html, /repeatOne:!!\(PL\.repeat&&PL\.repeatOne\)/);
});
test("#8016 abrir .m3u: enlaces permitidos con título y duración; locales por nombre; el resto se omite", async () => {
  const { ampParseM3u, ampIsM3u, ampDropAccepts } = await import("./win95-admiramp-lib.mjs");
  const permit = (u) => (/^https:\/\/stock\.admira\.store\//.test(u) ? u : "");
  const txt = "﻿#EXTM3U\r\n#EXTINF:61,Admira - Uno\r\nhttps://stock.admira.store/s/a.mp3\r\n#EXTINF:-1,Dos\r\nC:\\Musica\\Dos.wav\r\n#EXTINF:5,Mala\r\nhttps://evil.example/x.mp3\r\njavascript:alert(1)\r\nhttps://stock.admira.store/s/tres%20b.mp3\r\n";
  const r = ampParseM3u(txt, permit);
  assert.deepEqual(r.remote, [
    { artist: "Admira", title: "Uno", duration: 61, src: "https://stock.admira.store/s/a.mp3" },
    { artist: "Lista", title: "tres b", duration: 0, src: "https://stock.admira.store/s/tres%20b.mp3" },
  ]);
  assert.deepEqual(r.local, ["Dos.wav"]);
  assert.equal(r.skipped, 2);
  assert.equal(ampIsM3u({ name: "admiramp.M3U8" }), true);
  assert.equal(ampIsM3u({ name: "a.mp3" }), false);
  assert.equal(ampDropAccepts({ name: "lista.m3u", type: "" }), true);
  assert.match(html, /if\(ampIsM3u\(f\)\) lists\.push\(f\)/);
  assert.match(html, /ampParseM3u\(txt,audioUrlPermitida\)/);
});
test("#8012 Guardar lista .m3u: EXTINF, enlaces sin ?/# y locales por nombre", async () => {
  const { ampM3u, ampM3uLine } = await import("./win95-admiramp-lib.mjs");
  const txt = ampM3u([
    { artist: "Admira", title: "Uno", duration: 61.4, src: "https://cdn.example/a.mp3?firma=x#t=1" },
    { artist: "Local", title: "Dos", duration: 0, src: "blob:http://x/123", local: true, fileName: "Dos.wav" },
    { title: "Tres", src: "/media/tres.mp3" },
    { title: "Mala", src: "javascript:alert(1)" },
  ], "https://www.admira.live");
  assert.equal(txt, "#EXTM3U\r\n#EXTINF:61,Admira - Uno\r\nhttps://cdn.example/a.mp3\r\n#EXTINF:-1,Local - Dos\r\nDos.wav\r\n#EXTINF:-1,Tres\r\nhttps://www.admira.live/media/tres.mp3\r\n");
  assert.equal(ampM3uLine({ src: "//evil/x" }, "https://a"), "");
  assert.equal(ampM3u([]), "#EXTM3U\r\n");
  assert.match(html, /\['m3u','GUARDAR LISTA \.M3U \(CTRL\+S\)'\]/);
  assert.match(html, /else if\(o\[0\]==='m3u'\) ampSaveM3u\(\);/);
});
test("#8007 el visor lee KBPS/KHZ/canales reales de WAV y MP3 y no inventa 128/44", async () => {
  const { ampAudioFormat, ampFmtNeed, ampInfoKbps, ampInfoLayout } = await import("./win95-admiramp-lib.mjs");
  // WAV PCM 22050 Hz mono 16 bit
  const wav = new Uint8Array(44); const dv = new DataView(wav.buffer);
  [..."RIFF"].forEach((c, i) => (wav[i] = c.charCodeAt(0))); dv.setUint32(4, 36, true);
  [..."WAVEfmt "].forEach((c, i) => (wav[8 + i] = c.charCodeAt(0))); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 22050, true); dv.setUint32(28, 44100, true);
  assert.deepEqual(ampAudioFormat(wav), { kind: "wav", kbps: 353, hz: 22050, channels: 1, vbr: false });
  // MP3 MPEG1 L3 192 kbps 48 kHz joint stereo, dos tramas seguidas tras un ID3 de 20 bytes
  const len = Math.floor(144 * 192000 / 48000);
  const mp3 = new Uint8Array(30 + len * 2 + 4);
  mp3.set([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 20]);
  for (const o of [30, 30 + len]) mp3.set([0xff, 0xfb, 0xb4, 0x40], o);
  assert.deepEqual(ampAudioFormat(mp3), { kind: "mp3", kbps: 192, hz: 48000, channels: 2, vbr: false });
  assert.equal(ampFmtNeed(mp3), 30 + 4096);
  // VBR (Xing): media real con bytes y duración
  mp3.set([..."Xing"].map((c) => c.charCodeAt(0)), 30 + 4 + 32);
  const vbr = ampAudioFormat(mp3);
  assert.equal(vbr.vbr, true);
  assert.equal(ampInfoKbps(vbr, 4_000_000, 200), 160);
  assert.equal(ampAudioFormat(new Uint8Array(64)), null);
  assert.equal(ampInfoKbps(null, 1, 1), 0);
  assert.deepEqual(ampInfoLayout(0), { text: "", x: 20, labelX: 22 });
  assert.deepEqual(ampInfoLayout(128), { text: "128", x: 2, labelX: 22 });
  assert.deepEqual(ampInfoLayout(1411), { text: "1411", x: 0, labelX: 25 });
  assert.doesNotMatch(html, /drawText\(c,'128',2,1,1/);
  assert.match(html, /setAmpSrc\(t\.src\); ampFmtProbe\(t\.src\);/);
});
test("información de la pista: origen legible y enlace sin parámetros (#8002)", async () => {
  const { ampTrackOrigin, ampSafeLink } = await import("./win95-admiramp-lib.mjs");
  assert.match(ampTrackOrigin({ local: true, src: "blob:x" }), /Archivo de este ordenador/);
  assert.match(ampTrackOrigin({ from: "napster", src: "https://a/b.mp3" }), /Napster/);
  assert.match(ampTrackOrigin({ from: "emision", src: "https://a/b.mp3" }), /Emisión/);
  assert.match(ampTrackOrigin({ imported: true, src: "https://a" }), /añadida a mano/);
  assert.match(ampTrackOrigin({ src: "https://a" }), /Stock/);
  assert.equal(ampSafeLink("https://cdn.example/a/b.mp3?X-Amz-Signature=abc&token=1"), "https://cdn.example/a/b.mp3");
  assert.equal(ampSafeLink("https://cdn.example/a.mp3#t=10"), "https://cdn.example/a.mp3");
  assert.equal(ampSafeLink("blob:https://admira.live/123"), "");
  assert.equal(ampSafeLink(""), "");
  const html = win95Fuente();
  assert.match(html, /function ampInfoDialog\(/);
  assert.match(html, /e\.code==='Digit3'/);
  assert.match(html, /from:'napster'\}/);
  assert.match(html, /from:'emision'\}/);
});
test("reordenar la lista: mover una pista conserva la actual y la seleccionada (#7986)", async () => {
  const { ampMoveRemap, ampMoveList, ampRowAt } = await import("./win95-admiramp-lib.mjs");
  assert.deepEqual(ampMoveList(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(ampMoveList(["a", "b", "c", "d"], 3, 1), ["a", "d", "b", "c"]);
  assert.deepEqual(ampMoveList(["a", "b"], 1, 9), ["a", "b"]);
  // la pista que suena (índice 1, «b») sigue siendo «b» tras mover «a» al 2
  const L = ["a", "b", "c", "d"];
  for (const [from, to] of [[0, 2], [3, 1], [1, 3], [2, 0]]) {
    const moved = ampMoveList(L, from, to);
    for (let i = 0; i < L.length; i++) assert.equal(moved[ampMoveRemap(i, from, to)], L[i]);
  }
  assert.equal(ampRowAt(25, 0, 12, 10), 2);
  assert.equal(ampRowAt(5, 120, 12, 10), 9);
  assert.equal(ampRowAt(-3, 0, 12, 10), 0);
  const html = win95Fuente();
  assert.match(html, /function ampMoveTrack\(from,to\)/);
  assert.match(html, /e\.altKey&&!e\.ctrlKey&&!e\.metaKey&&\(e\.key==='ArrowUp'\|\|e\.key==='ArrowDown'\)/);
});
