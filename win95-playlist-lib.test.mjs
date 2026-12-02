import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  plOficiales, plResolve, plAnadirItem, plQuitarItem, plReordenarLista,
  plNormalizeState, plClave, clampWinLeft, PL_DEFAULT, PL_STORE,
  plCrearLista, plAllIds, plContar, plNombre, plAnadirVarios, plSlugNombre,
} from "./win95-playlist-lib.mjs";

const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");

const tags = [
  { tag: "win95", piezas: [
    { id: "a", titulo: "Uno", tipo: "video", url: "https://api.admira.store/a.mp4" },
    { id: "b", titulo: "Dos", tipo: "video", url: "https://api.admira.store/b.mp4" },
    { id: "c", titulo: "Tres", tipo: "video", url: "https://api.admira.store/c.mp4" },
    { id: "d", titulo: "Cuatro", tipo: "video", url: "https://api.admira.store/d.mp4" },
    { id: "e", titulo: "Cinco", tipo: "video", url: "https://api.admira.store/e.mp4" },
  ]},
  { tag: "AdmiraMediaPlayer", piezas: [
    { id: "z", titulo: "Otra", tipo: "video", url: "https://api.admira.store/z.mp4" },
  ]},
];

test("playlist por defecto Win95 une las cuatro etiquetas media (#8088, regla del 25-nov)", () => {
  const list = plOficiales(tags, "win95");
  assert.equal(list.length, 6);
  assert.deepEqual(list.map((p) => p.id), ["a", "b", "c", "d", "e", "z"]);
  assert.equal(plResolve(tags, plNormalizeState({}), "win95").length, 6);
  assert.equal(plResolve(tags, plNormalizeState({}), "AdmiraMediaPlayer").map((p) => p.id).join(), "z");
});

test("añadir cápsula, reordenar y quitar no toca el catálogo oficial", () => {
  let st = plNormalizeState({ selected: "win95" });
  st = plAnadirItem(tags, st, "win95", { id: "lib1", titulo: "Local", tipo: "audio", url: "https://api.admira.store/l.mp3" });
  let list = plResolve(tags, st, "win95");
  assert.equal(list.length, 7);
  assert.equal(list[6].id, "lib1");
  const keys = list.map(plClave);
  st = plReordenarLista(st, "win95", keys, 6, 0);
  list = plResolve(tags, st, "win95");
  assert.equal(list[0].id, "lib1");
  assert.equal(list[1].id, "a");
  st = plQuitarItem(tags, st, "win95", "b");
  list = plResolve(tags, st, "win95");
  assert.equal(list.map((p) => p.id).join(), "lib1,a,c,d,e,z");
  assert.equal(plOficiales(tags, "win95").map((p) => p.id).join(), "a,b,c,d,e,z", "el oficial no se borra");
  // quitar la añadida no la deja en removed oficial
  st = plQuitarItem(tags, st, "win95", "lib1");
  list = plResolve(tags, st, "win95");
  assert.equal(list.map((p) => p.id).join(), "a,c,d,e,z");
});

test("clamp horizontal estricto: la ventana no sale del escritorio 640", () => {
  assert.equal(clampWinLeft(-80, 200, 640), 0);
  assert.equal(clampWinLeft(500, 200, 640), 440);
  assert.equal(clampWinLeft(600, 200, 640), 440);
  assert.equal(clampWinLeft(40 - 200, 200, 640), 0);
  assert.equal(clampWinLeft(100, 200, 640), 100);
  assert.equal(clampWinLeft(0, 800, 640), 0);
});

