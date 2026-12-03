// Carlos t496u (3-dic-2026): «no muestra los vídeos con su tag sino la música».
// Causa: #AdmiraMediaPlayer trae mp3 (también con #winamp) y el <video> del Media Player los reproducía sin imagen.
// Regla: el Admira Media Player es de vídeo e imagen; el audio es de AdmirAmp (#winamp).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { esAudio, soloVideoImagen, playlistUnica } from "./win95-emision-lib.mjs";
import * as api from "./functions/api/win95/emision.js";
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from "./functions/_puerta.js";

const P = (id, tipo) => ({ id, titulo: id, tipo, medio: tipo, url: "https://api.admira.store/stock/asset/" + id });

test("soloVideoImagen: quita el audio de cada etiqueta, cuenta lo omitido y no muta", () => {
  const tags = [
    { tag: "AdmiraMediaPlayer", total: 4, piezas: [P("rage", "audio"), P("dire", "audio"), P("working", "audio"), P("telos", "video")] },
    { tag: "win95", total: 2, piezas: [P("free", "video"), P("img", "imagen")] },
  ];
  const r = soloVideoImagen(tags);
  assert.equal(r.omitidas, 3);
  assert.deepEqual(r.tags[0].piezas.map((p) => p.id), ["telos"]);
  assert.equal(r.tags[0].total, 1);
  assert.deepEqual(r.tags[1].piezas.map((p) => p.id), ["free", "img"]);
  assert.equal(tags[0].piezas.length, 4, "no muta la entrada");
  assert.equal(esAudio({ medio: "AUDIO" }), true);
  assert.equal(esAudio(P("v", "video")), false);
  assert.deepEqual(soloVideoImagen(null), { tags: [], omitidas: 0 });
});

test("GET /api/win95/emision (media): #AdmiraMediaPlayer con mp3 solo deja sus vídeos; lista=winamp conserva el audio", async () => {
  const FIRMA = "z".repeat(48);
  const e = { CHAT_KV: { async get() { return null; }, async put() {} }, PUERTA_FIRMA: FIRMA };
  const puerta = await emitirPuerta(FIRMA, "agente", "neo");
  const fakeFetch = async (url) => {
    const tag = new URL(url).searchParams.get("tag");
    const piezas = tag === "AdmiraMediaPlayer" ? [P("rage", "audio"), P("dire", "audio"), P("telos", "video")]
      : tag === "winamp" ? [P("rage", "audio"), P("loca", "video")] : tag === "win95" ? [P("free", "video")] : [];
    return new Response(JSON.stringify({ ok: true, piezas }), { status: 200 });
  };
  const req = (q) => new Request("https://www.admira.live/api/win95/emision" + q, { headers: { Cookie: COOKIE_PUERTA + "=" + puerta.valor } });
  const d = await (await api.onRequestGet({ request: req(""), env: e, fetch: fakeFetch })).json();
  assert.deepEqual(d.playlist.map((p) => p.id), ["free", "telos", "loca"]);
  assert.equal(d.audioOmitido, 2);
  assert.ok(d.tags.every((t) => t.piezas.every((p) => p.tipo !== "audio")));
  assert.deepEqual(d.tags.find((t) => t.tag === "AdmiraMediaPlayer").piezas.map((p) => p.id), ["telos", "loca"]);
  const w = await (await api.onRequestGet({ request: req("?lista=winamp"), env: e, fetch: fakeFetch })).json();
  assert.deepEqual(w.playlist.map((p) => p.id), ["rage", "loca"], "AdmirAmp sigue recibiendo su audio");
  assert.equal(playlistUnica(w.tags).length, 2);
});

test("mediaplayer.js mpLoadTags: aunque llegue una respuesta antigua con audio, el player no lo guarda", async () => {
  const src = fs.readFileSync(new URL("./windows95/apps/mediaplayer.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const pick = (re) => { const m = src.match(re); assert.ok(m, String(re)); return m[0]; };
  const code = pick(/var MP_TAG_ALIAS=\{[^\n]*\n/) + pick(/function mpIsMediaTag\(tag\)\{[\s\S]*?\n\}\n/) + pick(/function mpLoadTags\(cb\)\{[\s\S]*?\n\}\n/) + pick(/function mpCacheFresh\(\)\{[^\n]*\n/);
  const resp = { ok: true, tags: [{ tag: "AdmiraMediaPlayer", total: 2, piezas: [P("rage", "audio"), P("telos", "video")] }],
    playlist: [{ ...P("rage", "audio"), tag: "AdmiraMediaPlayer" }, { ...P("telos", "video"), tag: "AdmiraMediaPlayer" }] };
  const ctx = { MP: {}, location: { protocol: "https:" }, now: () => Date.now(), mpMergeDownloads() {},
    fetch: async () => ({ ok: true, json: async () => resp }), document: {}, window: {} };
  vm.createContext(ctx); vm.runInContext(code + "\nthis.mpLoadTags=mpLoadTags;", ctx);
  await new Promise((res) => ctx.mpLoadTags(res));
  assert.deepEqual(ctx.MP.tagsCache[0].piezas.map((p) => p.id), ["telos"]);
  assert.equal(ctx.MP.tagsCache[0].total, 1);
  assert.deepEqual(ctx.MP.playlist.map((p) => p.id), ["telos"]);
});
