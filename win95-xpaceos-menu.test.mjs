import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as D from "./win95-xpaceos-lib.mjs";
import {
  PUENTE_FISICO,
  esTelefono,
  enlacePlayer,
  puedeLanzarFisico,
  opcionesMenuContextual,
  medidasVentanaTelefono,
  urlVentanaTelefono,
  textoIdioma
} from "./win95-xpaceos-menu-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const copia = JSON.parse(readFileSync(join(raiz, "windows95/xpaceos-gemelos-copia.json"), "utf8"));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const gemelosBase = D.catalogoMacStudio(D.normalizarCatalogo(copia, "copia").gemelos);
const elementoDe = (id) => {
  const g = gemelosBase.find((x) => x.id === id);
  return { id: "g-" + id, gemelo: id, nombre: g.nombre, tipo: g.tipo, resolucion: g.resolucion, rot: 0 };
};

test("urlPlayerAdmiraTv solo acepta https://admira.tv y https://www.admira.tv sin credenciales", () => {
  assert.equal(D.urlPlayerAdmiraTv("https://admira.tv/remotecontrol/?screen=iphone14&solo=1"), "https://admira.tv/remotecontrol/?screen=iphone14&solo=1");
  assert.equal(D.urlPlayerAdmiraTv("https://www.admira.tv/fold.html?device=1"), "https://www.admira.tv/fold.html?device=1");
  for (const mala of [
    "",
    null,
    "http://admira.tv/fold.html",
    "javascript:alert(1)",
    "https://evil.example/fold.html",
    "https://admira.tv.evil.example/fold.html",
    "https://user:pass@admira.tv/fold.html",
    "data:text/html,<h1>x</h1>"
  ]) {
    assert.equal(D.urlPlayerAdmiraTv(mala), "", String(mala));
  }
});

test("normalizarCatalogo conserva player/webPlayer seguros y descarta URLs ajenas", () => {
  const cat = D.normalizarCatalogo({
    updated: "2026-12-26",
    objects: [
      { id: "iphone-pro-max", name: "iPhone Pro Max", url: "https://www.ainimation.studio/digital-twins/iphone-pro-max/", player: "https://admira.tv/iphone.html" },
      { id: "samsung-fold", name: "Fold 8", url: "https://www.ainimation.studio/digital-twins/samsung-fold/", player: "https://admira.tv/mando?screen=samsung-galaxy-fold-8-mupi", webPlayer: "https://admira.tv/fold.html?device=1" },
      { id: "malo", name: "Malo", url: "https://www.ainimation.studio/digital-twins/malo/", player: "https://atacante.test/p", webPlayer: "javascript:alert(1)" }
    ]
  }, "vivo");
  assert.equal(cat.gemelos[0].player, "https://admira.tv/iphone.html");
  assert.equal(cat.gemelos[1].webPlayer, "https://admira.tv/fold.html?device=1");
  assert.equal(cat.gemelos[2].player, undefined);
  assert.equal(cat.gemelos[2].webPlayer, undefined);
  assert.equal(enlacePlayer(gemelosBase, D.IPHONE14), "https://admira.tv/remotecontrol/?screen=iphone14&solo=1");
  assert.equal(enlacePlayer(gemelosBase, "iphone-duo-fisico"), "https://admira.tv/canal?screen=iphone-duo&fit=contain");
  assert.equal(enlacePlayer(gemelosBase, "samsung-fold"), "https://admira.tv/fold.html?device=1");
});