test("t1400u está cableado en index.html", () => {
  assert.match(html, /function clampWinLeft\(left,w\)/);
  assert.match(html, /function clampWinHoriz\(el\)/);
  assert.doesNotMatch(html, /40-win\.offsetWidth,600/);
  assert.doesNotMatch(html, /clamp\(l,40-w,600\)/);
  assert.match(html, /id="napArtist" type="text"/);
  assert.match(html, /id="napTitle" type="text"/);
  assert.doesNotMatch(html, /qs\('#napArtist'\)\.textContent='admira'/);
  assert.match(html, /napSetField\(qs\('#napArtist'\),''\)/);
  assert.match(html, /\['Añadir',58\]/);
  assert.match(html, /function napPedirAnadir\(i\)/);
  assert.match(html, /function napRenderHome\(\)/);
  assert.match(html, /id="napHome"/);
  assert.match(html, /id="napPlSel"/);
  assert.match(html, /function plReordenar\(/);
  assert.match(html, /function plQuitar\(/);
  assert.match(html, /class="btn nap-x"/);
  assert.match(html, new RegExp(PL_STORE));
  assert.match(html, /plResolve\(typeof plSelected/);
  assert.match(html, /Arrow|type="text"/);
  assert.match(html, /function napKey\(e\)/);
  assert.match(html, /ae\.id==='napArtist'\|\|ae\.id==='napTitle'/);
  assert.doesNotMatch(html, /NAP\.field\.textContent=NAP\.field\.textContent\.slice\(0,-1\)/);
  assert.match(html, /data-tab="home"/);
  assert.equal(PL_DEFAULT, "win95");
});

const OFICIALES = ["win95", "genero95", "WindowsMediaPlayer", "AdmiraMediaPlayer"];

test("t466u: crear playlist propia no rompe la Win95 oficial y se recuerda en el estado", () => {
  let st = plNormalizeState({ selected: "win95" });
  assert.equal(plContar(OFICIALES, st), 4);
  const creado = plCrearLista(st, "Clásicos 80", OFICIALES);
  assert.equal(creado.ok, true);
  assert.equal(creado.exists, false);
  assert.equal(creado.id, "clasicos-80");
  st = creado.st;
  assert.equal(st.selected, "clasicos-80");
  assert.equal(plNombre("clasicos-80", st), "Clásicos 80");
  assert.equal(plContar(OFICIALES, st), 5);
  assert.deepEqual(plAllIds(OFICIALES, st).slice(0, 4), OFICIALES);
  assert.equal(plResolve(tags, st, "win95").map((p) => p.id).join(), "a,b,c,d,e,z", "Win95 oficial intacta");
  assert.equal(plResolve(tags, st, "clasicos-80").length, 0);

  const otra = plCrearLista(st, "Win95", OFICIALES);
  assert.equal(otra.exists, true);
  assert.equal(otra.id, "win95");
  assert.equal(plContar(OFICIALES, otra.st), 5, "no duplica Win95");

  const vacia = plCrearLista(st, "   ", OFICIALES);
  assert.equal(vacia.ok, false);
  assert.equal(plContar(OFICIALES, vacia.st), 5);

  st = plAnadirVarios(tags, st, "clasicos-80", [
    { id: "n1", titulo: "Uno por tag", tipo: "audio", url: "https://stock.admira.store/stock/n1/asset.mp3", hashtags: ["80"] },
    { id: "n2", titulo: "Dos por tag", tipo: "video", url: "https://stock.admira.store/stock/n2/asset.mp4", hashtags: ["80"] },
  ]);
  assert.equal(plResolve(tags, st, "clasicos-80").map((p) => p.id).join(), "n1,n2");
  assert.equal(plResolve(tags, st, "win95").map((p) => p.id).join(), "a,b,c,d,e,z");
  assert.equal(plSlugNombre("Clásicos 80"), "clasicos-80");
});

test("t466u está cableado en el Napster de index.html", () => {
  assert.match(html, /id="napPlNew"/);
  assert.match(html, /id="napPlAddTag"/);
  assert.match(html, /function napNuevaPlaylist\(/);
  assert.match(html, /function napPedirTag\(/);
  assert.match(html, /function napCatalogoTexto\(/);
  assert.match(html, /textoCatalogoNapster|playlist[s]?'/);
  assert.match(html, /admira\.studio · '\+pl/);
  assert.match(html, /function napUrlBuscarTag\(/);
  assert.match(html, /\/api\/win95\/napster\?q=/);
  const buscarTag = html.slice(html.indexOf("function napUrlBuscarTag("), html.indexOf("function napPedirTag(") + 80);
  assert.doesNotMatch(buscarTag, /portaventura/i);
  const napCss = html.slice(html.indexOf("#nap .nap-pl-bar"), html.indexOf("#napHome .lvr"));
  assert.doesNotMatch(napCss, /cursor\s*:\s*none/i);
  assert.doesNotMatch(html.slice(html.indexOf("function napPedirTag("), html.indexOf("function napFillPlSel(")), /portaventura/i);
  assert.match(html, new RegExp(PL_STORE));
  assert.equal(PL_DEFAULT, "win95");
});
