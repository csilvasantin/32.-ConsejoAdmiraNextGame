// El Musicólogo · Modo DJ (24-12-2026, Carlos): tema → playlist → pinchar, con la nubecita DJ vectorial.
import test from "node:test";
import assert from "node:assert/strict";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { _olvidarDispositivos, KEY_DISPOSITIVOS, sujetoDe } from "./functions/_dispositivos.js";
import * as dj from "./functions/api/musicologo/dj.js";
import {
  limpiarTema, perfilTema, descartable, separarArtistaTitulo, candidatosDj, montarPlaylist, presentacionDj, mismaCancion,
} from "./win95-musicologo-dj-lib.mjs";

const S = "firma-de-prueba-musicologo-0123456789abcdef012345";
const mem = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } }; };
async function entorno(reg = { "03": { h: "a".repeat(64), gen: 1, alta: 1 } }) {
  _olvidarDispositivos();
  const kv = mem();
  kv.m.set(KEY_DISPOSITIVOS, JSON.stringify(reg));
  return { PUERTA_FIRMA: S, RECORTE_KV: kv };
}
async function galleta(tipo, sujeto) {
  const c = await emitir(S, tipo, sujeto);
  return COOKIE + "=" + c.valor;
}
const pedirDj = (env, cookie, body = { tema: "navidad" }, method = "POST") => dj.onRequestPost({
  request: new Request("https://www.admira.live/api/musicologo/dj", { method, headers: { "content-type": "application/json", origin: "https://www.admira.live", ...(cookie ? { cookie } : {}) }, body: method === "POST" ? JSON.stringify(body) : undefined }),
  env,
  fetch: fetchFalso(),
});

// ---- YouTube y Stock simulados ----
const NAVIDAD = [
  ["E8gmARGvPlI", "Wham! - Last Christmas (Official Video)", "WHAM!", "4:39", "1.204.693.811 visualizaciones"],
  ["aAkMkVFwAoo", "Mariah Carey - All I Want for Christmas Is You (Make My Wish Come True Edition)", "Mariah Carey", "4:03", "1.068.118.650 visualizaciones"],
  ["uimgSQE1Vnc", "Mariah Carey - \"All I Want For Christmas Is You [2023 Billboard Music Awards]\"", "Mariah Carey", "4:57", "20.656.577 visualizaciones"],
  ["TFsZy9t-qDc", "Brenda Lee - Rockin' Around The Christmas Tree (Official Music Video)", "Brenda Lee", "2:09", "172.672.437 visualizaciones"],
  ["nlR0MkrRklg", "Ariana Grande - Santa Tell Me (Official Video)", "Ariana Grande", "5:40", "350.912.255 visualizaciones"],
  ["Q_yuO8UNGmY", "Ed Sheeran & Elton John - Merry Christmas [Official Video]", "Ed Sheeran", "3:30", "129.008.329 visualizaciones"],
  ["EM2Fnp_qnE8", "Kelly Clarkson - Underneath the Tree (Official Video)", "Kelly Clarkson", "4:00", "113.626.605 visualizaciones"],
  ["ZeyHl1tQeaQ", "Shakin' Stevens - Merry Christmas Everyone (Official Video)", "Shakin' Stevens", "4:36", "50.000.000 visualizaciones"],
  ["RH-xd5bPKTA", "Band Aid - Do They Know It's Christmas? (Official Video)", "Live Aid", "4:33", "80.000.000 visualizaciones"],
  ["bjQzJAKxTrE", "PhoneixRising100 - Do they Know it's Christmas ~ Band Aid 1984", "PhoneixRising100", "4:38", "100.000 visualizaciones"],
  ["0UVUW11FENs", "Jose Feliciano - Feliz Navidad (Official Video)", "Jose Feliciano", "3:28", "40.000.000 visualizaciones"],
  ["cbgCFy8YR7E", "David Bisbal - El Burrito Sabanero (video oficial)", "David Bisbal", "2:53", "15.292.072 visualizaciones"],
  ["gset79KMmt0", "Sia - Snowman (Official Video)", "Sia", "2:53", "90.000.000 visualizaciones"],
  ["_cpLosdCv1Y", "Best Christmas Hits 2027 🎅 Top Christmas Songs ✨ Best Holiday Songs", "Top Christmas Hits", "1:52:28", "12.207.950 visualizaciones"],
  ["ryu61h0_JmE", "Los 30 Mejores Villancicos - Villancicos Para Celebrar la Navidad", "Divucsa Music", "1:21:02", "19.327.003 visualizaciones"],
  ["3MO5iTPMD8c", "The Making of 'All I Want For Christmas Is You' (VEVO Footnotes)", "Mariah Carey", "4:07", "1.791.447 visualizaciones"],
  ["aaaaaaaaaa1", "Christmas songs karaoke version", "Karaoke", "3:00", "1.000 visualizaciones"],
  ["bbbbbbbbbb2", "Short navideño #shorts", "Alguien", "", "1.000 visualizaciones"],
  ["NOEMBEDxxxx".slice(0, 11), "Coro - Navidad sin incrustar (Official Video)", "Coro", "3:00", "900.000.000 visualizaciones"],
];
function paginaResultados(filas) {
  const contents = filas.map(([id, titulo, canal, dur, vistas]) => ({ videoRenderer: {
    videoId: id, title: { runs: [{ text: titulo }] }, ownerText: { runs: [{ text: canal }] },
    ...(dur ? { lengthText: { simpleText: dur } } : {}), viewCountText: { simpleText: vistas },
  } }));
  return "<html><script>var ytInitialData = " + JSON.stringify({ contents }) + ";</script></html>";
}
function fetchFalso(opts = {}) {
  const llamadas = [];
  const f = async (entrada) => {
    const url = String(entrada && entrada.url ? entrada.url : entrada);
    llamadas.push(url);
    if (url.startsWith("https://stock.admira.store/stock/index.json")) return new Response(JSON.stringify({ items: [] }), { status: 200 });
    if (url.startsWith("https://www.youtube.com/results")) {
      if (opts.yt429) return new Response("", { status: 429 });
      return new Response(paginaResultados(opts.filas || NAVIDAD), { status: 200 });
    }
    if (url.startsWith("https://www.youtube.com/oembed")) {
      const id = new URL(url).searchParams.get("url").split("v=")[1];
      if (id === "NOEMBEDxxxx".slice(0, 11)) return new Response("Unauthorized", { status: 401 });
      return new Response(JSON.stringify({ title: "x", author_name: "Canal oEmbed" }), { status: 200 });
    }
    throw new Error("fetch inesperado " + url);
  };
  f.llamadas = llamadas;
  return f;
}