test("menú contextual para teléfonos (iPhone 14 Pro Max, iPhone Duo, Fold 8) en online y offline", () => {
  for (const id of [D.IPHONE14, "iphone-duo-fisico", "samsung-fold"]) {
    const el = elementoDe(id);
    assert.equal(esTelefono(el), true, id);
    for (const estado of [{ estado: "emitiendo" }, { estado: "desconectado" }]) {
      const items = opcionesMenuContextual({ elemento: el, gemelos: gemelosBase, estado, lang: "es" });
      assert.deepEqual(items.map((x) => x.accion), ["lanzar", "ventana", "gemelo", "ampliar", "mando"], id + ":" + estado.estado);
      assert.equal(items[0].etiqueta, "Lanzar en el teléfono");
      assert.equal(items[1].etiqueta, "Abrir teléfono en ventana");
      assert.equal(items[2].etiqueta, "Abrir gemelo digital");
      assert.equal(items[3].etiqueta, "Ampliar previo");
      assert.equal(items[4].etiqueta, "Mando y playlist…");
      assert.equal(items[4].separadorAntes, true);
    }
  }
  assert.equal(PUENTE_FISICO.has(D.IPHONE14), true);
  assert.equal(puedeLanzarFisico(D.IPHONE14, { estado: "emitiendo" }), true);
});

test("menú contextual para equipos que no son teléfonos y para el propio navegador", () => {
  // Este navegador no abre menú contextual de dispositivo
  assert.deepEqual(opcionesMenuContextual({ elemento: { id: D.ID_NAVEGADOR_EL, nombre: "Este navegador" }, gemelos: gemelosBase, lang: "es" }), []);

  // Tinta electrónica: puente físico + player + gemelo + ampliar + mando, con etiqueta de player (no teléfono)
  const tinta = opcionesMenuContextual({ elemento: elementoDe("eink-sy11-ab"), gemelos: gemelosBase, estado: { estado: "emitiendo" }, lang: "es" });
  assert.equal(tinta[0].etiqueta, "Lanzar player");
  assert.equal(tinta[1].etiqueta, "Abrir player en ventana");

  // Stream Deck XL (sin canal en pantalla(), con gemelo y previo): sigue teniendo menú contextual
  const sdOnline = opcionesMenuContextual({ elemento: elementoDe("stream-deck"), gemelos: gemelosBase, estado: { estado: "emitiendo" }, lang: "es" });
  assert.deepEqual(sdOnline.map((x) => x.accion), ["gemelo", "ampliar"]);
  const sdOffline = opcionesMenuContextual({ elemento: elementoDe("stream-deck"), gemelos: gemelosBase, estado: { estado: "desconectado" }, lang: "es" });
  assert.deepEqual(sdOffline.map((x) => x.accion), ["lanzar", "gemelo", "ampliar"]);

  // PlayerTaza: sin puente ni player web de admira.tv en copia, pero con gemelo, ampliar y mando
  const taza = opcionesMenuContextual({ elemento: elementoDe("taza"), gemelos: gemelosBase, estado: { estado: "gemelo" }, lang: "es" });
  assert.deepEqual(taza.map((x) => x.accion), ["gemelo", "ampliar", "mando"]);
});

test("textos en inglés (AdmiraIdioma.t y lang='en') sin catalán", () => {
  const el = elementoDe(D.IPHONE14);
  const en = opcionesMenuContextual({ elemento: el, gemelos: gemelosBase, estado: { estado: "emitiendo" }, lang: "en" });
  assert.deepEqual(en.map((x) => x.etiqueta), [
    "Launch on phone",
    "Open phone in window",
    "Open digital twin",
    "Enlarge preview",
    "Remote & playlist…"
  ]);
  const prev = globalThis.AdmiraIdioma;
  try {
    globalThis.AdmiraIdioma = { t: (_es, eng) => eng };
    assert.equal(textoIdioma("Recargar", "Reload"), "Reload");
    globalThis.AdmiraIdioma = { t: (esp) => esp };
    assert.equal(textoIdioma("Recargar", "Reload"), "Recargar");
  } finally {
    globalThis.AdmiraIdioma = prev;
  }
});

