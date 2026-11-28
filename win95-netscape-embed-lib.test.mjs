import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseTimestampToSeconds,
  looksLikeYoutubeVideoId,
  youtubeEmbedSrc,
  youtubeSearchUrl,
  resolveBrowserTarget,
  normalizeYoutube95Input,
  isKnownBlockedHost,
  isYoutubeHost,
  isGoogleHost,
  googleSearchUrl,
  googleEmbedUrl,
} from "./win95-netscape-embed-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");

test("YouTube: watch, youtu.be, shorts, m.youtube, embed y nocookie van a youtube-nocookie.com/embed/ID", () => {
  const samples = [
    "https://www.youtube.com/watch?v=jNQXAC9IVRw",
    "https://youtube.com/watch?v=jNQXAC9IVRw",
    "http://www.youtube.com/watch?v=jNQXAC9IVRw&feature=share",
    "https://youtu.be/jNQXAC9IVRw",
    "https://m.youtube.com/watch?v=jNQXAC9IVRw",
    "https://music.youtube.com/watch?v=jNQXAC9IVRw",
    "https://www.youtube.com/shorts/jNQXAC9IVRw",
    "https://www.youtube.com/embed/jNQXAC9IVRw",
    "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw",
    "https://www.youtube.com/live/jNQXAC9IVRw",
    "https://www.youtube.com/v/jNQXAC9IVRw",
    "https://www.youtube.com/watch?si=abc&v=jNQXAC9IVRw",
  ];
  for (const url of samples) {
    const r = resolveBrowserTarget(url);
    assert.equal(r.kind, "embed", url);
    assert.equal(r.provider, "youtube", url);
    assert.equal(r.aspect, "16:9", url);
    assert.equal(r.src, "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw", url);
    assert.equal(r.videoId, "jNQXAC9IVRw", url);
  }
});

test("YouTube: start= y t= (segundos o 1h2m3s) y list= se conservan en el embed", () => {
  assert.equal(parseTimestampToSeconds("90"), 90);
  assert.equal(parseTimestampToSeconds("1m30s"), 90);
  assert.equal(parseTimestampToSeconds("1h2m3s"), 3723);
  assert.equal(parseTimestampToSeconds("30s"), 30);
  assert.equal(parseTimestampToSeconds(""), null);

  const withT = resolveBrowserTarget("https://youtu.be/jNQXAC9IVRw?t=1m30s");
  assert.equal(withT.src, "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?start=90");

  const withStart = resolveBrowserTarget("https://www.youtube.com/watch?v=jNQXAC9IVRw&start=15");
  assert.equal(withStart.src, "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?start=15");

  const withList = resolveBrowserTarget(
    "https://www.youtube.com/watch?v=jNQXAC9IVRw&list=PLrAXtmErZgOeiKm4sgNOknGvNjby4efq4"
  );
  assert.equal(
    withList.src,
    "https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?list=PLrAXtmErZgOeiKm4sgNOknGvNjby4efq4"
  );

  const playlist = resolveBrowserTarget(
    "https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby4efq4"
  );
  assert.equal(playlist.kind, "embed");
  assert.equal(
    playlist.src,
    "https://www.youtube-nocookie.com/embed/videoseries?list=PLrAXtmErZgOeiKm4sgNOknGvNjby4efq4"
  );
  assert.ok(youtubeEmbedSrc("jNQXAC9IVRw").startsWith("https://www.youtube-nocookie.com/embed/"));
});