test("dj: la cookie de DISPOSITIVO vigente del AdmiraNeXT entra; persona, agente y kiosco también", async () => {
  const env = await entorno();
  const r = await pedirDj(env, await galleta("dispositivo", sujetoDe("03", 1)));
  assert.equal(r.status, 200);
  for (const [tipo, sujeto] of [["persona", "csilva@admira.com"], ["agente", "neo"], ["kiosco", "kiosco-1"]]) {
    const r2 = await pedirDj(await entorno(), await galleta(tipo, sujeto));
    assert.equal(r2.status, 200, tipo);
  }
});

test("dj: anónimo, invitado, dispositivo revocado y cookie manipulada → 401", async () => {
  const env = await entorno();
  assert.equal((await pedirDj(env, "")).status, 401);
  assert.equal((await pedirDj(env, await galleta("invitado", "win95-next"))).status, 401);
  const buena = await galleta("dispositivo", sujetoDe("03", 1));
  assert.equal((await pedirDj(env, buena.slice(0, -3) + "AAA")).status, 401);
  assert.equal((await pedirDj(await entorno({ "03": { h: "a".repeat(64), gen: 2, alta: 1 } }), buena)).status, 401);
  assert.equal((await pedirDj(await entorno({}), buena)).status, 401);
});

test("dj: GET → 405 y tema vacío → 400", async () => {
  const env = await entorno();
  const g = await pedirDj(env, await galleta("persona", "csilva@admira.com"));
  assert.equal(g.status, 200);
  const vacio = await pedirDj(env, await galleta("persona", "csilva@admira.com"), { tema: "  " });
  assert.equal(vacio.status, 400);
  const get = dj.onRequest();
  assert.equal(get.status, 405);
});

test("dj: «Navidad» devuelve 8–12 canciones reales, embebibles, sin repetidos, recopilatorios, Shorts ni making-of", async () => {
  const env = await entorno();
  const r = await pedirDj(env, await galleta("dispositivo", sujetoDe("03", 1)), { tema: "Navidad" });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control") || "", /no-store/);
  const d = await r.json();
  assert.equal(d.ok, true);
  assert.equal(d.temaId, "navidad");
  assert.ok(d.playlist.length >= 8 && d.playlist.length <= 12, "pistas: " + d.playlist.length);
  const ids = new Set();
  for (const p of d.playlist) {
    assert.match(p.videoId, /^[A-Za-z0-9_-]{11}$/);
    assert.ok(!ids.has(p.videoId)); ids.add(p.videoId);
    assert.ok(p.titulo && p.artista !== undefined && p.canal !== undefined);
    assert.ok(p.presentacionDj.es && p.presentacionDj.en);
    assert.match(p.embedUrl, /enablejsapi=1/);
    assert.doesNotMatch(p.tituloVideo, /Mejores|Best Christmas|Making of|karaoke|shorts/i);
  }
  assert.ok(!ids.has("NOEMBEDxxxx".slice(0, 11)), "fuera el vídeo no embebible");
  const titulos = d.playlist.map((p) => p.titulo.toLowerCase());
  assert.equal(titulos.filter((t) => t.includes("all i want for christmas")).length, 1, "Mariah una sola vez");
  assert.equal(d.playlist.filter((p) => /do they know/i.test(p.titulo)).length, 1, "Band Aid una sola vez");
  assert.equal(d.playlist[0].titulo, "Last Christmas");
  assert.match(d.presentacionDj.es, /Navidad/);
  assert.match(d.presentacionDj.en, /Christmas/);
});

