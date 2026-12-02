// Encargo #8088 (Carlos, 2-dic-2026 18:20): lo importado con #winamp o #AdmiraMediaPlayer llega al Win95.
//  1) la lista por defecto (win95) del Admira Media Player une #win95, #genero95, #WindowsMediaPlayer y #AdmiraMediaPlayer;
//  2b) un VÍDEO con #winamp entra en el Media Player (vía #AdmiraMediaPlayer); el AUDIO #winamp no.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { unirVideosWinamp, esVideo, playlistUnica } from "./win95-emision-lib.mjs";
import * as api from "./functions/api/win95/emision.js";
import { emitir as emitirPuerta, COOKIE as COOKIE_PUERTA } from "./functions/_puerta.js";

const V = (id, tipo = "video") => ({ id, titulo: id, tipo, url: "https://api.admira.store/stock/asset/" + id });

test("unirVideosWinamp: solo vídeos, sin duplicar, dentro de #AdmiraMediaPlayer", () => {
  const tags = [{ tag: "win95", piezas: [V("a")] }, { tag: "AdmiraMediaPlayer", piezas: [V("b")] }];
  const out = unirVideosWinamp(tags, { tag: "winamp", piezas: [V("loca"), V("rage", "audio"), V("a")] });
  const amp = out.find((t) => t.tag === "AdmiraMediaPlayer");
  assert.deepEqual(amp.piezas.map((p) => p.id), ["b", "loca"]);
  assert.equal(amp.total, 2);
  assert.equal(tags[1].piezas.length, 1, "no muta la entrada");
  assert.deepEqual(playlistUnica(out).map((p) => p.id), ["a", "b", "loca"]);
  assert.ok(!playlistUnica(out).some((p) => p.id === "rage"), "el audio #winamp no entra en la lista media");
  assert.equal(esVideo({ tipo: "audio" }), false);
  assert.deepEqual(unirVideosWinamp(tags, null).map((t) => t.piezas.length), [1, 1]);
});

test("GET /api/win95/emision (media) incluye el vídeo #winamp y deja fuera su audio; lista=winamp no cambia", async () => {
  const FIRMA = "z".repeat(48);
  const e = { CHAT_KV: { async get() { return null; }, async put() {} }, PUERTA_FIRMA: FIRMA };
  const puerta = await emitirPuerta(FIRMA, "agente", "neo");
  const fakeFetch = async (url) => {
    const tag = new URL(url).searchParams.get("tag");
    const piezas = tag === "winamp" ? [V("1795635853587-ci8r0t"), V("rage", "audio")] : tag === "win95" ? [V("w1")] : [];
    return new Response(JSON.stringify({ ok: true, piezas }), { status: 200 });
  };
  const req = (q) => new Request("https://www.admira.live/api/win95/emision" + q, { headers: { Cookie: COOKIE_PUERTA + "=" + puerta.valor } });
  const d = await (await api.onRequestGet({ request: req(""), env: e, fetch: fakeFetch })).json();
  assert.deepEqual(d.playlist.map((p) => p.id), ["w1", "1795635853587-ci8r0t"]);
  assert.equal(d.playlist[1].tag, "AdmiraMediaPlayer");
  const w = await (await api.onRequestGet({ request: req("?lista=winamp"), env: e, fetch: fakeFetch })).json();
  assert.deepEqual(w.playlist.map((p) => p.id), ["1795635853587-ci8r0t", "rage"], "AdmirAmp recibe igual que antes (trackFromEmision filtra audio)");
});

test("index.html: la lista por defecto (win95) une las cuatro etiquetas media con sus alias", () => {
  const html = fs.readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const mp = fs.readFileSync(new URL("./windows95/apps/mediaplayer.js", import.meta.url), "utf8");
  const pick = (src, re) => { const m = src.match(re); assert.ok(m, String(re)); return m[0]; };
  const code = [
    pick(mp, /var MP_TAG_ALIAS=\{[^\n]*\n/), pick(mp, /function mpNormTag\(t\)\{[^\n]*\n/),
    pick(html, /function plOficialesIds\(\)\{[^\n]*\n/), pick(html, /function plClave\(p\)\{[^\n]*\n/),
    pick(html, /function plEtiquetasDe\(tag\)\{[\s\S]*?\n\}\n/), pick(html, /function plOficiales\(tag\)\{[\s\S]*?\n\}\n/),
  ].join("\n");
  const ctx = { CONFIG: { mediaPlayer: { tags: ["win95", "genero95", "WindowsMediaPlayer", "AdmiraMediaPlayer"] } },
    MP: { tagsCache: [
      { tag: "win95", piezas: [V("a")] }, { tag: "genero95", piezas: [V("g")] },
      { tag: "WindowsMediaPlayer", piezas: [V("w"), V("a")] }, { tag: "admirador", piezas: [V("x")] },
      { tag: "winamp", piezas: [V("audio1", "audio")] },
    ] } };
  vm.createContext(ctx); vm.runInContext(code + "\nthis.plOficiales=plOficiales;", ctx);
  assert.deepEqual([...ctx.plOficiales("win95").map((p) => p.id)], ["a", "g", "w", "x"]);
  assert.deepEqual([...ctx.plOficiales("WindowsMediaPlayer").map((p) => p.id)], ["w", "a"], "las pestañas siguen con su etiqueta");
  assert.deepEqual([...ctx.plOficiales("AdmiraMediaPlayer").map((p) => p.id)], ["x"]);
});
