// node --test win95-amp-orden.test.mjs · #7867
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
const grab = (name) => {
  const i = html.indexOf("function " + name + "(");
  let d = 0, j = html.indexOf("{", i);
  for (let k = j; k < html.length; k++) { if (html[k] === "{") d++; else if (html[k] === "}" && --d === 0) return html.slice(i, k + 1); }
};
const { ampSortTracks } = new Function("AMP_DURATIONS", grab("ampTrackSecs") + grab("ampSortTracks") + "; return { ampSortTracks };")({ "u:b": { duration: 95 } });
const L = [
  { title: "Money For Nothing", artist: "Dire Straits", duration: 510 },
  { title: "back for good", artist: "Take That", duration: 0, src: "u:b" },
  { title: "Ángel", artist: "Z", duration: 0 },
  { title: "Canción 10", artist: "A", duration: 200 },
  { title: "Canción 2", artist: "A", duration: 200 },
];

test("#7867 ordenar por título: español, sin mayúsculas/acentos y números naturales", () => {
  assert.deepEqual(ampSortTracks(L, "title").map((t) => t.title), ["Ángel", "back for good", "Canción 2", "Canción 10", "Money For Nothing"]);
  assert.notEqual(ampSortTracks(L, "title"), L); // no muta la lista original
  assert.equal(ampSortTracks(L, null), L);
});

test("#7867 ordenar por duración: de corta a larga, la caché de duraciones cuenta y las desconocidas al final", () => {
  assert.deepEqual(ampSortTracks(L, "dur").map((t) => t.title), ["back for good", "Canción 2", "Canción 10", "Money For Nothing", "Ángel"]);
});

test("#7867 menú VARIOS, Supr solo con la lista enfocada y el orden se guarda", () => {
  assert.match(html, /qs\('#ampMisc'\)\.addEventListener\('click',function\(e\)\{ e\.stopPropagation\(\); ampToggleSortMenu\(\); \}\)/);
  assert.match(html, /id="ampSortMenu"/);
  assert.match(grab("ampToggleSortMenu"), /ORDENAR POR TÍTULO[\s\S]*ORDENAR POR DURACIÓN[\s\S]*ORDEN ORIGINAL[\s\S]*QUITAR CANCIÓN \(SUPR\)/);
  assert.match(html, /e\.key==='Delete'\|\|\(e\.key==='Backspace'&&e\.metaKey\)\)&&typeof ampListHasFocus==='function'&&ampListHasFocus\(\)\)\{ e\.preventDefault\(\); ampRemoveSelected\(\); return; \}/);
  assert.match(grab("ampListHasFocus"), /AMP_LIST_FOCUS&&w&&ampVisible\(w\)/);
  assert.match(html, /AMP_LIST_FOCUS=!!\(e\.target&&e\.target\.closest&&e\.target\.closest\('#plw'\)\)/);
  assert.match(grab("saveAmpListState"), /sort:AMP_SORT/);
  assert.match(grab("ampMergeList"), /return ampSortTracks\(out,AMP_SORT\)/);
});