test("dj: YouTube caído → 502 sin inventar vídeos", async () => {
  const env = await entorno();
  const r = await dj.onRequestPost({
    request: new Request("https://www.admira.live/api/musicologo/dj", { method: "POST", headers: { "content-type": "application/json", cookie: await galleta("persona", "csilva@admira.com") }, body: JSON.stringify({ tema: "tema rarísimo xyz" }) }),
    env, fetch: fetchFalso({ yt429: true }),
  });
  assert.equal(r.status, 502);
  const d = await r.json();
  assert.equal(d.ok, false);
  assert.equal(d.playlist, undefined);
});

test("librería DJ: temas curados y libres, limpieza y filtros", () => {
  assert.equal(limpiarTema("  <navidad>\n "), "navidad");
  assert.equal(perfilTema("música de navidad").id, "navidad");
  assert.equal(perfilTema("Años 80").id, "ochentas");
  assert.equal(perfilTema("Jazz & Chill").id, "jazz");
  const libre = perfilTema("bossa nova");
  assert.equal(libre.curado, false);
  assert.ok(libre.consultas.every((q) => /bossa nova/i.test(q)));
  assert.equal(descartable({ id: "E8gmARGvPlI", titulo: "Los 30 Mejores Villancicos", duracion: 300 }), "recopilatorio");
  assert.equal(descartable({ id: "E8gmARGvPlI", titulo: "Mix navideño", duracion: 4000 }), "largo");
  assert.equal(descartable({ id: "E8gmARGvPlI", titulo: "Wham! - Last Christmas (Official Video)", duracion: 279 }), "");
  assert.deepEqual(separarArtistaTitulo("Mi Burrito Sabanero, Juana - Mundo Canticuentos", "Mundo Canticuentos"), { artista: "Mundo Canticuentos", titulo: "Mi Burrito Sabanero, Juana" });
  assert.deepEqual(separarArtistaTitulo("Sade - Smooth Operator - Official - 1984", "Sade"), { artista: "Sade", titulo: "Smooth Operator" });
  assert.ok(mismaCancion("all i want for christmas is you", "all i want for christmas is you superfestive"));
  const c = candidatosDj([[{ id: "E8gmARGvPlI", titulo: "Wham! - Last Christmas (Official Video)", canal: "WHAM!", duracion: 279 }]], perfilTema("navidad"), new Map());
  const pl = montarPlaylist(c, perfilTema("navidad"));
  assert.equal(pl[0].videoId, "E8gmARGvPlI");
  assert.match(presentacionDj(perfilTema("navidad"), 10).es, /platos/);
});

test("Autor: diez éxitos distintos por vistas, vídeo oficial y alternativa si falla la incrustación", async () => {
  const temas = ["Thriller", "Beat It", "Billie Jean", "Bad", "Smooth Criminal", "Black or White",
    "Earth Song", "Remember the Time", "Dirty Diana", "Man in the Mirror", "Jam"];
  const filas = temas.map((titulo, i) => [
    "prueba" + String(i).padStart(5, "0"), "Michael Jackson - " + titulo + " (Official Video)",
    "MichaelJacksonVEVO", i ? "4:00" : "13:42", (5000 - i) + " views",
  ]).reverse();
  filas.push(
    ["alternativa", "Michael Jackson - Beat It (Lyrics)", "Fans", "4:00", "6000 views"],
    ["NOEMBEDxxxx", "Michael Jackson - Bad (Official Video)", "Michael Jackson", "4:00", "7000 views"],
    ["otroartista", "Michael Jackson Jr - Otro", "Fans", "3:00", "9000 views"],
    ["coverprueba", "Michael Jackson - Cover", "Otro", "2:30", "9000 views"],
  );
  const env = await entorno();
  const cookie = await galleta("persona", "csilva@admira.com");
  const pedir = (body) => dj.onRequestPost({
    request: new Request("https://www.admira.live/api/musicologo/dj", {
      method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body),
    }), env, fetch: fetchFalso({ filas }),
  });
  assert.equal((await pedir({ autor: " " })).status, 400);
  const d = await (await pedir({ autor: " Michael Jackson " })).json();
  assert.equal(d.completa, true);
  assert.deepEqual(d.playlist.map(p => p.titulo), ["Bad", "Beat It", "Thriller", ...temas.slice(2, 10).filter(t => t !== "Bad")]);
  assert.equal(d.playlist[1].videoId, "prueba00001");
  assert.equal(d.playlist[0].videoId, "prueba00003");
  assert.equal((await pedir({ autor: "Michael Jackson" }).then(r => r.json())).cache, true);
  assert.equal((await pedir({ autor: "Jackson" })).status, 404);
  assert.ok(!(await pedir({ tema: "Michael Jackson" }).then(r => r.json())).cache);
});