test("medidasVentanaTelefono conserva proporciones y cabe siempre dentro del escritorio Win95", () => {
  // iPhone 14 vertical en escritorio amplio
  const m14 = medidasVentanaTelefono(elementoDe(D.IPHONE14), { ancho: 1280, alto: 800 });
  assert.ok(m14.width <= 1264 && m14.height <= 784);
  assert.ok(m14.frameH > m14.frameW, "iPhone 14 debe quedar vertical");
  assert.ok(Math.abs(m14.frameW / m14.frameH - 430 / 932) < 0.03);

  // iPhone Duo horizontal
  const duo = medidasVentanaTelefono(elementoDe("iphone-duo-fisico"), { ancho: 1280, alto: 800 });
  assert.ok(duo.frameW > duo.frameH, "iPhone Duo debe quedar horizontal");
  assert.ok(duo.width <= 1264 && duo.height <= 784);

  // Fold 8 en escritorio clásico 640×480
  const fold640 = medidasVentanaTelefono(elementoDe("samsung-fold"), { ancho: 640, alto: 480 });
  assert.ok(fold640.width <= 624 && fold640.height <= 464);
  assert.ok(fold640.left >= 4 && fold640.top >= 4);
});

test("windows95/index.html enlaza la ventana nativa de teléfono y los estilos del menú", () => {
  assert.match(html, /function openXpacePhoneWin\(/);
  assert.match(html, /abrirTelefonoVentana:openXpacePhoneWin/);
  assert.match(html, /.xo-cmenu{/);
  assert.match(html, /.xp-phone-win .body{/);
});

test("urlVentanaTelefono conmuta los tres teléfonos a salida-xpaceos.html en Sincro y Extendido y vuelve al player en Individual", () => {
  const disp = {
    xpace: "navegador",
    elementos: [
      { id: "g-iphone14", gemelo: D.IPHONE14, nombre: "iPhone 14 Pro Max · USB", resolucion: { ancho: 430, alto: 932 }, rot: 0, x: 0, y: 0 },
      { id: "g-duo", gemelo: "iphone-duo-fisico", nombre: "iPhone Duo", resolucion: { ancho: 1280, alto: 800 }, rot: 0, x: 430, y: 0 },
      { id: "g-fold", gemelo: "samsung-fold", nombre: "Samsung Galaxy Z Fold 8", resolucion: { ancho: 2256, alto: 2504 }, rot: 0, x: 1710, y: 0 }
    ]
  };
  for (const el of disp.elementos) {
    const baseUrl = enlacePlayer(gemelosBase, el.gemelo);
    // Individual -> vuelve a la URL de admira.tv
    assert.equal(urlVentanaTelefono({ elemento: el, disp, modo: "", fuente: "iot", urlBase: baseUrl, origen: "https://www.admira.live" }), baseUrl);
    // Sincro -> salida-xpaceos.html con modo=sincro y su zona
    const sincro = new URL(urlVentanaTelefono({ elemento: el, disp, modo: "sincro", fuente: "iot", avance: 5000, urlBase: baseUrl, origen: "https://www.admira.live" }));
    assert.equal(sincro.pathname, "/windows95/salida-xpaceos.html");
    assert.equal(sincro.searchParams.get("modo"), "sincro");
    assert.equal(sincro.searchParams.get("fuente"), "iot");
    assert.equal(sincro.searchParams.get("avance"), "5000");
    assert.equal(sincro.searchParams.get("plano"), "3966,2504");
    // Extendido -> salida-xpaceos.html con modo=extendido y zona única por teléfono
    const ext = new URL(urlVentanaTelefono({ elemento: el, disp, modo: "extendido", fuente: "win95", protector: "virtual-win95", urlBase: baseUrl, origen: "https://www.admira.live" }));
    assert.equal(ext.searchParams.get("modo"), "extendido");
    assert.equal(ext.searchParams.get("fuente"), "win95");
    assert.equal(ext.searchParams.get("protector"), "virtual-win95");
    assert.equal(ext.searchParams.get("zona"), [el.x, el.y, el.resolucion.ancho, el.resolucion.alto].join(","));
  }
});