test("YouTube 95: portada, /feed y /results no inventan resultados; la búsqueda solo ofrece el enlace real", () => {
  for (const url of [
    "https://youtube.com",
    "https://www.youtube.com/",
    "https://m.youtube.com/",
    "https://www.youtube.com/feed/subscriptions",
    "https://www.youtube.com/@Google",
  ]) {
    const r = resolveBrowserTarget(url);
    assert.equal(r.kind, "youtube95", url);
    assert.equal(r.query, null, url);
    assert.equal(r.title, "YouTube 95", url);
  }
  const search = resolveBrowserTarget("https://www.youtube.com/results?search_query=admira+next");
  assert.equal(search.kind, "youtube95");
  assert.equal(search.query, "admira next");
  assert.equal(search.searchUrl, youtubeSearchUrl("admira next"));
  assert.match(search.searchUrl, /search_query=admira(\+|%20)next/);
});

test("YouTube 95: pega enlace, id de 11 caracteres o busca sin fabricar fichas", () => {
  assert.equal(looksLikeYoutubeVideoId("jNQXAC9IVRw"), true);
  assert.equal(looksLikeYoutubeVideoId("corto"), false);
  const id = normalizeYoutube95Input("jNQXAC9IVRw");
  assert.equal(id.kind, "video");
  assert.equal(id.url, "https://www.youtube.com/watch?v=jNQXAC9IVRw");
  const paste = normalizeYoutube95Input("youtu.be/jNQXAC9IVRw?t=30");
  assert.equal(paste.kind, "video");
  assert.equal(paste.url, "https://youtu.be/jNQXAC9IVRw?t=30");
  const search = normalizeYoutube95Input("gatos piano");
  assert.equal(search.kind, "search");
  assert.equal(search.query, "gatos piano");
  assert.equal(search.url, youtubeSearchUrl("gatos piano"));
});

test("Vimeo, Maps y Spotify tienen regla de embed; los enlaces cortos de Maps no se inventan", () => {
  const vimeo = resolveBrowserTarget("https://vimeo.com/148751763");
  assert.equal(vimeo.kind, "embed");
  assert.equal(vimeo.provider, "vimeo");
  assert.equal(vimeo.src, "https://player.vimeo.com/video/148751763");
  assert.equal(vimeo.aspect, "16:9");

  const vimeoHash = resolveBrowserTarget("https://vimeo.com/148751763/abcdef1234");
  assert.equal(vimeoHash.src, "https://player.vimeo.com/video/148751763?h=abcdef1234");

  const maps = resolveBrowserTarget("https://www.google.com/maps/place/Madrid/@40.4168,-3.7038,12z");
  assert.equal(maps.kind, "embed");
  assert.equal(maps.provider, "maps");
  assert.match(maps.src, /^https:\/\/maps\.google\.com\/maps\?q=/);
  assert.match(maps.src, /output=embed/);
  assert.match(maps.src, /z=12/);

  const mapsQ = resolveBrowserTarget("https://maps.google.com/maps?q=Barcelona");
  assert.equal(mapsQ.kind, "embed");
  assert.match(mapsQ.src, /q=Barcelona/);

  const short = resolveBrowserTarget("https://maps.app.goo.gl/abc123");
  assert.equal(short.kind, "blocked");
  assert.match(short.reason, /enlace corto/i);

  const track = resolveBrowserTarget("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT");
  assert.equal(track.kind, "embed");
  assert.equal(track.provider, "spotify");
  assert.equal(track.src, "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT");
  assert.equal(track.aspect, "audio");

  const intl = resolveBrowserTarget("https://open.spotify.com/intl-es/album/1DFixLWuPkv3KT3TlVCxxQ");
  assert.equal(intl.src, "https://open.spotify.com/embed/album/1DFixLWuPkv3KT3TlVCxxQ");
  assert.equal(intl.aspect, "panel");
});

