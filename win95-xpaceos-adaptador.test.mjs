import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planoParaAdaptador, planoGuardado, enlaceAdaptador, DESTINOS } from "./win95-xpaceos-adaptador.mjs";
import { disposicionInicial, anadirGemelo, girar, guardarDisposicion } from "./win95-xpaceos-lib.mjs";

const g = (id, nombre, ancho, alto) => ({ id, nombre, tipo: "movil", resolucion: ancho ? { ancho, alto } : null });
const base = () => [g("iphone-duo-fisico", "iPhone Duo", 1280, 800), g("taza", "PlayerTaza", 32, 16), g("raro", "Sin medida")]
  .reduce((d, x) => anadirGemelo(d, x, []), disposicionInicial("navegador", { ancho: 1119, alto: 1245 }));

test("el plano lleva posición y medida real; la taza, además, el tamaño con que se dibuja", () => {
  const p = planoParaAdaptador(base());
  assert.equal(p.nombre, "XpaceOS");
  assert.deepEqual(p.pantallas.map((x) => [x.nombre, x.w, x.h]), [["Este navegador", 1119, 1245], ["iPhone Duo", 1280, 800], ["PlayerTaza", 32, 16], ["Sin medida", null, null]]);
  assert.equal(p.pantallas[0].navegador, true);
  assert.deepEqual([p.pantallas[2].pw, p.pantallas[2].ph], [640, 320]);
  assert.deepEqual([p.pantallas[1].x, p.pantallas[1].y], [1119, 445]);
});
test("una pantalla girada sale ya girada y sin pantallas no hay plano", () => {
  const p = planoParaAdaptador(girar(base(), "g-iphone-duo-fisico"));
  const duo = p.pantallas.find((x) => x.id === "g-iphone-duo-fisico");
  assert.deepEqual([duo.w, duo.h], [800, 1280]);
  assert.equal(planoParaAdaptador(disposicionInicial("navegador", { ancho: 10, alto: 10 })), null);
  assert.equal(planoParaAdaptador(null), null);
});
test("el enlace abre el Adaptador con el plano en el fragmento, con acentos", () => {
  const u = new URL(enlaceAdaptador(planoParaAdaptador({ ...base(), xpace: "salon" }, "Salón ñ")));
  assert.equal(u.origin + u.pathname, "https://www.admira.studio/adaptaciones/"); assert.equal(u.search, "");
  const j = JSON.parse(Buffer.from(u.hash.replace("#xpaceos=", ""), "base64url").toString("utf8"));
  assert.equal(j.nombre, "Salón ñ"); assert.equal(j.pantallas.length, 4);
});
test("la página puente lee el Xpace activo o el del navegador, y solo entrega a admira.studio", () => {
  const m = new Map(), s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(planoGuardado(s, "salon"), null);
  guardarDisposicion(s, base());
  assert.equal(planoGuardado(s, "salon").xpace, "navegador");
  assert.equal(planoGuardado(s, "navegador").pantallas[0].w, null, "la medida de la ventana es viva: no se guarda");
  assert.deepEqual(DESTINOS, ["https://www.admira.studio", "https://admira.studio"]);
  const html = readFileSync(new URL("./windows95/plano-adaptador.html", import.meta.url), "utf8");
  assert.match(html, /DESTINOS\.includes\(para\)/); assert.doesNotMatch(html, /postMessage\([^;]*["']\*["']/);
  assert.doesNotMatch(html, /innerHTML|fetch\(/);
});