test("Sitios conocidos que bloquean iframe (google, x, github…) salen como blocked, no como iframe", () => {
  const blocked = [
    "https://x.com/admira",
    "https://twitter.com/admira",
    "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame",
    "https://gist.github.com/foo",
    "https://www.facebook.com/",
    "https://instagram.com/",
    "https://www.linkedin.com/",
    "https://chatgpt.com/",
    "https://www.reddit.com/r/programming",
    "https://amazon.es/",
  ];
  for (const url of blocked) {
    const r = resolveBrowserTarget(url);
    assert.equal(r.kind, "blocked", url);
    assert.match(r.reason, /ventana nueva|X-Frame-Options|no se deja/i, url);
  }
  assert.equal(isKnownBlockedHost("www.github.com"), true);
  assert.equal(isKnownBlockedHost("pages.github.io"), false);
  assert.equal(isYoutubeHost("www.youtube.com"), true);
  // Wikipedia y sitios no listados se intentan en el iframe (detección honesta: no podemos leer X-FO cruzado)
  const wiki = resolveBrowserTarget("https://es.wikipedia.org/wiki/Netscape");
  assert.equal(wiki.kind, "iframe");
  assert.equal(wiki.src, "https://es.wikipedia.org/wiki/Netscape");
});

test("Google Maps no se confunde con la portada de Google (que ahora va por igu=1)", () => {
  assert.equal(resolveBrowserTarget("https://www.google.com/").kind, "embed");
  assert.equal(resolveBrowserTarget("https://www.google.com/").provider, "google");
  assert.equal(resolveBrowserTarget("https://www.google.com/maps/search/Toledo").kind, "embed");
  assert.equal(resolveBrowserTarget("https://www.google.com/maps/search/Toledo").provider, "maps");
});

test("windows95/index.html usa la librería, YouTube 95, el hueco 16:9 y el botón de pantalla completa", () => {
  assert.match(html, /win95-netscape-embed-lib\.mjs/);
  assert.match(html, /window\.Win95NetscapeEmbed/);
  assert.match(html, /function brYoutube95Html\(/);
  assert.match(html, /function brEmbedHtml\(/);
  assert.match(html, /function brBlockedHtml\(/);
  assert.match(html, /id="brYtForm"/);
  assert.match(html, /YouTube 95/);
  assert.match(html, /No inventamos resultados/);
  assert.match(html, /data-br-fs/);
  assert.match(html, /Pantalla completa/);
  assert.match(html, /function brEmbedFullscreen\(/);
  assert.match(html, /aspect-ratio:16\/9/);
  assert.match(html, /youtube-nocookie\.com\/embed/);
  assert.match(html, /Abrir en ventana nueva/);
  assert.match(html, /allowfullscreen/);
});

test("Google: igu=1 permite incrustar búsquedas; sin igu=1 se reescribe, Gmail sigue bloqueado", () => {
  assert.equal(googleSearchUrl("admira next"), "https://www.google.com/search?igu=1&q=admira%20next");
  assert.match(googleEmbedUrl("https://www.google.com/search?q=admira"), /[?&]igu=1/);
  assert.match(googleEmbedUrl("https://www.google.com/search?q=admira"), /q=admira/);
  const search = resolveBrowserTarget("https://www.google.com/search?q=admira+next");
  assert.equal(search.kind, "embed");
  assert.equal(search.provider, "google");
  assert.equal(search.aspect, "page");
  assert.match(search.src, /https:\/\/www\.google\.com\/search\?/);
  assert.match(search.src, /igu=1/);
  assert.match(search.src, /q=admira/);
  const home = resolveBrowserTarget("https://www.google.com/");
  assert.equal(home.kind, "embed");
  assert.match(home.src, /igu=1/);
  const es = resolveBrowserTarget("https://www.google.es/search?q=hola");
  assert.equal(es.kind, "embed");
  assert.match(es.src, /igu=1/);
  const gmail = resolveBrowserTarget("https://mail.google.com/");
  assert.equal(gmail.kind, "blocked");
  assert.equal(isGoogleHost("www.google.com"), true);
  // Maps no se confunde con la búsqueda igu=1
  assert.equal(resolveBrowserTarget("https://www.google.com/maps/search/Toledo").kind, "embed");
  assert.equal(resolveBrowserTarget("https://www.google.com/maps/search/Toledo").provider, "maps");
});
